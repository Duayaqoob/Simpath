'use strict';
// Lightweight achievements and the dashboard "next activity". Everything is calculated from existing records.
// No coins, shop, XP or leaderboards. No AI is involved.
const { CAREERS } = require('../data/careers');

const SLUGS = new Set(CAREERS.map(c => c.slug));
const nameOf = slug => (CAREERS.find(c => c.slug === slug) || { name: slug }).name;

const CATALOG = [
  { id: 'first-insight', title: 'First Insight', condition: 'Complete Discover Yourself.' },
  { id: 'career-explorer', title: 'Career Explorer', condition: 'Complete at least one career simulation.' },
  { id: 'experience-seeker', title: 'Experience Seeker', condition: 'Complete at least one Day in the Life.' },
  { id: 'reflective-thinker', title: 'Reflective Thinker', condition: 'Save at least one Day in the Life reflection.' },
  { id: 'multi-path-explorer', title: 'Multi-Path Explorer', condition: 'Complete three different career pathways (a simulation or a Day in the Life for each).' },
];
const MULTI_TARGET = 3;

// Raw facts, all scoped to one user and counting completed activities only.
function facts(db, uid) {
  const personality = !!db.prepare("SELECT 1 FROM personality_attempts WHERE user_id = ? AND status = 'completed' LIMIT 1").get(uid);
  const simSlugs = db.prepare("SELECT DISTINCT cc.slug FROM career_attempts ca JOIN career_categories cc ON cc.id = ca.career_id WHERE ca.user_id = ? AND ca.status = 'completed'").all(uid).map(r => r.slug);
  const daySlugs = db.prepare("SELECT DISTINCT career_slug AS slug FROM ditl_attempts WHERE user_id = ? AND status = 'completed'").all(uid).map(r => r.slug);
  const reflection = !!db.prepare("SELECT 1 FROM ditl_reflections r JOIN ditl_attempts a ON a.id = r.attempt_id WHERE a.user_id = ? AND LENGTH(TRIM(r.text, ' ' || char(9) || char(10) || char(13))) > 0 LIMIT 1").get(uid);
  const pathways = [...new Set([...simSlugs, ...daySlugs])].filter(s => SLUGS.has(s));
  return { personality, simSlugs, daySlugs, reflection, pathways };
}

function evaluate(f) {
  return {
    'first-insight': f.personality,
    'career-explorer': f.simSlugs.length > 0,
    'experience-seeker': f.daySlugs.length > 0,
    'reflective-thinker': f.reflection,
    'multi-path-explorer': f.pathways.length >= MULTI_TARGET,
  };
}

function achievementsFor(db, uid) {
  const f = facts(db, uid);
  const status = evaluate(f);
  const seen = new Set(db.prepare('SELECT achievement_id FROM user_achievements_seen WHERE user_id = ?').all(uid).map(r => r.achievement_id));
  const list = CATALOG.map(a => {
    const unlocked = status[a.id];
    const item = { ...a, unlocked, new: unlocked && !seen.has(a.id) };
    if (a.id === 'multi-path-explorer') item.progress = { current: Math.min(f.pathways.length, MULTI_TARGET), target: MULTI_TARGET };
    return item;
  });
  return { achievements: list, unlocked_count: list.filter(a => a.unlocked).length, total: list.length };
}

// ---------- Recommended next activity ----------
function nextActivity(db, uid, personality) {
  // 1. A career questionnaire that has saved answers but is not completed.
  const sim = db.prepare(`SELECT cc.slug, cc.name FROM career_attempts ca JOIN career_categories cc ON cc.id = ca.career_id
    WHERE ca.user_id = ? AND ca.status = 'in_progress'
      AND EXISTS (SELECT 1 FROM career_responses r WHERE r.attempt_id = ca.id)
      AND NOT EXISTS (SELECT 1 FROM career_attempts x WHERE x.user_id = ca.user_id AND x.career_id = ca.career_id AND x.status = 'completed')
    ORDER BY ca.id DESC LIMIT 1`).get(uid);
  if (sim) return { type: 'continue-simulation', title: `Continue your ${sim.name} simulation`, text: 'You have saved answers waiting. Pick up where you left off.', cta: 'Continue simulation', href: `#/sim/${sim.slug}` };

  // 2. A Day in the Life that has been started but not finished.
  const day = db.prepare(`SELECT a.career_slug AS slug FROM ditl_attempts a WHERE a.user_id = ? AND a.status = 'in_progress'
      AND NOT EXISTS (SELECT 1 FROM ditl_attempts x WHERE x.user_id = a.user_id AND x.career_slug = a.career_slug AND x.status = 'completed')
    ORDER BY a.id DESC LIMIT 1`).get(uid);
  if (day && SLUGS.has(day.slug)) return { type: 'continue-day', title: `Continue your ${nameOf(day.slug)} Day in the Life`, text: 'Your simulated day is waiting for the next task.', cta: 'Continue my day', href: `#/day/${day.slug}` };

  // 3. Discover Yourself.
  if (!personality) {
    const started = db.prepare("SELECT a.id FROM personality_attempts a WHERE a.user_id = ? AND a.status = 'in_progress' AND EXISTS (SELECT 1 FROM personality_responses r WHERE r.attempt_id = a.id) LIMIT 1").get(uid);
    return {
      type: 'discover', title: started ? 'Finish Discover Yourself' : 'Try Discover Yourself',
      text: started ? 'You have already answered some questions. Finish to see your summary and a theme suggestion.' : 'Fifteen light questions about how you approach situations. It is quick and there are no wrong answers.',
      cta: started ? 'Continue' : 'Start', href: '#/discover',
    };
  }

  const simDone = new Set(db.prepare("SELECT DISTINCT cc.slug FROM career_attempts ca JOIN career_categories cc ON cc.id = ca.career_id WHERE ca.user_id = ? AND ca.status = 'completed'").all(uid).map(r => r.slug));
  const dayDone = new Set(db.prepare("SELECT DISTINCT career_slug AS slug FROM ditl_attempts WHERE user_id = ? AND status = 'completed'").all(uid).map(r => r.slug));

  // 4. A career suggested by the existing Discover Yourself result that has not been explored yet.
  for (const s of (personality.suggested || [])) {
    if (!simDone.has(s.slug) && !dayDone.has(s.slug)) {
      return { type: 'suggested-career', title: `Explore ${s.name}`, text: `${s.reason}. This is only a suggestion. You can explore any career.`, cta: 'Explore this career', href: `#/careers/${s.slug}` };
    }
  }
  // 5. Any career that has not been explored yet.
  const fresh = CAREERS.find(c => !simDone.has(c.slug) && !dayDone.has(c.slug));
  if (fresh) return { type: 'new-career', title: `Explore ${fresh.name}`, text: 'Try a career you have not explored yet.', cta: 'Explore this career', href: `#/careers/${fresh.slug}` };
  // 6. A career with a finished simulation but no Day in the Life yet.
  const noDay = CAREERS.find(c => !dayDone.has(c.slug));
  if (noDay) return { type: 'try-day', title: `Try a Day in the Life: ${noDay.name}`, text: 'You have explored this career already. See what a day could feel like.', cta: 'Start the day', href: `#/day/${noDay.slug}` };
  // 7. Everything has been explored.
  return { type: 'passport', title: 'Visit your Career Passport', text: 'You have explored every career. Review what you have discovered.', cta: 'Open my Passport', href: '#/report' };
}

function mount(app, { db, requireAuth, personalityResult, fail }) {
  app.get('/api/achievements', requireAuth, (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(achievementsFor(db, req.user.id));
  });
  // Marks badges as "seen" so the celebration plays once. Only badges the user has really unlocked can be marked.
  app.post('/api/achievements/seen', requireAuth, (req, res) => {
    const asked = req.body && Array.isArray(req.body.ids) ? req.body.ids.filter(x => typeof x === 'string') : null;
    if (!asked) return fail(res, 400, 'Please send a list of achievement ids.');
    const unlocked = new Set(achievementsFor(db, req.user.id).achievements.filter(a => a.unlocked).map(a => a.id));
    const ins = db.prepare("INSERT OR IGNORE INTO user_achievements_seen (user_id, achievement_id) VALUES (?, ?)");
    db.transaction(() => asked.filter(id => unlocked.has(id)).forEach(id => ins.run(req.user.id, id)))();
    res.json({ ok: true });
  });
  app.get('/api/next-activity', requireAuth, (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({ next: nextActivity(db, req.user.id, personalityResult(req.user.id)) });
  });
}

module.exports = { mount, achievementsFor, nextActivity, facts, CATALOG };
