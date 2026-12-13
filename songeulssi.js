/* 손글씨 공방: 24자 손글씨로 한글 폰트 만들기 */
(() => {
'use strict';
const $ = (s, el = document) => el.querySelector(s);

/* ---------- 한글 자모 정의 ---------- */
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'.split('');
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.split('');
const JONG = [''].concat('ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'.split(''));
const BASE_C = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'.split('');
const BASE_V = 'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'.split('');
const BASE = BASE_C.concat(BASE_V);
const DERIV = {
  'ㄲ':['h','ㄱ','ㄱ'],'ㄸ':['h','ㄷ','ㄷ'],'ㅃ':['h','ㅂ','ㅂ'],'ㅆ':['h','ㅅ','ㅅ'],'ㅉ':['h','ㅈ','ㅈ'],
  'ㄳ':['h','ㄱ','ㅅ'],'ㄵ':['h','ㄴ','ㅈ'],'ㄶ':['h','ㄴ','ㅎ'],'ㄺ':['h','ㄹ','ㄱ'],'ㄻ':['h','ㄹ','ㅁ'],'ㄼ':['h','ㄹ','ㅂ'],
  'ㄽ':['h','ㄹ','ㅅ'],'ㄾ':['h','ㄹ','ㅌ'],'ㄿ':['h','ㄹ','ㅍ'],'ㅀ':['h','ㄹ','ㅎ'],'ㅄ':['h','ㅂ','ㅅ'],
  'ㅐ':['v','ㅏ','ㅣ'],'ㅒ':['v','ㅑ','ㅣ'],'ㅔ':['v','ㅓ','ㅣ'],'ㅖ':['v','ㅕ','ㅣ'],
  'ㅘ':['m','ㅗ','ㅏ'],'ㅙ':['m','ㅗ','ㅐ'],'ㅚ':['m','ㅗ','ㅣ'],'ㅝ':['m','ㅜ','ㅓ'],'ㅞ':['m','ㅜ','ㅔ'],'ㅟ':['m','ㅜ','ㅣ'],'ㅢ':['m','ㅡ','ㅣ']
};
const EXTRA = Object.keys(DERIV);
const VCLS = {};
'ㅏㅑㅓㅕㅣ'.split('').forEach(v => VCLS[v] = 'V');
'ㅐㅒㅔㅖ'.split('').forEach(v => VCLS[v] = 'W');
'ㅗㅛ'.split('').forEach(v => VCLS[v] = 'HU');
'ㅜㅠ'.split('').forEach(v => VCLS[v] = 'HD');
VCLS['ㅡ'] = 'HF';
'ㅘㅙㅚㅝㅞㅟㅢ'.split('').forEach(v => VCLS[v] = 'M');
const isVowel = j => !!VCLS[j];

/* 음절 레이아웃 박스: [x0, y0, x1, y1], 0~1 정규화(y는 아래로) */
const LAY = {
  V0:  { cho:[.05,.12,.53,.88], jung:[.58,.02,.95,.98] },
  V1:  { cho:[.07,.05,.52,.52], jung:[.57,.0,.93,.62], jong:[.14,.66,.86,.98] },
  W0:  { cho:[.03,.14,.46,.86], jung:[.5,.02,.97,.98] },
  W1:  { cho:[.05,.06,.45,.5],  jung:[.49,.0,.95,.62], jong:[.14,.66,.86,.98] },
  HU0: { cho:[.17,.04,.83,.5],  jung:[.04,.54,.96,.93] },
  HU1: { cho:[.2,.02,.8,.32],   jung:[.04,.36,.96,.6],  jong:[.16,.65,.84,.98] },
  HF0: { cho:[.17,.06,.83,.58], jung:[.04,.64,.96,.84] },
  HF1: { cho:[.2,.03,.8,.4],    jung:[.04,.45,.96,.55], jong:[.16,.62,.84,.98] },
  HD0: { cho:[.17,.03,.83,.42], jung:[.04,.47,.96,.97] },
  HD1: { cho:[.2,.02,.8,.29],   jung:[.04,.33,.96,.62], jong:[.16,.67,.84,.98] },
  M0:  { cho:[.05,.05,.58,.42], hHU:[.03,.46,.66,.86], hHD:[.03,.46,.66,.95], hHF:[.03,.56,.66,.73], v:[.66,.02,.96,.98], vW:[.6,.02,.97,.98], whole:[.03,.02,.97,.96] },
  M1:  { cho:[.06,.03,.54,.28], hHU:[.03,.32,.62,.53], hHD:[.03,.32,.62,.62], hHF:[.03,.37,.62,.47], v:[.64,0,.94,.62], vW:[.58,0,.95,.62], whole:[.03,0,.95,.62], jong:[.16,.67,.84,.98] }
};

/* 폰트 좌표계 */
const UNIT = 920, OX = 20, OY = 840, ADV = 960, SPACE_ADV = 330;
const RDP_TOL = 3;
const toFont = p => [OX + p[0] * UNIT, OY - p[1] * UNIT];

/* 문장부호(폰트 단위, y 위쪽) */
const PUNCT = {
  '.': { adv:360, s:[[[180,30]]] },
  ',': { adv:360, s:[[[195,50],[165,-90]]] },
  '!': { adv:380, s:[[[190,770],[185,240]], [[188,30]]] },
  '?': { adv:640, s:[[[120,620],[170,730],[300,790],[440,750],[510,640],[470,520],[340,430],[320,250]], [[322,30]]] },
  '~': { adv:820, s:[[[100,330],[180,410],[300,420],[430,330],[560,280],[700,380]]] },
  '-': { adv:600, s:[[[120,340],[480,330]]] },
  ':': { adv:360, s:[[[180,470]], [[180,40]]] },
  ';': { adv:360, s:[[[190,470]], [[195,60],[165,-90]]] },
  "'": { adv:300, s:[[[150,820],[140,600]]] },
  '"': { adv:460, s:[[[140,820],[130,600]], [[320,820],[310,600]]] },
  '(': { adv:440, s:[[[330,860],[220,720],[170,420],[200,120],[330,-90]]] },
  ')': { adv:440, s:[[[110,860],[220,720],[270,420],[240,120],[110,-90]]] },
  '\u00B7': { adv:360, s:[[[180,380]]] },
  '\u2026': { adv:900, s:[[[170,30]],[[450,30]],[[730,30]]] }
};

const HINT_C = '네모 칸을 꽉 채워 크게 써 주세요';
const HINTS = { 'ㅏ':'세로로 길게, 칸 높이를 채워 주세요', 'ㅑ':'세로로 길게 써 주세요', 'ㅓ':'세로로 길게 써 주세요', 'ㅕ':'세로로 길게 써 주세요',
  'ㅣ':'위에서 아래로 길게 한 획', 'ㅗ':'가로로 넓게, 칸 너비를 채워 주세요', 'ㅛ':'가로로 넓게 써 주세요', 'ㅜ':'가로로 넓게 써 주세요',
  'ㅠ':'가로로 넓게 써 주세요', 'ㅡ':'왼쪽에서 오른쪽으로 길게 한 획' };

const DEFAULT_TEXT = '안녕하세요 반갑습니다\n꽃밭 닭 읽기 왜 뭘 쉬어 가요';
const DEFAULT_CARD = '오늘도 수고 많았어요\n내 글씨로 전하는 한마디';
const KEY = 'songeulssi-gongbang-v1';

/* ---------- 상태 ---------- */
const fresh = () => ({ strokes:{}, weight:30, size:56, fontName:'내손글씨', text:DEFAULT_TEXT, cardText:DEFAULT_CARD, theme:'paper', cur:'ㄱ', charset:'2350', guide:true });
let state = fresh();
try { const saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) state = Object.assign(fresh(), saved); } catch (e) {}
let saveTimer = 0;
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }, 250); };

/* ---------- 기하 유틸 ---------- */
function bbox(strokes) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes) for (const p of s) {
    if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
    if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
  }
  return [x0, y0, x1, y1];
}
/* 박스에 맞춰 넣기. 비율 왜곡은 aniso배까지만 허용 */
function fit(strokes, box, aniso = 1.6, insX = 0, insY = 0) {
  const [x0, y0, x1, y1] = bbox(strokes);
  const bw = Math.max(x1 - x0, 1e-3), bh = Math.max(y1 - y0, 1e-3);
  let bx0 = box[0] + insX, bx1 = box[2] - insX, by0 = box[1] + insY, by1 = box[3] - insY;
  if (bx1 < bx0) bx0 = bx1 = (box[0] + box[2]) / 2;
  if (by1 < by0) by0 = by1 = (box[1] + box[3]) / 2;
  const BW = Math.max(bx1 - bx0, 1e-4), BH = Math.max(by1 - by0, 1e-4);
  let sx = BW / bw, sy = BH / bh;
  const su = Math.min(sx, sy);
  sx = Math.min(sx, su * aniso); sy = Math.min(sy, su * aniso);
  const ox = bx0 + (BW - (x1 - x0) * sx) / 2 - x0 * sx;
  const oy = by0 + (BH - (y1 - y0) * sy) / 2 - y0 * sy;
  return strokes.map(s => s.map(p => [p[0] * sx + ox, p[1] * sy + oy]));
}
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  if (l2 < 1e-9) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2; t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function rdp(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let md = -1, idx = -1;
    for (let i = a + 1; i < b; i++) { const d = segDist(pts[i], pts[a], pts[b]); if (d > md) { md = d; idx = i; } }
    if (md > tol) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function smooth(pts) {
  if (pts.length < 5) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 2)], b = pts[i - 1], c = pts[i], d = pts[i + 1], e = pts[Math.min(pts.length - 1, i + 2)];
    out.push([(a[0] + 2 * b[0] + 3 * c[0] + 2 * d[0] + e[0]) / 9, (a[1] + 2 * b[1] + 3 * c[1] + 2 * d[1] + e[1]) / 9]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/* ---------- 외곽선화: 일정 굵기 리본 + 둥근 캡/조인 ---------- */
const R = v => Math.round(v);
const cM = (x, y) => ({ type:'M', x:R(x), y:R(y) });
const cL = (x, y) => ({ type:'L', x:R(x), y:R(y) });
const cC = (x1, y1, x2, y2, x, y) => ({ type:'C', x1:R(x1), y1:R(y1), x2:R(x2), y2:R(y2), x:R(x), y:R(y) });
const cZ = () => ({ type:'Z' });

function arc(c, r, a0, sweep, cmds) {
  const n = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-6));
  const ph = sweep / n, k = 4 / 3 * Math.tan(ph / 4);
  for (let j = 0; j < n; j++) {
    const a = a0 + j * ph, b = a + ph;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    cmds.push(cC(c[0] + r * (ca - k * sa), c[1] + r * (sa + k * ca), c[0] + r * (cb + k * sb), c[1] + r * (sb - k * cb), c[0] + r * cb, c[1] + r * sb));
  }
}
function side(p, r) {
  const n = p.length, d = [], nl = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], l = Math.hypot(dx, dy) || 1;
    d.push([dx / l, dy / l]); nl.push([dy / l, -dx / l]);
  }
  const cmds = [];
  const start = [p[0][0] + nl[0][0] * r, p[0][1] + nl[0][1] * r];
  for (let i = 0; i < n - 1; i++) {
    const q = p[i + 1];
    cmds.push(cL(q[0] + nl[i][0] * r, q[1] + nl[i][1] * r));
    if (i < n - 2) {
      const cr = d[i][0] * d[i + 1][1] - d[i][1] * d[i + 1][0];
      const dt = d[i][0] * d[i + 1][0] + d[i][1] * d[i + 1][1];
      const ang = Math.atan2(cr, dt);
      if (cr > 0) {
        if (ang > 0.35) arc(q, r, Math.atan2(nl[i][1], nl[i][0]), ang, cmds);
        else cmds.push(cL(q[0] + nl[i + 1][0] * r, q[1] + nl[i + 1][1] * r));
      } else {
        if (ang < -1.0) cmds.push(cL(q[0], q[1]));
        cmds.push(cL(q[0] + nl[i + 1][0] * r, q[1] + nl[i + 1][1] * r));
      }
    }
  }
  const e = p[n - 1], k = nl[n - 2];
  arc(e, r, Math.atan2(k[1], k[0]), Math.PI, cmds);
  return { start, cmds };
}
function circle(c, r, out) {
  out.push(cM(c[0] + r, c[1]));
  arc(c, r, 0, Math.PI * 2, out);
  out.push(cZ());
}
function strokeToCmds(raw, r, out) {
  const pts = [];
  for (const p of raw) { const q = pts[pts.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.8) pts.push(p); }
  if (!pts.length) return;
  let len = 0, cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) { cx += pts[i][0]; cy += pts[i][1]; if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); }
  if (pts.length === 1 || len < r * 0.5) { circle([cx / pts.length, cy / pts.length], r * 1.08, out); return; }
  const s = rdp(pts, RDP_TOL);
  const a = side(s, r), b = side(s.slice().reverse(), r);
  out.push(cM(a.start[0], a.start[1]));
  for (const c of a.cmds) out.push(c);
  for (const c of b.cmds) out.push(c);
  out.push(cZ());
}

/* ---------- 자모 조합 + 캐시 ---------- */
const jamoCache = new Map(), outlineCache = new Map(), glyphCache = new Map(), pathCache = new Map();
function invalidate(all = true) {
  if (all) jamoCache.clear();
  outlineCache.clear(); glyphCache.clear(); pathCache.clear();
}
const own = n => state.strokes[n] && state.strokes[n].length ? state.strokes[n] : null;
function getJamo(name) {
  if (jamoCache.has(name)) return jamoCache.get(name);
  let r = own(name);
  if (!r && DERIV[name]) {
    const [t, a, b] = DERIV[name];
    const A = getJamo(a), B = getJamo(b);
    if (A && B) {
      if (t === 'h') r = fit(A, [0, 0, .47, 1]).concat(fit(B, [.53, 0, 1, 1]));
      else if (t === 'v') r = fit(A, [0, 0, .62, 1]).concat(fit(B, [.7, 0, .96, 1]));
      else r = fit(A, [0, .36, .62, .9]).concat(fit(B, [.66, 0, 1, 1]));
    }
  }
  jamoCache.set(name, r || null);
  return r || null;
}
function layoutParts(ci, ji, ti) {
  const cho = CHO[ci], jung = JUNG[ji], jong = JONG[ti], cls = VCLS[jung], hasJ = ti > 0;
  const parts = [];
  if (cls === 'M') {
    const L = hasJ ? LAY.M1 : LAY.M0;
    parts.push([cho, L.cho]);
    if (own(jung)) parts.push([jung, L.whole]);
    else { const h = DERIV[jung][1], v = DERIV[jung][2]; parts.push([h, L['h' + VCLS[h]]]); parts.push([v, VCLS[v] === 'W' ? L.vW : L.v]); }
    if (hasJ) parts.push([jong, L.jong]);
  } else {
    const L = LAY[cls + (hasJ ? 1 : 0)];
    parts.push([cho, L.cho], [jung, L.jung]);
    if (hasJ) parts.push([jong, L.jong]);
  }
  return parts;
}
function outlineFor(name, box) {
  const key = name + '|' + box.join(',');
  const hit = outlineCache.get(key);
  if (hit !== undefined) return hit;
  const strokes = getJamo(name);
  if (!strokes) { outlineCache.set(key, null); return null; }
  const r = state.weight, ins = r / UNIT;
  const f = fit(strokes, box, 1.6, Math.min(ins, (box[2] - box[0]) * .3), Math.min(ins, (box[3] - box[1]) * .3));
  const o = [];
  for (const s of f) strokeToCmds(s.map(toFont), r, o);
  outlineCache.set(key, o);
  return o;
}
function glyphFor(ch) {
  let g = glyphCache.get(ch);
  if (g !== undefined) return g;
  const code = ch.charCodeAt(0);
  g = null;
  if (code >= 0xAC00 && code <= 0xD7A3) {
    const s = code - 0xAC00, cmds = []; let missing = false;
    for (const [n, b] of layoutParts(Math.floor(s / 588), Math.floor((s % 588) / 28), s % 28)) {
      const o = outlineFor(n, b);
      if (o) for (const c of o) cmds.push(c); else missing = true;
    }
    g = { adv:ADV, cmds, missing };
  } else if (code >= 0x3131 && code <= 0x3163) {
    const v = VCLS[ch];
    const box = !v ? [.14, .12, .86, .88] : v === 'V' || v === 'W' ? [.22, .04, .78, .96] : v === 'M' ? [.08, .05, .92, .95] : [.06, .2, .94, .8];
    const o = outlineFor(ch, box);
    g = { adv:ADV, cmds:o || [], missing:!o };
  } else if (PUNCT[ch]) {
    const cmds = [];
    for (const s of PUNCT[ch].s) strokeToCmds(s, state.weight, cmds);
    g = { adv:PUNCT[ch].adv, cmds, missing:false };
  } else if (ch === ' ') g = { adv:SPACE_ADV, cmds:[], missing:false };
  glyphCache.set(ch, g);
  return g;
}
function pathFor(ch) {
  let p = pathCache.get(ch);
  if (p) return p;
  p = new Path2D();
  for (const c of glyphFor(ch).cmds) {
    if (c.type === 'M') p.moveTo(c.x, c.y);
    else if (c.type === 'L') p.lineTo(c.x, c.y);
    else if (c.type === 'C') p.bezierCurveTo(c.x1, c.y1, c.x2, c.y2, c.x, c.y);
    else p.closePath();
  }
  pathCache.set(ch, p);
  return p;
}

/* ---------- 텍스트 그리기(캔버스) ---------- */
const FALLBACK = "'Gowun Dodum', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
function layoutText(ctx, text, size, maxW) {
  const s = size / 1000, lines = [];
  const item = ch => {
    const g = glyphFor(ch);
    let adv;
    if (g) adv = g.adv * s; else { ctx.font = `${size * .78}px ${FALLBACK}`; adv = ctx.measureText(ch).width; }
    return { ch, g, adv };
  };
  for (const para of text.split('\n')) {
    let line = [], w = 0;
    /* 단어 단위 줄바꿈(keep-all), 한 단어가 너무 길면 글자 단위 */
    for (const word of para.split(/( )/)) {
      if (!word) continue;
      const items = Array.from(word).map(item);
      const ww = items.reduce((a, b) => a + b.adv, 0);
      if (word === ' ') { if (line.length) { line.push(items[0]); w += ww; } continue; }
      if (w + ww > maxW && line.length) {
        while (line.length && line[line.length - 1].ch === ' ') line.pop();
        lines.push(line); line = []; w = 0;
      }
      for (const it of items) {
        if (w + it.adv > maxW && line.length) { lines.push(line); line = []; w = 0; }
        line.push(it); w += it.adv;
      }
    }
    lines.push(line);
  }
  return lines;
}
function drawLines(ctx, lines, o) {
  const s = o.size / 1000;
  let y = o.y;
  for (const line of lines) {
    const lw = line.reduce((a, b) => a + b.adv, 0);
    let x = o.align === 'center' ? o.x + (o.width - lw) / 2 : o.x;
    const base = y + o.size * .9;
    for (const it of line) {
      if (it.g) {
        if (it.g.cmds.length) {
          ctx.save(); ctx.translate(x, base); ctx.scale(s, -s); ctx.fillStyle = o.color; ctx.fill(pathFor(it.ch), 'nonzero'); ctx.restore();
        }
      } else {
        ctx.save(); ctx.globalAlpha = .4; ctx.fillStyle = o.color; ctx.font = `${o.size * .78}px ${FALLBACK}`; ctx.textBaseline = 'alphabetic'; ctx.fillText(it.ch, x, base); ctx.restore();
      }
      x += it.adv;
    }
    y += o.size * o.lh;
  }
  return y;
}

/* ---------- 예시 손글씨(체험/테스트용) ---------- */
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function handify(poly, rnd) {
  const out = [];
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i], b = poly[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(2, Math.ceil(len / 0.02)), bow = (rnd() - .5) * .07 * len;
    const nx = -(b[1] - a[1]) / (len || 1), ny = (b[0] - a[0]) / (len || 1);
    for (let j = i ? 1 : 0; j <= n; j++) {
      const t = j / n, off = Math.sin(Math.PI * t) * bow;
      out.push([a[0] + (b[0] - a[0]) * t + nx * off + (rnd() - .5) * .004, a[1] + (b[1] - a[1]) * t + ny * off + (rnd() - .5) * .004]);
    }
  }
  if (poly.length === 1) out.push(poly[0].slice());
  return out;
}
function ring(cx, cy, rx, ry, start = -1.9, sweep = 6.55, n = 30) {
  const p = []; for (let i = 0; i <= n; i++) { const a = start + sweep * i / n; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return p;
}
const SAMPLE_DEF = {
  'ㄱ':[[[.2,.24],[.78,.21],[.73,.84]]],
  'ㄴ':[[[.26,.18],[.25,.76],[.82,.77]]],
  'ㄷ':[[[.76,.22],[.25,.23]],[[.25,.23],[.25,.76],[.8,.78]]],
  'ㄹ':[[[.22,.2],[.75,.19],[.74,.47],[.26,.49],[.25,.79],[.8,.8]]],
  'ㅁ':[[[.25,.22],[.26,.78]],[[.25,.22],[.76,.21],[.74,.78]],[[.26,.78],[.74,.78]]],
  'ㅂ':[[[.25,.17],[.26,.8]],[[.75,.17],[.74,.8]],[[.26,.48],[.74,.47]],[[.26,.8],[.74,.8]]],
  'ㅅ':[[[.52,.18],[.47,.46],[.2,.82]],[[.49,.45],[.83,.8]]],
  'ㅇ':[ring(.5,.52,.31,.3)],
  'ㅈ':[[[.22,.22],[.78,.2],[.5,.46],[.2,.82]],[[.52,.48],[.84,.8]]],
  'ㅊ':[[[.44,.07],[.57,.16]],[[.22,.3],[.78,.29],[.5,.52],[.2,.86]],[[.52,.53],[.84,.85]]],
  'ㅋ':[[[.22,.22],[.76,.2],[.72,.82]],[[.26,.5],[.73,.5]]],
  'ㅌ':[[[.76,.2],[.26,.21]],[[.26,.21],[.25,.8],[.8,.81]],[[.26,.5],[.72,.49]]],
  'ㅍ':[[[.18,.22],[.82,.21]],[[.38,.22],[.35,.78]],[[.62,.22],[.65,.78]],[[.15,.8],[.86,.79]]],
  'ㅎ':[[[.44,.06],[.57,.15]],[[.2,.28],[.8,.27]],ring(.5,.63,.22,.2)],
  'ㅏ':[[[.42,.08],[.41,.92]],[[.42,.5],[.68,.49]]],
  'ㅑ':[[[.42,.08],[.41,.92]],[[.42,.37],[.67,.36]],[[.42,.62],[.67,.61]]],
  'ㅓ':[[[.33,.5],[.6,.49]],[[.6,.08],[.59,.92]]],
  'ㅕ':[[[.33,.37],[.6,.36]],[[.33,.62],[.6,.61]],[[.6,.08],[.59,.92]]],
  'ㅗ':[[[.5,.34],[.5,.6]],[[.1,.61],[.9,.6]]],
  'ㅛ':[[[.38,.34],[.38,.6]],[[.62,.34],[.63,.6]],[[.1,.61],[.9,.6]]],
  'ㅜ':[[[.1,.4],[.9,.39]],[[.5,.4],[.5,.68]]],
  'ㅠ':[[[.1,.4],[.9,.39]],[[.38,.4],[.36,.68]],[[.62,.4],[.64,.68]]],
  'ㅡ':[[[.1,.5],[.9,.49]]],
  'ㅣ':[[[.5,.08],[.5,.92]]]
};
function sampleStrokes(seed = 7) {
  const rnd = rng(seed), out = {};
  for (const k of BASE) out[k] = SAMPLE_DEF[k].map(p => roundStroke(smooth(handify(p, rnd))));
  return out;
}
const roundStroke = s => s.map(p => [Math.round(p[0] * 10000) / 10000, Math.round(p[1] * 10000) / 10000]);

/* ---------- 폰트 생성(opentype.js) ---------- */
function ks2350() {
  const bytes = new Uint8Array(2350 * 2); let k = 0;
  for (let lead = 0xB0; lead <= 0xC8; lead++) for (let t = 0xA1; t <= 0xFE; t++) { bytes[k++] = lead; bytes[k++] = t; }
  return Array.from(new TextDecoder('euc-kr').decode(bytes)).filter(c => c >= '\uAC00' && c <= '\uD7A3');
}
function asciiName(name) {
  if (/^[A-Za-z0-9 ]+$/.test(name)) return name.trim();
  let h = 2166136261; for (const c of name) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return 'SonGeulssi ' + h.toString(16).slice(0, 6).toUpperCase();
}
const tick = () => new Promise(r => setTimeout(r, 0));

/* opentype.js는 cmap format 4를 글자마다 구간 하나로 쓰기 때문에 1만 자가 넘으면 64KB 한도를 넘어 깨진다.
   연속 구간을 합친 cmap을 만들어 테이블을 교체한다. */
function buildCmap(pairs) {
  pairs.sort((a, b) => a[0] - b[0]);
  const segs = [];
  for (const [c, g] of pairs) {
    const last = segs[segs.length - 1];
    if (last && c === last.end + 1 && g === last.g0 + (c - last.start)) last.end = c;
    else segs.push({ start:c, end:c, g0:g });
  }
  segs.push({ start:0xFFFF, end:0xFFFF, g0:1, last:true });
  const n = segs.length, subLen = 16 + n * 8;
  const buf = new ArrayBuffer(4 + 8 * 2 + subLen), dv = new DataView(buf);
  dv.setUint16(0, 0); dv.setUint16(2, 2);
  dv.setUint16(4, 0); dv.setUint16(6, 3); dv.setUint32(8, 20);
  dv.setUint16(12, 3); dv.setUint16(14, 1); dv.setUint32(16, 20);
  let o = 20;
  const sr = 2 * Math.pow(2, Math.floor(Math.log2(n)));
  dv.setUint16(o, 4); dv.setUint16(o + 2, subLen); dv.setUint16(o + 4, 0); dv.setUint16(o + 6, n * 2);
  dv.setUint16(o + 8, sr); dv.setUint16(o + 10, Math.log2(sr / 2)); dv.setUint16(o + 12, n * 2 - sr);
  o += 14;
  segs.forEach((s, i) => dv.setUint16(o + i * 2, s.end)); o += n * 2 + 2;
  segs.forEach((s, i) => dv.setUint16(o + i * 2, s.start)); o += n * 2;
  segs.forEach((s, i) => dv.setUint16(o + i * 2, s.last ? 1 : ((s.g0 - s.start) & 0xFFFF))); o += n * 2;
  segs.forEach((s, i) => dv.setUint16(o + i * 2, 0));
  return new Uint8Array(buf);
}
function replaceTable(font, tag, data) {
  const src = new DataView(font), num = src.getUint16(4), dir = [];
  for (let i = 0; i < num; i++) {
    const o = 12 + i * 16;
    const t = String.fromCharCode(src.getUint8(o), src.getUint8(o + 1), src.getUint8(o + 2), src.getUint8(o + 3));
    const off = src.getUint32(o + 8), len = src.getUint32(o + 12);
    dir.push({ t, data: t === tag ? data : new Uint8Array(font, off, len) });
  }
  let total = 12 + num * 16;
  for (const d of dir) total += (d.data.length + 3) & ~3;
  const out = new ArrayBuffer(total), dv = new DataView(out), u8 = new Uint8Array(out);
  for (let i = 0; i < 12; i++) u8[i] = src.getUint8(i);
  const sum = (off, len) => { let s = 0; const n4 = (len + 3) & ~3; for (let i = 0; i < n4; i += 4) s = (s + dv.getUint32(off + i)) >>> 0; return s; };
  let off = 12 + num * 16, headOff = -1;
  dir.forEach((d, i) => {
    u8.set(d.data, off);
    if (d.t === 'head') { headOff = off; dv.setUint32(off + 8, 0); }
    const e = 12 + i * 16;
    for (let k = 0; k < 4; k++) u8[e + k] = d.t.charCodeAt(k);
    dv.setUint32(e + 4, sum(off, d.data.length)); dv.setUint32(e + 8, off); dv.setUint32(e + 12, d.data.length);
    off += (d.data.length + 3) & ~3;
  });
  if (headOff >= 0) dv.setUint32(headOff + 8, (0xB1B0AFBA - sum(0, total)) >>> 0);
  return out;
}
async function buildFont(mode, onProgress = () => {}) {
  if (!window.opentype) throw new Error('폰트 엔진(opentype.js)을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
  const t0 = performance.now();
  const chars = mode === '11172' ? Array.from({ length:11172 }, (_, i) => String.fromCharCode(0xAC00 + i)) : ks2350();
  const extra = []; for (let c = 0x3131; c <= 0x3163; c++) extra.push(String.fromCharCode(c));
  const list = extra.concat(Object.keys(PUNCT), chars);
  const notdef = [cM(100, -80), cL(860, -80), cL(860, 760), cL(100, 760), cZ(), cM(160, -20), cL(160, 700), cL(800, 700), cL(800, -20), cZ()];
  const entries = [{ n:'.notdef', a:ADV, cmds:notdef }, { n:'space', u:32, a:SPACE_ADV, cmds:[] }];
  const pairs = [[32, 1]];
  for (let i = 0; i < list.length; i++) {
    const ch = list[i], g = glyphFor(ch), code = ch.charCodeAt(0);
    pairs.push([code, i + 2]);
    entries.push({ n:'uni' + code.toString(16).toUpperCase().padStart(4, '0'), u:code, a:g ? g.adv : ADV, cmds:g ? g.cmds : [] });
    if (i % 300 === 299) { onProgress(i / list.length * .8, `글자 조합 중 ${i + 1} / ${list.length}`); await tick(); }
  }
  onProgress(.82, '폰트 파일로 굽는 중');
  await tick();
  const ko = (state.fontName || '내손글씨').trim() || '내손글씨', en = asciiName(ko);
  const info = {
    opts:{ familyName:en, styleName:'Regular', unitsPerEm:1000, ascender:880, descender:-120,
      designer:'Songeulssi Gongbang user', manufacturer:'Songeulssi Gongbang', version:'1.000', postScriptName:en.replace(/[^A-Za-z0-9]/g, '') + '-Regular' },
    fam:{ en, ko }, full:{ en:en + ' Regular', ko }, desc:{ en:'Handwriting font made with Songeulssi Gongbang' }
  };
  let raw, via = 'worker';
  try { raw = await writeInWorker(entries, info, onProgress); }
  catch (e) {
    via = 'main';
    onProgress(.85, '폰트 파일로 굽는 중 (잠시 멈춘 듯 보여도 정상이에요)');
    await tick(); await tick();
    raw = makeFontIn(window.opentype, entries, info).toArrayBuffer();
  }
  const buffer = replaceTable(raw, 'cmap', buildCmap(pairs));
  onProgress(1, '완성');
  return { buffer, via, ms:Math.round(performance.now() - t0), glyphCount:entries.length, fileName:ko.replace(/[\\/:*?"<>|]/g, '') + '.otf' };
}
/* 워커와 메인 스레드가 같이 쓰는 폰트 조립 함수(문자열로 워커에 주입됨) */
function makeFontIn(ot, defs, info) {
  const glyphs = defs.map(d => {
    const p = new ot.Path(); p.commands = d.cmds;
    const o = { name:d.n, advanceWidth:d.a, path:p };
    if (d.u != null) o.unicode = d.u;
    return new ot.Glyph(o);
  });
  const font = new ot.Font(Object.assign({ glyphs }, info.opts));
  font.names.fontFamily = info.fam; font.names.fullName = info.full; font.names.description = info.desc;
  return font;
}
const OT_URL = 'https://cdn.jsdelivr.net/npm/opentype.js@1.3.4/dist/opentype.min.js';
function writeInWorker(entries, info, onProgress) {
  return new Promise((resolve, reject) => {
    if (!window.Worker) { reject(new Error('no worker')); return; }
    let total = 0;
    for (const e of entries) for (const c of e.cmds) total += c.type === 'C' ? 7 : c.type === 'Z' ? 1 : 3;
    const data = new Int32Array(total), meta = [];
    let k = 0;
    for (const e of entries) {
      const s = k;
      for (const c of e.cmds) {
        if (c.type === 'M') { data[k++] = 0; data[k++] = c.x; data[k++] = c.y; }
        else if (c.type === 'L') { data[k++] = 1; data[k++] = c.x; data[k++] = c.y; }
        else if (c.type === 'C') { data[k++] = 2; data[k++] = c.x1; data[k++] = c.y1; data[k++] = c.x2; data[k++] = c.y2; data[k++] = c.x; data[k++] = c.y; }
        else data[k++] = 3;
      }
      meta.push({ n:e.n, u:e.u, a:e.a, s, e:k });
    }
    const src = `importScripts(${JSON.stringify(OT_URL)});\n${makeFontIn.toString()}\n` +
      `onmessage = function (ev) { try { var m = ev.data.meta, d = ev.data.data, defs = [];
        for (var i = 0; i < m.length; i++) { var cmds = [], k = m[i].s;
          while (k < m[i].e) { var t = d[k++];
            if (t === 0) cmds.push({ type:'M', x:d[k++], y:d[k++] });
            else if (t === 1) cmds.push({ type:'L', x:d[k++], y:d[k++] });
            else if (t === 2) cmds.push({ type:'C', x1:d[k++], y1:d[k++], x2:d[k++], y2:d[k++], x:d[k++], y:d[k++] });
            else cmds.push({ type:'Z' }); }
          defs.push({ n:m[i].n, u:m[i].u, a:m[i].a, cmds:cmds }); }
        var buf = makeFontIn(opentype, defs, ev.data.info).toArrayBuffer();
        postMessage({ buffer:buf }, [buf]);
      } catch (err) { postMessage({ error:String(err && err.message || err) }); } };`;
    let w, url;
    try { url = URL.createObjectURL(new Blob([src], { type:'text/javascript' })); w = new Worker(url); }
    catch (err) { reject(err); return; }
    const t0 = performance.now(), est = Math.max(1500, entries.length * 2.4);
    const timer = setInterval(() => onProgress(Math.min(.97, .84 + .13 * (performance.now() - t0) / est), '폰트 파일로 굽는 중'), 250);
    const done = () => { clearInterval(timer); w.terminate(); URL.revokeObjectURL(url); };
    w.onmessage = ev => {
      if (ev.data.buffer) { done(); resolve(ev.data.buffer); }
      else if (ev.data.error) { done(); reject(new Error(ev.data.error)); }
    };
    w.onerror = ev => { if (ev.preventDefault) ev.preventDefault(); done(); reject(new Error('worker failed')); };
    w.postMessage({ meta, data, info }, [data.buffer]);
  });
}

/* ---------- UI ---------- */
const pad = $('#pad'), pctx = pad.getContext('2d');
let drawing = null;
const dpr = () => Math.min(window.devicePixelRatio || 1, 2.5);

function resizePad() {
  const w = pad.clientWidth || 360;
  pad.width = Math.round(w * dpr()); pad.height = pad.width;
  drawPad();
}
function drawStrokesLines(ctx, strokes, w, lw, color) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = color; ctx.fillStyle = color;
  for (const s of strokes) {
    if (s.length === 1) { ctx.beginPath(); ctx.arc(s[0][0] * w, s[0][1] * w, lw / 2, 0, Math.PI * 2); ctx.fill(); continue; }
    ctx.beginPath(); ctx.moveTo(s[0][0] * w, s[0][1] * w);
    for (let i = 1; i < s.length; i++) ctx.lineTo(s[i][0] * w, s[i][1] * w);
    ctx.stroke();
  }
}
function drawPad() {
  const w = pad.width, c = pctx, name = state.cur;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#fffdf7'; c.fillRect(0, 0, w, w);
  c.strokeStyle = 'rgba(162,74,45,.22)'; c.lineWidth = Math.max(1, w / 400); c.setLineDash([w / 60, w / 60]);
  c.strokeRect(w * .08, w * .08, w * .84, w * .84);
  c.beginPath(); c.moveTo(w / 2, w * .08); c.lineTo(w / 2, w * .92); c.moveTo(w * .08, w / 2); c.lineTo(w * .92, w / 2);
  c.strokeStyle = 'rgba(162,74,45,.1)'; c.stroke(); c.setLineDash([]);
  const mine = own(name);
  if (state.guide && !mine) {
    if (DERIV[name] && getJamo(name)) drawStrokesLines(c, fit(getJamo(name), [.12, .12, .88, .88]), w, w * .045, 'rgba(31,61,99,.12)');
    else {
      c.fillStyle = 'rgba(60,50,40,.08)'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `${w * .72}px 'Gowun Batang', serif`; c.fillText(name, w / 2, w * .54);
    }
  }
  drawStrokesLines(c, mine || [], w, w * .042, '#1d2433');
  if (drawing) drawStrokesLines(c, [drawing], w, w * .042, '#1d2433');
}
function ptFromEvent(e) {
  const r = pad.getBoundingClientRect();
  return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
}
pad.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  e.preventDefault();
  try { pad.setPointerCapture(e.pointerId); } catch (_) {}
  drawing = [ptFromEvent(e)];
  drawPad();
});
pad.addEventListener('pointermove', e => {
  if (!drawing) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of (evs.length ? evs : [e])) {
    const p = ptFromEvent(ev), q = drawing[drawing.length - 1];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.004) drawing.push(p);
  }
  drawPad();
});
const endStroke = () => {
  if (!drawing) return;
  const s = roundStroke(smooth(drawing));
  drawing = null;
  addStroke(state.cur, s);
};
pad.addEventListener('pointerup', endStroke);
pad.addEventListener('pointercancel', endStroke);

function addStroke(name, s) {
  (state.strokes[name] = state.strokes[name] || []).push(s);
  changed();
}
function changed() {
  invalidate(true); save(); drawPad(); renderTiles(); schedulePreview();
}

/* 타일 */
const tileEls = {};
function makeTiles(container, names, small) {
  container.innerHTML = '';
  for (const n of names) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tile'; b.setAttribute('aria-label', n + ' 쓰기');
    b.innerHTML = `<canvas width="96" height="96"></canvas><span class="lbl">${n}</span>`;
    b.addEventListener('click', () => select(n));
    container.appendChild(b); tileEls[n] = b;
  }
}
function renderTiles() {
  let done = 0;
  for (const n of BASE.concat(EXTRA)) {
    const el = tileEls[n]; if (!el) continue;
    const cv = el.querySelector('canvas'), c = cv.getContext('2d');
    c.clearRect(0, 0, 96, 96);
    const mine = own(n), auto = !mine && getJamo(n);
    el.classList.toggle('done', !!mine); el.classList.toggle('auto', !!auto); el.classList.toggle('active', state.cur === n);
    if (mine && BASE.includes(n)) done++;
    const st = mine || auto;
    if (st) drawStrokesLines(c, fit(st, [.18, .18, .82, .82]), 96, 6, '#1d2433');
    else { c.fillStyle = 'rgba(60,50,40,.22)'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = "52px 'Gowun Batang', serif"; c.fillText(n, 48, 52); }
  }
  $('#progressText').textContent = `${done} / 24`;
  $('#progressBar').style.width = (done / 24 * 100) + '%';
  const ready = done === 24;
  $('#buildBtn').disabled = !ready;
  $('#buildHint').textContent = ready ? '준비 완료! 버튼을 누르면 이 기기에서 바로 만들어져요.' : `24자를 모두 쓰면 받을 수 있어요. (지금 ${done} / 24)`;
  $('#resetOverride').hidden = !(EXTRA.includes(state.cur) && own(state.cur));
}
function select(n) {
  state.cur = n; save();
  $('#curJamo').textContent = n;
  $('#curHint').textContent = HINTS[n] || (isVowel(n) ? '모음 모양대로 크게 써 주세요' : HINT_C);
  if (EXTRA.includes(n)) $('#advanced').open = true;
  drawPad(); renderTiles();
}
function step(dir) {
  const order = BASE.concat(EXTRA);
  let i = order.indexOf(state.cur) + dir;
  if (dir > 0 && BASE.includes(state.cur) && i >= BASE.length) { $('#preview').scrollIntoView({ behavior:'smooth' }); return; }
  i = Math.max(0, Math.min(order.length - 1, i));
  select(order[i]);
}

/* 미리보기 */
let pvTimer = 0;
const schedulePreview = () => { cancelAnimationFrame(pvTimer); pvTimer = requestAnimationFrame(() => { renderPreview(); renderCard(); }); };
function renderPreview() {
  const cv = $('#previewCanvas'), box = cv.parentElement;
  const W = box.clientWidth || 600, d = dpr(), size = +state.size, padX = 18;
  const ctx = cv.getContext('2d');
  const lines = layoutText(ctx, state.text || ' ', size, W - padX * 2);
  const lh = 1.32, H = Math.max(120, Math.ceil(lines.length * size * lh + padX * 2));
  cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.height = H + 'px';
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.fillStyle = '#fffdf7'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(31,61,99,.08)'; ctx.lineWidth = 1;
  for (let i = 0; i < lines.length; i++) { const y = padX + i * size * lh + size * 1.04; ctx.beginPath(); ctx.moveTo(padX, y); ctx.lineTo(W - padX, y); ctx.stroke(); }
  drawLines(ctx, lines, { x:padX, y:padX, width:W - padX * 2, size, lh, color:'#1d2433' });
  const done = BASE.filter(own).length;
  $('#previewNote').textContent = done < 24 ? `아직 안 쓴 자모가 ${24 - done}개 있어서 일부 글자가 비어 보여요. 영어와 숫자는 기본 글꼴로 흐리게 표시돼요.` : '모든 한글이 내 손글씨로 조합되었어요. 영어와 숫자는 기본 글꼴로 흐리게 표시돼요.';
}

/* 카드 */
const THEMES = {
  paper:{ bg:'#fbf6ea', ink:'#1f2a3a', line:'rgba(162,74,45,.16)', sub:'#9a8f7d' },
  night:{ bg:'#20303f', ink:'#f4ead5', line:'rgba(244,234,213,.1)', sub:'#9fb0c0' },
  blush:{ bg:'#f7e4de', ink:'#5a2c2a', line:'rgba(90,44,42,.12)', sub:'#a3736b' },
  sage: { bg:'#e3eadb', ink:'#24392c', line:'rgba(36,57,44,.12)', sub:'#7c8f78' }
};
function renderCard() {
  const cv = $('#cardCanvas'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height, t = THEMES[state.theme] || THEMES.paper;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H);
  const rnd = rng(11);
  for (let i = 0; i < 2200; i++) { ctx.fillStyle = `rgba(120,90,40,${rnd() * .05})`; ctx.fillRect(rnd() * W, rnd() * H, 2, 2); }
  ctx.strokeStyle = t.line; ctx.lineWidth = 2;
  const size = 96, lh = 1.45, padX = 110;
  const lines = layoutText(ctx, state.cardText || ' ', size, W - padX * 2);
  const blockH = lines.length * size * lh;
  const y0 = Math.max(150, (H - blockH) / 2 - 40);
  for (let y = y0 + size * 1.08; y < H - 170; y += size * lh) { ctx.beginPath(); ctx.moveTo(padX - 20, y); ctx.lineTo(W - padX + 20, y); ctx.stroke(); }
  drawLines(ctx, lines, { x:padX, y:y0, width:W - padX * 2, size, lh, color:t.ink, align:'center' });
  ctx.fillStyle = t.sub; ctx.textAlign = 'center'; ctx.font = `30px ${FALLBACK}`;
  ctx.fillText('내 손글씨로 만든 폰트  |  손글씨 공방', W / 2, H - 80);
  ctx.textAlign = 'start';
}
function downloadBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/* ---------- 이벤트 연결 ---------- */
function init() {
  makeTiles($('#baseTiles'), BASE);
  makeTiles($('#extraTiles'), EXTRA, true);
  $('#previewText').value = state.text; $('#cardText').value = state.cardText; $('#fontName').value = state.fontName;
  $('#weight').value = state.weight; $('#size').value = state.size; $('#guideToggle').checked = state.guide;
  $('#weightOut').textContent = state.weight; $('#sizeOut').textContent = state.size;
  document.querySelector(`input[name=charset][value="${state.charset}"]`).checked = true;
  document.querySelectorAll('.theme').forEach(b => b.classList.toggle('on', b.dataset.theme === state.theme));

  $('#undoBtn').onclick = () => { const s = state.strokes[state.cur]; if (s && s.length) { s.pop(); if (!s.length) delete state.strokes[state.cur]; changed(); } };
  $('#clearBtn').onclick = () => { delete state.strokes[state.cur]; changed(); };
  $('#resetOverride').onclick = () => { delete state.strokes[state.cur]; changed(); };
  $('#prevBtn').onclick = () => step(-1);
  $('#nextBtn').onclick = () => step(1);
  $('#guideToggle').onchange = e => { state.guide = e.target.checked; save(); drawPad(); };
  $('#previewText').oninput = e => { state.text = e.target.value; save(); schedulePreview(); };
  $('#cardText').oninput = e => { state.cardText = e.target.value; save(); schedulePreview(); };
  $('#fontName').oninput = e => { state.fontName = e.target.value; save(); };
  $('#weight').oninput = e => { state.weight = +e.target.value; $('#weightOut').textContent = state.weight; invalidate(false); save(); schedulePreview(); };
  $('#size').oninput = e => { state.size = +e.target.value; $('#sizeOut').textContent = state.size; save(); schedulePreview(); };
  document.querySelectorAll('input[name=charset]').forEach(r => r.onchange = e => { state.charset = e.target.value; save(); });
  document.querySelectorAll('.theme').forEach(b => b.onclick = () => {
    state.theme = b.dataset.theme; save();
    document.querySelectorAll('.theme').forEach(x => x.classList.toggle('on', x === b)); renderCard();
  });
  $('#sampleBtn').onclick = () => {
    const has = BASE.some(own);
    if (has && !confirm('지금까지 쓴 글씨를 예시 손글씨로 바꿀까요?')) return;
    Object.assign(state.strokes, sampleStrokes(Math.floor(Math.random() * 1e6) + 1));
    changed(); $('#preview').scrollIntoView({ behavior:'smooth' });
  };
  $('#resetAll').onclick = () => {
    if (!confirm('쓴 글씨와 설정을 모두 지우고 처음부터 시작할까요?')) return;
    try { localStorage.removeItem(KEY); } catch (e) {}
    state = fresh(); init(); changed(); window.scrollTo({ top:0 });
  };
  $('#buildBtn').onclick = async () => {
    const btn = $('#buildBtn'), bar = $('#buildBar'), txt = $('#buildText'), prog = $('#buildProgress'), res = $('#buildResult');
    btn.disabled = true; prog.hidden = false; res.textContent = '';
    try {
      const r = await buildFont(state.charset, (f, m) => { bar.style.width = (f * 100) + '%'; txt.textContent = m; });
      const blob = new Blob([r.buffer], { type:'font/otf' });
      downloadBlob(blob, r.fileName);
      const mb = (r.buffer.byteLength / 1048576).toFixed(1);
      res.innerHTML = `완성! <b>${r.fileName}</b> (${(r.glyphCount).toLocaleString()}개 글리프, ${mb}MB, ${(r.ms / 1000).toFixed(1)}초). 다운로드가 시작되지 않았다면 <a href="${URL.createObjectURL(blob)}" download="${r.fileName}">여기</a>를 누르세요.`;
    } catch (err) {
      res.textContent = '만드는 중 문제가 생겼어요: ' + err.message;
      console.error(err);
    } finally { btn.disabled = false; }
  };
  $('#cardBtn').onclick = () => $('#cardCanvas').toBlob(b => downloadBlob(b, '손글씨카드.png'), 'image/png');
  if (navigator.canShare) {
    $('#shareBtn').hidden = false;
    $('#shareBtn').onclick = () => $('#cardCanvas').toBlob(async b => {
      const f = new File([b], '손글씨카드.png', { type:'image/png' });
      if (navigator.canShare({ files:[f] })) { try { await navigator.share({ files:[f], title:'손글씨 공방', text:'내 손글씨로 만든 폰트' }); } catch (e) {} }
      else downloadBlob(b, '손글씨카드.png');
    }, 'image/png');
  }
  select(state.cur);
  resizePad();
}
init();
schedulePreview();
let rsz = 0;
window.addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(() => { resizePad(); schedulePreview(); }, 120); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { drawPad(); renderTiles(); renderCard(); });

/* 테스트/자동화용 공개 API */
window.SGG = {
  get state() { return state; }, BASE, EXTRA, ks2350, glyphFor, buildFont, sampleStrokes,
  setStrokes(name, strokes) { if (strokes && strokes.length) state.strokes[name] = strokes; else delete state.strokes[name]; changed(); },
  loadSample(seed) { Object.assign(state.strokes, sampleStrokes(seed)); changed(); },
  select, render: () => { renderPreview(); renderCard(); },
  drawText: (ctx, text, o) => drawLines(ctx, layoutText(ctx, text, o.size, o.width), Object.assign({ lh:1.3, x:0, y:0 }, o))
};
})();
