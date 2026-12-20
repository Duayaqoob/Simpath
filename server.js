'use strict';
require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const { openDb } = require('./db');
const { DIMENSIONS, DIMENSION_LABELS, DIM_TEXT, DIM_ACTIVITIES, DIM_CAREERS } = require('./data/personality');

const COOKIE = 'simpath_sid';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GROUP_DESCRIPTIONS = {
  doctor: 'Care for patients and make sensible medical decisions with a healthcare team.',
  engineer: 'Build digital products, or plan safe buildings, roads and bridges.',
  entrepreneur: 'Turn an idea into a business by understanding customers and managing money.',
  lawyer: 'Understand legal problems, weigh evidence and communicate clearly.',
  teacher: 'Explain ideas clearly and help every learner succeed.',
  gaming: 'Create, design and test games from first idea to player feedback.',
  'ethical-hacking': 'Protect systems and people by finding weaknesses legally and teaching safer habits.',
  'painting-sketching': 'Express ideas through colour and observe the world through drawing.',
};

const h = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const fail = (res, status, error) => res.status(status).json({ error });
const sha256 = t => crypto.createHash('sha256').update(t).digest('hex');
const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
function readCookie(header, name) {
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

function createApp({ db, sessionDays = 7, production = false, uploadDir = path.join(__dirname, 'storage', 'uploads') }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: { ...helmet.contentSecurityPolicy.getDefaultDirectives(), 'img-src': ["'self'", 'data:', 'blob:'], 'upgrade-insecure-requests': null },
    },
  }));
  app.use(express.json({ limit: '50kb' }));
  app.use(express.static(path.join(__dirname, 'public')));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false,
    message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
  });
  const cookieFor = (value, maxAge) => `${COOKIE}=${value}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${production ? '; Secure' : ''}`;

  function userFromRequest(req) {
    const token = readCookie(req.headers.cookie, COOKIE);
    if (!token) return null;
    const row = db.prepare('SELECT u.id, u.full_name, u.email, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?').get(sha256(token));
    if (!row) return null;
    if (row.expires_at < Date.now()) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
      return null;
    }
    return { id: row.id, full_name: row.full_name, email: row.email };
  }
  const requireAuth = (req, res, next) => {
    const user = userFromRequest(req);
    if (!user) return fail(res, 401, 'Please log in to continue.');
    req.user = user;
    next();
  };
  function startSession(res, userId) {
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(sha256(token), userId, Date.now() + sessionDays * 86400000);
    res.setHeader('Set-Cookie', cookieFor(token, sessionDays * 86400));
  }

  // ---------- Authentication ----------
  app.get('/api/auth/me', (req, res) => res.json({ user: userFromRequest(req) }));

  app.post('/api/auth/register', authLimiter, h(async (req, res) => {
    const full_name = clean(req.body.full_name, 100);
    const email = clean(req.body.email, 160).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!full_name) return fail(res, 400, 'Please enter your full name.');
    if (!EMAIL_RE.test(email)) return fail(res, 400, 'Please enter a valid email address.');
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return fail(res, 400, 'Password must be at least 8 characters and include a letter and a number.');
    }
    if (password !== req.body.confirm_password) return fail(res, 400, 'Passwords do not match.');
    if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
      return fail(res, 409, 'An account with this email already exists. Please log in instead.');
    }
    const hash = await bcrypt.hash(password, 12);
    const info = db.prepare('INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)').run(full_name, email, hash);
    startSession(res, info.lastInsertRowid);
    res.status(201).json({ user: { id: Number(info.lastInsertRowid), full_name, email }, message: 'Account created successfully.' });
  }));

  app.post('/api/auth/login', authLimiter, h(async (req, res) => {
    const email = clean(req.body.email, 160).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = email ? db.prepare('SELECT * FROM users WHERE email = ?').get(email) : null;
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) return fail(res, 401, 'Invalid email or password.');
    startSession(res, user.id);
    res.json({ user: { id: user.id, full_name: user.full_name, email: user.email } });
  }));

  app.post('/api/auth/logout', (req, res) => {
    const token = readCookie(req.headers.cookie, COOKIE);
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
    res.setHeader('Set-Cookie', cookieFor('', 0));
    res.json({ ok: true });
  });

  // ---------- Discover Yourself (personality) ----------
  function personalityQuestions() {
    const rows = db.prepare('SELECT id, title, question_text FROM personality_questions WHERE active = 1 ORDER BY display_order').all();
    const opts = db.prepare('SELECT question_id, option_index, option_text FROM personality_options ORDER BY question_id, option_index').all();
    return rows.map(r => ({
      id: r.id, type: 'mcq', title: r.title, text: r.question_text,
      options: opts.filter(o => o.question_id === r.id).map(o => ({ index: o.option_index, text: o.option_text })),
    }));
  }
  function personalityResult(userId) {
    const att = db.prepare("SELECT id, completed_at FROM personality_attempts WHERE user_id = ? AND status = 'completed' ORDER BY id DESC LIMIT 1").get(userId);
    if (!att) return null;
    const rows = db.prepare('SELECT option_index FROM personality_responses WHERE attempt_id = ?').all(att.id);
    const counts = Object.fromEntries(DIMENSIONS.map(d => [d, 0]));
    rows.forEach(r => { counts[DIMENSIONS[r.option_index]] += 1; });
    const ranked = DIMENSIONS.map(key => ({ key, label: DIMENSION_LABELS[key], count: counts[key] })).sort((a, b) => b.count - a.count);
    const top = ranked.filter(r => r.count > 0).slice(0, 2);
    const summary = top.length
      ? `Your responses suggest that ${top.map(t => DIM_TEXT[t.key]).join(', and ')}.`
      : 'Your responses did not point strongly in one direction, which is common. You can explore any career regardless of your results.';
    const seen = new Set();
    const suggested = [];
    for (const t of top) {
      for (const slug of DIM_CAREERS[t.key]) {
        if (seen.has(slug)) continue;
        seen.add(slug);
        const c = db.prepare('SELECT name FROM career_categories WHERE slug = ?').get(slug);
        if (c) suggested.push({ slug, name: c.name, reason: `Connects with your ${t.label.toLowerCase()} tendencies` });
      }
    }
    return {
      completedAt: att.completed_at, answered: rows.length, summary, counts: ranked,
      activities: [...new Set(top.flatMap(t => DIM_ACTIVITIES[t.key]))], suggested: suggested.slice(0, 4),
    };
  }
  function personalityState(userId) {
    const attempt = db.prepare("SELECT id, status FROM personality_attempts WHERE user_id = ? AND status = 'in_progress' ORDER BY id DESC LIMIT 1").get(userId) || null;
    const answers = {};
    if (attempt) {
      for (const r of db.prepare('SELECT question_id, option_index FROM personality_responses WHERE attempt_id = ?').all(attempt.id)) {
        answers[r.question_id] = { option_index: r.option_index };
      }
    }
    return { questions: personalityQuestions(), attempt, answers, result: personalityResult(userId) };
  }
  function ensurePersonalityAttempt(userId) {
    const existing = db.prepare("SELECT id FROM personality_attempts WHERE user_id = ? AND status = 'in_progress' ORDER BY id DESC LIMIT 1").get(userId);
    if (existing) return existing.id;
    return db.prepare("INSERT INTO personality_attempts (user_id, status) VALUES (?, 'in_progress')").run(userId).lastInsertRowid;
  }

  app.get('/api/personality/preview', (req, res) => {
    const q = personalityQuestions()[0];
    res.json({ question: { text: q.text, options: q.options.map(o => o.text) } });
  });
  app.get('/api/personality', requireAuth, (req, res) => res.json(personalityState(req.user.id)));
  app.post('/api/personality/start', requireAuth, (req, res) => {
    ensurePersonalityAttempt(req.user.id);
    res.json(personalityState(req.user.id));
  });
  app.put('/api/personality/answers/:qid', requireAuth, (req, res) => {
    const att = db.prepare("SELECT id FROM personality_attempts WHERE user_id = ? AND status = 'in_progress' ORDER BY id DESC LIMIT 1").get(req.user.id);
    if (!att) return fail(res, 400, 'Please start Discover Yourself first.');
    const qid = Number(req.params.qid);
    const oi = req.body.option_index;
    const valid = Number.isInteger(oi) && db.prepare('SELECT 1 FROM personality_options WHERE question_id = ? AND option_index = ?').get(qid, oi);
    if (!valid) return fail(res, 400, 'Please choose one of the options.');
    db.prepare(`INSERT INTO personality_responses (attempt_id, question_id, option_index, updated_at) VALUES (?, ?, ?, datetime('now'))
      ON CONFLICT(attempt_id, question_id) DO UPDATE SET option_index = excluded.option_index, updated_at = excluded.updated_at`).run(att.id, qid, oi);
    res.json({ ok: true });
  });
  app.post('/api/personality/submit', requireAuth, (req, res) => {
    const att = db.prepare("SELECT id FROM personality_attempts WHERE user_id = ? AND status = 'in_progress' ORDER BY id DESC LIMIT 1").get(req.user.id);
    if (!att) return fail(res, 400, 'Please start Discover Yourself first.');
    const total = personalityQuestions().length;
    const answered = db.prepare('SELECT COUNT(*) AS n FROM personality_responses WHERE attempt_id = ?').get(att.id).n;
    if (answered < total) {
      return fail(res, 400, `You have answered ${answered} of ${total} questions. Please answer the remaining questions before submitting.`);
    }
    db.prepare("UPDATE personality_attempts SET status = 'completed', completed_at = datetime('now') WHERE id = ?").run(att.id);
    res.json({ result: personalityResult(req.user.id) });
  });

  // ---------- Career simulations ----------
  const loadCareer = slug => db.prepare('SELECT * FROM career_categories WHERE slug = ?').get(slug);
  function careerQuestions(careerId) {
    const rows = db.prepare('SELECT id, question_type, question_text, placeholder FROM career_questions WHERE career_id = ? ORDER BY display_order').all(careerId);
    const opts = db.prepare('SELECT o.question_id, o.option_index, o.option_text FROM career_options o JOIN career_questions q ON q.id = o.question_id WHERE q.career_id = ? ORDER BY o.option_index').all(careerId);
    return rows.map(r => ({
      id: r.id, type: r.question_type, text: r.question_text, placeholder: r.placeholder,
      options: opts.filter(o => o.question_id === r.id).map(o => ({ index: o.option_index, text: o.option_text })),
    }));
  }
  function careerAnswers(attemptId) {
    const answers = {};
    for (const r of db.prepare('SELECT question_id, option_index, text_answer FROM career_responses WHERE attempt_id = ?').all(attemptId)) {
      answers[r.question_id] = r.option_index !== null ? { option_index: r.option_index } : { text: r.text_answer };
    }
    return answers;
  }
  const careerPayload = (career, attempt) => ({
    career: { slug: career.slug, name: career.name, groupName: career.group_name },
    attempt: attempt ? { id: attempt.id, status: attempt.status } : null,
    questions: careerQuestions(career.id),
    answers: attempt ? careerAnswers(attempt.id) : {},
  });
  const latestCareerAttempt = (userId, careerId, status) => db.prepare(
    `SELECT * FROM career_attempts WHERE user_id = ? AND career_id = ? ${status ? 'AND status = ?' : ''} ORDER BY id DESC LIMIT 1`
  ).get(...(status ? [userId, careerId, status] : [userId, careerId]));

  app.get('/api/careers', (req, res) => {
    const rows = db.prepare('SELECT slug, name, group_slug, group_name FROM career_categories ORDER BY display_order').all();
    const groups = [];
    for (const r of rows) {
      let g = groups.find(x => x.slug === r.group_slug);
      if (!g) {
        g = { slug: r.group_slug, name: r.group_name, description: GROUP_DESCRIPTIONS[r.group_slug] || '', simulations: [] };
        groups.push(g);
      }
      g.simulations.push({ slug: r.slug, name: r.name });
    }
    res.json({ groups });
  });
  app.get('/api/careers/:slug', h((req, res) => {
    const career = loadCareer(req.params.slug);
    if (!career) return fail(res, 404, 'Simulation not found.');
    const qs = careerQuestions(career.id);
    res.json({
      slug: career.slug, name: career.name, groupName: career.group_name, description: career.description,
      involves: JSON.parse(career.involves), skills: JSON.parse(career.skills),
      mcqCount: qs.filter(q => q.type === 'mcq').length, openCount: qs.filter(q => q.type === 'open').length,
    });
  }));
  app.post('/api/careers/:slug/start', requireAuth, (req, res) => {
    const career = loadCareer(req.params.slug);
    if (!career) return fail(res, 404, 'Simulation not found.');
    let att = latestCareerAttempt(req.user.id, career.id, 'in_progress');
    if (!att) {
      const id = db.prepare("INSERT INTO career_attempts (user_id, career_id, status) VALUES (?, ?, 'in_progress')").run(req.user.id, career.id).lastInsertRowid;
      att = db.prepare('SELECT * FROM career_attempts WHERE id = ?').get(id);
    }
    res.json(careerPayload(career, att));
  });
  app.get('/api/careers/:slug/progress', requireAuth, (req, res) => {
    const career = loadCareer(req.params.slug);
    if (!career) return fail(res, 404, 'Simulation not found.');
    res.json(careerPayload(career, latestCareerAttempt(req.user.id, career.id, null)));
  });
  app.put('/api/careers/:slug/answers/:qid', requireAuth, (req, res) => {
    const career = loadCareer(req.params.slug);
    if (!career) return fail(res, 404, 'Simulation not found.');
    const att = latestCareerAttempt(req.user.id, career.id, 'in_progress');
    if (!att) return fail(res, 400, 'Please start this simulation first.');
    const q = db.prepare('SELECT * FROM career_questions WHERE id = ? AND career_id = ?').get(Number(req.params.qid), career.id);
    if (!q) return fail(res, 404, 'Question not found.');
    if (q.question_type === 'mcq') {
      const oi = req.body.option_index;
      const valid = Number.isInteger(oi) && db.prepare('SELECT 1 FROM career_options WHERE question_id = ? AND option_index = ?').get(q.id, oi);
      if (!valid) return fail(res, 400, 'Please choose one of the options.');
      db.prepare(`INSERT INTO career_responses (attempt_id, question_id, option_index, text_answer, updated_at) VALUES (?, ?, ?, NULL, datetime('now'))
        ON CONFLICT(attempt_id, question_id) DO UPDATE SET option_index = excluded.option_index, text_answer = NULL, updated_at = excluded.updated_at`).run(att.id, q.id, oi);
    } else {
      const text = clean(req.body.text, 2000);
      if (!text) return fail(res, 400, 'Please write an answer before saving.');
      db.prepare(`INSERT INTO career_responses (attempt_id, question_id, option_index, text_answer, updated_at) VALUES (?, ?, NULL, ?, datetime('now'))
        ON CONFLICT(attempt_id, question_id) DO UPDATE SET option_index = NULL, text_answer = excluded.text_answer, updated_at = excluded.updated_at`).run(att.id, q.id, text);
    }
    res.json({ ok: true });
  });
  app.post('/api/careers/:slug/complete', requireAuth, (req, res) => {
    const career = loadCareer(req.params.slug);
    if (!career) return fail(res, 404, 'Simulation not found.');
    const att = latestCareerAttempt(req.user.id, career.id, 'in_progress');
    if (!att) return fail(res, 400, 'Please start this simulation first.');
    const qs = careerQuestions(career.id);
    const answered = new Set(db.prepare('SELECT question_id, option_index, text_answer FROM career_responses WHERE attempt_id = ?').all(att.id)
      .filter(r => r.option_index !== null || (r.text_answer && r.text_answer.trim()))
      .map(r => r.question_id));
    const missing = qs.map((q, i) => (answered.has(q.id) ? null : i + 1)).filter(Boolean);
    if (missing.length) return fail(res, 400, `Please answer the remaining questions before submitting: ${missing.join(', ')}.`);
    db.prepare("UPDATE career_attempts SET status = 'completed', completed_at = datetime('now') WHERE id = ?").run(att.id);
    res.json({ ok: true, message: 'You have completed this simulation.' });
  });

  require('./lib/extra').mount(app, { db, requireAuth, personalityResult, uploadDir, fail });
  require('./lib/ai').mount(app, { db, requireAuth });

  // ---------- Errors ----------
  app.use('/api', (req, res) => fail(res, 404, 'Not found.'));
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return fail(res, 400, 'Invalid request.');
    if (err.type === 'entity.too.large') return fail(res, 413, 'Request is too large.');
    console.error(err);
    if (res.headersSent) return next(err);
    res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  });

  return app;
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const dbPath = process.env.DB_PATH || path.join(__dirname, 'storage', 'simpath.db');
  const db = openDb(dbPath);
  const app = createApp({ db, sessionDays: Number(process.env.SESSION_DAYS) || 7, production: process.env.NODE_ENV === 'production' });
  app.listen(PORT, () => console.log(`SimPath running at http://localhost:${PORT}`));
}

module.exports = { createApp };
