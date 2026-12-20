'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { openDb } = require('../db');
const { createApp } = require('../server');
const { extractJson, cleanList } = require('../lib/ai');

let server, db, tmp, base, cookie, mock, mockMode = 'ok', mockServer;

before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simpath-ai-'));
  db = openDb(path.join(tmp, 'ai.db'));
  const app = createApp({ db, sessionDays: 1, uploadDir: path.join(tmp, 'up') });
  await new Promise(r => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}`;
  const reg = await fetch(base + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ full_name: 'AI Tester', email: 'ai@example.com', password: 'Passw0rd!', confirm_password: 'Passw0rd!' }) });
  cookie = reg.headers.get('set-cookie').split(';')[0];
  mockServer = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      if (mockMode === 'fail') { res.writeHead(500); return res.end(); }
      res.setHeader('content-type', 'application/json');
      const content = '```json\n{"strengths":["You explained your reasoning clearly."],"growth_areas":["Consider one alternative."],"note":"Based only on your answers."}\n```';
      res.end(JSON.stringify({ choices: [{ message: { content } }] }));
    });
  });
  await new Promise(r => { mockServer.listen(0, '127.0.0.1', r); });
  mock = `http://127.0.0.1:${mockServer.address().port}/v1`;
});
after(async () => {
  delete process.env.DASHSCOPE_API_KEY; delete process.env.DASHSCOPE_BASE_URL;
  await new Promise(r => server.close(r)); await new Promise(r => mockServer.close(r));
  db.close(); fs.rmSync(tmp, { recursive: true, force: true });
});

test('without a key the app says AI is not configured and invents nothing', async () => {
  delete process.env.DASHSCOPE_API_KEY;
  const r = await fetch(base + '/api/report/ai-feedback', { method: 'POST', headers: { cookie } });
  const d = await r.json();
  assert.equal(d.configured, false);
  assert.equal(d.strengths, undefined);
});

test('with a key, feedback is built from the student answers and parsed safely', async () => {
  const start = await fetch(base + '/api/careers/software-engineer/start', { method: 'POST', headers: { cookie } }).then(r => r.json());
  const open = start.questions[12];
  await fetch(`${base}/api/careers/software-engineer/answers/${open.id}`, { method: 'PUT', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ text: 'I would first test the app on two devices and read the error log.' }) });
  process.env.DASHSCOPE_API_KEY = 'test-key';
  process.env.DASHSCOPE_BASE_URL = mock;
  mockMode = 'ok';
  const r = await fetch(base + '/api/report/ai-feedback', { method: 'POST', headers: { cookie } });
  const d = await r.json();
  assert.equal(d.configured, true);
  assert.deepEqual(d.strengths, ['You explained your reasoning clearly.']);
  assert.deepEqual(d.growth_areas, ['Consider one alternative.']);
});

test('if the AI service fails, the app shows a calm message instead of an error', async () => {
  mockMode = 'fail';
  const r = await fetch(base + '/api/report/ai-feedback', { method: 'POST', headers: { cookie } });
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.match(d.message, /temporarily unavailable/);
  assert.equal(d.strengths, undefined);
});

test('helpers reject malformed model output', () => {
  assert.equal(extractJson('no json here'), null);
  assert.deepEqual(cleanList(['a', '', 5, 'b', 'c', 'd']), ['a', 'b', 'c']);
});
