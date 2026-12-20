'use strict';
// Development tool: regenerates the four original SimPath Explorer SVGs and the three decorative frames.
// Usage: node tools/generate-avatars.js
// All artwork is original, hand-constructed vector geometry. Nothing is copied or traced from any existing character.
const fs = require('fs');
const path = require('path');

const W = 400, H = 440;
const OUT = path.join(__dirname, '..', 'public', 'assets');

const FACE = 'M108,160 C108,100 150,84 200,84 C250,84 292,100 292,160 C292,215 252,256 200,256 C148,256 108,215 108,160 Z';

function eye(cx, p, id) {
  const lash = p.lash;
  const flick = cx < 200
    ? `<path d="M${cx - 22},171 q-7,-1 -10,-8" stroke="${lash}" stroke-width="4" stroke-linecap="round" fill="none"/>`
    : `<path d="M${cx + 22},171 q7,-1 10,-8" stroke="${lash}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  return `<g>
    <ellipse cx="${cx}" cy="181" rx="21" ry="25" fill="#FFFFFF"/>
    <ellipse cx="${cx}" cy="184" rx="17.5" ry="22" fill="url(#${id}-iris)"/>
    <ellipse cx="${cx}" cy="187" rx="8.5" ry="12.5" fill="${lash}"/>
    <ellipse cx="${cx}" cy="196" rx="11" ry="5" fill="#FFFFFF" opacity=".28"/>
    <circle cx="${cx - 6.5}" cy="174" r="6.5" fill="#FFFFFF"/>
    <circle cx="${cx + 7}" cy="192" r="3" fill="#FFFFFF" opacity=".9"/>
    <path d="M${cx - 22},172 C${cx - 16},154 ${cx + 16},154 ${cx + 22},172" stroke="${lash}" stroke-width="5" stroke-linecap="round" fill="none"/>
    <path d="M${cx - 17},205 Q${cx},212 ${cx + 17},205" stroke="${lash}" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".45"/>
    ${flick}
  </g>`;
}

function brows(p, raise = 0) {
  const y = 148 - raise;
  return `<path d="M142,${y + 3} Q158,${y - 6} 175,${y + 1}" stroke="${p.brow}" stroke-width="4.2" stroke-linecap="round" fill="none"/>
  <path d="M225,${y + 1} Q242,${y - 6} 258,${y + 3}" stroke="${p.brow}" stroke-width="4.2" stroke-linecap="round" fill="none"/>`;
}

function mouth(kind, p) {
  if (kind === 'grin') {
    return `<path d="M184,219 Q200,240 216,219 Q200,224 184,219 Z" fill="#C4524D" stroke="#9E3B3B" stroke-width="2" stroke-linejoin="round"/>
    <path d="M191,230 Q200,236 209,230 Q200,226 191,230 Z" fill="#F08C8C"/>`;
  }
  if (kind === 'w') {
    return `<path d="M188,222 Q194,230 200,223 Q206,230 212,222" stroke="${p.mouth}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  }
  if (kind === 'open') {
    return `<path d="M190,221 Q200,236 210,221 Q200,225 190,221 Z" fill="#C4524D"/><path d="M194,227 Q200,232 206,227 Q200,225 194,227 Z" fill="#F08C8C"/>`;
  }
  return `<path d="M187,221 Q200,234 213,221" stroke="${p.mouth}" stroke-width="3.2" stroke-linecap="round" fill="none"/>`;
}

function hairGrad(id, h) {
  return `<linearGradient id="${id}-hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${h.c1}"/><stop offset="1" stop-color="${h.c2}"/></linearGradient>
  <linearGradient id="${id}-hair2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${h.c1}"/><stop offset="1" stop-color="${h.c2}"/></linearGradient>`;
}

const strands = (list, color, w = 2, op = .35) => list.map(d => `<path d="${d}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" fill="none" opacity="${op}"/>`).join('');
const shine = (d, color) => `<path d="${d}" fill="${color}" opacity=".32"/>`;

// ---------- hair styles ----------
function hairLong(id, h) {
  const f = `url(#${id}-hair)`;
  return {
    back: `<path d="M100,150 C90,86 142,46 200,46 C260,46 310,86 300,150 C310,205 316,268 308,326 C302,354 278,358 262,350 C270,300 262,250 250,222 L150,222 C138,250 130,300 138,350 C122,358 98,354 92,326 C84,268 90,205 100,150 Z" fill="${f}"/>
      ${strands(['M110,200 C104,250 106,300 112,340', 'M290,200 C296,250 294,300 288,340', 'M128,230 C122,280 124,320 128,346', 'M272,230 C278,280 276,320 272,346'], h.c2, 2.2, .45)}`,
    front: `<path d="M96,168 C88,100 136,56 200,56 C268,56 312,100 304,168 C300,146 292,128 276,114 C270,132 252,146 232,150 C214,154 196,150 184,138 C176,150 158,158 144,166 C130,172 116,180 108,194 C100,188 96,180 96,168 Z" fill="${f}"/>
      <path d="M232,60 C262,70 290,96 296,140 C280,118 262,108 246,106 Z" fill="${h.c1}" opacity=".5"/>
      ${shine('M120,104 C150,70 250,66 286,100 C250,82 156,86 120,104 Z', h.hi)}
      ${strands(['M200,62 C196,92 186,122 170,146', 'M216,62 C218,92 222,120 236,148', 'M160,76 C150,100 140,130 118,170', 'M264,80 C280,100 288,124 292,152'], h.c2, 2, .4)}`,
    locks: `<path d="M108,140 C96,200 100,292 114,340 C130,330 136,304 134,272 C132,238 128,212 126,150 Z" fill="${f}"/>
      <path d="M292,140 C304,200 300,292 286,340 C270,330 264,304 266,272 C268,238 272,212 274,150 Z" fill="${f}"/>
      ${strands(['M114,210 C108,250 112,300 118,330', 'M286,210 C292,250 288,300 282,330'], h.c2, 2, .45)}`,
    fringeShadow: 'M96,168 C88,100 136,56 200,56 C268,56 312,100 304,168 C300,146 292,128 276,114 C270,132 252,146 232,150 C214,154 196,150 184,138 C176,150 158,158 144,166 C130,172 116,180 108,194 Z',
    clip: [262, 108],
  };
}

function hairTwin(id, h, tie) {
  const f = `url(#${id}-hair)`;
  const pig = (m) => {
    const x = v => (m ? 400 - v : v);
    return `<path d="M${x(100)},146 C${x(62)},156 ${x(50)},222 ${x(58)},292 C${x(64)},336 ${x(84)},352 ${x(104)},344 C${x(112)},300 ${x(104)},236 ${x(114)},190 Z" fill="${f}"/>
      <path d="M${x(70)},230 C${x(66)},270 ${x(70)},310 ${x(84)},338" stroke="${h.c2}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".45"/>
      <path d="M${x(86)},176 C${x(78)},230 ${x(84)},290 ${x(96)},336" stroke="${h.hi}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".35"/>
      <ellipse cx="${x(98)}" cy="164" rx="11" ry="16" fill="${tie}" transform="rotate(${m ? -18 : 18} ${x(98)} 164)"/>
      <path d="M${x(94)},154 q4,10 0,20" stroke="#FFFFFF" stroke-width="2" fill="none" opacity=".5" stroke-linecap="round"/>`;
  };
  return {
    back: `<path d="M100,150 C90,86 142,46 200,46 C260,46 310,86 300,150 L296,200 L104,200 Z" fill="${f}"/>${pig(0)}${pig(1)}`,
    front: `<path d="M96,172 C86,96 134,52 200,52 C268,52 314,96 304,172 C300,154 298,146 292,140 Q264,152 238,140 Q220,154 200,142 Q180,154 162,140 Q136,152 108,140 C102,146 100,154 96,172 Z" fill="${f}"/>
      ${shine('M118,96 C150,64 250,62 284,94 C250,76 154,80 118,96 Z', h.hi)}
      ${strands(['M200,56 C198,90 196,116 200,138', 'M160,64 C152,92 150,118 156,138', 'M244,64 C250,92 252,118 246,138', 'M122,96 C114,116 112,134 114,146'], h.c2, 2, .4)}`,
    locks: `<path d="M102,120 C90,180 98,230 112,262 C124,256 128,234 126,208 C124,184 122,150 120,120 Z" fill="${f}"/>
      <path d="M298,120 C310,180 302,230 288,262 C276,256 272,234 274,208 C276,184 278,150 280,120 Z" fill="${f}"/>
      ${strands(['M108,176 C104,206 108,236 116,254', 'M292,176 C296,206 292,236 284,254'], h.c2, 2, .45)}`,
    fringeShadow: 'M96,172 C86,96 134,52 200,52 C268,52 314,96 304,172 C300,154 298,146 292,140 Q264,152 238,140 Q220,154 200,142 Q180,154 162,140 Q136,152 108,140 C102,146 100,154 96,172 Z',
    clip: [152, 98],
  };
}

function hairSpiky(id, h) {
  const f = `url(#${id}-hair)`;
  return {
    back: `<path d="M104,104 L96,66 L132,86 L142,44 L172,76 L192,34 L212,74 L242,40 L254,80 L292,54 L296,104 Z" fill="${f}"/>
      <path d="M98,150 C92,92 138,60 200,58 C262,60 308,92 302,150 L296,184 L104,184 Z" fill="${f}"/>`,
    front: `<path d="M98,170 C90,100 138,66 200,66 C262,66 310,100 302,170 L298,176 C296,158 292,150 288,142 L282,120 L268,150 L254,114 L234,146 L214,110 L196,144 L176,112 L158,148 L138,116 L122,152 L110,176 Z" fill="${f}"/>
      <path d="M112,100 C140,72 262,70 290,100 C262,84 144,86 112,100 Z" fill="${h.hi}" opacity=".3"/>
      ${strands(['M200,70 C196,96 196,122 196,140', 'M170,74 C164,96 160,112 158,140', 'M236,74 C240,96 240,116 236,140', 'M130,92 C122,112 122,134 124,150'], h.c2, 2, .45)}`,
    locks: `<path d="M104,150 C98,170 100,190 108,204 C116,196 118,176 116,150 Z" fill="${f}"/>
      <path d="M296,150 C302,170 300,190 292,204 C284,196 282,176 284,150 Z" fill="${f}"/>`,
    fringeShadow: 'M98,170 C90,100 138,66 200,66 C262,66 310,100 302,170 L298,176 C296,158 292,150 288,142 L282,120 L268,150 L254,114 L234,146 L214,110 L196,144 L176,112 L158,148 L138,116 L122,152 L110,176 Z',
    clip: [152, 104],
  };
}

function hairFluffy(id, h) {
  const f = `url(#${id}-hair)`;
  return {
    back: `<path d="M92,172 C82,94 130,48 200,48 C270,48 318,94 308,172 C314,204 304,230 290,236 L110,236 C96,230 86,204 92,172 Z" fill="${f}"/>
      <path d="M196,58 C188,30 216,22 212,44" stroke="url(#${id}-hair)" stroke-width="7" stroke-linecap="round" fill="none"/>
      <path d="M196,52 C192,36 206,30 208,40" stroke="${h.hi}" stroke-width="2" stroke-linecap="round" fill="none" opacity=".6"/>`,
    front: `<path d="M200,58 C146,58 100,90 96,164 C104,172 114,170 120,162 C130,142 152,130 176,122 C190,118 198,110 200,96 Z" fill="${f}"/>
      <path d="M200,58 C254,58 300,90 304,164 C296,172 286,170 280,162 C270,142 248,130 224,122 C210,118 202,110 200,96 Z" fill="${f}"/>
      <path d="M112,100 C146,68 254,68 288,100 C254,82 146,84 112,100 Z" fill="${h.hi}" opacity=".32"/>
      ${strands(['M190,62 C176,84 150,104 124,140', 'M210,62 C224,84 250,104 276,140', 'M160,76 C140,96 124,124 112,156', 'M240,76 C260,96 276,124 288,156'], h.c2, 2, .4)}
      <path d="M200,96 C196,110 184,118 176,122" stroke="${h.c2}" stroke-width="1.6" fill="none" opacity=".4"/>`,
    locks: `<path d="M104,140 C98,200 106,226 120,240 C130,238 132,220 130,198 C128,184 126,170 124,140 Z" fill="${f}"/>
      <path d="M296,140 C302,200 294,226 280,240 C270,238 268,220 270,198 C272,184 274,170 276,140 Z" fill="${f}"/>
      ${strands(['M112,186 C108,208 112,226 120,236', 'M288,186 C292,208 288,226 280,236'], h.c2, 2, .45)}`,
    fringeShadow: 'M200,58 C146,58 100,90 96,164 C104,172 114,170 120,162 C130,142 152,130 176,122 C190,118 198,110 200,96 Z M200,58 C254,58 300,90 304,164 C296,172 286,170 280,162 C270,142 248,130 224,122 C210,118 202,110 200,96 Z',
    clip: [262, 94],
  };
}

// ---------- outfits ----------
function outfitBody(id, o) {
  const body = `url(#${id}-knit)`;
  const sleeveL = 'M150,280 C128,282 112,296 104,322 C96,346 88,366 86,384 C96,396 118,396 126,386 C130,362 140,340 156,322 Z';
  const sleeveR = 'M250,280 C272,282 288,296 296,322 C304,346 312,366 314,384 C304,396 282,396 274,386 C270,362 260,340 244,322 Z';
  const torso = 'M138,284 Q168,272 188,277 Q200,284 212,277 Q232,272 262,284 L284,384 Q200,402 116,384 Z';
  let detail = '';
  let collar = '';
  if (o.type === 'hoodie') {
    collar = `<path d="M150,280 Q200,322 250,280 Q200,300 150,280 Z" fill="${o.c3}"/>
      <path d="M156,282 Q200,314 244,282" stroke="${o.c2}" stroke-width="3" fill="none" opacity=".6"/>
      <path d="M186,304 L184,336" stroke="${o.cord}" stroke-width="3.5" stroke-linecap="round"/><circle cx="184" cy="338" r="3.6" fill="${o.cord}"/>
      <path d="M214,304 L216,340" stroke="${o.cord}" stroke-width="3.5" stroke-linecap="round"/><circle cx="216" cy="342" r="3.6" fill="${o.cord}"/>`;
    detail = `<path d="M146,350 L254,350 L268,384 Q200,396 132,384 Z" fill="${o.c2}" opacity=".55"/>
      <path d="M148,352 L252,352" stroke="#FFFFFF" stroke-width="2" opacity=".35"/>
      ${o.patch === 'star' ? `<path d="M236,322 l3,7 8,1 -6,5 2,8 -7,-4 -7,4 2,-8 -6,-5 8,-1 z" fill="#FFE08A" stroke="#E5B94A" stroke-width="1" stroke-linejoin="round"/>` : ''}
      ${o.patch === 'cloud' ? `<g fill="#FFFFFF" opacity=".95"><circle cx="232" cy="328" r="6"/><circle cx="241" cy="325" r="8"/><circle cx="250" cy="329" r="6"/><rect x="228" y="328" width="26" height="7" rx="3.5"/></g>` : ''}`;
  } else if (o.type === 'knit') {
    collar = `<path d="M166,276 Q200,296 234,276" stroke="${o.c3}" stroke-width="10" stroke-linecap="round" fill="none"/>
      <path d="M168,278 Q200,298 232,278" stroke="${o.c2}" stroke-width="2" stroke-linecap="round" fill="none" opacity=".6"/>`;
    detail = `<path d="M124,366 Q200,382 276,366" stroke="${o.c3}" stroke-width="14" fill="none" opacity=".9"/>
      <path d="M126,342 Q200,356 274,342" stroke="${o.c3}" stroke-width="5" fill="none" opacity=".7"/>
      <path d="M200,336 c-10,-8 -20,2 -10,12 l10,9 10,-9 c10,-10 0,-20 -10,-12 z" fill="#FFB5BE" stroke="#F59AA8" stroke-width="1.2"/>`;
  } else {
    collar = `<path d="M166,276 Q200,296 234,276" stroke="${o.c3}" stroke-width="10" stroke-linecap="round" fill="none"/>`;
    detail = `<path d="M130,318 Q200,330 270,318" stroke="${o.c3}" stroke-width="13" fill="none"/>
      <path d="M126,340 Q200,352 274,340" stroke="${o.c3}" stroke-width="13" fill="none" opacity=".85"/>
      <path d="M124,368 Q200,382 276,368" stroke="${o.c2}" stroke-width="10" fill="none" opacity=".6"/>`;
  }
  const cuff = (cx, rot) => `<ellipse cx="${cx}" cy="388" rx="20" ry="8" fill="${o.c2}" transform="rotate(${rot} ${cx} 388)" opacity=".85"/>`;
  const hand = cx => `<ellipse cx="${cx}" cy="396" rx="11" ry="9" fill="url(#${id}-skin)"/>`;
  return {
    legs: `<path d="M158,380 L158,414 Q158,420 164,420 L182,420 Q188,420 188,414 L188,380 Z" fill="${o.pants}"/>
      <path d="M212,380 L212,414 Q212,420 218,420 L236,420 Q242,420 242,414 L242,380 Z" fill="${o.pants}"/>
      <path d="M150,424 Q150,414 170,414 Q192,414 192,424 Q192,432 170,432 Q150,432 150,424 Z" fill="${o.shoe}"/>
      <path d="M208,424 Q208,414 230,414 Q250,414 250,424 Q250,432 230,432 Q208,432 208,424 Z" fill="${o.shoe}"/>
      <path d="M152,429 Q171,434 190,429" stroke="#FFFFFF" stroke-width="3" fill="none" opacity=".9"/>
      <path d="M210,429 Q229,434 248,429" stroke="#FFFFFF" stroke-width="3" fill="none" opacity=".9"/>`,
    torso: `<path d="${torso}" fill="${body}"/>
      <path d="M136,300 Q130,340 124,380" stroke="#FFFFFF" stroke-width="3" opacity=".18" fill="none" stroke-linecap="round"/>
      ${detail}${collar}`,
    sleeves: `${hand(100)}${hand(300)}
      <path d="${sleeveL}" fill="${body}"/><path d="${sleeveR}" fill="${body}"/>
      <path d="M130,302 C116,330 108,356 104,378" stroke="#FFFFFF" stroke-width="3" fill="none" opacity=".2" stroke-linecap="round"/>
      ${cuff(105, -8)}${cuff(295, 8)}`,
  };
}

// ---------- accessories (hidden by default; the server reveals the chosen one) ----------
function accessories(clip) {
  const star = `<g transform="translate(${clip[0]},${clip[1]}) rotate(-14)"><path d="M0,-15 L4.4,-5 L15,-4.6 L6.8,2.4 L9.4,12.8 L0,7 L-9.4,12.8 L-6.8,2.4 L-15,-4.6 L-4.4,-5 Z" fill="#FFD96A" stroke="#E0A82E" stroke-width="2" stroke-linejoin="round"/><path d="M0,-9 L2,-3 L-3,-4 Z" fill="#FFFFFF" opacity=".7"/></g>`;
  return `<g id="acc-glasses" display="none">
      <circle cx="158" cy="181" r="31" fill="#FFFFFF" fill-opacity=".14" stroke="#4B3F72" stroke-width="5"/>
      <circle cx="242" cy="181" r="31" fill="#FFFFFF" fill-opacity=".14" stroke="#4B3F72" stroke-width="5"/>
      <path d="M189,176 Q200,167 211,176" stroke="#4B3F72" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M127,176 L110,172 M273,176 L290,172" stroke="#4B3F72" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M138,166 q8,-8 18,-9 M222,166 q8,-8 18,-9" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/>
    </g>
    <g id="acc-headphones" display="none">
      <path d="M104,176 C98,36 302,36 296,176" stroke="#FF9FB0" stroke-width="11" stroke-linecap="round" fill="none"/>
      <path d="M104,176 C98,40 302,40 296,176" stroke="#FFC9D3" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/>
      <rect x="82" y="158" width="32" height="58" rx="16" fill="#FF9FB0" stroke="#F27F96" stroke-width="2.5"/>
      <rect x="88" y="168" width="20" height="38" rx="10" fill="#FFD3DB"/>
      <rect x="286" y="158" width="32" height="58" rx="16" fill="#FF9FB0" stroke="#F27F96" stroke-width="2.5"/>
      <rect x="292" y="168" width="20" height="38" rx="10" fill="#FFD3DB"/>
    </g>
    <g id="acc-star-clip" display="none">${star}</g>`;
}

// ---------- character assembly ----------
function character(c) {
  const id = c.id;
  const hair = c.style(id, c.hair, c.tie);
  const o = c.outfit;
  const out = outfitBody(id, o);
  const defs = `<defs>
    ${hairGrad(id, c.hair)}
    <linearGradient id="${id}-skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.skin[0]}"/><stop offset="1" stop-color="${c.skin[1]}"/></linearGradient>
    <radialGradient id="${id}-face" cx=".5" cy=".42" r=".65"><stop offset="0" stop-color="${c.skin[2]}"/><stop offset="1" stop-color="${c.skin[0]}"/></radialGradient>
    <linearGradient id="${id}-knit" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${o.c1}"/><stop offset="1" stop-color="${o.c2}"/></linearGradient>
    <linearGradient id="${id}-iris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.eye[0]}"/><stop offset="1" stop-color="${c.eye[1]}"/></linearGradient>
    <radialGradient id="${id}-blush"><stop offset="0" stop-color="#FF8FA3" stop-opacity=".65"/><stop offset="1" stop-color="#FF8FA3" stop-opacity="0"/></radialGradient>
    <clipPath id="${id}-faceclip"><path d="${FACE}"/></clipPath>
  </defs>`;
  const p = { lash: c.lash, brow: c.brow, mouth: c.mouthColor };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${c.alt}">
  <title>${c.name}</title>
  ${defs}
  <ellipse cx="200" cy="430" rx="104" ry="9" fill="#000000" opacity=".08"/>
  <g id="hair-back">${hair.back}</g>
  <g id="legs">${out.legs}</g>
  <rect x="184" y="240" width="32" height="44" rx="12" fill="url(#${id}-skin)"/>
  <ellipse cx="200" cy="268" rx="22" ry="8" fill="#000000" opacity=".07"/>
  <g id="outfit">${out.torso}${out.sleeves}</g>
  <g id="face">
    <ellipse cx="108" cy="184" rx="11" ry="16" fill="url(#${id}-skin)"/><ellipse cx="292" cy="184" rx="11" ry="16" fill="url(#${id}-skin)"/>
    <path d="${FACE}" fill="url(#${id}-face)"/>
    <ellipse cx="138" cy="210" rx="22" ry="13" fill="url(#${id}-blush)"/><ellipse cx="262" cy="210" rx="22" ry="13" fill="url(#${id}-blush)"/>
    ${eye(158, p, id)}${eye(242, p, id)}
    ${brows(p, c.raise || 0)}
    <path d="M197,207 Q200,211 204,207" stroke="${c.skin[1]}" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    ${mouth(c.mouth, p)}
    <g clip-path="url(#${id}-faceclip)"><path d="${hair.fringeShadow}" fill="#7A4B3A" opacity=".14" transform="translate(0,8)"/></g>
  </g>
  <g id="hair-front">${hair.locks}${hair.front}</g>
  ${accessories(hair.clip)}
</svg>
`;
}

const CHARACTERS = [
  { id: 'mira', name: 'Mira', alt: 'Mira, a gentle chibi girl with long chestnut hair and a lavender hoodie',
    skin: ['#F9D9C4', '#EDBFA3', '#FFE8D9'], eye: ['#A08BE0', '#5F4EA6'], lash: '#3A2A46', brow: '#6B4331', mouthColor: '#C0615E', mouth: 'smile',
    hair: { c1: '#9A6048', c2: '#5E362B', hi: '#FFD9B8' }, style: hairLong,
    outfit: { type: 'hoodie', c1: '#CDBDF5', c2: '#A794E0', c3: '#B7A5EB', cord: '#FFFFFF', pants: '#8E83C9', shoe: '#F5F1FF', patch: 'star' } },
  { id: 'hana', name: 'Hana', alt: 'Hana, a cheerful chibi girl with dark twin tails and a cream knit sweater',
    skin: ['#FBE0CE', '#EFC4A8', '#FFEBDD'], eye: ['#D98A62', '#8E4A33'], lash: '#2B2238', brow: '#34304F', mouthColor: '#C76A68', mouth: 'w',
    hair: { c1: '#3A3D66', c2: '#1D2040', hi: '#B9C3FF' }, style: hairTwin, tie: '#FFB48F',
    outfit: { type: 'knit', c1: '#FFF1DE', c2: '#F2D3B0', c3: '#FFC7A3', pants: '#F6B6A0', shoe: '#FFFFFF' } },
  { id: 'kai', name: 'Kai', alt: 'Kai, a friendly chibi boy with spiky dark brown hair and a sky blue hoodie',
    skin: ['#EBBE98', '#D9A27B', '#F5CFAE'], eye: ['#4FC1C0', '#1F7F87'], lash: '#2A2230', brow: '#3A2A22', mouthColor: '#B55752', mouth: 'grin', raise: 2,
    hair: { c1: '#6A4A3A', c2: '#3A261F', hi: '#E9C29E' }, style: hairSpiky,
    outfit: { type: 'hoodie', c1: '#A9D8F7', c2: '#74B8EA', c3: '#8CC6F0', cord: '#FFFFFF', pants: '#5F7FA8', shoe: '#F4F8FF', patch: 'cloud' } },
  { id: 'ren', name: 'Ren', alt: 'Ren, a soft-spoken chibi boy with fluffy honey blond hair and a mint striped sweater',
    skin: ['#F6D3B8', '#E5B696', '#FFE3CF'], eye: ['#F0A94A', '#B96A1E'], lash: '#3B2A22', brow: '#8A6234', mouthColor: '#C0615E', mouth: 'smile',
    hair: { c1: '#E6BD74', c2: '#B8853F', hi: '#FFF0C8' }, style: hairFluffy,
    outfit: { type: 'stripe', c1: '#C9F0DC', c2: '#8FD6B4', c3: '#FFFFFF', pants: '#7A9C93', shoe: '#FFFDF5' } },
];

for (const c of CHARACTERS) fs.writeFileSync(path.join(OUT, 'avatars', `${c.id}.svg`), character(c));

// ---------- decorative frames (transparent overlays, drawn behind the character) ----------
const sparkle = (x, y, s, fill = '#FFFFFF', op = .95) => `<path d="M${x},${y - s} Q${x + s * .18},${y - s * .18} ${x + s},${y} Q${x + s * .18},${y + s * .18} ${x},${y + s} Q${x - s * .18},${y + s * .18} ${x - s},${y} Q${x - s * .18},${y - s * .18} ${x},${y - s} Z" fill="${fill}" opacity="${op}"/>`;
const star5 = (x, y, r, fill) => { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? r * .45 : r; pts.push(`${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`); } return `<polygon points="${pts.join(' ')}" fill="${fill}" stroke="#FFFFFF" stroke-width="1.5" stroke-linejoin="round" opacity=".95"/>`; };
const cloud = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})" fill="#FFFFFF" opacity=".95"><circle cx="0" cy="0" r="16"/><circle cx="20" cy="-8" r="20"/><circle cx="44" cy="0" r="15"/><rect x="-8" y="0" width="64" height="16" rx="8"/></g>`;
const flower = (x, y, r, petal, centre = '#FFD96A') => `<g transform="translate(${x},${y})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="${-r * .9}" rx="${r * .55}" ry="${r * .8}" fill="${petal}" transform="rotate(${a})" stroke="#FFFFFF" stroke-width="1.2" opacity=".97"/>`).join('')}<circle r="${r * .42}" fill="${centre}"/></g>`;
const leaf = (x, y, rot, s = 1) => `<path d="M0,0 C8,-10 22,-10 30,0 C22,10 8,10 0,0 Z" fill="#9AD7B1" transform="translate(${x},${y}) rotate(${rot}) scale(${s})" opacity=".95"/>`;
const border = `<rect x="9" y="9" width="${W - 18}" height="${H - 18}" rx="30" fill="none" stroke="#FFFFFF" stroke-width="5" opacity=".85"/>`;

const FRAMES = {
  stars: [
    sparkle(52, 56, 20), sparkle(350, 70, 14), sparkle(338, 360, 18), sparkle(56, 352, 13), sparkle(366, 190, 9), sparkle(34, 200, 10),
    star5(84, 100, 11, '#FFE08A'), star5(322, 42, 9, '#FFE08A'), star5(364, 288, 10, '#FFE08A'), star5(40, 288, 9, '#FFE08A'),
    '<circle cx="110" cy="40" r="3" fill="#FFFFFF"/><circle cx="296" cy="392" r="3" fill="#FFFFFF"/><circle cx="46" cy="140" r="2.5" fill="#FFFFFF"/><circle cx="360" cy="130" r="2.5" fill="#FFFFFF"/>',
  ],
  clouds: [cloud(22, 56, 1), cloud(300, 92, .75), cloud(318, 372, .8), cloud(20, 380, .7), cloud(270, 30, .5), cloud(10, 210, .5)],
  flowers: [
    leaf(36, 76, -50), leaf(60, 40, 10), leaf(330, 372, 140, 1.1), leaf(352, 340, 100),
    flower(40, 52, 17, '#FFB5C8'), flower(78, 36, 11, '#FFFFFF'), flower(362, 58, 14, '#FFFFFF'), flower(352, 92, 10, '#FFB5C8'),
    flower(358, 376, 18, '#FFB5C8'), flower(320, 392, 11, '#FFFFFF'), flower(44, 372, 15, '#FFFFFF'), flower(80, 396, 10, '#FFB5C8'),
    flower(366, 220, 9, '#FFFFFF'), flower(34, 220, 9, '#FFB5C8'),
  ],
};
for (const [name, parts] of Object.entries(FRAMES)) {
  fs.writeFileSync(path.join(OUT, 'frames', `${name}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${name} decorative frame"><title>${name} frame</title>${border}${parts.join('')}</svg>\n`);
}
console.log('Generated', CHARACTERS.length, 'characters and', Object.keys(FRAMES).length, 'frames in', OUT);
