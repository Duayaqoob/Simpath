'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openDb } = require('../db');
const { createApp } = require('../server');

let server, db, tmp, base, cookieA, cookieB;
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);

async function register(email) {
  const r = await fetch(base + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ full_name: 'Tester', email, password: 'Passw0rd!', confirm_password: 'Passw0rd!' }) });
  return r.headers.get('set-cookie').split(';')[0];
}
async function call(method, url, cookie, body, raw) {
  const headers = { cookie };
  let payload;
  if (raw) { headers['content-type'] = raw.type; payload = raw.body; }
  else if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(base + url, { method, headers, body: payload });
  const isJson = (r.headers.get('content-type') || '').includes('json');
  return { status: r.status, data: isJson ? await r.json() : Buffer.from(await r.arrayBuffer()) };
}

before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simpath-d-'));
  db = openDb(path.join(tmp, 'd.db'));
  const app = createApp({ db, sessionDays: 1, uploadDir: path.join(tmp, 'uploads') });
  await new Promise(r => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}`;
  cookieA = await register('day-a@example.com');
  cookieB = await register('day-b@example.com');
});
after(async () => { await new Promise(r => server.close(r)); db.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

test('doctor day: tasks unlock one at a time and cannot be skipped', async () => {
  let r = await call('POST', '/api/ditl/doctor/start', cookieA, {});
  assert.equal(r.status, 201);
  assert.equal(r.data.attempt.total, 3);
  assert.ok(r.data.tasks.every(t => t.locked));
  r = await call('POST', '/api/ditl/doctor/advance', cookieA, {});
  assert.equal(r.data.attempt.revealed, 1);
  assert.equal(r.data.tasks[0].locked, undefined);
  r = await call('POST', '/api/ditl/doctor/advance', cookieA, {});
  assert.equal(r.status, 400);
});

test('answers return feedback, and a non-reasoned choice is not counted as reasoned', async () => {
  const r = await call('POST', '/api/ditl/doctor/answer', cookieA, { task_index: 0, choice_index: 1 });
  assert.equal(r.status, 200);
  assert.equal(r.data.tasks[0].ok, false);
  assert.ok(r.data.tasks[0].feedback);
  const again = await call('POST', '/api/ditl/doctor/answer', cookieA, { task_index: 0, choice_index: 0 });
  assert.equal(again.status, 400);
});

test('entrepreneur setup is validated and the clock follows the chosen start time', async () => {
  assert.equal((await call('POST', '/api/ditl/entrepreneur/start', cookieA, {})).status, 400);
  assert.equal((await call('POST', '/api/ditl/entrepreneur/start', cookieA, { business: 'Custom idea', start_time: '09:00' })).status, 400);
  const r = await call('POST', '/api/ditl/entrepreneur/start', cookieA, { business: 'Custom idea', custom_name: 'Hand-made candles', start_time: '09:00' });
  assert.equal(r.status, 201);
  assert.equal(r.data.attempt.clock, '09:00');
  const adv = await call('POST', '/api/ditl/entrepreneur/advance', cookieA, {});
  assert.equal(adv.data.attempt.clock, '10:00');
});

test('uploads accept only real image signatures and are private to their owner', async () => {
  await call('POST', '/api/ditl/painting/start', cookieA, { theme: 'A calm morning' });
  const bad = await call('POST', '/api/ditl/painting/upload', cookieA, undefined, { type: 'text/plain', body: 'hello' });
  assert.equal(bad.status, 400);
  const mismatch = await call('POST', '/api/ditl/painting/upload', cookieA, undefined, { type: 'image/jpeg', body: PNG });
  assert.equal(mismatch.status, 400);
  const ok = await call('POST', '/api/ditl/painting/upload', cookieA, undefined, { type: 'image/png', body: PNG });
  assert.equal(ok.status, 201);
  const mine = await call('GET', ok.data.url, cookieA);
  assert.equal(mine.status, 200);
  const theirs = await call('GET', ok.data.url, cookieB);
  assert.equal(theirs.status, 404);
});

test('review is blocked until every task is answered, then the day completes and feeds the report', async () => {
  let r = await call('POST', '/api/ditl/painting/review', cookieA, { enjoyment: 'really', future_interest: 'maybe' });
  assert.equal(r.status, 400);
  for (let i = 0; i < 3; i++) {
    await call('POST', '/api/ditl/painting/advance', cookieA, {});
    await call('POST', '/api/ditl/painting/answer', cookieA, { task_index: i, choice_index: 0 });
  }
  r = await call('POST', '/api/ditl/painting/review', cookieA, { enjoyment: 'really', future_interest: 'maybe', favorite: 'Palette' });
  assert.equal(r.status, 200);
  assert.match(r.data.summary, /really enjoyed/);
  const rep = await call('GET', '/api/report', cookieA);
  assert.equal(rep.status, 200);
  assert.ok(rep.data.careers.some(c => c.slug === 'painting' && c.day === 'completed'));
  assert.ok(rep.data.disclaimer.includes('not a psychological assessment'));
});

test('institutions: filtered by career, honest notes, and unknown careers rejected', async () => {
  const r = await call('GET', '/api/institutions?career=ethical-hacking', cookieA);
  assert.equal(r.status, 200);
  assert.ok(r.data.pakistan.length >= 3);
  assert.ok(r.data.pakistan.every(i => i.careers.includes('ethical-hacking')));
  assert.ok(r.data.notes.some(n => n.includes('not been verified')));
  assert.equal((await call('GET', '/api/institutions?career=nope', cookieA)).status, 404);
});

test('preferences are optional and validated', async () => {
  assert.equal((await call('PUT', '/api/preferences', cookieA, { study_level: 'phd' })).status, 400);
  const ok = await call('PUT', '/api/preferences', cookieA, { study_level: 'undergraduate', region: 'either', scholarship: true });
  assert.equal(ok.status, 200);
});
