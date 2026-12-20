'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openDb } = require('../db');
const { createApp } = require('../server');

let server, db, tmp, base;
before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simpath-'));
  db = openDb(path.join(tmp, 'test.db'));
  const app = createApp({ db, sessionDays: 1 });
  await new Promise(r => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise(r => server.close(r));
  db.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

async function call(method, url, { body, cookie } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(base + url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  const sc = res.headers.get('set-cookie');
  return { status: res.status, data, cookie: sc ? sc.split(';')[0] : null };
}

const email = `student${Date.now()}@example.com`;
const creds = { full_name: 'Test Student', email, password: 'Passw0rd!', confirm_password: 'Passw0rd!' };
let cookie;

test('registration validates input and rejects duplicates', async () => {
  let r = await call('POST', '/api/auth/register', { body: { ...creds, password: 'short', confirm_password: 'short' } });
  assert.equal(r.status, 400);
  r = await call('POST', '/api/auth/register', { body: creds });
  assert.equal(r.status, 201);
  assert.match(r.cookie, /^simpath_sid=/);
  cookie = r.cookie;
  r = await call('POST', '/api/auth/register', { body: creds });
  assert.equal(r.status, 409);
});

test('login rejects a wrong password and accepts the right one', async () => {
  let r = await call('POST', '/api/auth/login', { body: { email, password: 'WrongPass1' } });
  assert.equal(r.status, 401);
  r = await call('POST', '/api/auth/login', { body: { email, password: creds.password } });
  assert.equal(r.status, 200);
  cookie = r.cookie;
});

test('protected routes require a session', async () => {
  const r = await call('GET', '/api/personality');
  assert.equal(r.status, 401);
});

test('personality: 15 questions, no answer keys, submit needs all answers', async () => {
  const s = await call('POST', '/api/personality/start', { cookie });
  assert.equal(s.status, 200);
  assert.equal(s.data.questions.length, 15);
  assert.ok(s.data.questions.every(q => q.options.length === 4));
  assert.ok(!JSON.stringify(s.data).includes('correct'));
  const early = await call('POST', '/api/personality/submit', { cookie });
  assert.equal(early.status, 400);
  for (const [i, q] of s.data.questions.entries()) {
    const r = await call('PUT', `/api/personality/answers/${q.id}`, { cookie, body: { option_index: i % 4 } });
    assert.equal(r.status, 200);
  }
  const done = await call('POST', '/api/personality/submit', { cookie });
  assert.equal(done.status, 200);
  assert.equal(done.data.result.counts.length, 4);
  assert.ok(done.data.result.summary.length > 10);
});

test('career routes: catalogue loads and unknown simulations return 404', async () => {
  const g = await call('GET', '/api/careers');
  assert.equal(g.status, 200);
  const r = await call('GET', '/api/careers/not-a-career');
  assert.equal(r.status, 404);
});
