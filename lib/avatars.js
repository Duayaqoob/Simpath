'use strict';
// SimPath Explorer avatars: catalogue, validation, SVG composition and the /api/avatar routes.
// Works entirely offline. It uses no AI service and never sends anything to a third party.
const fs = require('fs');
const path = require('path');

const ASSETS = path.join(__dirname, '..', 'public', 'assets');

const AVATARS = [
  { id: 'mira', name: 'Mira', description: 'Mira, a gentle chibi girl with long chestnut hair and a lavender hoodie' },
  { id: 'hana', name: 'Hana', description: 'Hana, a cheerful chibi girl with dark twin tails and a cream knit sweater' },
  { id: 'kai', name: 'Kai', description: 'Kai, a friendly chibi boy with spiky dark brown hair and a sky blue hoodie' },
  { id: 'ren', name: 'Ren', description: 'Ren, a soft-spoken chibi boy with fluffy honey blond hair and a mint striped sweater' },
];
const BACKGROUNDS = [
  { id: 'lavender', name: 'Lavender', colors: ['#EFE9FF', '#D6C9FF'] },
  { id: 'sky', name: 'Sky Blue', colors: ['#E6F4FF', '#B9DCFA'] },
  { id: 'peach', name: 'Peach', colors: ['#FFF0E6', '#FFD0B8'] },
  { id: 'mint', name: 'Mint', colors: ['#E6F9EF', '#B8EBD2'] },
];
const FRAMES = [
  { id: 'none', name: 'No frame' },
  { id: 'stars', name: 'Stars' },
  { id: 'clouds', name: 'Clouds' },
  { id: 'flowers', name: 'Flowers' },
];
const ACCESSORIES = [
  { id: 'none', name: 'None' },
  { id: 'glasses', name: 'Glasses' },
  { id: 'headphones', name: 'Headphones' },
  { id: 'star-clip', name: 'Star hair clip' },
];
const DEFAULT_AVATAR = { avatar_id: 'mira', background_id: 'lavender', frame_id: 'stars', accessory_id: 'none', explorer_name: 'Explorer' };

// Optional, never-forced theme suggestions for the four existing Discover Yourself dimensions.
const THEME_FOR = {
  analytical: { background_id: 'sky', frame_id: 'stars' },
  helping: { background_id: 'peach', frame_id: 'flowers' },
  creative: { background_id: 'lavender', frame_id: 'stars' },
  practical: { background_id: 'mint', frame_id: 'clouds' },
};

const ids = list => new Set(list.map(x => x.id));
const VALID = { avatar_id: ids(AVATARS), background_id: ids(BACKGROUNDS), frame_id: ids(FRAMES), accessory_id: ids(ACCESSORIES) };
const LABEL = { avatar_id: 'character', background_id: 'background', frame_id: 'frame', accessory_id: 'accessory' };
const nameOf = (list, id) => (list.find(x => x.id === id) || {}).name || id;

const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} '’.-]*$/u;
const NAME_MAX = 20;

// Returns { value } or { error }. Whitespace is trimmed and collapsed. Only letters, digits, spaces, apostrophes, full stops and hyphens are allowed.
function validateName(input) {
  if (typeof input !== 'string') return { error: 'Please give your Explorer a name.' };
  const v = input.replace(/\s+/g, ' ').trim();
  if (!v) return { error: 'Please give your Explorer a name.' };
  if ([...v].length > NAME_MAX) return { error: `Explorer names can be up to ${NAME_MAX} characters.` };
  if (!NAME_RE.test(v)) return { error: 'Use letters, numbers, spaces, apostrophes, full stops or hyphens in the name.' };
  return { value: v };
}

function validateSelection(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Invalid request.' };
  const out = {};
  for (const key of Object.keys(VALID)) {
    const v = body[key];
    if (typeof v !== 'string' || !VALID[key].has(v)) return { error: `Please choose a valid ${LABEL[key]}.` };
    out[key] = v;
  }
  const n = validateName(body.explorer_name);
  if (n.error) return { error: n.error };
  out.explorer_name = n.value;
  return { value: out };
}

// ---------- SVG composition (everything is read from local files once) ----------
const read = f => fs.readFileSync(path.join(ASSETS, f), 'utf8');
const inner = svg => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>[\s\S]*?<\/title>/, '');
const CHAR_INNER = Object.fromEntries(AVATARS.map(a => [a.id, inner(read(`avatars/${a.id}.svg`))]));
const FRAME_INNER = Object.fromEntries(FRAMES.filter(f => f.id !== 'none').map(f => [f.id, inner(read(`frames/${f.id}.svg`))]));

function renderSvg({ avatar_id, background_id, frame_id, accessory_id }) {
  const bg = BACKGROUNDS.find(b => b.id === background_id);
  const a = AVATARS.find(x => x.id === avatar_id);
  let ch = CHAR_INNER[avatar_id];
  if (accessory_id !== 'none') ch = ch.replace(`id="acc-${accessory_id}" display="none"`, `id="acc-${accessory_id}"`);
  const label = `${a.description}${accessory_id !== 'none' ? `, wearing ${nameOf(ACCESSORIES, accessory_id).toLowerCase()}` : ''}, on a ${bg.name.toLowerCase()} background`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 440" width="400" height="440" role="img" aria-label="${label}">
<title>${a.name}</title>
<defs><linearGradient id="sp-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg.colors[0]}"/><stop offset="1" stop-color="${bg.colors[1]}"/></linearGradient></defs>
<rect width="400" height="440" rx="34" fill="url(#sp-bg)"/>
<circle cx="70" cy="96" r="64" fill="#FFFFFF" opacity=".22"/><circle cx="344" cy="334" r="84" fill="#FFFFFF" opacity=".18"/><circle cx="330" cy="74" r="30" fill="#FFFFFF" opacity=".25"/>
<ellipse cx="200" cy="418" rx="150" ry="26" fill="#FFFFFF" opacity=".35"/>
${frame_id !== 'none' ? FRAME_INNER[frame_id] : ''}
${ch}
</svg>
`;
}

const imageUrl = sel => `/api/avatar-art/${sel.avatar_id}.svg?background=${sel.background_id}&frame=${sel.frame_id}&accessory=${sel.accessory_id}`;

function recommendation(result) {
  const none = { available: false, message: 'Finish Discover Yourself to get an optional theme suggestion. Until then, choose any character, colour, frame or accessory you like.' };
  if (!result || !Array.isArray(result.counts)) return none;
  const max = Math.max(...result.counts.map(c => c.count));
  if (!(max > 0)) return none;
  const tied = result.counts.filter(c => c.count === max);
  const top = tied[0];
  const theme = THEME_FOR[top.key];
  if (!theme) return none;
  const bg = nameOf(BACKGROUNDS, theme.background_id), fr = nameOf(FRAMES, theme.frame_id);
  const basis = tied.length > 1
    ? `Your responses were close between ${tied.map(t => t.label.toLowerCase()).join(' and ')}, so we picked a theme from the first.`
    : `Your strongest observed tendency was ${top.label.toLowerCase()}.`;
  return {
    available: true, dimension: top.key, label: top.label, background_id: theme.background_id, frame_id: theme.frame_id,
    message: `${basis} ${bg} with the ${fr.toLowerCase()} frame is a suggestion only. Every character and theme is open to you.`,
  };
}

function mount(app, { db, requireAuth, personalityResult, fail }) {
  const getStmt = db.prepare('SELECT avatar_id, background_id, frame_id, accessory_id, explorer_name, updated_at FROM user_avatars WHERE user_id = ?');
  const upsert = db.prepare(`INSERT INTO user_avatars (user_id, avatar_id, background_id, frame_id, accessory_id, explorer_name, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET avatar_id = excluded.avatar_id, background_id = excluded.background_id, frame_id = excluded.frame_id,
      accessory_id = excluded.accessory_id, explorer_name = excluded.explorer_name, updated_at = excluded.updated_at`);

  const payload = uid => {
    const row = getStmt.get(uid);
    const avatar = row ? { ...row } : { ...DEFAULT_AVATAR, updated_at: null };
    avatar.image_url = imageUrl(avatar);
    const acc = avatar.accessory_id !== 'none' ? `, wearing ${nameOf(ACCESSORIES, avatar.accessory_id).toLowerCase()}` : '';
    avatar.alt = `${avatar.explorer_name}, your Explorer: ${(AVATARS.find(a => a.id === avatar.avatar_id) || AVATARS[0]).description}${acc}`;
    return {
      saved: !!row, avatar,
      options: {
        avatars: AVATARS.map(a => ({ id: a.id, name: a.name, description: a.description })),
        backgrounds: BACKGROUNDS, frames: FRAMES, accessories: ACCESSORIES,
      },
      // The recommendation is read-only. It never changes a saved avatar.
      recommendation: recommendation(personalityResult(uid)),
    };
  };

  app.get('/api/avatar', requireAuth, (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(payload(req.user.id));
  });

  // The user is always identified by the session (req.user.id). Any user id in the request body is ignored.
  app.put('/api/avatar', requireAuth, (req, res) => {
    const v = validateSelection(req.body);
    if (v.error) return fail(res, 400, v.error);
    const s = v.value;
    try {
      upsert.run(req.user.id, s.avatar_id, s.background_id, s.frame_id, s.accessory_id, s.explorer_name);
    } catch (err) {
      console.error(err);
      return fail(res, 500, 'We could not save your Explorer. Please try again.');
    }
    res.json({ ...payload(req.user.id), message: 'Your Explorer has been saved.' });
  });

  // Public, allowlisted artwork composer. It contains no user data.
  app.get('/api/avatar-art/:id.svg', (req, res) => {
    const sel = {
      avatar_id: req.params.id,
      background_id: typeof req.query.background === 'string' ? req.query.background : DEFAULT_AVATAR.background_id,
      frame_id: typeof req.query.frame === 'string' ? req.query.frame : 'none',
      accessory_id: typeof req.query.accessory === 'string' ? req.query.accessory : 'none',
    };
    for (const k of Object.keys(VALID)) if (!VALID[k].has(sel[k])) return fail(res, 404, 'Artwork not found.');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('image/svg+xml').send(renderSvg(sel));
  });
}

module.exports = { mount, validateName, validateSelection, recommendation, renderSvg, AVATARS, BACKGROUNDS, FRAMES, ACCESSORIES, DEFAULT_AVATAR, THEME_FOR };
