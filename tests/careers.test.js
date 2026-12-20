'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openDb } = require('../db');
const { CAREERS } = require('../data/careers');
const { createApp } = require('../server');

test('question bank: 10 simulations, each with 12 MCQs and 3 open questions', () => {
  assert.equal(CAREERS.length, 10);
  for (const c of CAREERS) {
    const mcq = c.questions.filter(q => q.t !== 'open');
    const open = c.questions.filter(q => q.t === 'open');
    assert.equal(mcq.length, 12, `${c.slug} MCQ count`);
    assert.equal(open.length, 3, `${c.slug} open count`);
    assert.equal(c.questions.length, 15, `${c.slug} total`);
    for (const q of mcq) {
      assert.equal(q.o.length, 4, `${c.slug}: each MCQ has 4 options`);
      assert.ok(q.a >= 0 && q.a <= 3, `${c.slug}: answer key is A-D`);
    }
  }
});

test('slugs are unique and match the personality recommendations', () => {
  const slugs = CAREERS.map(c => c.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  const { DIM_CAREERS } = require('../data/personality');
  for (const list of Object.values(DIM_CAREERS)) {
    for (const s of list) assert.ok(slugs.includes(s), `unknown slug ${s}`);
  }
});

let server, db, tmp, base, cookie;
before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simpath-c-'));
  db = openDb(path.join(tmp, 'c.db'));
  const app = createApp({ db, sessionDays: 1 });
  await new Promise(r => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}`;
  const r = await fetch(base + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ full_name: 'Career Tester', email: 'c@example.com', password: 'Passw0rd!', confirm_password: 'Passw0rd!' }) });
  cookie = r.headers.get('set-cookie').split(';')[0];
});
after(async () => { await new Promise(r => server.close(r)); db.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

const req = (method, url, body) => fetch(base + url, { method, headers: { cookie, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  .then(async res => ({ status: res.status, data: await res.json() }));

test('API hides answer keys and returns the bank in order', async () => {
  const r = await req('POST', '/api/careers/doctor/start');
  assert.equal(r.status, 200);
  assert.equal(r.data.questions.length, 15);
  const keys = [];
  (function walk(v) { if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { keys.push(k); walk(x); } })(r.data);
  for (const banned of ['a', 'correct_option', 'answer_key', 'correct']) assert.ok(!keys.includes(banned), `leaks ${banned}`);
  assert.match(r.data.questions[0].text, /fever/);
  assert.equal(r.data.questions[12].type, 'open');
});

test('completion is blocked until all 15 are answered, then succeeds', async () => {
  const start = await req('POST', '/api/careers/teacher/start');
  const qs = start.data.questions;
  let r = await req('POST', '/api/careers/teacher/complete');
  assert.equal(r.status, 400);
  for (const q of qs.slice(0, 12)) {
    const s = await req('PUT', `/api/careers/teacher/answers/${q.id}`, { option_index: 0 });
    assert.equal(s.status, 200);
  }
  for (const q of qs.slice(12)) {
    const s = await req('PUT', `/api/careers/teacher/answers/${q.id}`, { text: 'I would listen first.' });
    assert.equal(s.status, 200);
  }
  r = await req('POST', '/api/careers/teacher/complete');
  assert.equal(r.status, 200);
});

test('answers persist and can be changed before completion', async () => {
  const start = await req('POST', '/api/careers/gaming/start');
  const q = start.data.questions[0];
  await req('PUT', `/api/careers/gaming/answers/${q.id}`, { option_index: 0 });
  await req('PUT', `/api/careers/gaming/answers/${q.id}`, { option_index: 2 });
  const p = await req('GET', '/api/careers/gaming/progress');
  assert.deepEqual(p.data.answers[q.id], { option_index: 2 });
});

test('invalid option indexes and empty open answers are rejected', async () => {
  const start = await req('POST', '/api/careers/lawyer/start');
  const mcq = start.data.questions[0];
  const open = start.data.questions[13];
  assert.equal((await req('PUT', `/api/careers/lawyer/answers/${mcq.id}`, { option_index: 9 })).status, 400);
  assert.equal((await req('PUT', `/api/careers/lawyer/answers/${open.id}`, { text: '   ' })).status, 400);
});
