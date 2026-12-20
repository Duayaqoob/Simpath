'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { boot, completePersonality, answerSim, completeSim, runDay } = require('./helpers');

let t, n = 0;
before(async () => { t = await boot('simpath-ach-'); });
after(() => t.close());

const fresh = async () => { n += 1; return t.register(`ach-${n}@example.com`); };
const status = async cookie => {
  const r = await t.call('GET', '/api/achievements', cookie);
  assert.equal(r.status, 200);
  return Object.fromEntries(r.data.achievements.map(a => [a.id, a]));
};

test('five achievements exist, all locked for a new user, with readable conditions', async () => {
  const c = await fresh();
  const s = await status(c);
  assert.deepEqual(Object.keys(s), ['first-insight', 'career-explorer', 'experience-seeker', 'reflective-thinker', 'multi-path-explorer']);
  for (const a of Object.values(s)) { assert.equal(a.unlocked, false); assert.equal(a.new, false); assert.ok(a.condition.length > 10); }
  assert.deepEqual(s['multi-path-explorer'].progress, { current: 0, target: 3 });
});

test('First Insight unlocks only after personality exploration is completed', async () => {
  const c = await fresh();
  await t.call('POST', '/api/personality/start', c);
  const q = (await t.call('GET', '/api/personality', c)).data.questions;
  await t.call('PUT', `/api/personality/answers/${q[0].id}`, c, { option_index: 1 });
  assert.equal((await status(c))['first-insight'].unlocked, false, 'in progress does not count');
  await completePersonality(t.call, c);
  assert.equal((await status(c))['first-insight'].unlocked, true);
});

test('Career Explorer needs a completed simulation; in-progress does not count', async () => {
  const c = await fresh();
  await answerSim(t.call, c, 'doctor', 5);
  assert.equal((await t.call('POST', '/api/careers/doctor/complete', c)).status, 400);
  let s = await status(c);
  assert.equal(s['career-explorer'].unlocked, false);
  assert.equal(s['multi-path-explorer'].progress.current, 0);
  await completeSim(t.call, c, 'doctor');
  s = await status(c);
  assert.equal(s['career-explorer'].unlocked, true);
  assert.equal(s['experience-seeker'].unlocked, false);
});

test('Experience Seeker needs a completed Day in the Life; an unfinished day does not count', async () => {
  const c = await fresh();
  await runDay(t.call, c, 'doctor', { finish: false });
  let s = await status(c);
  assert.equal(s['experience-seeker'].unlocked, false);
  assert.equal(s['career-explorer'].unlocked, false);
  await t.call('POST', '/api/ditl/doctor/advance', c, {});
  await t.call('POST', '/api/ditl/doctor/answer', c, { task_index: 0, choice_index: 0 });
  await t.call('POST', '/api/ditl/doctor/advance', c, {});
  await t.call('POST', '/api/ditl/doctor/answer', c, { task_index: 1, choice_index: 0 });
  await t.call('POST', '/api/ditl/doctor/advance', c, {});
  await t.call('POST', '/api/ditl/doctor/answer', c, { task_index: 2, choice_index: 0 });
  await t.call('POST', '/api/ditl/doctor/review', c, { enjoyment: 'some', future_interest: 'maybe' });
  s = await status(c);
  assert.equal(s['experience-seeker'].unlocked, true);
  assert.equal(s['career-explorer'].unlocked, false, 'a day does not unlock the simulation badge');
});

test('Reflective Thinker needs a non-empty saved reflection', async () => {
  const c = await fresh();
  await t.call('POST', '/api/ditl/doctor/start', c, {});
  const empty = await t.call('PUT', '/api/ditl/doctor/reflection', c, { text: '   ' });
  assert.equal(empty.status, 400);
  assert.equal((await status(c))['reflective-thinker'].unlocked, false);
  // a whitespace-only row written directly must not count either
  t.db.prepare("INSERT OR REPLACE INTO ditl_reflections (attempt_id, text) SELECT id, '  ' || char(10) || ' ' FROM ditl_attempts WHERE user_id = (SELECT id FROM users WHERE email = ?)").run(`ach-${n}@example.com`);
  assert.equal((await status(c))['reflective-thinker'].unlocked, false);
  assert.equal((await t.call('PUT', '/api/ditl/doctor/reflection', c, { text: 'I liked talking with patients.' })).status, 200);
  assert.equal((await status(c))['reflective-thinker'].unlocked, true);
});

test('Multi-Path Explorer needs three distinct completed pathways', async () => {
  const c = await fresh();
  await completeSim(t.call, c, 'doctor');
  await runDay(t.call, c, 'doctor');
  let s = await status(c);
  assert.equal(s['multi-path-explorer'].unlocked, false, 'simulation + day of one career is one pathway');
  assert.deepEqual(s['multi-path-explorer'].progress, { current: 1, target: 3 });
  await completeSim(t.call, c, 'doctor'); // duplicate attempt for the same career
  await completeSim(t.call, c, 'doctor');
  s = await status(c);
  assert.equal(s['multi-path-explorer'].unlocked, false, 'duplicate attempts are not distinct careers');
  assert.equal(s['multi-path-explorer'].progress.current, 1);
  await completeSim(t.call, c, 'lawyer');
  s = await status(c);
  assert.equal(s['multi-path-explorer'].unlocked, false);
  assert.equal(s['multi-path-explorer'].progress.current, 2);
  await answerSim(t.call, c, 'teacher', 4); // in progress only
  assert.equal((await status(c))['multi-path-explorer'].unlocked, false, 'in-progress activity is not a pathway');
  // A completed Day in the Life for a different career also counts as a pathway.
  await runDay(t.call, c, 'ethical-hacking');
  s = await status(c);
  assert.equal(s['multi-path-explorer'].unlocked, true);
});

test('achievements are private to each user', async () => {
  const a = await fresh();
  const b = await fresh();
  await completePersonality(t.call, a);
  assert.equal((await status(a))['first-insight'].unlocked, true);
  assert.equal((await status(b))['first-insight'].unlocked, false);
});

test('new badges are flagged once, and only genuinely unlocked badges can be marked seen', async () => {
  const c = await fresh();
  await completePersonality(t.call, c);
  let s = await status(c);
  assert.equal(s['first-insight'].new, true);
  const bad = await t.call('POST', '/api/achievements/seen', c, { ids: ['career-explorer', 'nonsense'] });
  assert.equal(bad.status, 200);
  s = await status(c);
  assert.equal(s['career-explorer'].unlocked, false);
  assert.equal(s['first-insight'].new, true, 'locked or unknown ids do not affect other badges');
  assert.equal((await t.call('POST', '/api/achievements/seen', c, { ids: ['first-insight'] })).status, 200);
  s = await status(c);
  assert.equal(s['first-insight'].new, false);
  assert.equal(s['first-insight'].unlocked, true);
  assert.equal((await t.call('POST', '/api/achievements/seen', c, {})).status, 400);
});

test('next activity reflects real progress only', async () => {
  const c = await fresh();
  let r = await t.call('GET', '/api/next-activity', c);
  assert.equal(r.data.next.type, 'discover');
  await completePersonality(t.call, c, () => 0); // analytical
  r = await t.call('GET', '/api/next-activity', c);
  assert.equal(r.data.next.type, 'suggested-career');
  assert.match(r.data.next.href, /^#\/careers\//);
  await answerSim(t.call, c, 'lawyer', 2);
  r = await t.call('GET', '/api/next-activity', c);
  assert.equal(r.data.next.type, 'continue-simulation');
  assert.equal(r.data.next.href, '#/sim/lawyer');
  await completeSim(t.call, c, 'lawyer');
  await runDay(t.call, c, 'doctor', { finish: false });
  r = await t.call('GET', '/api/next-activity', c);
  assert.equal(r.data.next.type, 'continue-day');
  assert.equal(r.data.next.href, '#/day/doctor');
});
