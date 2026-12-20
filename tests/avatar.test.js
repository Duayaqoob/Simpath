'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { boot, completePersonality } = require('./helpers');
const { openDb } = require('../db');
const { validateName, recommendation } = require('../lib/avatars');

let t, cookieA, cookieB;
const VALID = { avatar_id: 'kai', background_id: 'sky', frame_id: 'clouds', accessory_id: 'glasses', explorer_name: 'Sky Walker' };

before(async () => {
  t = await boot('simpath-av-');
  cookieA = await t.register('av-a@example.com', 'Alice A');
  cookieB = await t.register('av-b@example.com', 'Bob B');
});
after(() => t.close());

test('unauthenticated avatar access returns 401', async () => {
  assert.equal((await t.call('GET', '/api/avatar')).status, 401);
  assert.equal((await t.call('PUT', '/api/avatar', null, VALID)).status, 401);
  assert.equal((await t.call('GET', '/api/achievements')).status, 401);
  assert.equal((await t.call('GET', '/api/next-activity')).status, 401);
});

test('a new user gets a default, unsaved avatar and a neutral recommendation', async () => {
  const r = await t.call('GET', '/api/avatar', cookieA);
  assert.equal(r.status, 200);
  assert.equal(r.data.saved, false);
  assert.equal(r.data.avatar.explorer_name, 'Explorer');
  assert.equal(r.data.options.avatars.length, 4);
  assert.deepEqual(r.data.options.backgrounds.map(b => b.name), ['Lavender', 'Sky Blue', 'Peach', 'Mint']);
  assert.deepEqual(r.data.options.frames.map(f => f.id).filter(x => x !== 'none'), ['stars', 'clouds', 'flowers']);
  assert.equal(r.data.recommendation.available, false);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM user_avatars').get().n, 0, 'reading must not create a row');
});

test('a valid avatar can be saved, retrieved, and changed', async () => {
  let r = await t.call('PUT', '/api/avatar', cookieA, VALID);
  assert.equal(r.status, 200);
  assert.equal(r.data.saved, true);
  assert.ok(r.data.message);
  r = await t.call('GET', '/api/avatar', cookieA);
  assert.equal(r.data.saved, true);
  for (const k of Object.keys(VALID)) assert.equal(r.data.avatar[k], VALID[k]);
  // refresh = another GET with the same session
  r = await t.call('GET', '/api/avatar', cookieA);
  assert.equal(r.data.avatar.explorer_name, 'Sky Walker');
  // change selection
  const changed = { avatar_id: 'hana', background_id: 'peach', frame_id: 'flowers', accessory_id: 'star-clip', explorer_name: 'Hana the Brave' };
  assert.equal((await t.call('PUT', '/api/avatar', cookieA, changed)).status, 200);
  r = await t.call('GET', '/api/avatar', cookieA);
  for (const k of Object.keys(changed)) assert.equal(r.data.avatar[k], changed[k]);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM user_avatars WHERE user_id = (SELECT id FROM users WHERE email = ?)').get('av-a@example.com').n, 1);
});

test('avatar persists after logout and a later login', async () => {
  await t.call('POST', '/api/auth/logout', cookieA);
  assert.equal((await t.call('GET', '/api/avatar', cookieA)).status, 401);
  const again = await t.login('av-a@example.com');
  const r = await t.call('GET', '/api/avatar', again);
  assert.equal(r.data.saved, true);
  assert.equal(r.data.avatar.avatar_id, 'hana');
  assert.equal(r.data.avatar.explorer_name, 'Hana the Brave');
  cookieA = again;
});

test('avatar persists when the database is reopened', () => {
  const other = openDb(t.dbFile);
  const row = other.prepare('SELECT avatar_id, explorer_name FROM user_avatars').get();
  other.close();
  assert.equal(row.avatar_id, 'hana');
});

test('invalid character, background, frame and accessory ids are rejected', async () => {
  for (const bad of [
    { avatar_id: 'nobody' }, { avatar_id: '__proto__' }, { avatar_id: 5 }, { avatar_id: null },
    { background_id: 'neon' }, { background_id: '' },
    { frame_id: 'gold' }, { frame_id: ['stars'] },
    { accessory_id: 'crown' }, { accessory_id: undefined },
  ]) {
    const r = await t.call('PUT', '/api/avatar', cookieB, { ...VALID, ...bad });
    assert.equal(r.status, 400, JSON.stringify(bad));
    assert.ok(typeof r.data.error === 'string' && r.data.error.length > 0);
  }
  assert.equal((await t.call('PUT', '/api/avatar', cookieB, [])).status, 400);
  assert.equal((await t.call('GET', '/api/avatar', cookieB)).data.saved, false, 'rejected requests must not save anything');
});

test('explorer name validation: trim, collapse, length, characters and escaping', async () => {
  assert.deepEqual(validateName('  Sky   Walker  '), { value: 'Sky Walker' });
  assert.ok(validateName('').error);
  assert.ok(validateName('    ').error);
  assert.ok(validateName(undefined).error);
  assert.ok(validateName(42).error);
  assert.ok(validateName('x'.repeat(21)).error);
  assert.equal(validateName('x'.repeat(20)).value.length, 20);
  assert.ok(validateName('<script>alert(1)</script>').error);
  assert.ok(validateName('Bob & Co').error);
  assert.ok(validateName('"quoted"').error);
  assert.ok(validateName('-leading').error);
  assert.equal(validateName("Anne-Marie O'Neil").value, "Anne-Marie O'Neil");
  assert.equal(validateName('Ayşe').value, 'Ayşe');
  for (const bad of ['', '   ', '<img src=x onerror=alert(1)>', 'a'.repeat(21)]) {
    const r = await t.call('PUT', '/api/avatar', cookieB, { ...VALID, explorer_name: bad });
    assert.equal(r.status, 400, bad);
  }
  const ok = await t.call('PUT', '/api/avatar', cookieB, { ...VALID, explorer_name: '   Mira   Jo  ' });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.avatar.explorer_name, 'Mira Jo');
});

test('User A cannot read or modify User B\'s avatar', async () => {
  const b = await t.call('GET', '/api/avatar', cookieB);
  assert.equal(b.data.avatar.explorer_name, 'Mira Jo');
  const a = await t.call('GET', '/api/avatar', cookieA);
  assert.notEqual(a.data.avatar.explorer_name, b.data.avatar.explorer_name);
  const idB = t.db.prepare('SELECT id FROM users WHERE email = ?').get('av-b@example.com').id;
  const idA = t.db.prepare('SELECT id FROM users WHERE email = ?').get('av-a@example.com').id;
  // A tries to smuggle B's id into the body and the query string.
  const attack = await t.call('PUT', `/api/avatar?user_id=${idB}`, cookieA, { ...VALID, user_id: idB, userId: idB, explorer_name: 'Hijacked' });
  assert.equal(attack.status, 200);
  assert.equal(t.db.prepare('SELECT explorer_name FROM user_avatars WHERE user_id = ?').get(idB).explorer_name, 'Mira Jo');
  assert.equal(t.db.prepare('SELECT explorer_name FROM user_avatars WHERE user_id = ?').get(idA).explorer_name, 'Hijacked');
  assert.equal((await t.call('GET', `/api/avatar?user_id=${idB}`, cookieA)).data.avatar.explorer_name, 'Hijacked');
  assert.equal((await t.call('GET', '/api/avatar', cookieB)).data.avatar.explorer_name, 'Mira Jo');
});

test('errors do not expose database internals', async () => {
  const r = await t.call('PUT', '/api/avatar', cookieA, { ...VALID, avatar_id: "x'; DROP TABLE user_avatars;--" });
  assert.equal(r.status, 400);
  assert.ok(!/sqlite|SQL|constraint|stack/i.test(JSON.stringify(r.data)));
  assert.ok(t.db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'user_avatars'").get());
});

test('recommendation follows the existing personality result, and never overwrites a saved avatar', async () => {
  const c = await t.register('av-c@example.com', 'Cara C');
  await completePersonality(t.call, c, () => 0); // every answer = analytical
  let r = await t.call('GET', '/api/avatar', c);
  assert.equal(r.data.recommendation.available, true);
  assert.equal(r.data.recommendation.dimension, 'analytical');
  assert.equal(r.data.recommendation.background_id, 'sky');
  assert.equal(r.data.recommendation.frame_id, 'stars');
  assert.equal(r.data.saved, false);
  assert.ok(!/%/.test(r.data.recommendation.message), 'no invented percentages');
  const mine = { avatar_id: 'ren', background_id: 'mint', frame_id: 'none', accessory_id: 'none', explorer_name: 'Ren Fan' };
  await t.call('PUT', '/api/avatar', c, mine);
  r = await t.call('GET', '/api/avatar', c);
  assert.equal(r.data.avatar.avatar_id, 'ren');
  assert.equal(r.data.avatar.background_id, 'mint');
  assert.equal(r.data.recommendation.background_id, 'sky', 'suggestion is shown but not applied');
  // the character is never chosen from personality
  assert.ok(!('avatar_id' in r.data.recommendation));
});

test('suggested mapping matches the agreed themes, and ties pick the first dimension', () => {
  const mk = counts => ({ counts: ['analytical', 'helping', 'creative', 'practical'].map((key, i) => ({ key, label: key, count: counts[i] })) });
  assert.equal(recommendation(mk([0, 5, 0, 0])).background_id, 'peach');
  assert.equal(recommendation(mk([0, 5, 0, 0])).frame_id, 'flowers');
  assert.equal(recommendation(mk([0, 0, 5, 0])).background_id, 'lavender');
  assert.equal(recommendation(mk([0, 0, 5, 0])).frame_id, 'stars');
  assert.equal(recommendation(mk([0, 0, 0, 5])).background_id, 'mint');
  assert.equal(recommendation(mk([0, 0, 0, 5])).frame_id, 'clouds');
  const tie = recommendation(mk([4, 4, 4, 3]));
  assert.equal(tie.dimension, 'analytical');
  assert.match(tie.message, /close between/);
  assert.equal(recommendation(null).available, false);
  assert.equal(recommendation(mk([0, 0, 0, 0])).available, false);
});

test('artwork: four local SVG characters, three frames, and an allowlisted composer', async () => {
  for (const n of ['mira', 'hana', 'kai', 'ren']) {
    const svg = fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'avatars', `${n}.svg`), 'utf8');
    assert.match(svg, /^<svg /);
    assert.ok(svg.length > 5000, `${n} is real artwork, not a placeholder`);
    assert.ok(!/<script|href=|https?:\/\/(?!www\.w3\.org)/i.test(svg), `${n} has no scripts or external references`);
    for (const a of ['glasses', 'headphones', 'star-clip']) assert.ok(svg.includes(`id="acc-${a}"`), `${n} has ${a}`);
  }
  for (const f of ['stars', 'clouds', 'flowers']) assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', 'assets', 'frames', `${f}.svg`)));
  const ok = await t.call('GET', '/api/avatar-art/kai.svg?background=mint&frame=flowers&accessory=headphones');
  assert.equal(ok.status, 200);
  assert.match(ok.type, /image\/svg\+xml/);
  assert.ok(ok.data.includes('id="acc-headphones">'), 'chosen accessory is visible');
  assert.ok(ok.data.includes('id="acc-glasses" display="none"'), 'other accessories stay hidden');
  assert.equal((await t.call('GET', '/api/avatar-art/kai.svg?background=<x>')).status, 404);
  assert.equal((await t.call('GET', '/api/avatar-art/evil.svg')).status, 404);
  assert.equal((await t.call('GET', '/api/avatar-art/kai.svg?accessory=crown')).status, 404);
});

test('adding the avatar tables to an existing database keeps all earlier data', () => {
  const { setup } = require('../lib/extra');
  const before = t.db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  t.db.exec('DROP TABLE user_avatars; DROP TABLE user_achievements_seen;');
  setup(t.db);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM users').get().n, before);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM user_avatars').get().n, 0);
  setup(t.db); // idempotent
});
