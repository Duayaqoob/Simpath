'use strict';
// Shared helpers for the avatar and achievement tests.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openDb } = require('../db');
const { createApp } = require('../server');

async function boot(prefix) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const dbFile = path.join(tmp, 't.db');
  const db = openDb(dbFile);
  const app = createApp({ db, sessionDays: 1, uploadDir: path.join(tmp, 'uploads') });
  let server;
  await new Promise(r => { server = app.listen(0, '127.0.0.1', r); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, url, cookie, body) => {
    const headers = {};
    if (cookie) headers.cookie = cookie;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const r = await fetch(base + url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    const type = r.headers.get('content-type') || '';
    const data = type.includes('json') ? await r.json() : await r.text();
    const sc = r.headers.get('set-cookie');
    return { status: r.status, data, type, headers: r.headers, cookie: sc ? sc.split(';')[0] : null };
  };
  const register = async (email, name = 'Test Student') => {
    const r = await call('POST', '/api/auth/register', null, { full_name: name, email, password: 'Passw0rd!', confirm_password: 'Passw0rd!' });
    return r.cookie;
  };
  const login = async email => (await call('POST', '/api/auth/login', null, { email, password: 'Passw0rd!' })).cookie;
  const close = async () => { await new Promise(r => server.close(r)); db.close(); fs.rmSync(tmp, { recursive: true, force: true }); };
  return { db, dbFile, base, call, register, login, close };
}

async function completePersonality(call, cookie, pattern = i => i % 4) {
  const s = await call('POST', '/api/personality/start', cookie);
  for (const [i, q] of s.data.questions.entries()) await call('PUT', `/api/personality/answers/${q.id}`, cookie, { option_index: pattern(i) });
  return call('POST', '/api/personality/submit', cookie);
}

async function answerSim(call, cookie, slug, count = Infinity) {
  const st = await call('POST', `/api/careers/${slug}/start`, cookie);
  let n = 0;
  for (const q of st.data.questions) {
    if (n >= count) break;
    const body = q.type === 'mcq' ? { option_index: 0 } : { text: 'I would like to learn more about this.' };
    const r = await call('PUT', `/api/careers/${slug}/answers/${q.id}`, cookie, body);
    if (r.status !== 200) throw new Error(`answer failed ${r.status}`);
    n += 1;
  }
}
const completeSim = async (call, cookie, slug) => { await answerSim(call, cookie, slug); return call('POST', `/api/careers/${slug}/complete`, cookie); };

// Doctor needs no setup choices, so it is the simplest Day in the Life to run.
async function runDay(call, cookie, slug, { finish = true, reflection = null, setup = {} } = {}) {
  const st = await call('POST', `/api/ditl/${slug}/start`, cookie, setup);
  if (st.status !== 201 && st.status !== 200) throw new Error(`start failed ${st.status} ${JSON.stringify(st.data)}`);
  if (reflection !== null) await call('PUT', `/api/ditl/${slug}/reflection`, cookie, { text: reflection });
  if (!finish) return;
  for (let i = 0; i < st.data.attempt.total; i += 1) {
    await call('POST', `/api/ditl/${slug}/advance`, cookie, {});
    await call('POST', `/api/ditl/${slug}/answer`, cookie, { task_index: i, choice_index: 0 });
  }
  const r = await call('POST', `/api/ditl/${slug}/review`, cookie, { enjoyment: 'really', future_interest: 'yes' });
  if (r.status !== 200) throw new Error(`review failed ${r.status}`);
}

module.exports = { boot, completePersonality, answerSim, completeSim, runDay };
