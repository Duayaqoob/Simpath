'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { DITL, DITL_SETUP, DEFAULT_START } = require('../data/ditl');
const { INSTITUTIONS } = require('../data/institutions');
const { CAREERS } = require('../data/careers');

const SQL = `
CREATE TABLE IF NOT EXISTS ditl_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  career_slug TEXT NOT NULL,
  setup_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL CHECK (status IN ('in_progress','completed')),
  clock_minutes INTEGER NOT NULL DEFAULT 480,
  next_task INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);
CREATE TABLE IF NOT EXISTS ditl_responses (
  attempt_id INTEGER NOT NULL REFERENCES ditl_attempts(id) ON DELETE CASCADE,
  task_index INTEGER NOT NULL,
  choice_index INTEGER NOT NULL,
  is_reasoned INTEGER NOT NULL,
  PRIMARY KEY (attempt_id, task_index)
);
CREATE TABLE IF NOT EXISTS ditl_reviews (
  attempt_id INTEGER PRIMARY KEY REFERENCES ditl_attempts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  enjoyment TEXT NOT NULL,
  favorite TEXT,
  difficult TEXT,
  future_interest TEXT NOT NULL,
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS ditl_reflections (
  attempt_id INTEGER PRIMARY KEY REFERENCES ditl_attempts(id) ON DELETE CASCADE,
  text TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS uploads (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attempt_id INTEGER REFERENCES ditl_attempts(id) ON DELETE SET NULL,
  career_slug TEXT NOT NULL,
  file_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS institutions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  region TEXT NOT NULL CHECK (region IN ('pakistan','international')),
  website TEXT NOT NULL,
  careers TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  verified_on TEXT
);
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  study_level TEXT, region TEXT, budget TEXT, institution_type TEXT, field TEXT,
  scholarship INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS user_avatars (
  user_id INTEGER PRIMARY KEY
    REFERENCES users(id) ON DELETE CASCADE,
  avatar_id TEXT NOT NULL,
  background_id TEXT NOT NULL,
  frame_id TEXT NOT NULL,
  accessory_id TEXT NOT NULL,
  explorer_name TEXT NOT NULL DEFAULT 'Explorer',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS user_achievements_seen (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL,
  seen_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, achievement_id)
);
`;

const ENJOY = { really: 'I really enjoyed it', some: 'I enjoyed some parts', neutral: 'I feel neutral', not_for_me: 'It was not really for me', again: 'I would like to try it again before deciding' };
const FUTURE = { yes: 'Yes, definitely', maybe: 'Maybe', compare: 'I would like to compare it with another career', other: 'I would prefer to explore something else' };
const IMG = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const PREF = { study_level: ['undergraduate', 'postgraduate', 'diploma'], region: ['pakistan', 'international', 'either'], budget: ['low', 'medium', 'high', 'not_sure'], institution_type: ['public', 'private', 'either'] };

const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const fmt = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const timeToMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const nameOf = slug => (CAREERS.find(c => c.slug === slug) || { name: slug }).name;
const startOf = setup => (setup.start_time ? timeToMin(setup.start_time) : DEFAULT_START);

function sniff(buf) {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

function validateSetup(slug, input) {
  const out = {};
  for (const f of DITL_SETUP[slug] || []) {
    const v = typeof input[f.key] === 'string' ? input[f.key].trim() : '';
    if (!f.options.includes(v)) return { error: `Please choose a ${f.label.toLowerCase()}.` };
    out[f.key] = v;
  }
  if (out.business === 'Custom idea') {
    const name = clean(input.custom_name, 60);
    if (!name) return { error: 'Please describe your custom business idea.' };
    out.business = name;
  }
  return { setup: out };
}

function reviewSummary(slug, enj, fut) {
  const name = nameOf(slug);
  const first = {
    really: `You really enjoyed the day as a ${name}. Notice which tasks gave you that energy.`,
    some: `You enjoyed parts of the day as a ${name}. Those parts may point to what you would enjoy most.`,
    neutral: 'Your feelings were neutral, which is useful information. Compare it with other simulations before deciding.',
    not_for_me: 'This day did not feel like a fit right now. That is valuable information, and you can still explore other careers.',
    again: 'You would like another try before deciding. Experience can change over time, so a second look is a good idea.',
  }[enj];
  const next = fut === 'yes' ? 'You said you would like to explore this career further.'
    : fut === 'compare' ? 'Comparing it with another career is a sensible next step.'
    : 'You can explore another career whenever you like.';
  return `${first} ${next} One simulation is only a small sample, so please do not treat it as a final decision.`;
}

function setup(db) {
  db.exec(SQL);
  if (!db.prepare('SELECT 1 FROM institutions LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO institutions (name, country, region, website, careers) VALUES (?,?,?,?,?)');
    db.transaction(() => INSTITUTIONS.forEach(([n, c, r, w, cs]) => ins.run(n, c, r, w, cs.join(','))))();
  }
}

function mount(app, { db, requireAuth, personalityResult, uploadDir, fail }) {
  fs.mkdirSync(uploadDir, { recursive: true });
  const activeAttempt = (uid, slug) => db.prepare("SELECT * FROM ditl_attempts WHERE user_id=? AND career_slug=? AND status='in_progress' ORDER BY id DESC LIMIT 1").get(uid, slug);
  const answeredTask = (attId, idx) => !!db.prepare('SELECT 1 FROM ditl_responses WHERE attempt_id=? AND task_index=?').get(attId, idx);
  const countAnswered = attId => db.prepare('SELECT COUNT(*) AS n FROM ditl_responses WHERE attempt_id=?').get(attId).n;
  const reload = id => db.prepare('SELECT * FROM ditl_attempts WHERE id=?').get(id);

  function stateOf(att) {
    const def = DITL[att.career_slug];
    const setupVals = JSON.parse(att.setup_json);
    const fill = s => Object.entries(setupVals).reduce((x, [k, v]) => x.split(`{${k}}`).join(v), s);
    const resp = new Map(db.prepare('SELECT task_index, choice_index, is_reasoned FROM ditl_responses WHERE attempt_id=?').all(att.id).map(r => [r.task_index, r]));
    const tasks = def.tasks.map((t, i) => {
      const base = { index: i, time: fmt(startOf(setupVals) + t.at) };
      if (i >= att.next_task) return { ...base, locked: true };
      const r = resp.get(i);
      const out = { ...base, title: fill(t.title), text: fill(t.text), answered: !!r, choices: t.choices.map((c, ci) => ({ index: ci, text: c.t })) };
      if (r) Object.assign(out, { chosen: r.choice_index, ok: !!r.is_reasoned, feedback: t.choices[r.choice_index].fb });
      return out;
    });
    return {
      attempt: { id: att.id, career_slug: att.career_slug, title: def.title, status: att.status, setup: setupVals, clock: fmt(att.clock_minutes), total: def.tasks.length, revealed: att.next_task, answered: resp.size },
      tasks,
    };
  }

  // ---------- Day in the Life ----------
  app.get('/api/ditl/:slug', requireAuth, (req, res) => {
    const def = DITL[req.params.slug];
    if (!def) return fail(res, 404, 'Simulation not found.');
    const att = activeAttempt(req.user.id, req.params.slug);
    const last = db.prepare("SELECT 1 FROM ditl_attempts WHERE user_id=? AND career_slug=? AND status='completed' LIMIT 1").get(req.user.id, req.params.slug);
    res.json({ slug: req.params.slug, title: def.title, subtitle: def.subtitle, intro: def.intro, intros: def.intros || null, setup: DITL_SETUP[req.params.slug] || [], uploadable: !!def.upload, last_completed: !!last, state: att ? stateOf(att) : null });
  });

  app.post('/api/ditl/:slug/start', requireAuth, (req, res) => {
    const slug = req.params.slug;
    if (!DITL[slug]) return fail(res, 404, 'Simulation not found.');
    const existing = activeAttempt(req.user.id, slug);
    if (existing) return res.json(stateOf(existing));
    const v = validateSetup(slug, req.body || {});
    if (v.error) return fail(res, 400, v.error);
    const id = db.prepare("INSERT INTO ditl_attempts (user_id, career_slug, setup_json, status, clock_minutes, next_task) VALUES (?,?,?,'in_progress',?,0)")
      .run(req.user.id, slug, JSON.stringify(v.setup), startOf(v.setup)).lastInsertRowid;
    res.status(201).json(stateOf(reload(id)));
  });

  const currentAttempt = (req, res) => {
    const att = activeAttempt(req.user.id, req.params.slug);
    if (!att) { fail(res, 400, 'Please start this day first.'); return null; }
    return att;
  };

  app.post('/api/ditl/:slug/advance', requireAuth, (req, res) => {
    const att = currentAttempt(req, res); if (!att) return;
    const def = DITL[att.career_slug];
    if (att.next_task >= def.tasks.length) return fail(res, 400, 'You have reached the end of the day. Please complete your review.');
    if (att.next_task > 0 && !answeredTask(att.id, att.next_task - 1)) return fail(res, 400, 'Please answer the current task before moving on.');
    const clock = startOf(JSON.parse(att.setup_json)) + def.tasks[att.next_task].at;
    db.prepare('UPDATE ditl_attempts SET next_task = next_task + 1, clock_minutes = ? WHERE id = ?').run(clock, att.id);
    res.json(stateOf(reload(att.id)));
  });

  app.post('/api/ditl/:slug/answer', requireAuth, (req, res) => {
    const att = currentAttempt(req, res); if (!att) return;
    const task = DITL[att.career_slug].tasks[req.body.task_index];
    const ti = req.body.task_index;
    if (!Number.isInteger(ti) || ti < 0 || ti >= att.next_task) return fail(res, 400, 'That task is not available yet.');
    const ci = req.body.choice_index;
    if (!Number.isInteger(ci) || !task.choices[ci]) return fail(res, 400, 'Please choose one of the options.');
    if (answeredTask(att.id, ti)) return fail(res, 400, 'You have already answered this task.');
    db.prepare('INSERT INTO ditl_responses (attempt_id, task_index, choice_index, is_reasoned) VALUES (?,?,?,?)').run(att.id, ti, ci, task.choices[ci].ok ? 1 : 0);
    res.json(stateOf(reload(att.id)));
  });

  app.put('/api/ditl/:slug/reflection', requireAuth, (req, res) => {
    const att = currentAttempt(req, res); if (!att) return;
    const text = clean(req.body.text, 1500);
    if (!text) return fail(res, 400, 'Please write a short reflection first.');
    db.prepare('INSERT INTO ditl_reflections (attempt_id, text) VALUES (?,?) ON CONFLICT(attempt_id) DO UPDATE SET text=excluded.text').run(att.id, text);
    res.json({ ok: true });
  });

  app.post('/api/ditl/:slug/upload', requireAuth, express.raw({ type: Object.keys(IMG), limit: '5mb' }), (req, res) => {
    const att = currentAttempt(req, res); if (!att) return;
    if (!DITL[att.career_slug].upload) return fail(res, 400, 'Uploads are only available for Painting and Sketching.');
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || !buf.length) return fail(res, 400, 'Please choose a PNG, JPG or WEBP image.');
    const real = sniff(buf);
    const declared = (req.headers['content-type'] || '').split(';')[0].trim();
    if (!real || real !== declared) return fail(res, 400, 'The file does not look like a PNG, JPG or WEBP image.');
    removeUploads(att.id);
    const id = crypto.randomBytes(16).toString('hex');
    const file = `${id}.${IMG[real]}`;
    fs.writeFileSync(path.join(uploadDir, file), buf, { mode: 0o600 });
    db.prepare('INSERT INTO uploads (id, user_id, attempt_id, career_slug, file_path, mime_type) VALUES (?,?,?,?,?,?)').run(id, req.user.id, att.id, att.career_slug, file, real);
    res.status(201).json({ id, url: `/api/uploads/${id}` });
  });

  function removeUploads(attId) {
    for (const o of db.prepare('SELECT file_path FROM uploads WHERE attempt_id=?').all(attId)) {
      try { fs.unlinkSync(path.join(uploadDir, o.file_path)); } catch { /* already gone */ }
    }
    db.prepare('DELETE FROM uploads WHERE attempt_id=?').run(attId);
  }

  app.delete('/api/ditl/:slug/upload', requireAuth, (req, res) => {
    const att = currentAttempt(req, res); if (!att) return;
    removeUploads(att.id);
    res.json({ ok: true });
  });

  app.get('/api/uploads/:id', requireAuth, (req, res) => {
    const u = db.prepare('SELECT * FROM uploads WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
    if (!u) return fail(res, 404, 'File not found.');
    res.setHeader('Cache-Control', 'private, no-store');
    res.type(u.mime_type).sendFile(path.join(uploadDir, u.file_path));
  });

  app.post('/api/ditl/:slug/review', requireAuth, (req, res) => {
    const att = currentAttempt(req, res); if (!att) return;
    const total = DITL[att.career_slug].tasks.length;
    if (att.next_task < total || countAnswered(att.id) < total) return fail(res, 400, 'Please finish all tasks before the review.');
    const b = req.body || {};
    if (!ENJOY[b.enjoyment]) return fail(res, 400, 'Please choose how you felt about the experience.');
    if (!FUTURE[b.future_interest]) return fail(res, 400, 'Please answer whether you would like to explore this career further.');
    db.transaction(() => {
      db.prepare('INSERT INTO ditl_reviews (attempt_id, user_id, enjoyment, favorite, difficult, future_interest, comment) VALUES (?,?,?,?,?,?,?)')
        .run(att.id, req.user.id, b.enjoyment, clean(b.favorite, 120), clean(b.difficult, 120), b.future_interest, clean(b.comment, 500));
      db.prepare("UPDATE ditl_attempts SET status='completed', completed_at=datetime('now') WHERE id=?").run(att.id);
    })();
    res.json({ ok: true, summary: reviewSummary(att.career_slug, b.enjoyment, b.future_interest) });
  });

  // ---------- Reports ----------
  function careerStatuses(uid) {
    return CAREERS.map(c => {
      const sim = db.prepare("SELECT ca.status FROM career_attempts ca JOIN career_categories cc ON cc.id = ca.career_id WHERE ca.user_id=? AND cc.slug=? ORDER BY (ca.status='completed') DESC, ca.id DESC LIMIT 1").get(uid, c.slug);
      const day = db.prepare("SELECT a.id, a.status, r.enjoyment, r.favorite, r.difficult, r.future_interest FROM ditl_attempts a LEFT JOIN ditl_reviews r ON r.attempt_id = a.id WHERE a.user_id=? AND a.career_slug=? ORDER BY (a.status='completed') DESC, a.id DESC LIMIT 1").get(uid, c.slug);
      return {
        slug: c.slug, name: c.name,
        sim: sim ? sim.status : 'not_started',
        day: day ? day.status : 'not_started',
        review: day && day.enjoyment ? day : null,
      };
    });
  }
  function skillEvidence(uid, slug) {
    const rows = db.prepare("SELECT r.task_index, r.is_reasoned FROM ditl_responses r JOIN ditl_attempts a ON a.id = r.attempt_id WHERE a.user_id=? AND a.career_slug=? AND a.status='completed'").all(uid, slug);
    const tasks = DITL[slug].tasks;
    const demonstrated = new Set(rows.filter(r => r.is_reasoned).map(r => tasks[r.task_index].skill));
    const potential = [...new Set(tasks.map(t => t.skill))].filter(s => !demonstrated.has(s));
    return { demonstrated: [...demonstrated], potential };
  }
  function openAnswers(uid, slug) {
    const sims = db.prepare("SELECT cq.question_text AS q, cr.text_answer AS a FROM career_responses cr JOIN career_questions cq ON cq.id = cr.question_id JOIN career_attempts ca ON ca.id = cr.attempt_id JOIN career_categories cc ON cc.id = ca.career_id WHERE ca.user_id=? AND cc.slug=? AND cr.text_answer IS NOT NULL").all(uid, slug)
      .map(x => ({ source: 'Career questionnaire', question: x.q, answer: x.a, words: x.a.trim().split(/\s+/).length }));
    const refl = db.prepare('SELECT r.text FROM ditl_reflections r JOIN ditl_attempts a ON a.id = r.attempt_id WHERE a.user_id=? AND a.career_slug=?').all(uid, slug)
      .map(x => ({ source: 'Day reflection', question: 'Your reflection', answer: x.text, words: x.text.trim().split(/\s+/).length }));
    return [...sims, ...refl];
  }

  function buildReport(uid) {
    const user = db.prepare('SELECT full_name FROM users WHERE id=?').get(uid);
    const personality = personalityResult(uid);
    const progress = careerStatuses(uid);
    const explored = progress.filter(p => p.sim !== 'not_started' || p.day !== 'not_started');
    const exploredSet = new Set(explored.map(p => p.slug));
    const careers = explored.map(p => {
      const ev = skillEvidence(uid, p.slug);
      const rv = p.review;
      return {
        slug: p.slug, name: p.name, simulation: p.sim, day: p.day,
        enjoyment: rv ? ENJOY[rv.enjoyment] : null,
        favorite: rv && rv.favorite ? rv.favorite : null,
        difficult: rv && rv.difficult ? rv.difficult : null,
        interest: rv ? FUTURE[rv.future_interest] : null,
        demonstrated: ev.demonstrated, to_explore: ev.potential,
        open_responses: openAnswers(uid, p.slug),
      };
    });
    const demo = [...new Set(careers.flatMap(c => c.demonstrated))];
    const potential = [...new Set(careers.flatMap(c => c.to_explore))].filter(s => !demo.includes(s));
    const suggestions = [];
    for (const s of (personality ? personality.suggested : [])) {
      if (!exploredSet.has(s.slug)) suggestions.push({ name: s.name, reason: `${s.reason}, based on your Discover Yourself responses.` });
    }
    return {
      generated_at: new Date().toISOString(),
      overview: {
        name: user.full_name, date: new Date().toISOString().slice(0, 10),
        completed_simulations: careers.filter(c => c.simulation === 'completed').length + careers.filter(c => c.day === 'completed').length,
        careers_explored: careers.length,
      },
      personality: personality ? { summary: personality.summary, activities: personality.activities } : null,
      careers,
      skills: { demonstrated: demo, to_explore: potential },
      ai_feedback: { configured: false, message: 'AI feedback is not configured on this installation. Your saved written responses are shown with a basic word count instead.' },
      suggestions,
      next_steps: [
        'Try another career simulation you have not explored yet.',
        'Experience a Day in the Life for a career you are curious about.',
        'Compare two careers using the enjoyment and interest from your reviews.',
        'Explore university options related to your interests, and confirm details on official websites.',
      ],
      disclaimer: 'This report is intended for career exploration and self-reflection. It is not a psychological assessment, a guarantee of career success, or a final decision about your future.',
      progress: progress.map(p => ({ slug: p.slug, name: p.name, sim: p.sim, day: p.day })),
    };
  }

  app.get('/api/report', requireAuth, (req, res) => res.json(buildReport(req.user.id)));
  app.post('/api/report/save', requireAuth, (req, res) => {
    const id = db.prepare('INSERT INTO reports (user_id, data_json) VALUES (?,?)').run(req.user.id, JSON.stringify(buildReport(req.user.id))).lastInsertRowid;
    res.status(201).json({ id: Number(id), message: 'Report saved to your dashboard.' });
  });
  app.get('/api/reports', requireAuth, (req, res) => {
    const rows = db.prepare('SELECT id, created_at FROM reports WHERE user_id=? ORDER BY id DESC LIMIT 20').all(req.user.id);
    res.json({ reports: rows });
  });

  // ---------- Universities and preferences ----------
  app.get('/api/institutions', (req, res) => {
    const career = clean(req.query.career, 60);
    if (career && !CAREERS.some(c => c.slug === career)) return fail(res, 404, 'Career not found.');
    const all = db.prepare('SELECT * FROM institutions ORDER BY id').all().map(i => ({
      id: i.id, name: i.name, country: i.country, region: i.region, website: i.website,
      careers: i.careers.split(','), verified: !!i.verified, verified_on: i.verified_on,
    }));
    const list = career ? all.filter(i => i.careers.includes(career)) : all;
    const pk = list.filter(i => i.region === 'pakistan');
    const intl = list.filter(i => i.region === 'international');
    const notes = [];
    if (pk.length < 5) notes.push(`We currently have ${pk.length} Pakistani option(s) for this selection. We show the best supported matches rather than adding unrelated institutions.`);
    if (intl.length < 5) notes.push(`We currently have ${intl.length} international option(s) for this selection.`);
    notes.push('Program names, fees, admission requirements, deadlines and scholarships have not been verified in this installation. Confirm them on each official website before applying.');
    res.json({ career: career ? nameOf(career) : null, pakistan: pk, international: intl, notes });
  });

  app.get('/api/preferences', requireAuth, (req, res) => {
    const row = db.prepare('SELECT study_level, region, budget, institution_type, field, scholarship FROM user_preferences WHERE user_id=?').get(req.user.id);
    res.json({ preferences: row || {} });
  });
  app.put('/api/preferences', requireAuth, (req, res) => {
    const b = req.body || {};
    const p = {};
    for (const [k, allowed] of Object.entries(PREF)) {
      if (b[k] === undefined || b[k] === '' || b[k] === null) { p[k] = null; continue; }
      if (!allowed.includes(b[k])) return fail(res, 400, `Invalid value for ${k.replace(/_/g, ' ')}.`);
      p[k] = b[k];
    }
    p.field = clean(b.field, 80) || null;
    p.scholarship = b.scholarship ? 1 : 0;
    db.prepare(`INSERT INTO user_preferences (user_id, study_level, region, budget, institution_type, field, scholarship, updated_at)
      VALUES (?,?,?,?,?,?,?,datetime('now'))
      ON CONFLICT(user_id) DO UPDATE SET study_level=excluded.study_level, region=excluded.region, budget=excluded.budget,
        institution_type=excluded.institution_type, field=excluded.field, scholarship=excluded.scholarship, updated_at=excluded.updated_at`)
      .run(req.user.id, p.study_level, p.region, p.budget, p.institution_type, p.field, p.scholarship);
    res.json({ preferences: p });
  });

  // ---------- Explorer avatars and achievements (additive) ----------
  require('./avatars').mount(app, { db, requireAuth, personalityResult, fail });
  require('./achievements').mount(app, { db, requireAuth, personalityResult, fail });
}

module.exports = { setup, mount };
