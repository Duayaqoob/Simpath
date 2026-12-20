(() => {
'use strict';
const app = document.getElementById('app');
const nav = document.getElementById('nav');
const $ = s => document.querySelector(s);
let me = null;
let notice = '';

const ENJOY = [['really', 'I really enjoyed it'], ['some', 'I enjoyed some parts'], ['neutral', 'I feel neutral'], ['not_for_me', 'It was not really for me'], ['again', 'I would like to try it again before deciding']];
const FUTURE = [['yes', 'Yes, definitely'], ['maybe', 'Maybe'], ['compare', 'I would like to compare it with another career'], ['other', 'I would prefer to explore something else']];
const statusLabel = s => ({ completed: 'Completed', in_progress: 'In progress', not_started: 'Not started' })[s] || s;
const pill = s => `<span class="pill pill-${s}">${statusLabel(s)}</span>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const alertBox = (t, k = 'info') => `<div class="alert alert-${k}" role="status">${esc(t)}</div>`;

// ---------- Explorer avatars and achievements (helpers) ----------
const artUrl = (id, bg = 'lavender', frame = 'none', acc = 'none') => `/api/avatar-art/${encodeURIComponent(id)}.svg?background=${encodeURIComponent(bg)}&frame=${encodeURIComponent(frame)}&accessory=${encodeURIComponent(acc)}`;
const avatarImg = (av, cls = '') => `<img class="avatar-img ${cls}" src="${esc(av.image_url)}" alt="${esc(av.alt)}" width="400" height="440">`;

const BADGE_ICON = {
  'first-insight': ['#B7A5EB', '<path d="M24 11 L27 21 L37 24 L27 27 L24 37 L21 27 L11 24 L21 21 Z" fill="#fff"/>'],
  'career-explorer': ['#78BDF2', '<circle cx="24" cy="24" r="12" fill="none" stroke="#fff" stroke-width="3"/><path d="M24 14 L28 24 L24 34 L20 24 Z" fill="#fff"/>'],
  'experience-seeker': ['#FFB59A', '<circle cx="24" cy="24" r="12" fill="none" stroke="#fff" stroke-width="3"/><path d="M24 16 V24 L30 28" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'],
  'reflective-thinker': ['#8FD6B4', '<circle cx="24" cy="21" r="10" fill="#fff"/><circle cx="17" cy="33" r="3.2" fill="#fff"/><circle cx="12" cy="39" r="2" fill="#fff"/>'],
  'multi-path-explorer': ['#F2C14E', '<path d="M24 38 V26 M24 26 L14 14 M24 26 L34 14" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><circle cx="14" cy="13" r="3.5" fill="#fff"/><circle cx="34" cy="13" r="3.5" fill="#fff"/><circle cx="24" cy="39" r="3.5" fill="#fff"/>'],
};
function badgeHtml(a) {
  const [colour, icon] = BADGE_ICON[a.id] || ['#B7A5EB', ''];
  const bg = a.unlocked ? colour : '#D9D6E3';
  const lock = a.unlocked ? '' : '<g transform="translate(30 30)"><rect x="0" y="6" width="12" height="9" rx="2" fill="#6B6880"/><path d="M3 6 V4 a3 3 0 0 1 6 0 V6" fill="none" stroke="#6B6880" stroke-width="2"/></g>';
  const label = `${a.title} badge, ${a.unlocked ? 'earned' : 'locked'}`;
  const prog = a.progress && !a.unlocked ? ` (${a.progress.current} of ${a.progress.target} so far)` : '';
  return `<li class="badge ${a.unlocked ? 'unlocked' : 'locked'} ${a.new ? 'is-new' : ''}">
    <svg class="badge-art" viewBox="0 0 48 48" role="img" aria-label="${esc(label)}"><circle cx="24" cy="24" r="22" fill="${bg}"/><circle cx="24" cy="24" r="22" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>${a.unlocked ? icon : `<g opacity=".55">${icon.replace(/#fff/g, '#8E8AA3')}</g>${lock}`}</svg>
    <div><b>${esc(a.title)}</b><p class="small muted">${a.unlocked ? (a.new ? 'Newly earned!' : 'Earned') : esc(a.condition + prog)}</p></div></li>`;
}
const achievementsHtml = ach => ach
  ? `<ul class="badges">${ach.achievements.map(badgeHtml).join('')}</ul><p id="badge-live" class="sr-only" role="status" aria-live="polite"></p>`
  : '<p class="muted">Achievements could not be loaded right now.</p>';
// Plays the (CSS-only) celebration once, then tells the server the badges were seen.
function announceNewBadges(ach) {
  if (!ach) return;
  const fresh = ach.achievements.filter(a => a.new);
  if (!fresh.length) return;
  const live = $('#badge-live');
  if (live) live.textContent = `New badge earned: ${fresh.map(a => a.title).join(', ')}.`;
  api('POST', '/achievements/seen', { ids: fresh.map(a => a.id) }).catch(() => {});
}

async function api(method, url, body, raw) {
  const opts = { method, headers: {}, credentials: 'same-origin' };
  if (raw) { opts.headers['Content-Type'] = raw.type; opts.body = raw.body; }
  else if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  let res;
  try { res = await fetch('/api' + url, opts); }
  catch { throw new Error('We could not reach the server. Please check your connection and try again.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || 'Something went wrong. Please try again.'); e.status = res.status; throw e; }
  return data;
}

function renderNav() {
  nav.innerHTML = me
    ? `<a href="#/dashboard">Dashboard</a><a href="#/avatar">My Explorer</a><a href="#/discover">Discover Yourself</a><a href="#/careers">Careers</a><a href="#/day">Day in the Life</a><a href="#/report">Career Passport</a><a href="#/universities">Universities</a><button class="btn btn-ghost" id="logout">Log out</button>`
    : `<a href="#/careers">Explore Careers</a><a href="#/login">Log in</a><a class="btn btn-primary" href="#/register">Create Account</a>`;
  markNav();
  const lo = $('#logout');
  if (lo) lo.onclick = async () => { try { await api('POST', '/auth/logout'); } catch { /* ignore */ } me = null; renderNav(); location.hash = '#/'; };
}

function markNav() {
  const h = location.hash || '#/';
  nav.querySelectorAll('a').forEach(a => {
    const t = a.getAttribute('href');
    if (t !== '#/' && (h === t || h.startsWith(t + '/'))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}
const guard = fn => async m => { if (!me) { location.hash = '#/login'; return; } return fn(m); };
const catGrid = groups => `<div class="grid">${groups.map(g => {
  const href = g.simulations.length > 1 ? `#/careers/group/${g.slug}` : `#/careers/${g.simulations[0].slug}`;
  return `<div class="card"><h3>${esc(g.name)}</h3><p class="muted">${esc(g.description)}</p><a class="btn btn-outline" href="${href}">Explore Career</a></div>`;
}).join('')}</div>`;

// ---------- Public pages ----------
async function landing() {
  const [cats, prev] = await Promise.all([api('GET', '/careers'), api('GET', '/personality/preview')]);
  app.innerHTML = `
  <section class="hero">
    <div>
      <h1>Don't just imagine your future. Experience it.</h1>
      <p class="lead">Discover your interests, explore real-life career scenarios, and find a path that feels right for you.</p>
      <div class="row"><a class="btn btn-primary" href="${me ? '#/discover' : '#/register'}">Start Exploring</a><a class="btn btn-outline" href="#/careers">Explore Careers</a></div>
    </div>
    <div class="card preview"><p class="eyebrow">Discover Yourself preview</p><p><b>${esc(prev.question.text)}</b></p><ul>${prev.question.options.map(o => `<li>${esc(o)}</li>`).join('')}</ul></div>
  </section>
  <h2>Career categories</h2>${catGrid(cats.groups)}
  <h2>How SimPath works</h2>
  <div class="grid three">
    <div class="card"><h3>1. Discover</h3><p>Answer 15 light questions about how you approach situations.</p></div>
    <div class="card"><h3>2. Experience</h3><p>Try a career questionnaire and a simplified Day in the Life.</p></div>
    <div class="card"><h3>3. Reflect</h3><p>Get a personal report and university options to explore further.</p></div>
  </div>`;
}

async function careers() {
  const d = await api('GET', '/careers');
  app.innerHTML = `<h1>Career simulations</h1><p class="lead">Explore what a profession involves. There are no wrong choices, and you can explore any career.</p>${catGrid(d.groups)}`;
}

async function groupPage(slug) {
  const d = await api('GET', '/careers');
  const g = d.groups.find(x => x.slug === slug);
  if (!g) throw new Error('Category not found.');
  app.innerHTML = `<a class="back" href="#/careers">← All careers</a><h1>${esc(g.name)}</h1><p class="lead">${esc(g.description)}</p>
    <div class="grid">${g.simulations.map(s => `<div class="card"><h3>${esc(s.name)}</h3><a class="btn btn-outline" href="#/careers/${s.slug}">Explore Career</a></div>`).join('')}</div>`;
}

async function careerPage(slug) {
  const c = await api('GET', `/careers/${slug}`);
  app.innerHTML = `<a class="back" href="#/careers">← Back to career selection</a>
  <h1>${esc(c.name)}</h1><p class="lead">${esc(c.description)}</p>
  <div class="grid three">
    <div class="card"><h3>What it involves</h3><ul>${c.involves.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <div class="card"><h3>Skills you can explore</h3><ul>${c.skills.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <div class="card"><h3>The simulation</h3><p>${c.mcqCount} multiple-choice questions and ${c.openCount} short written questions.</p><p class="muted small">Your answers are saved as you go.</p></div>
  </div>
  <div class="row"><button class="btn btn-primary" id="start">Start Simulation</button><a class="btn btn-outline" href="#/day/${slug}">Try a Day in the Life</a></div>`;
  $('#start').onclick = () => { location.hash = me ? `#/sim/${slug}` : '#/login'; };
}

function login() {
  app.innerHTML = `<div class="card auth"><h1>Log in</h1>
    <form id="f"><label>Email<input name="email" type="email" required autocomplete="email"></label>
    <label>Password<input name="password" type="password" required autocomplete="current-password"></label>
    <div id="err"></div><button class="btn btn-primary wide" type="submit">Log in</button></form>
    <p class="muted">New here? <a href="#/register">Create an account</a></p></div>`;
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = 'Logging in…';
    try {
      me = (await api('POST', '/auth/login', Object.fromEntries(new FormData(e.target)))).user;
      renderNav(); notice = `Welcome back, ${me.full_name.split(' ')[0]}.`; location.hash = '#/dashboard';
    } catch (err) { $('#err').innerHTML = alertBox(err.message, 'error'); btn.disabled = false; btn.textContent = 'Log in'; }
  };
}

function register() {
  app.innerHTML = `<div class="card auth"><h1>Create your account</h1>
    <form id="f"><label>Full name<input name="full_name" required maxlength="100" autocomplete="name"></label>
    <label>Email<input name="email" type="email" required autocomplete="email"></label>
    <label>Password<input name="password" type="password" required autocomplete="new-password"><span class="small muted">At least 8 characters, with a letter and a number.</span></label>
    <label>Confirm password<input name="confirm_password" type="password" required autocomplete="new-password"></label>
    <div id="err"></div><button class="btn btn-primary wide" type="submit">Create Account</button></form>
    <p class="muted">Already have an account? <a href="#/login">Log in</a></p></div>`;
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = 'Creating…';
    try {
      me = (await api('POST', '/auth/register', Object.fromEntries(new FormData(e.target)))).user;
      renderNav(); notice = 'Your account has been created successfully.'; location.hash = '#/discover';
    } catch (err) { $('#err').innerHTML = alertBox(err.message, 'error'); btn.disabled = false; btn.textContent = 'Create Account'; }
  };
}

// ---------- Discover Yourself ----------
async function discover() {
  const cur = await api('GET', '/personality');
  if (cur.result && !cur.attempt) return personalityResult(cur.result);
  const st = await api('POST', '/personality/start');
  return personalityQuestions(st);
}

function personalityQuestions(st, msg = '') {
  const qs = st.questions, N = qs.length;
  const ans = st.answers;
  let i = Math.max(0, qs.findIndex(q => !ans[q.id]));
  const answered = () => Object.keys(ans).length;
  const draw = (m = '') => {
    const q = qs[i];
    app.innerHTML = `<p class="eyebrow">Discover Yourself · ${esc(q.title)}</p>
      <h1>Explore your interests</h1>
      <p class="muted">Explore your interests, preferences, and the way you approach different situations. This is a light, fun activity, not a psychological test.</p>
      ${m ? alertBox(m, 'error') : ''}
      <div class="progress"><span style="width:${((i + 1) / N) * 100}%"></span></div>
      <p class="muted">Question ${i + 1} of ${N} · ${answered()} answered</p>
      <div class="card qcard"><p class="qtext">${esc(q.text)}</p>
        <div class="opts-list">${q.options.map(o => `<button class="opt ${ans[q.id] && ans[q.id].option_index === o.index ? 'selected' : ''}" data-idx="${o.index}">${esc(o.text)}</button>`).join('')}</div>
      </div>
      <div class="row between">
        <button class="btn btn-outline" id="prev" ${i === 0 ? 'disabled' : ''}>Previous</button>
        ${i < N - 1 ? '<button class="btn btn-primary" id="next">Next</button>' : `<button class="btn btn-primary" id="submit">Submit my answers</button>`}
      </div>
      ${answered() < N ? '<p class="muted small">Please answer every question before submitting.</p>' : ''}`;
    app.querySelectorAll('.opt').forEach(b => b.onclick = async () => {
      try {
        const oi = Number(b.dataset.idx);
        await api('PUT', `/personality/answers/${q.id}`, { option_index: oi });
        ans[q.id] = { option_index: oi }; draw();
      } catch (err) { draw(err.message); }
    });
    const prev = $('#prev'); if (prev) prev.onclick = () => { i--; draw(); };
    const next = $('#next'); if (next) next.onclick = () => { i++; draw(); };
    const sub = $('#submit');
    if (sub) sub.onclick = async () => {
      try { const r = await api('POST', '/personality/submit'); personalityResult(r.result); }
      catch (err) { draw(err.message); }
    };
  };
  draw(msg);
}

function personalityResult(r) {
  app.innerHTML = `<h1>Your Discover Yourself summary</h1>
    <div class="card"><p>${esc(r.summary)}</p>
    <h3>Your strongest observed tendencies</h3>
    ${r.counts.map(c => `<p class="small"><b>${esc(c.label)}</b></p><div class="bar"><span style="width:${Math.round((c.count / Math.max(1, r.answered)) * 100)}%"></span></div>`).join('')}
    </div>
    <div class="grid three">
      <div class="card"><h3>Activities to explore</h3><ul>${r.activities.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>
      <div class="card"><h3>Careers to try next</h3>${r.suggested.length ? `<ul>${r.suggested.map(s => `<li><a href="#/careers/${s.slug}">${esc(s.name)}</a></li>`).join('')}</ul>` : '<p class="muted">Every career is open to you. Choose any simulation.</p>'}</div>
    </div>
    <p class="muted small">Discover Yourself is a light exploration, not a psychological assessment. You can explore any career regardless of your results.</p>
    <div id="explorer-ready"></div>
    <div class="row"><a class="btn btn-primary" href="#/careers">Explore Career Simulations</a><a class="btn btn-outline" href="#/dashboard">Return to Dashboard</a></div>`;
  explorerReady();
}

// "Your Explorer is ready!": an optional, skippable suggestion. It never changes a saved avatar.
async function explorerReady() {
  let d;
  try { d = await api('GET', '/avatar'); } catch { return; }
  const box = $('#explorer-ready');
  if (!box) return;
  const rec = d.recommendation;
  const bg = rec.available ? rec.background_id : d.avatar.background_id;
  const fr = rec.available ? rec.frame_id : d.avatar.frame_id;
  const img = d.saved ? avatarImg(d.avatar) : `<img class="avatar-img" src="${esc(artUrl(d.avatar.avatar_id, bg, fr))}" alt="A SimPath Explorer character waiting to be customised" width="400" height="440">`;
  box.innerHTML = `<section class="card ready" aria-labelledby="ready-h"><div class="ready-art">${img}</div><div>
    <h2 id="ready-h" style="margin-top:0">Your Explorer is ready!</h2>
    <p>${esc(rec.message)}</p>
    ${d.saved ? '<p class="muted small">Your saved Explorer will not change unless you choose to change it.</p>' : '<p class="muted small">Choose any of the four characters you like. Nothing is saved until you press Save Explorer.</p>'}
    <div class="row"><a class="btn btn-primary" href="#/avatar">Customize my Explorer</a><button class="btn btn-outline" id="skip-explorer" type="button">Skip for now</button></div></div></section>`;
  $('#skip-explorer').onclick = () => { box.innerHTML = '<p class="muted small">No problem. You can open My Explorer from the menu whenever you like.</p>'; };
}

// ---------- Career simulation questionnaire ----------
async function simPage(slug) {
  const d = await api('POST', `/careers/${slug}/start`);
  const qs = d.questions, ans = d.answers, N = qs.length, name = d.career.name;
  let i = Math.max(0, qs.findIndex(q => !ans[q.id]));
  const answered = () => qs.filter(q => ans[q.id] && (ans[q.id].option_index !== undefined || (ans[q.id].text || '').trim())).length;
  const flushOpen = async () => {
    const q = qs[i];
    if (q.type !== 'open') return;
    const ta = $('#open'); if (!ta) return;
    const v = ta.value.trim();
    if (v && v !== ((ans[q.id] && ans[q.id].text) || '')) {
      await api('PUT', `/careers/${slug}/answers/${q.id}`, { text: v });
      ans[q.id] = { text: v };
    }
  };
  const draw = (msg = '', isErr = false) => {
    const q = qs[i], a = ans[q.id] || {}, done = answered();
    app.innerHTML = `<a class="back" href="#/careers/${slug}">← Back to ${esc(name)}</a>
      <h1>${esc(name)} simulation</h1>
      <div class="progress"><span style="width:${((i + 1) / N) * 100}%"></span></div>
      <p class="muted">Question ${i + 1} of ${N} · ${done} answered</p>
      ${msg ? alertBox(msg, isErr ? 'error' : 'success') : ''}
      <div class="card qcard"><p class="qtext">${esc(q.text)}</p>
        ${q.type === 'mcq'
          ? `<div class="opts-list">${q.options.map(o => `<button class="opt ${a.option_index === o.index ? 'selected' : ''}" data-idx="${o.index}">${esc(o.text)}</button>`).join('')}</div>`
          : `<textarea id="open" rows="6" placeholder="${esc(q.placeholder)}">${esc(a.text || '')}</textarea>`}
      </div>
      <div class="row between">
        <button class="btn btn-outline" id="prev" ${i === 0 ? 'disabled' : ''}>Previous</button>
        ${i < N - 1 ? '<button class="btn btn-primary" id="next">Next</button>' : ''}
      </div>
      ${done === N
        ? '<button class="btn btn-primary wide" id="complete">Complete Simulation</button>'
        : '<p class="muted small">Answer every question to complete this simulation. Your progress is saved.</p>'}`;
    app.querySelectorAll('.opt').forEach(b => b.onclick = async () => {
      try {
        const oi = Number(b.dataset.idx);
        await api('PUT', `/careers/${slug}/answers/${q.id}`, { option_index: oi });
        ans[q.id] = { option_index: oi };
        draw('Your response has been saved.');
      } catch (err) { draw(err.message, true); }
    });
    const move = async delta => {
      try { await flushOpen(); i = Math.min(N - 1, Math.max(0, i + delta)); draw(); }
      catch (err) { draw(err.message, true); }
    };
    const prev = $('#prev'); if (prev) prev.onclick = () => move(-1);
    const next = $('#next'); if (next) next.onclick = () => move(1);
    const c = $('#complete');
    if (c) c.onclick = async () => {
      try { await flushOpen(); await api('POST', `/careers/${slug}/complete`); completeView(slug, name); }
      catch (err) { draw(err.message, true); }
    };
  };
  draw();
}

function completeView(slug, name) {
  app.innerHTML = `<h1>Well done!</h1>
    ${alertBox(`You have completed this simulation: ${name}.`, 'success')}
    <p>Your responses are saved. What would you like to do next?</p>
    <div class="row">
      <a class="btn btn-primary" href="#/report">View My Results</a>
      <a class="btn btn-outline" href="#/day/${slug}">Experience a Day in This Career</a>
      <a class="btn btn-outline" href="#/careers">Explore Another Career</a>
    </div>`;
}

// ---------- Day in the Life ----------
function dayList() {
  return api('GET', '/careers').then(d => {
    const flat = d.groups.flatMap(g => g.simulations);
    app.innerHTML = `<h1>A Day in the Life</h1><p class="lead">Step into a profession and experience a simplified version of a working day. Simulated time moves when you choose, so you can finish in one short session.</p>
      <div class="grid">${flat.map(s => `<a class="card" href="#/day/${s.slug}"><h3>${esc(s.name)}</h3><span class="btn btn-outline">Start the day</span></a>`).join('')}</div>`;
  });
}

async function dayPage(slug) {
  const d = await api('GET', `/ditl/${slug}`);
  if (!d.state) return daySetup(d);
  return dayPlay(d, d.state);
}

function daySetup(d, msg = '') {
  app.innerHTML = `<a class="back" href="#/day">← All careers</a>
    <h1>${esc(d.title)}: A Day in the Life</h1><p class="lead">${esc(d.subtitle)}</p>
    ${msg ? alertBox(msg, 'error') : ''}
    ${d.last_completed ? alertBox('You have completed a day in this career. You can experience it again.', 'success') : ''}
    <div class="card"><p>${esc(d.intro)}</p>
      <form id="setup">
        ${d.setup.map(f => `<label>${esc(f.label)}<select name="${f.key}" required><option value="">Choose…</option>${f.options.map(o => `<option>${esc(o)}</option>`).join('')}</select></label>`).join('')}
        <div id="intro-note"></div>
        <label id="custom-wrap" hidden>Describe your business idea<input name="custom_name" maxlength="60" placeholder="For example, handmade candles"></label>
        <div class="row"><button class="btn btn-primary" type="submit">Start my day</button></div>
      </form></div>`;
  const form = $('#setup');
  form.querySelectorAll('select').forEach(sel => sel.onchange = () => {
    if (sel.name === 'business') $('#custom-wrap').hidden = sel.value !== 'Custom idea';
    if (sel.name === 'type' && d.intros) $('#intro-note').innerHTML = alertBox(d.intros[sel.value] || '', 'info');
  });
  form.onsubmit = async e => {
    e.preventDefault();
    try { dayPlay(d, await api('POST', `/ditl/${d.slug}/start`, Object.fromEntries(new FormData(form).entries()))); }
    catch (err) { daySetup(d, err.message); }
  };
}

const taskCard = t => `<div class="card task">
  <div class="row between"><span class="time">${esc(t.time)}</span>${t.answered ? '<span class="pill pill-completed">Answered</span>' : '<span class="pill pill-in_progress">New task</span>'}</div>
  <h3>${esc(t.title)}</h3><p>${esc(t.text)}</p>
  ${t.answered
    ? `<div class="choices">${t.choices.map(c => `<button class="opt ${t.chosen === c.index ? 'selected' : ''}" disabled>${esc(c.text)}</button>`).join('')}</div>
       <div class="feedback ${t.ok ? 'good' : 'note'}"><b>${t.ok ? 'Reasonable choice.' : 'Worth reconsidering.'}</b> ${esc(t.feedback)}</div>`
    : `<div class="choices">${t.choices.map(c => `<button class="opt" data-task="${t.index}" data-choice="${c.index}">${esc(c.text)}</button>`).join('')}</div>`}
</div>`;

function dayPlay(d, st, note = '') {
  const a = st.attempt, total = a.total;
  const canAdvance = a.revealed < total && a.answered === a.revealed;
  const finished = a.revealed === total && a.answered === total;
  app.innerHTML = `<a class="back" href="#/day">← All careers</a>
    <div class="row between"><h1>${esc(d.title)} day</h1><div class="clock">Simulated time <b>${esc(a.clock)}</b></div></div>
    ${note ? alertBox(note, 'success') : ''}
    <div class="progress"><span style="width:${(a.revealed / total) * 100}%"></span></div>
    <p class="muted">${a.revealed} of ${total} tasks started · ${a.answered} answered</p>
    ${st.tasks.filter(t => !t.locked).map(taskCard).join('')}
    <div class="row">
      ${finished ? '<button id="review" class="btn btn-primary">End of day review</button>'
        : canAdvance ? `<button id="adv" class="btn btn-primary">${a.revealed === 0 ? 'Begin the day' : 'Advance time to next task'}</button>`
        : '<p class="muted small">Answer the current task to continue.</p>'}
    </div>`;
  app.querySelectorAll('.opt[data-task]').forEach(b => b.onclick = async () => {
    try { dayPlay(d, await api('POST', `/ditl/${d.slug}/answer`, { task_index: Number(b.dataset.task), choice_index: Number(b.dataset.choice) })); }
    catch (err) { dayPlay(d, st, err.message); }
  });
  const adv = $('#adv');
  if (adv) adv.onclick = async () => {
    try { dayPlay(d, await api('POST', `/ditl/${d.slug}/advance`), 'New task available! Check the new card below.'); }
    catch (err) { dayPlay(d, st, err.message); }
  };
  const rev = $('#review');
  if (rev) rev.onclick = () => dayReview(d);
}

function dayReview(d, msg = '') {
  const up = d.uploadable;
  app.innerHTML = `<a class="back" href="#/day">← All careers</a>
    <h1>Reflect on your day</h1>
    ${msg ? alertBox(msg, 'error') : ''}
    <form id="rev">
      <div class="card">
        <fieldset><legend>How did you feel while experiencing a day as a ${esc(d.title)}?</legend>
          ${ENJOY.map(([v, l]) => `<label class="radio"><input type="radio" name="enjoyment" value="${v}"> ${esc(l)}</label>`).join('')}</fieldset>
        <label>Which activity did you enjoy most?<input name="favorite" maxlength="120"></label>
        <label>Which task felt difficult or less enjoyable?<input name="difficult" maxlength="120"></label>
        <fieldset><legend>Would you like to explore this career further?</legend>
          ${FUTURE.map(([v, l]) => `<label class="radio"><input type="radio" name="future_interest" value="${v}"> ${esc(l)}</label>`).join('')}</fieldset>
        <label>Anything else? (optional)<textarea name="comment" rows="3" maxlength="500"></textarea></label>
      </div>
      ${up ? `<div class="card"><h2 style="margin-top:0">Optional: share your work</h2>
        <p class="muted small">Uploads are private to you. You can skip this step.</p>
        <input type="file" id="file" accept="image/png,image/jpeg,image/webp">
        <img id="preview" class="preview-img" alt="Preview of your uploaded image" hidden>
        <div class="row"><button type="button" class="btn btn-outline" id="upl-btn">Upload</button><button type="button" class="btn btn-ghost" id="upl-remove">Remove</button></div>
        <p id="upl-status" class="small muted" role="status"></p>
        <label>Describe your process (optional)<textarea name="reflection" rows="4" maxlength="1500" placeholder="What did you try, and why?"></textarea></label>
      </div>` : ''}
      <button class="btn btn-primary wide" type="submit">Save my reflection</button>
    </form>`;
  if (up) bindUpload(d);
  $('#rev').onsubmit = async e => {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.target).entries());
    try {
      if (up && b.reflection && b.reflection.trim()) await api('PUT', `/ditl/${d.slug}/reflection`, { text: b.reflection });
      const r = await api('POST', `/ditl/${d.slug}/review`, { enjoyment: b.enjoyment, future_interest: b.future_interest, favorite: b.favorite, difficult: b.difficult, comment: b.comment });
      dayDone(d, r.summary);
    } catch (err) { dayReview(d, err.message); }
  };
}

function bindUpload(d) {
  const input = $('#file'), prev = $('#preview'), status = $('#upl-status');
  let url = null;
  input.onchange = () => {
    const f = input.files[0];
    if (!f) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) { status.textContent = 'Please choose a PNG, JPG or WEBP image.'; input.value = ''; return; }
    if (f.size > 5 * 1024 * 1024) { status.textContent = 'Please choose an image under 5 MB.'; input.value = ''; return; }
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(f);
    prev.src = url; prev.hidden = false;
    status.textContent = 'Preview ready. Click Upload to save it privately.';
  };
  $('#upl-btn').onclick = async () => {
    const f = input.files[0];
    if (!f) { status.textContent = 'Choose an image first.'; return; }
    try { await api('POST', `/ditl/${d.slug}/upload`, undefined, { type: f.type, body: f }); status.textContent = 'Your artwork has been saved privately.'; }
    catch (err) { status.textContent = err.message; }
  };
  $('#upl-remove').onclick = async () => {
    input.value = ''; prev.hidden = true; prev.removeAttribute('src');
    try { await api('DELETE', `/ditl/${d.slug}/upload`); status.textContent = 'Removed.'; }
    catch (err) { status.textContent = err.message; }
  };
}

function dayDone(d, summary) {
  app.innerHTML = `<h1>Thank you for experiencing a day as a ${esc(d.title)}</h1>
    <div class="card"><p>${esc(summary)}</p><p class="muted small">Your reflection has been saved.</p></div>
    <div class="row">
      <a class="btn btn-primary" href="#/report">View My Career Report</a>
      <a class="btn btn-outline" href="#/day">Try Another Career</a>
      <a class="btn btn-outline" href="#/dashboard">Return to Dashboard</a>
    </div>`;
}

// ---------- Dashboard, report, universities ----------
async function dashboard() {
  const [r, pers, saved, av, ach, nxt] = await Promise.all([
    api('GET', '/report'), api('GET', '/personality'), api('GET', '/reports'),
    api('GET', '/avatar').catch(() => null), api('GET', '/achievements').catch(() => null), api('GET', '/next-activity').catch(() => null),
  ]);
  const simsDone = r.progress.filter(p => p.sim === 'completed').length, daysDone = r.progress.filter(p => p.day === 'completed').length;
  const total = r.progress.length;
  const persStatus = pers.result ? 'completed' : pers.attempt ? 'in_progress' : 'not_started';
  const unfinished = r.progress.find(p => p.sim === 'in_progress') ? { href: '#/sim/' + r.progress.find(p => p.sim === 'in_progress').slug }
    : r.progress.find(p => p.day === 'in_progress') ? { href: '#/day/' + r.progress.find(p => p.day === 'in_progress').slug } : null;
  const first = me.full_name.split(' ')[0];
  app.innerHTML = `
    ${notice ? alertBox(notice, 'success') : ''}
    <section class="card explorer-hero" aria-label="Your Explorer">
      <div class="hero-art">${av ? avatarImg(av.avatar) : ''}</div>
      <div>
        <h1 style="margin-top:0">Welcome back, ${esc(first)}</h1>
        ${av && av.saved ? `<p class="explorer-tag">Explorer: <b>${esc(av.avatar.explorer_name)}</b></p>` : '<p class="muted">You have not chosen your Explorer yet. It only takes a minute and is entirely optional.</p>'}
        <p class="${r.personality ? '' : 'muted'}">${r.personality ? esc(r.personality.summary) : 'Complete Discover Yourself to see your personality summary here.'}</p>
        <div class="row"><a class="btn btn-outline" href="#/avatar">${av && av.saved ? 'Customize My Explorer' : 'Choose My Explorer'}</a><a class="btn btn-outline" href="#/report">My Career Passport</a></div>
      </div>
    </section>
    ${nxt ? `<section class="card next" aria-labelledby="next-h"><p class="eyebrow">Recommended next activity</p><h2 id="next-h" style="margin:0 0 4px">${esc(nxt.next.title)}</h2><p class="muted" style="margin:0 0 10px">${esc(nxt.next.text)}</p><a class="btn btn-primary" href="${esc(nxt.next.href)}">${esc(nxt.next.cta)}</a></section>` : ''}
    <div class="grid three stats" aria-label="Career exploration progress">
      <div class="card stat"><b>${r.overview.careers_explored}</b><span>of ${total} careers explored</span></div>
      <div class="card stat"><b>${simsDone}</b><span>of ${total} simulations completed</span></div>
      <div class="card stat"><b>${daysDone}</b><span>of ${total} days in the life completed</span></div>
    </div>
    <h2>Achievements${ach ? ` <span class="muted small">${ach.unlocked_count} of ${ach.total} earned</span>` : ''}</h2>
    ${achievementsHtml(ach)}
    <div class="row between"><p class="muted">Your progress is saved. You can leave and continue any time.</p>
      ${unfinished ? `<a class="btn btn-primary" href="${unfinished.href}">Continue unfinished simulation</a>` : ''}</div>
    <a class="card feature" href="#/discover"><div><h2 style="margin-top:0">Discover Yourself</h2><p class="muted">Explore your interests, preferences, and the way you approach different situations.</p>${pill(persStatus)}</div><span class="btn btn-outline">${pers.result ? 'View results' : 'Continue'}</span></a>
    <h2>Career Simulations</h2>
    <div class="grid">${r.progress.map(p => `<a class="card" href="#/careers/${p.slug}"><h3>${esc(p.name)}</h3><p class="small">Questionnaire ${pill(p.sim)}</p><p class="small">Day in the Life ${pill(p.day)}</p></a>`).join('')}</div>
    <h2>Report cards</h2>
    ${saved.reports.length
      ? `<ul class="list">${saved.reports.map(x => `<li>Saved on ${esc(new Date(x.created_at.replace(' ', 'T') + 'Z').toLocaleDateString())}</li>`).join('')}</ul>`
      : '<p class="muted">No saved report cards yet. Complete a simulation, then open <a href="#/report">My Report</a>.</p>'}
    <h2>Find Your Next Step</h2><p><a href="#/universities">Explore universities and institutes</a> related to your interests.</p>`;
  notice = '';
  announceNewBadges(ach);
}

async function report() {
  const [r, av, ach] = await Promise.all([api('GET', '/report'), api('GET', '/avatar').catch(() => null), api('GET', '/achievements').catch(() => null)]);
  const o = r.overview;
  const simsDone = r.careers.filter(c => c.simulation === 'completed'), daysDone = r.careers.filter(c => c.day === 'completed');
  const reflections = r.careers.flatMap(c => c.open_responses.filter(x => x.source === 'Day reflection').map(x => ({ career: c.name, text: x.answer })));
  const title = av && av.saved ? av.avatar.explorer_name : o.name;
  app.innerHTML = `
    <section class="card passport-head">
      <div class="passport-art">${av ? avatarImg(av.avatar) : ''}</div>
      <div>
        <p class="eyebrow">SimPath Career Passport</p>
        <h1 style="margin-top:0">${esc(title)}</h1>
        <p class="muted">${esc(o.name)} · Report date ${esc(o.date)}</p>
        <p class="small muted">A personal record of what you have explored. It is career exploration, not a prediction or a recommendation about what you must do.</p>
        <div class="row no-print"><button class="btn btn-primary" id="print" type="button">Print / Save as PDF</button><a class="btn btn-outline" href="#/avatar">${av && av.saved ? 'Customize My Explorer' : 'Choose My Explorer'}</a></div>
      </div>
    </section>
    <div class="grid three stats">
      <div class="card stat"><b>${o.careers_explored}</b><span>careers explored</span></div>
      <div class="card stat"><b>${simsDone.length}</b><span>career simulations completed</span></div>
      <div class="card stat"><b>${daysDone.length}</b><span>Day in the Life activities completed</span></div>
    </div>
    <div class="card no-print"><h3 style="margin-top:0">Saved report</h3><button class="btn btn-outline" id="save">Save this report</button><p id="saved" class="small muted"></p></div>
    <h2>Achievements${ach ? ` <span class="muted small">${ach.unlocked_count} of ${ach.total} earned</span>` : ''}</h2>
    ${achievementsHtml(ach)}
    <h2>Completed activities</h2>
    <div class="grid three">
      <div class="card"><h3>Career simulations</h3>${simsDone.length ? `<ul>${simsDone.map(c => `<li>${esc(c.name)}</li>`).join('')}</ul>` : '<p class="muted small">None completed yet.</p>'}</div>
      <div class="card"><h3>Day in the Life</h3>${daysDone.length ? `<ul>${daysDone.map(c => `<li>${esc(c.name)}</li>`).join('')}</ul>` : '<p class="muted small">None completed yet.</p>'}</div>
    </div>
    <h2>Personality exploration summary</h2>
    <div class="card">${r.personality ? `<p>${esc(r.personality.summary)}</p><p class="muted small">Activities to explore: ${r.personality.activities.map(esc).join(', ')}</p>` : '<p class="muted">Complete Discover Yourself to see this section.</p>'}</div>
    <h2>Career exploration summary</h2>
    ${r.careers.length ? r.careers.map(c => `<div class="card"><h3>${esc(c.name)}</h3>
        <p class="small">Simulation ${pill(c.simulation)} · Day in the Life ${pill(c.day)}</p>
        ${c.enjoyment ? `<p><b>Enjoyment:</b> ${esc(c.enjoyment)}</p>` : '<p class="muted small">Day review not yet completed.</p>'}
        ${c.favorite ? `<p><b>Activity you enjoyed:</b> ${esc(c.favorite)}</p>` : ''}
        ${c.difficult ? `<p><b>Felt challenging:</b> ${esc(c.difficult)}</p>` : ''}
        ${c.interest ? `<p><b>Interest in exploring further:</b> ${esc(c.interest)}</p>` : ''}
        ${c.open_responses.length ? `<details><summary>Your saved written responses (${c.open_responses.length})</summary>${c.open_responses.map(x => `<p><b>${esc(x.question)}</b><br>${esc(x.answer)}<br><span class="muted small">${x.words} words</span></p>`).join('')}</details>` : ''}
      </div>`).join('') : '<div class="card"><p class="muted">Complete a simulation to see your career summary.</p></div>'}
    <h2>Your saved reflections</h2>
    ${reflections.length ? reflections.map(x => `<div class="card"><h3>${esc(x.career)}</h3><p>${esc(x.text)}</p></div>`).join('') : '<div class="card"><p class="muted">No reflections saved yet.</p></div>'}
    <h2>Skills and interests</h2>
    <div class="grid three">
      <div class="card"><h3>Shown in your choices</h3><p class="small muted">Based on reasoned answers in completed Day in the Life tasks.</p><ul>${r.skills.demonstrated.map(s => `<li>${esc(s)}</li>`).join('') || '<li class="muted">Not enough completed tasks yet.</li>'}</ul></div>
      <div class="card"><h3>Areas to explore</h3><p class="small muted">Potential interests, not yet demonstrated.</p><ul>${r.skills.to_explore.map(s => `<li>${esc(s)}</li>`).join('') || '<li class="muted">Nothing to show yet.</li>'}</ul></div>
    </div>
    <h2>Written response feedback</h2>
    <div class="card"><p id="ai-msg">${esc(r.ai_feedback.message)}</p><button class="btn btn-outline no-print" id="ai-btn">Get AI feedback on my written answers</button></div>
    <h2>Career suggestions</h2>
    <div class="grid">${r.suggestions.length ? r.suggestions.map(s => `<div class="card"><h3>${esc(s.name)}</h3><p class="small">${esc(s.reason)}</p><a class="no-print" href="#/careers">Explore this career</a></div>`).join('') : '<div class="card"><p class="muted">No new suggestions yet. You can explore any career.</p></div>'}</div>
    <h2>Next steps</h2>
    <div class="card"><ul>${r.next_steps.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <p class="muted small">${esc(r.disclaimer)}</p>
    <div class="row no-print"><a class="btn btn-outline" href="#/dashboard">Return to Dashboard</a></div>`;
  $('#print').onclick = () => window.print();
  announceNewBadges(ach);
  $('#ai-btn').onclick = async () => {
    const m = $('#ai-msg'); m.textContent = 'Preparing feedback…';
    try {
      const f = await api('POST', '/report/ai-feedback');
      if (!f.configured || !f.strengths) { m.textContent = f.message || ''; return; }
      m.innerHTML = `<b>Strengths</b><ul>${f.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <b>Areas to grow</b><ul>${f.growth_areas.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <span class="muted small">${esc(f.note)}</span>`;
    } catch (err) { m.textContent = err.message; }
  };
  $('#save').onclick = async () => {
    try { const s = await api('POST', '/report/save'); $('#saved').textContent = s.message; }
    catch (err) { $('#saved').textContent = err.message; }
  };
}

// ---------- Avatar Studio ----------
async function avatarStudio() {
  const d = await api('GET', '/avatar');
  const o = d.options, rec = d.recommendation;
  let saved = d.saved ? { ...d.avatar } : null;
  const draft = { avatar_id: d.avatar.avatar_id, background_id: d.avatar.background_id, frame_id: d.avatar.frame_id, accessory_id: d.avatar.accessory_id, explorer_name: d.avatar.explorer_name };
  if (!d.saved && rec.available) { draft.background_id = rec.background_id; draft.frame_id = rec.frame_id; }
  const KEYS = ['avatar_id', 'background_id', 'frame_id', 'accessory_id', 'explorer_name'];
  const chip = (group, id, label, extra = '') => `<button type="button" class="chip" data-group="${group}" data-id="${esc(id)}" aria-pressed="false" ${extra}>${label}</button>`;
  const nameOf = (list, id) => (list.find(x => x.id === id) || {}).name || id;
  const suggestion = rec.available
    ? `<section class="card suggest" aria-labelledby="sug-h"><h2 id="sug-h" style="margin-top:0">A theme idea for you</h2><p>${esc(rec.message)}</p>
        <div class="row"><button type="button" class="btn btn-outline" id="apply-rec">Try ${esc(nameOf(o.backgrounds, rec.background_id))} + ${esc(nameOf(o.frames, rec.frame_id))}</button></div>
        ${d.saved ? '<p class="muted small">Your saved Explorer is unchanged until you press Save Explorer.</p>' : ''}</section>`
    : `<section class="card suggest"><p class="muted" style="margin:0">${esc(rec.message)}</p></section>`;
  app.innerHTML = `<h1>My Explorer</h1>
    <p class="lead">Pick a character, give them a name and make them yours. You can change it whenever you like. It is optional and does not affect any career activity.</p>
    <div id="studio-msg" aria-live="polite"></div>
    <div class="studio">
      <section class="card studio-preview" aria-label="Preview">
        <div class="stage"><img id="pv" class="avatar-img" width="400" height="440" alt=""></div>
        <p class="explorer-name" id="pv-name"></p>
        <p class="small muted" id="dirty" role="status"></p>
      </section>
      <div class="studio-controls">
        ${suggestion}
        <section class="card"><h2 style="margin-top:0">Character</h2>
          <div class="char-grid" role="group" aria-label="Choose a character">${o.avatars.map(a => `<button type="button" class="char-card" data-group="avatar_id" data-id="${esc(a.id)}" aria-pressed="false"><img data-card="${esc(a.id)}" width="400" height="440" alt="${esc(a.description)}"><span>${esc(a.name)}</span><span class="check" aria-hidden="true">✓ Selected</span></button>`).join('')}</div>
        </section>
        <section class="card"><h2 style="margin-top:0">Name</h2>
          <label for="ename">Explorer name</label>
          <input id="ename" maxlength="20" autocomplete="off" aria-describedby="ename-help ename-err" value="${esc(draft.explorer_name)}">
          <p class="small muted" id="ename-help">Up to 20 characters: letters, numbers, spaces, apostrophes, full stops and hyphens.</p>
          <p class="small field-err" id="ename-err" role="alert"></p>
        </section>
        <section class="card"><h2 style="margin-top:0">Background</h2><div class="chips" role="group" aria-label="Background theme">${o.backgrounds.map(b => chip('background_id', b.id, `<span class="swatch" style="background:linear-gradient(${b.colors[0]},${b.colors[1]})"></span>${esc(b.name)}`)).join('')}</div>
          <h2>Frame</h2><div class="chips" role="group" aria-label="Decorative frame">${o.frames.map(f => chip('frame_id', f.id, esc(f.name))).join('')}</div>
          <h2>Accessory</h2><div class="chips" role="group" aria-label="Accessory">${o.accessories.map(a => chip('accessory_id', a.id, esc(a.name))).join('')}</div>
        </section>
        <div class="row"><button class="btn btn-primary" id="save-av" type="button">Save Explorer</button><a class="btn btn-ghost" href="#/dashboard">Back to dashboard</a></div>
      </div>
    </div>`;
  const pv = $('#pv'), nameIn = $('#ename');
  const accTxt = () => draft.accessory_id !== 'none' ? `, wearing ${nameOf(o.accessories, draft.accessory_id).toLowerCase()}` : '';
  const dirty = () => !saved || KEYS.some(k => saved[k] !== draft[k]);
  function paint() {
    pv.src = artUrl(draft.avatar_id, draft.background_id, draft.frame_id, draft.accessory_id);
    pv.alt = `${draft.explorer_name || 'Your Explorer'}: ${(o.avatars.find(a => a.id === draft.avatar_id) || {}).description || 'a SimPath Explorer'}${accTxt()}`;
    $('#pv-name').textContent = draft.explorer_name.trim() || 'Your Explorer';
    app.querySelectorAll('[data-card]').forEach(im => { im.src = artUrl(im.dataset.card, draft.background_id, 'none', 'none'); });
    app.querySelectorAll('[data-group]').forEach(b => b.setAttribute('aria-pressed', String(draft[b.dataset.group] === b.dataset.id)));
    $('#dirty').textContent = !saved ? 'Not saved yet. Press Save Explorer to keep this look.' : dirty() ? 'You have unsaved changes.' : 'Saved.';
  }
  app.querySelectorAll('[data-group]').forEach(b => b.onclick = () => { draft[b.dataset.group] = b.dataset.id; paint(); });
  nameIn.oninput = () => { draft.explorer_name = nameIn.value; $('#ename-err').textContent = ''; paint(); };
  const ar = $('#apply-rec'); if (ar) ar.onclick = () => { draft.background_id = rec.background_id; draft.frame_id = rec.frame_id; paint(); };
  $('#save-av').onclick = async e => {
    const btn = e.currentTarget, nm = nameIn.value.replace(/\s+/g, ' ').trim();
    $('#studio-msg').innerHTML = '';
    if (!nm) { $('#ename-err').textContent = 'Please give your Explorer a name.'; nameIn.focus(); return; }
    btn.disabled = true; btn.textContent = 'Saving…';
    try {
      const r = await api('PUT', '/avatar', { ...draft, explorer_name: nm });
      saved = { ...r.avatar }; Object.assign(draft, Object.fromEntries(KEYS.map(k => [k, r.avatar[k]]))); nameIn.value = draft.explorer_name;
      paint(); $('#studio-msg').innerHTML = alertBox(r.message || 'Your Explorer has been saved.', 'success');
    } catch (err) {
      if (err.status === 401) { location.hash = '#/login'; return; }
      $('#studio-msg').innerHTML = alertBox(err.message, 'error');
    } finally { btn.disabled = false; btn.textContent = 'Save Explorer'; }
  };
  paint();
}

async function universities() {
  const cats = await api('GET', '/careers');
  const flat = cats.groups.flatMap(g => g.simulations);
  const params = new URLSearchParams((location.hash.split('?')[1]) || '');
  const pref = me ? (await api('GET', '/preferences')).preferences : {};
  const sel = params.get('career') || '';
  app.innerHTML = `<h1>Find Your Next Step</h1>
    <p class="lead">Explore universities and institutes that offer programs related to your interests.</p>
    <form id="uf" class="card filters">
      <label>Career<select name="career"><option value="">All careers</option>${flat.map(s => `<option value="${s.slug}" ${s.slug === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      <label>Show institutions in<select name="region">
        <option value="either">Pakistan and international</option><option value="pakistan">Pakistan</option><option value="international">International</option></select></label>
      ${me ? `<details><summary>Optional preferences (skip any you like)</summary>
        <div class="grid three">
          <label>Study level<select name="study_level"><option value="">Any</option><option value="undergraduate">Undergraduate</option><option value="postgraduate">Postgraduate</option><option value="diploma">Diploma</option></select></label>
          <label>Budget range<select name="budget"><option value="">Any</option><option value="low">Lower</option><option value="medium">Medium</option><option value="high">Higher</option><option value="not_sure">Not sure</option></select></label>
          <label>Institution type<select name="institution_type"><option value="">Any</option><option value="public">Public</option><option value="private">Private</option><option value="either">Either</option></select></label>
          <label>Field of study<input name="field" maxlength="80" placeholder="For example, computing"></label>
          <label class="radio"><input type="checkbox" name="scholarship"> I am interested in scholarships</label>
        </div></details>` : '<p class="muted small"><a href="#/login">Log in</a> to save optional preferences.</p>'}
      <div class="row"><button class="btn btn-primary" type="submit">Show institutions</button></div>
    </form>
    <div id="err"></div><div id="results"></div>`;
  if (me) {
    const setVal = (n, v) => { const el = document.querySelector(`[name="${n}"]`); if (el && v != null) el.value = v; };
    setVal('study_level', pref.study_level); setVal('budget', pref.budget); setVal('institution_type', pref.institution_type); setVal('field', pref.field);
    const sc = document.querySelector('[name="scholarship"]'); if (sc) sc.checked = !!pref.scholarship;
    if (pref.region) setVal('region', pref.region);
  }
  const instCard = (i, career) => `<div class="card inst"><h3>${esc(i.name)}</h3><p class="muted small">${esc(i.country)}</p>
    <p>Listed as relevant to ${esc(career || 'your selected interests')}.</p>
    <p class="small muted">Program names, fees, eligibility and scholarships: confirm on the official website.${i.verified ? '' : ' Not yet verified in this installation.'}</p>
    <a class="btn btn-outline" href="${esc(i.website)}" target="_blank" rel="noopener noreferrer">Official website</a></div>`;
  const show = async () => {
    const f = Object.fromEntries(new FormData($('#uf')).entries());
    try {
      if (me) {
        await api('PUT', '/preferences', { study_level: f.study_level, region: f.region === 'either' ? 'either' : f.region, budget: f.budget, institution_type: f.institution_type, field: f.field, scholarship: !!f.scholarship });
      }
      const r = await api('GET', `/institutions${f.career ? `?career=${encodeURIComponent(f.career)}` : ''}`);
      $('#err').innerHTML = '';
      const list = arr => arr.length ? `<div class="grid">${arr.map(i => instCard(i, r.career)).join('')}</div>` : '<p class="muted">No options in our current list for this selection.</p>';
      $('#results').innerHTML = `${r.notes.map(n => alertBox(n, 'info')).join('')}
        ${f.region !== 'international' ? `<h2>Universities and institutes in Pakistan</h2>${list(r.pakistan)}` : ''}
        ${f.region !== 'pakistan' ? `<h2>International universities and institutes</h2>${list(r.international)}` : ''}`;
    } catch (err) { $('#err').innerHTML = alertBox(err.message, 'error'); }
  };
  $('#uf').onsubmit = e => { e.preventDefault(); show(); };
  show();
}

// ---------- Router ----------
const routes = [
  [/^#?\/?$/, () => landing()],
  [/^#\/login$/, () => login()],
  [/^#\/register$/, () => register()],
  [/^#\/dashboard$/, guard(() => dashboard())],
  [/^#\/discover$/, guard(() => discover())],
  [/^#\/careers$/, () => careers()],
  [/^#\/careers\/group\/([\w-]+)$/, m => groupPage(m[1])],
  [/^#\/careers\/([\w-]+)$/, m => careerPage(m[1])],
  [/^#\/sim\/([\w-]+)$/, guard(m => simPage(m[1]))],
  [/^#\/day$/, () => dayList()],
  [/^#\/day\/([\w-]+)$/, guard(m => dayPage(m[1]))],
  [/^#\/report$/, guard(() => report())],
  [/^#\/passport$/, guard(() => report())],
  [/^#\/avatar$/, guard(() => avatarStudio())],
  [/^#\/universities/, () => universities()],
];

async function route() {
  const hash = location.hash || '#/';
  const hit = routes.find(([re]) => re.test(hash));
  if (!hit) { app.innerHTML = alertBox('This page could not be found.', 'error'); return; }
  app.innerHTML = '<p class="muted">Loading…</p>';
  try { await hit[1](hash.match(hit[0])); }
  catch (err) {
    if (err.status === 401) { location.hash = '#/login'; return; }
    app.innerHTML = alertBox(err.message, 'error');
  }
  markNav();
  window.scrollTo(0, 0);
}

// Make the Career Passport print cleanly: expand collapsed written responses while printing.
window.addEventListener('beforeprint', () => document.querySelectorAll('#app details').forEach(d => { d.dataset.wasOpen = d.open ? '1' : ''; d.open = true; }));
window.addEventListener('afterprint', () => document.querySelectorAll('#app details').forEach(d => { d.open = d.dataset.wasOpen === '1'; }));

(async () => {
  try { me = (await api('GET', '/auth/me')).user; } catch { me = null; }
  renderNav();
  window.addEventListener('hashchange', route);
  route();
})();
})();
