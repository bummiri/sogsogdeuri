// 해인사 장경판전: 수다라장과 법보전을 남북으로 자른 단면도
// 좌표: 미터. x<0 남쪽(골짜기, 앞), x>0 북쪽(가야산, 뒤). y=0 판전 마당 지면.
(function () {
  const { createSheet, drawPerson, scriptedPerson, rng, noise1, wobble, toPath, rect, inkPoly, inkLine, INK } = Sog;

  // ---------- 치수 ----------
  const D = 8.67;            // 측면 2칸 28.6척 (1척 30.3cm 환산)
  const S0 = -12.2;          // 수다라장 앞벽
  const B0 = 3.5;            // 법보전 앞벽 (마당 폭은 그림용)
  const FL = 0.45;           // 기단 위 흙바닥 높이
  const COLH = 4.35;         // 갓기둥 머리 높이 (그림용)
  const WIN = {              // 살창 높이 (그림용, 비율은 국가유산청 설명을 따름)
    frontLow: [0.95, 2.45], frontUp: [3.3, 3.68],
    backUp: [2.85, 3.72], backLow: [1.05, 1.62],
  };
  const SHELF = { bottom: FL + 0.3, tier: 0.6, n: 5 };
  const RACKS = [[1.25, 0.82], [3.55, 1.56], [6.6, 0.82]]; // [시작 x, 깊이] (건물 안 좌표)

  const root = document.getElementById("sheet");
  const sheet = createSheet(root, {
    world: { x0: -44, x1: 44, y0: -7.5, y1: 26 },
    home: { x: 0, y: 4.4, h: 21 },
    minH: 0.9,
    title: "장경판전 잘라 보기",
    subject: "합천 해인사 장경판전 · 국보",
    drawing: "남북 단면도 · 수다라장과 법보전",
    backHref: "index.html",
  });
  const { api } = sheet;
  const ctx = api.ctx;

  const S = {
    era: "joseon",     // joseon | today
    season: "spring",  // spring | rainy | autumn | winter
    mode: "normal",    // normal | concrete | boards
    flow: true,
    hourBase: 10.5,
  };
  const SEASON_NAME = { spring: "봄", rainy: "장마철", autumn: "가을", winter: "겨울" };
  const hour = () => (((S.hourBase + sheet.time / 6) % 24) + 24) % 24;
  const setHour = (h) => { S.hourBase = h - sheet.time / 6; };
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const nightness = () => { const h = hour(); return h < 12 ? 1 - smooth(5, 7, h) : smooth(18.3, 20.3, h); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = (h) => h[0] === "#" ? [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] : h.match(/[\d.]+/g).slice(0, 3).map(Number);
  const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], t))).join(",")})`; };
  // 바람 방향: 낮 +1 (골짜기 바람, 남에서 북으로), 밤 -1 (산바람)
  const windDir = () => 1 - 2 * smooth(0.25, 0.75, nightness());

  const R0 = rng(41);
  const COL = {
    wood: "#a88a62", woodDk: "#80654a", woodCut: "#c9a97a", wall: "#efe7d4", wallDk: "#d9ccb0",
    tile: "#5f625f", tileLt: "#7d807b", soil: "#b9a07a", stone: "#cbbd9c", stoneDk: "#a7987a",
    block: "#a5825a", blockLt: "#c19f72", magu: "#4a3322",
  };

  // ---------- 지형 ----------
  const groundPts = [];
  for (let x = -46; x <= 46; x += 0.5) {
    let y = 0;
    if (x < -15.5) y = -3.2 + noise1(x * 0.3, 3) * 0.08;
    else if (x > 14) y = Math.pow((x - 14) / 30, 1.35) * 11 + noise1(x * 0.25, 5) * 0.35 * smooth(14, 18, x);
    groundPts.push([x, y]);
  }
  const groundY = (x) => { const i = Math.max(0, Math.min(groundPts.length - 2, Math.floor((x + 46) / 0.5))); const [x0, y0] = groundPts[i], [x1, y1] = groundPts[i + 1]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); };
  const terrain = toPath(wobble([...groundPts, [46, -8], [-46, -8]], { closed: true, amp: 0.03, step: 0.5, seed: 9 }), true);
  const groundLine = toPath(wobble(groundPts, { amp: 0.03, step: 0.5, seed: 10 }));
  // 축대 (높은 돌 축대)
  const embank = { x: -15.5, top: 0, bot: -3.2 };
  const embStones = [];
  { const r = rng(12); for (let y = -3.2; y < -0.05; ) { const h = 0.35 + r() * 0.25; let x = -15.5 - 0.15; const row = []; for (let k = 0; k < 1; k++) row.push(0); embStones.push(inkPoly(rect(-16.0 + r() * 0.08, y, 0.55, Math.min(h, -y)), { amp: 0.012, step: 0.12, seed: 700 + Math.round(y * 10) })); y += h; } }
  const embWall = inkPoly([[-16.05, -3.2], [-15.5, -3.2], [-15.5, 0], [-15.85, 0]], { amp: 0.015, step: 0.15, seed: 13 });
  const embJoints = new Path2D();
  { const r = rng(14); for (let y = -3.2; y < 0; y += 0.38 + r() * 0.12) { embJoints.moveTo(-16.0 + (y + 3.2) * 0.05, y); embJoints.lineTo(-15.5, y + 0.02); } for (let k = 0; k < 9; k++) { const y = -3.0 + k * 0.36; embJoints.moveTo(-15.75 + (k % 2) * 0.1, y); embJoints.lineTo(-15.75 + (k % 2) * 0.1, y + 0.3); } }

  const ridges = [
    { amp: 9.5, f: 0.04, seed: 1, col: "#aeb8b4", a: 0.55, lift: 6.5 },
    { amp: 6.5, f: 0.06, seed: 2, col: "#9eaaa5", a: 0.6, lift: 4.0 },
  ].map((r) => {
    const pts = [[-48, -4]];
    for (let x = -48; x <= 48; x += 0.6) pts.push([x, r.lift + x * 0.12 + Math.max(0, noise1(x * r.f, r.seed) * 0.6 + noise1(x * r.f * 2.3, r.seed + 4) * 0.3 + 0.55) * r.amp]);
    pts.push([48, -4]);
    return { ...r, path: toPath(pts, true), ridge: toPath(wobble(pts.slice(1, -1), { amp: 0.06, step: 0.6, seed: r.seed })) };
  });

  // 나무 (전나무·소나무 숲)
  function fir(x, h, seed) {
    const r = rng(seed), y0 = groundY(x);
    const tiers = 5 + Math.floor(r() * 3);
    const parts = Array.from({ length: tiers }, (_, i) => {
      const t = i / tiers, w = h * (0.32 - t * 0.24), yb = y0 + h * (0.22 + t * 0.72), hh = h * 0.2;
      return inkPoly([[x - w, yb], [x + w, yb + (r() - 0.5) * 0.1], [x + w * 0.12, yb + hh], [x - w * 0.1, yb + hh]], { amp: 0.04, step: 0.25, seed: seed + i });
    });
    return { kind: "fir", x, h, y0, trunk: inkLine([[x, y0], [x, y0 + h * 0.85]], { amp: 0.03, step: 0.3, seed }), parts };
  }
  function pine(x, h, seed) {
    const r = rng(seed), y0 = groundY(x), lean = (r() - 0.5) * 1.1;
    const trunk = inkLine([[x, y0], [x + lean * 0.25, y0 + h * 0.4], [x + lean * 0.6, y0 + h * 0.75], [x + lean * 0.7, y0 + h * 0.92]], { amp: 0.05, step: 0.35, seed });
    const clusters = Array.from({ length: 5 + Math.floor(r() * 2) }, (_, i) => {
      const t = 0.55 + r() * 0.45, cx = x + lean * 0.7 * t + (r() - 0.5) * h * 0.5, cy = y0 + h * t;
      const w = h * (0.15 + r() * 0.1), hh = w * 0.4, pts = [];
      for (let j = 0; j <= 16; j++) { const a = Math.PI * (j / 16); pts.push([cx - Math.cos(a) * w, cy + Math.sin(a) * hh * (1 + 0.25 * Math.sin(j * 1.7 + i))]); }
      pts.push([cx + w * 0.8, cy - hh * 0.25], [cx - w * 0.8, cy - hh * 0.25]);
      return toPath(wobble(pts, { closed: true, amp: 0.04, step: 0.15, seed: seed + i }), true);
    });
    return { kind: "pine", x, h, y0, trunk, clusters };
  }
  function maple(x, h, seed) {
    const r = rng(seed), y0 = groundY(x);
    const br = new Path2D(), tips = [];
    for (let i = 0; i < 6; i++) { const a = -0.8 + (i / 5) * 1.6 + (r() - 0.5) * 0.3, L = h * (0.3 + r() * 0.2); const sx = x, sy = y0 + h * 0.4; const tx = sx + Math.sin(a) * L, ty = sy + Math.cos(a) * L; br.moveTo(sx, sy); br.quadraticCurveTo(sx + Math.sin(a) * L * 0.4, sy + Math.cos(a) * L * 0.7, tx, ty); tips.push([tx, ty]); }
    const blobs = Array.from({ length: 30 }, () => { const t = tips[Math.floor(r() * tips.length)]; return [t[0] + (r() - 0.5) * h * 0.3, t[1] + (r() - 0.45) * h * 0.2, h * (0.05 + r() * 0.06)]; });
    return { kind: "maple", x, h, y0, trunk: inkLine([[x, y0], [x + 0.05, y0 + h * 0.42]], { amp: 0.04, step: 0.3, seed }), br, blobs };
  }
  const trees = [
    fir(17, 8.5, 3), fir(21, 9.5, 5), pine(25.5, 8, 7), fir(29, 10, 9), fir(33.5, 9, 11), pine(38, 8.5, 13), fir(42, 10, 15),
    pine(-19, 7, 17), maple(-25, 5.5, 19), fir(-41, 8, 21), pine(-36.5, 6.5, 23), maple(-1.6 + 0, 0, 0),
  ].filter((t) => t.h > 0);
  const courtTree = null;

  // 대적광전 지붕 (아래 마당, 축대 너머)
  const hallRoof = (() => {
    const x0 = -34, x1 = -20, y = -3.2 + 4.4;
    const p = new Path2D();
    p.moveTo(x0 - 1.4, y + 0.5); p.quadraticCurveTo(x0 + 0.4, y + 0.75, x0 + 1.6, y + 2.6); p.lineTo(x1 - 1.6, y + 2.6); p.quadraticCurveTo(x1 - 0.4, y + 0.75, x1 + 1.4, y + 0.5); p.quadraticCurveTo((x0 + x1) / 2, y - 0.15, x0 - 1.4, y + 0.5); p.closePath();
    const wall = inkPoly(rect(x0 + 0.6, -3.2, x1 - x0 - 1.2, 4.4), { amp: 0.02, step: 0.3, seed: 31 });
    const cols = new Path2D(); for (let k = 0; k <= 4; k++) { const xx = x0 + 0.6 + ((x1 - x0 - 1.2) * k) / 4; cols.moveTo(xx, -3.2); cols.lineTo(xx, 1.2); }
    return { roof: p, wall, cols };
  })();

  // ---------- 판전 건물 형태 (건물 안 좌표 x: 0=앞벽, D=뒷벽) ----------
  function makeBuilding(X0, seed) {
    const L = (x) => X0 + x;
    const r = rng(seed);
    const b = { X0 };
    b.base = inkPoly(rect(L(-0.85), 0, D + 1.7, FL), { amp: 0.01, step: 0.15, seed: seed + 1 });
    b.baseJ = new Path2D(); for (let k = 0; k < 7; k++) { const xx = L(-0.85 + ((D + 1.7) * k) / 6 + (r() - 0.5) * 0.3); b.baseJ.moveTo(xx, 0); b.baseJ.lineTo(xx + 0.02, FL); }
    // 바닥 아래 층 (설명용 두께)
    const lay = (y0, y1, s) => inkPoly(rect(L(0.05), y0, D - 0.1, y1 - y0), { amp: 0.008, step: 0.15, seed: seed + s });
    b.layers = {
      earth: lay(0.25, FL, 2), salt: lay(0.08, 0.25, 3), char: lay(-0.38, 0.08, 4), sand: lay(-1.35, -0.38, 5),
    };
    b.saltDots = Array.from({ length: 260 }, () => [L(0.1 + r() * (D - 0.2)), 0.09 + r() * 0.15]);
    b.charBits = Array.from({ length: 70 }, () => { const x = L(0.15 + r() * (D - 0.3)), y = -0.33 + r() * 0.36, s = 0.04 + r() * 0.07; return toPath(Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * 6.283 + r(); return [x + Math.cos(a) * s * 1.4, y + Math.sin(a) * s * 0.7]; }), true); });
    b.sandDots = Array.from({ length: 700 }, () => [L(0.1 + r() * (D - 0.2)), -1.3 + r() * 0.9]);
    b.earthDots = Array.from({ length: 260 }, () => [L(0.1 + r() * (D - 0.2)), 0.26 + r() * 0.17]);
    // 주춧돌 + 기둥
    b.plinths = [0, D / 2, D].map((x, i) => inkPoly([[L(x - 0.32), FL], [L(x + 0.32), FL], [L(x + 0.26), FL + 0.2], [L(x - 0.27), FL + 0.22]], { amp: 0.01, step: 0.08, seed: seed + 10 + i }));
    const colPath = (x, top, w) => { const pts = []; for (let j = 0; j <= 10; j++) { const t = j / 10, y = FL + 0.2 + (top - FL - 0.2) * t; const bulge = 1 + 0.12 * Math.sin(Math.PI * Math.min(1, t * 1.5)); pts.push([L(x - (w / 2) * bulge), y]); } for (let j = 10; j >= 0; j--) { const t = j / 10, y = FL + 0.2 + (top - FL - 0.2) * t; const bulge = 1 + 0.12 * Math.sin(Math.PI * Math.min(1, t * 1.5)); pts.push([L(x + (w / 2) * bulge), y]); } return toPath(wobble(pts, { closed: true, amp: 0.006, step: 0.12, seed: seed + Math.round(x * 10) }), true); };
    b.cols = [colPath(0, COLH, 0.4), colPath(D, COLH, 0.4)];
    b.highCol = colPath(D / 2, 5.55, 0.42);
    // 가구: 대들보(앞, 뒤), 동자기둥, 마룻보, 대공, 도리
    const beam = (x0, x1, y0, y1, h, s) => inkPoly([[L(x0), y0], [L(x1), y1], [L(x1), y1 + h], [L(x0), y0 + h]], { amp: 0.006, step: 0.12, seed: seed + s });
    b.beams = [
      beam(-0.35, D / 2 - 0.15, COLH - 0.05, COLH + 0.05, 0.5, 20),
      beam(D / 2 + 0.15, D + 0.35, COLH + 0.05, COLH - 0.05, 0.5, 21),
      beam(D / 4 - 0.4, 3 * D / 4 + 0.4, 5.45, 5.45, 0.38, 22), // 마룻보
    ];
    b.posts = [D / 4, 3 * D / 4].map((x, i) => inkPoly(rect(L(x - 0.13), COLH + 0.45, 0.26, 5.45 - COLH - 0.45), { amp: 0.004, step: 0.08, seed: seed + 30 + i }));
    b.daegong = inkPoly([[L(D / 2 - 0.75), 5.83], [L(D / 2 + 0.75), 5.83], [L(D / 2 + 0.12), 6.62], [L(D / 2 - 0.12), 6.62]], { amp: 0.005, step: 0.08, seed: seed + 33 });
    b.purlins = [[0, COLH + 0.5], [D / 4, 5.83], [D / 2, 6.62], [3 * D / 4, 5.83], [D, COLH + 0.5]].map(([x, y], i) => ({ x: L(x), y, path: inkPoly(Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * 6.283; return [L(x) + Math.cos(a) * 0.16, y + 0.16 + Math.sin(a) * 0.16]; }), { amp: 0.004, step: 0.05, seed: seed + 40 + i }) }));
    // 지붕 (서까래 선, 보토, 기와)
    const eave = 1.75;
    const rafterPts = (side) => {
      const pts = [];
      for (let j = 0; j <= 30; j++) {
        const t = j / 30; // 0: 처마 끝, 1: 종도리
        const x = side < 0 ? -eave + (D / 2 + eave) * t : D + eave - (D / 2 + eave) * t;
        const yLin = COLH + 0.22 + (6.95 - COLH - 0.22) * t;
        const sag = -0.32 * Math.sin(Math.PI * t) + 0.18 * Math.pow(1 - t, 3); // 오목한 곡선과 처마의 들림
        pts.push([L(x), yLin + sag]);
      }
      return pts;
    };
    const RA = rafterPts(-1), RB = rafterPts(1);
    const off = (pts, d) => pts.map(([x, y], i) => { const [x2, y2] = pts[Math.min(pts.length - 1, i + 1)], [x1, y1] = pts[Math.max(0, i - 1)]; const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1; const s = x2 > x1 ? 1 : -1; return [x - (dy / l) * d * s, y + (dx / l) * d * s]; });
    b.rafter = [RA, RB].map((P, i) => toPath(wobble([...P, ...off(P, 0.16).reverse()], { closed: true, amp: 0.006, step: 0.12, seed: seed + 50 + i }), true));
    b.soil = [RA, RB].map((P, i) => toPath(wobble([...off(P, 0.16), ...off(P, 0.46).reverse()], { closed: true, amp: 0.008, step: 0.15, seed: seed + 52 + i }), true));
    b.tile = [RA, RB].map((P, i) => toPath(wobble([...off(P, 0.46), ...off(P, 0.66).reverse()], { closed: true, amp: 0.008, step: 0.15, seed: seed + 54 + i }), true));
    b.tileTop = [RA, RB].map((P) => off(P, 0.66));
    b.ridge = inkPoly([[L(D / 2 - 0.55), 7.45], [L(D / 2 + 0.55), 7.45], [L(D / 2 + 0.42), 7.95], [L(D / 2 - 0.42), 7.95]], { amp: 0.006, step: 0.08, seed: seed + 56 });
    b.roofOutline = toPath([...off(RA, 0.66), ...off(RB, 0.66).reverse()]);
    // 안쪽 먼 벽 (그늘진 속)
    const inner = [[L(0.12), FL], [L(D - 0.12), FL], [L(D - 0.12), COLH + 0.3], ...RB.slice().reverse().filter(([x]) => x <= L(D - 0.12) && x >= L(0.12)).map(([x, y]) => [x, y - 0.02]), [L(0.12), COLH + 0.3]];
    b.inner = toPath(inner.filter((p) => true), true);
    const innerTop = [...RA.filter(([x]) => x >= L(0.12)), ...RB.slice().reverse().filter(([x]) => x <= L(D - 0.12))];
    b.interior = toPath([[L(0.12), FL], [L(D - 0.12), FL], ...innerTop.slice().reverse().map(([x, y]) => [x, y - 0.01]).filter(([x]) => x <= L(D - 0.12)), [L(0.12), FL]], true);
    b.interior = toPath([[L(0.12), FL], [L(D - 0.12), FL], [L(D - 0.12), COLH], ...RB.filter(([x]) => x <= L(D - 0.12)).map(([x, y]) => [x, y]).reverse().reverse(), ...[] ], true);
    // 단순하게: 안쪽 다각형 = 바닥, 뒷벽, 지붕 아랫선, 앞벽
    const under = [...RA.filter(([x]) => x >= L(0.12)), ...RB.slice().reverse().filter(([x]) => x <= L(D - 0.12))];
    b.interior = toPath([[L(0.12), FL], [L(D - 0.12), FL], ...under.slice().reverse().filter(([x]) => x > L(D / 2)).reverse().reverse(), ...[]], true);
    b.interior = toPath([[L(0.12), FL], [L(D - 0.12), FL], [L(D - 0.12), COLH + 0.3], ...under.slice().reverse(), [L(0.12), COLH + 0.3]], true);
    // 벽 (앞벽, 뒷벽) 조각 - 창 구멍을 빼고
    const wallPiece = (x, y0, y1, s) => inkPoly(rect(L(x - 0.13), y0, 0.26, y1 - y0), { amp: 0.004, step: 0.08, seed: seed + s });
    const fw = [[FL + 0.22, WIN.frontLow[0]], [WIN.frontLow[1], WIN.frontUp[0]], [WIN.frontUp[1], COLH]];
    const bw = [[FL + 0.22, WIN.backLow[0]], [WIN.backLow[1], WIN.backUp[0]], [WIN.backUp[1], COLH]];
    b.walls = [...fw.map(([a, c], i) => wallPiece(0, a, c, 60 + i)), ...bw.map(([a, c], i) => wallPiece(D, a, c, 70 + i))];
    // 창틀 (인방) 단면 + 살 한 개
    b.sills = [];
    for (const [x, [y0, y1]] of [[0, WIN.frontLow], [0, WIN.frontUp], [D, WIN.backUp], [D, WIN.backLow]]) {
      b.sills.push(inkPoly(rect(L(x - 0.15), y0 - 0.09, 0.3, 0.1), { amp: 0.003, step: 0.06, seed: seed + 80 + b.sills.length }));
      b.sills.push(inkPoly(rect(L(x - 0.15), y1 - 0.01, 0.3, 0.1), { amp: 0.003, step: 0.06, seed: seed + 90 + b.sills.length }));
    }
    b.bars = [[0, WIN.frontLow], [0, WIN.frontUp], [D, WIN.backUp], [D, WIN.backLow]].map(([x, [y0, y1]]) => ({ x: L(x), y0, y1 }));
    // 판가
    b.racks = RACKS.map(([x, w], i) => {
      const rk = { x: L(x), w, tiers: [] };
      rk.posts = [inkPoly(rect(L(x - 0.07), FL, 0.1, SHELF.bottom + SHELF.tier * SHELF.n - FL + 0.08), { amp: 0.003, step: 0.08, seed: seed + 100 + i }), inkPoly(rect(L(x + w - 0.03), FL, 0.1, SHELF.bottom + SHELF.tier * SHELF.n - FL + 0.08), { amp: 0.003, step: 0.08, seed: seed + 110 + i })];
      rk.boards = [];
      for (let k = 0; k <= SHELF.n; k++) rk.boards.push(inkPoly(rect(L(x - 0.07), SHELF.bottom + k * SHELF.tier - 0.06, w + 0.14, 0.06), { amp: 0.003, step: 0.08, seed: seed + 120 + i * 10 + k }));
      for (let k = 0; k < SHELF.n; k++) {
        const yb = SHELF.bottom + k * SHELF.tier;
        const nb = Math.max(1, Math.round(w / 0.75));
        for (let row = 0; row < 2; row++) for (let j = 0; j < nb; j++) {
          const bw = w / nb - 0.02, bx = L(x + 0.01 + j * (w / nb)), by = yb + 0.02 + row * 0.27;
          rk.tiers.push({ x: bx, y: by, w: bw, h: 0.24, tone: r(), mold: r() < 0.35, warp: (r() - 0.5) });
        }
      }
      return rk;
    });
    return b;
  }
  const SU = makeBuilding(S0, 1000), BE = makeBuilding(B0, 2000);
  const blockPath = new Map();
  function blockShape(bk, warped) {
    const key = bk.x + "|" + bk.y + "|" + (warped ? 1 : 0);
    let p = blockPath.get(key);
    if (p) return p;
    const pts = [];
    const n = 10, wv = warped ? 0.035 * (0.6 + Math.abs(bk.warp)) : 0;
    for (let j = 0; j <= n; j++) pts.push([bk.x + (bk.w * j) / n, bk.y + Math.sin((Math.PI * j) / n) * wv]);
    for (let j = n; j >= 0; j--) pts.push([bk.x + (bk.w * j) / n, bk.y + bk.h + Math.sin((Math.PI * j) / n) * wv]);
    p = toPath(wobble(pts, { closed: true, amp: 0.002, step: 0.05, seed: Math.round(bk.x * 100 + bk.y * 10) }), true);
    blockPath.set(key, p);
    return p;
  }

  // 구름, 안개, 비, 눈
  const clouds = Array.from({ length: 6 }, (_, i) => { const r = rng(300 + i); return { x: -40 + i * 15 + r() * 6, y: 17 + r() * 6, blobs: Array.from({ length: 6 }, (_, k) => [(k - 2.5) * (0.9 + r() * 0.5), r() * 0.6, 0.9 + r() * 0.8]), v: 0.12 + r() * 0.1 }; });
  const drops = Array.from({ length: 360 }, () => [R0() * 92 - 46, R0() * 30 - 4, 0.6 + R0() * 0.6]);
  const flakes = Array.from({ length: 220 }, () => [R0() * 92 - 46, R0() * 30 - 4, R0()]);

  // ---------- 바람 길 ----------
  const P = (b, x, y) => [b + x, y];
  const flowPaths = [
    { w: 5, pts: [[-44, -2.2], [-26, -1.4], [-17, 0.9], [-13.6, 1.7], P(S0, -0.05, 1.7), P(S0, 0.7, 1.25), P(S0, 1.2, 0.95), P(S0, 1.65, 1.1), P(S0, 1.68, 3.95), P(S0, 3.2, 4.15), P(S0, D - 0.7, 3.45), P(S0, D + 0.1, 3.3), [-1.8, 2.8], P(B0, -0.6, 1.9), P(B0, 0.1, 1.7), P(B0, 1.2, 0.95), P(B0, 1.66, 1.1), P(B0, 1.7, 3.95), P(B0, 4.5, 4.2), P(B0, D - 0.6, 3.45), P(B0, D + 0.15, 3.3), [16, 4.6], [27, 8.4], [44, 14]] },
    { w: 4, pts: [[-44, -1.8], [-25, -0.9], [-16.5, 1.4], P(S0, -0.4, 1.35), P(S0, 0.1, 1.3), P(S0, 1.8, 0.85), P(S0, 3.4, 0.85), P(S0, 4.33, 1.2), P(S0, 4.35, 3.95), P(S0, 5.8, 4.1), P(S0, D - 0.4, 3.0), P(S0, D + 0.1, 3.05), [-2.2, 2.2], P(B0, -0.4, 1.3), P(B0, 0.2, 1.25), P(B0, 3.0, 0.85), P(B0, 4.3, 1.2), P(B0, 4.33, 3.95), P(B0, 6.4, 3.8), P(B0, D + 0.1, 3.1), [18, 5.3], [30, 9.8], [44, 15]] },
    { w: 2, pts: [[-44, -0.5], [-24, 1.2], [-16, 3.4], P(S0, -0.1, 3.5), P(S0, 1.0, 3.75), P(S0, 2.6, 4.05), P(S0, 5.5, 4.0), P(S0, 7.1, 3.7), P(S0, 7.1, 1.9), P(S0, D - 0.3, 1.35), P(S0, D + 0.1, 1.33), [-2.0, 1.4], P(B0, -0.3, 1.45), P(B0, 0.1, 1.33), P(B0, 2.4, 1.0), P(B0, 7.0, 1.0), P(B0, 7.05, 3.9), P(B0, D + 0.1, 3.4), [17, 5.0], [44, 14.5]] },
    { w: 2, pts: [[-44, -1.2], [-28, -0.2], [-18, 2.4], [-14.2, 2.6], [-12.9, 5.4], [-6, 8.6], [2, 9.4], [12, 8.9], [22, 10.2], [44, 15.5]] },
  ];
  for (const f of flowPaths) {
    let acc = 0; f.cum = [0];
    for (let i = 1; i < f.pts.length; i++) { acc += Math.hypot(f.pts[i][0] - f.pts[i - 1][0], f.pts[i][1] - f.pts[i - 1][1]); f.cum.push(acc); }
    f.len = acc;
  }
  function along(f, s) {
    s = Math.max(0, Math.min(f.len, s));
    let i = 1; while (i < f.cum.length - 1 && f.cum[i] < s) i++;
    const t = (s - f.cum[i - 1]) / (f.cum[i] - f.cum[i - 1] || 1);
    const [x0, y0] = f.pts[i - 1], [x1, y1] = f.pts[i];
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, (x1 - x0) / (Math.hypot(x1 - x0, y1 - y0) || 1), (y1 - y0) / (Math.hypot(x1 - x0, y1 - y0) || 1)];
  }
  const inSu = (x) => x > S0 - 0.15 && x < S0 + D + 0.15;
  const inBe = (x) => x > B0 - 0.15 && x < B0 + D + 0.15;
  const inside = (x, y) => (inSu(x) || inBe(x)) && y > FL && y < COLH + 0.5;
  const particles = [];
  { const r = rng(5); const total = flowPaths.reduce((s, f) => s + f.w, 0); for (let i = 0; i < 110; i++) { let k = r() * total, fi = 0; while (k > flowPaths[fi].w) { k -= flowPaths[fi].w; fi++; } particles.push({ f: fi, s: r() * flowPaths[fi].len, id: i, alive: 1 }); } }

  // ---------- 사람 ----------
  const MONK = { robe: "#8f918c", pants: "#8f918c", hat: "monk", long: true, skin: "#e3c39a", shoe: "#d8d2c2" };
  const MONK2 = { robe: "#a29b88", pants: "#a29b88", hat: "monk", long: true, skin: "#e3c39a", shoe: "#d8d2c2" };
  const inspector = scriptedPerson({
    name: "판전을 살피는 스님", role: "따라가기", at: [S0 + 0.65, FL], outfit: MONK, h: 1.62,
    steps: [
      { to: [S0 + 0.65, FL], speed: 0.4 },
      { wait: 4, pose: "lookup", say: "앞쪽 판가의 경판 마구리를 하나하나 살펴요." },
      { to: [S0 + 2.75, FL], speed: 0.45, say: "판가 사이 통로를 따라 걸어요. 판가는 벽에서 떨어져 있어요." },
      { wait: 4, pose: "point", say: "가운데 판가 경판이 뒤틀리지 않았는지 확인해요." },
      { to: [S0 + 5.75, FL], speed: 0.45, say: "뒤쪽 통로로 가요." },
      { wait: 5, pose: "lookup", say: "뒷벽 윗창으로 들어오는 바람을 느껴요." },
      { to: [S0 + 2.75, FL], speed: 0.45 },
      { wait: 3, pose: "stand", say: "바닥 흙을 밟아 봐요. 오랜 세월 다져져 단단해요." },
    ],
  });
  const carrier = scriptedPerson({
    name: "경판을 나르는 스님", role: "따라가기", at: [B0 + 2.8, FL], outfit: MONK2, h: 1.6,
    steps: [
      { wait: 3, pose: "lookup", say: "법보전 판가에서 찍을 경판을 찾아요." },
      { to: [B0 + 2.75, FL], speed: 0.4, run: null },
      { run: (p) => (p.carryItem = "#7a5a3c") },
      { to: [B0 + 0.6, FL], pose: "carry", speed: 0.5, say: "경판 한 장은 약 3kg이에요. 두 손으로 조심히 들어요." },
      { hide: true }, { jump: [B0 - 0.9, 0] }, { show: true },
      { to: [-0.2, 0], pose: "carry", speed: 0.5, say: "마당의 인경 자리로 가져가요." },
      { run: (p) => (p.carryItem = null) },
      { wait: 4, pose: "bow", say: "경판을 건네요." },
      { to: [B0 - 0.9, 0], speed: 0.5, say: "법보전으로 돌아가요." },
      { hide: true }, { jump: [B0 + 0.6, FL] }, { show: true },
      { to: [B0 + 2.8, FL], speed: 0.5 },
    ],
  });
  const printer = scriptedPerson({
    name: "경판을 찍는 스님 (인경)", role: "따라가기", at: [-1.5, 0], outfit: MONK, h: 1.6, facing: 1,
    steps: [
      { face: 1 },
      { wait: 4, pose: "work", rate: 1.6, say: "경판에 먹을 고루 바르는 중이에요." },
      { wait: 2.5, pose: "kneel", say: "한지를 경판 위에 살며시 얹어요." },
      { wait: 4, pose: "work", rate: 2.4, say: "말총 뭉치로 한지 뒷면을 문질러 글자를 찍어요." },
      { run: () => (printed.count = Math.min(14, printed.count + 1)) },
      { wait: 3, pose: "kneel", say: "찍은 종이를 떼어 말려요. (상상 장면)" },
    ],
  });
  const printed = { count: 3 };
  const sweeper = scriptedPerson({
    name: "마당을 쓰는 스님", role: "따라가기", at: [1.6, 0], outfit: MONK2, h: 1.58, broom: true,
    steps: [
      { to: [2.6, 0], pose: "work", speed: 0.25, rate: 1.4, say: "판전 마당을 비질해요. 판전은 해인사에서 가장 높은 곳에 있어요." },
      { to: [0.9, 0], pose: "work", speed: 0.25, rate: 1.4 },
      { wait: 2, pose: "lookup", say: "두 판전 사이로 바람이 지나가요." },
    ],
  });
  const VIS = [
    { robe: "#c45b44", pants: "#3a4a62", hat: "cap", capCol: "#2f3d52", shoe: "#ddd" },
    { robe: "#efe5c6", pants: "#6c7d62", hat: "bun", shoe: "#caa" },
    { robe: "#4e7a9a", pants: "#2b2b2b", hat: "topknot", shoe: "#eee" },
  ];
  const v1 = scriptedPerson({ name: "살창 너머를 들여다보는 관람객", role: "따라가기", at: [-14.9, 0], outfit: VIS[0], h: 1.7,
    steps: [{ face: 1 }, { wait: 9, pose: "lookup", say: "오늘날 관람객은 판전 안에 들어가지 않고 살창 사이로 경판을 들여다봐요." }, { to: [-14.4, 0], speed: 0.3 }, { face: 1 }, { wait: 6, pose: "point", say: "\"저 나무판이 다 8만 장이 넘는대!\"" }, { to: [-14.9, 0], speed: 0.3 }] });
  const v2 = scriptedPerson({ name: "관람객", role: "따라가기", at: [-13.9, 0], outfit: VIS[1], h: 1.58, facing: 1,
    steps: [{ face: 1 }, { wait: 12, pose: "lookup", say: "창 크기가 위아래로 다른 걸 발견했어요." }, { wait: 4, pose: "stand" }] });
  const v3 = scriptedPerson({ name: "학생", role: "따라가기", at: [-1.2, 0], outfit: VIS[2], h: 1.35, facing: -1,
    steps: [{ to: [1.8, 0], speed: 0.7, say: "두 판전 사이 마당을 걸어요." }, { wait: 4, pose: "lookup", say: "법보전 앞면 아랫창이 크다는 걸 확인해요." }, { to: [-1.2, 0], speed: 0.7 }, { wait: 3, pose: "point" }] });
  const joseonPeople = [inspector, carrier, printer, sweeper];
  const todayPeople = [v1, v2, v3];
  const inspector2 = scriptedPerson({ name: "판전을 살피는 스님", role: "따라가기", at: [B0 + 5.8, FL], outfit: MONK2, h: 1.6, facing: -1,
    steps: [{ wait: 8, pose: "lookup", say: "법보전 뒤쪽 판가를 살펴요." }, { to: [B0 + 5.75, FL], speed: 0.3 }, { wait: 5, pose: "point", say: "경판 사이 틈으로 바람이 위아래로 지나가요." }] });
  [...joseonPeople, ...todayPeople, inspector2].forEach((p) => sheet.addPerson(p));
  function applyEra() {
    joseonPeople.forEach((p) => (p.visible = S.era === "joseon"));
    todayPeople.forEach((p) => (p.visible = S.era === "today"));
    inspector2.visible = true;
    if (S.era === "joseon") { carrier.visible = true; }
  }
  applyEra();
  const birds = Array.from({ length: 4 }, (_, i) => ({ x: -40 + i * 12, y: 12 + i * 1.4, v: 2 + (i % 2) * 0.7, ph: i }));

  // ---------- 그리기: 배경 ----------
  sheet.layer((a) => {
    const n = nightness();
    for (const r of ridges) { a.wash(r.path, r.col, r.a, 0); a.bloom(r.path, 0.35); a.ink(r.ridge, 0.7, "#56615c", 0.45); }
    // 안개 (장마철, 이른 아침)
    const mist = S.season === "rainy" ? 0.55 : (hour() < 9 ? 0.25 : 0);
    if (mist > 0) {
      for (let k = 0; k < 4; k++) {
        const y = 2 + k * 2.6, dx = (sheet.time * (0.25 + k * 0.08)) % 30;
        const g = ctx.createLinearGradient(0, y - 1.2, 0, y + 1.2);
        g.addColorStop(0, "rgba(246,242,232,0)"); g.addColorStop(0.5, `rgba(246,242,232,${mist * 0.55})`); g.addColorStop(1, "rgba(246,242,232,0)");
        ctx.fillStyle = g; ctx.fillRect(-46 + dx - 30, y - 1.2, 140, 2.4);
      }
    }
    drawSagan(a);
    // 대적광전 (아래 마당)
    a.wash(hallRoof.wall, "#d8c6a2", 0.9, 0); a.ink(hallRoof.cols, 1.4, "#7b5b3c", 0.8); a.ink(hallRoof.wall, 0.8, INK, 0.6);
    a.wash(hallRoof.roof, S.season === "winter" ? "#d9d6cf" : "#5e615e", 0.95, 0); a.bloom(hallRoof.roof, 0.5); a.ink(hallRoof.roof, 1.0, INK, 0.85);
    a.text("대적광전 (아래 마당)", -27, -2.4, { wsize: 0.42, font: "Nanum Pen Script", weight: 400, col: "#3b2f22", min: 12, max: 26 });
    for (const t of trees) drawTree(a, t);
    // 땅
    const pal = { spring: "#a9b47f", rainy: "#8ea66c", autumn: "#bfa36a", winter: "#d6d0c2" }[S.season];
    const g = ctx.createLinearGradient(0, 12, 0, -7.5);
    g.addColorStop(0, mixc(pal, "#7f8a5c", 0.2)); g.addColorStop(0.45, "#c3a97f"); g.addColorStop(1, "#a28663");
    a.wash(terrain, g, 1, 0);
    a.bloom(terrain, 0.45);
    // 경사면 풀
    const grass = new Path2D();
    for (let x = 14.5; x < 46; x += 0.55) { const y = groundY(x); grass.moveTo(x, y); grass.lineTo(x - 0.06, y + 0.25); grass.moveTo(x + 0.15, y); grass.lineTo(x + 0.2, y + 0.18); }
    for (let x = -46; x < -16; x += 0.6) { const y = groundY(x); grass.moveTo(x, y); grass.lineTo(x + 0.05, y + 0.2); }
    a.ink(grass, 1.0, S.season === "winter" ? "#9c9483" : "#5d6b40", 0.6);
    a.dots(SOIL, 0.9, "#6e5a3f", 0.3);
    a.ink(groundLine, 1.3, INK, 0.9);
    // 축대
    a.wash(embWall, COL.stone, 1, 0); a.bloom(embWall, 0.5); a.ink(embJoints, 0.7, INK, 0.6); a.ink(embWall, 1.0, INK, 0.9);
    a.text("높은 축대", -17.4, -1.6, { wsize: 0.38, font: "Nanum Pen Script", weight: 400, col: "#3b2f22", min: 12, max: 24, align: "right" });
    // 방위
    a.text("← 남쪽 (골짜기, 해인사 아래 마당)", -9, -0.55, { wsize: 0.34, font: "Nanum Pen Script", weight: 400, col: "#7a3424", min: 12, max: 24 });
    a.text("북쪽 (가야산 기슭) →", 9, -0.55, { wsize: 0.34, font: "Nanum Pen Script", weight: 400, col: "#7a3424", min: 12, max: 24 });
    // 비, 눈 (판전 지붕 아래는 건물이 덮음)
    if (S.season === "rainy") {
      ctx.save(); ctx.strokeStyle = n > 0.5 ? "rgba(200,210,230,.45)" : "rgba(70,90,110,.35)"; ctx.lineWidth = a.px(1);
      ctx.beginPath();
      for (const d of drops) { const y = ((d[1] - sheet.time * 9 * d[2]) % 30 + 30) % 30 - 4; ctx.moveTo(d[0], y); ctx.lineTo(d[0] - 0.08, y + 0.55); }
      ctx.stroke(); ctx.restore();
    }
    if (S.season === "winter") {
      ctx.save(); ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.beginPath();
      for (const f of flakes) { const y = ((f[1] - sheet.time * 0.8 * (0.6 + f[2])) % 30 + 30) % 30 - 4; const x = f[0] + Math.sin(sheet.time + f[2] * 9) * 0.3; ctx.moveTo(x + a.px(2), y); ctx.arc(x, y, a.px(1.6 + f[2]), 0, 7); }
      ctx.fill(); ctx.restore();
    }
  });
  const SOIL = Array.from({ length: 1400 }, () => { const x = R0() * 92 - 46; const gy = groundY(x); return [x, gy - 0.05 - R0() * (gy + 7.4)]; });

  // 마당 끝의 사간판전 (정면 2칸, 멀리 보이는 겨울장)
  const sagan = (() => {
    const x0 = -2.9, x1 = 2.9, top = 3.3;
    const wall = inkPoly(rect(x0, 0, x1 - x0, top), { amp: 0.01, step: 0.2, seed: 401 });
    const cols = new Path2D(); for (const x of [x0 + 0.12, 0, x1 - 0.12]) { cols.moveTo(x, 0.2); cols.lineTo(x, top); }
    const beam = inkPoly(rect(x0 - 0.1, top - 0.32, x1 - x0 + 0.2, 0.3), { amp: 0.005, step: 0.15, seed: 402 });
    const roof = new Path2D();
    roof.moveTo(x0 - 1.5, top + 0.35); roof.quadraticCurveTo(x0 - 0.2, top + 0.55, x0 + 0.9, top + 1.7); roof.lineTo(x1 - 0.9, top + 1.7); roof.quadraticCurveTo(x1 + 0.2, top + 0.55, x1 + 1.5, top + 0.35); roof.quadraticCurveTo(0, top - 0.1, x0 - 1.5, top + 0.35); roof.closePath();
    const wins = [];
    for (const cx of [x0 + 1.45, x1 - 1.45]) { wins.push([cx, 1.35, 1.9, 0.9, 13]); wins.push([cx, 2.55, 1.1, 0.4, 8]); }
    return { wall, cols, beam, roof, wins };
  })();
  function drawSagan(a) {
    if (!a.visible(-5, 0, 5, 6)) return;
    ctx.save(); ctx.globalAlpha = 0.92;
    a.wash(sagan.wall, "#e3d8c0", 1, 0); a.bloom(sagan.wall, 0.4);
    for (const [cx, cy, w, h, nb] of sagan.wins) {
      const p = inkPoly(rect(cx - w / 2, cy - h / 2, w, h), { amp: 0.004, step: 0.1, seed: Math.round(cx * 10 + cy * 3) });
      a.wash(p, "#4d4438", 1, 0);
      const bars = new Path2D(); for (let k = 1; k < nb; k++) bars.rect(cx - w / 2 + (w * k) / nb - 0.02, cy - h / 2, 0.04, h);
      ctx.fillStyle = COL.wood; ctx.fill(bars); a.ink(p, 0.7);
    }
    a.ink(sagan.cols, 2.2, COL.wood, 1); a.ink(sagan.cols, 0.6, INK, 0.7);
    a.wash(sagan.beam, COL.wood, 1, 0); a.ink(sagan.beam, 0.7);
    a.wash(sagan.roof, S.season === "winter" ? "#e4e1da" : "#686b67", 1, 0); a.bloom(sagan.roof, 0.5); a.ink(sagan.roof, 0.9);
    a.ink(sagan.wall, 0.8, INK, 0.8);
    ctx.restore();
    a.text("서사간판전 (마당 끝, 멀리)", 0, 5.55, { wsize: 0.3, font: "Nanum Pen Script", weight: 400, col: "#3b2f22", min: 11, max: 22 });
  }
  function drawTree(a, t) {
    if (!a.visible(t.x - t.h, t.y0, t.x + t.h, t.y0 + t.h * 1.3)) return;
    const winter = S.season === "winter";
    if (t.kind === "fir") {
      a.ink(t.trunk, 2.6, "#5a4632", 0.9);
      for (const p of t.parts) { a.wash(p, winter ? "#5d6b5c" : "#3f5b48", 0.9, 0.25); a.bloom(p, 0.35); a.ink(p, 0.7, INK, 0.65); if (winter) { ctx.save(); ctx.clip(p); ctx.fillStyle = "rgba(250,250,245,.7)"; ctx.fill(p); ctx.restore(); } }
    } else if (t.kind === "pine") {
      a.ink(t.trunk, 3.0, "#5a4632", 0.95); a.ink(t.trunk, 1.0, INK, 0.9);
      for (const c of t.clusters) { a.wash(c, "#4f6a4a", 0.88, 0.3); a.bloom(c, 0.4); a.ink(c, 0.7, INK, 0.7); }
    } else {
      a.ink(t.trunk, 3.0, "#5a4632", 0.95); a.ink(t.br, 1.4, "#4a3a2a", 0.9);
      const col = { spring: "#a9c27a", rainy: "#7f9f5e", autumn: "#c9573a", winter: null }[S.season];
      if (col) {
        ctx.save();
        ctx.fillStyle = mixc(col, "#3b2a1e", 0.3); ctx.globalAlpha = 0.5; ctx.beginPath(); for (const [x, y, r] of t.blobs) { ctx.moveTo(x + r, y - r * 0.15); ctx.arc(x, y - r * 0.15, r, 0, 7); } ctx.fill();
        ctx.fillStyle = col; ctx.globalAlpha = 0.75; ctx.beginPath(); for (const [x, y, r] of t.blobs) { ctx.moveTo(x + r * 0.8, y + r * 0.1); ctx.arc(x - r * 0.1, y + r * 0.1, r * 0.8, 0, 7); } ctx.fill();
        ctx.restore();
      }
    }
  }

  // ---------- 그리기: 판전 ----------
  sheet.layer((a) => {
    drawBuilding(a, SU, "su");
    drawBuilding(a, BE, "be");
    drawCourtyard(a);
  });

  function drawBuilding(a, b, which) {
    if (!a.visible(b.X0 - 2.2, -2, b.X0 + D + 2.2, 8.5)) return;
    const concrete = S.mode === "concrete" && which === "su";
    const n = nightness();
    // 기단과 바닥 층
    a.wash(b.base, COL.stone, 1, 0); a.bloom(b.base, 0.5); a.hatch(b.base, { gap: 7, alpha: 0.35 }); a.ink(b.baseJ, 0.7, INK, 0.6); a.ink(b.base, 1.0, INK, 0.9);
    const Ly = b.layers;
    if (!concrete) {
      a.wash(Ly.sand, "#d8cfbd", 1, 0); a.dots(b.sandDots, 0.8, "#7c6f5b", 0.45);
      a.wash(Ly.char, "#5a524b", 1, 0); for (const c of b.charBits) { a.wash(c, "#1e1b18", 0.9, 0); }
      a.wash(Ly.salt, "#f2efe8", 1, 0); a.dots(b.saltDots, 0.9, "#a9a59c", 0.6);
      a.wash(Ly.earth, COL.soil, 1, 0); a.dots(b.earthDots, 0.8, "#5b4630", 0.4);
      for (const k of ["sand", "char", "salt", "earth"]) a.ink(Ly[k], 0.7, INK, 0.7);
    } else {
      const slab = inkPoly(rect(b.X0 + 0.05, -1.35, D - 0.1, FL + 1.35), { amp: 0.004, step: 0.2, seed: 5 });
      a.wash(slab, "#b7b5ae", 1, 0); a.hatch(slab, { gap: 4, angle: -45, alpha: 0.35 }); a.ink(slab, 0.9, INK, 0.8);
    }
    if (concrete) { drawConcrete(a, b); return; }
    // 안쪽 (그늘)
    const ig = ctx.createLinearGradient(0, FL, 0, 7);
    ig.addColorStop(0, "#5e5444"); ig.addColorStop(0.5, "#716552"); ig.addColorStop(1, "#4f4538");
    a.wash(b.interior, ig, 1, 0);
    a.bloom(b.interior, 0.55);
    // 먼 벽 띠 (회벽과 인방)
    const farWall = new Path2D();
    farWall.rect(b.X0 + 0.2, COLH - 0.25, D - 0.4, 0.12); farWall.rect(b.X0 + 0.2, FL + 0.12, D - 0.4, 0.08);
    a.wash(farWall, "#8a7a60", 0.8, 0);
    // 햇빛 (앞 창으로 드는 오후 빛)
    drawSun(a, b);
    // 판가와 경판
    for (const rk of b.racks) drawRack(a, rk, which);
    // 기둥, 가구
    for (const p of b.plinths) { a.wash(p, COL.stone, 1, 0); a.ink(p, 0.9); }
    const woodG = (x) => { const g = ctx.createLinearGradient(x - 0.25, 0, x + 0.25, 0); g.addColorStop(0, "#c2a47a"); g.addColorStop(0.5, COL.wood); g.addColorStop(1, COL.woodDk); return g; };
    a.wash(b.highCol, woodG(b.X0 + D / 2), 1, 0); a.bloom(b.highCol, 0.4); a.ink(b.highCol, 1.0);
    for (const c of b.cols) { a.wash(c, COL.woodCut, 1, 0); a.hatch(c, { gap: 5, angle: -45, alpha: 0.45, col: "#5a4029" }); a.ink(c, 1.1); }
    for (const p of b.posts) { a.wash(p, COL.wood, 1, 0); a.ink(p, 0.9); }
    for (const bm of b.beams) { a.wash(bm, COL.wood, 1, 0); a.bloom(bm, 0.4); a.ink(bm, 1.0); }
    a.wash(b.daegong, COL.wood, 1, 0); a.ink(b.daegong, 0.9);
    // 벽, 창
    for (const w of b.walls) { a.wash(w, COL.wall, 1, 0); a.hatch(w, { gap: 6, alpha: 0.3 }); a.ink(w, 1.0); }
    for (const s of b.sills) { a.wash(s, COL.woodCut, 1, 0); a.hatch(s, { gap: 4, angle: -45, alpha: 0.5, col: "#5a4029" }); a.ink(s, 0.8); }
    for (const br of b.bars) {
      const bar = new Path2D(); bar.rect(br.x - 0.04, br.y0, 0.08, br.y1 - br.y0);
      ctx.fillStyle = "rgba(122,90,60,.85)"; ctx.fill(bar); a.ink(bar, 0.6, INK, 0.7);
      if (S.mode === "boards") {
        const out = br.x < b.X0 + 1 ? -1 : 1;
        const board = inkPoly(rect(br.x + out * 0.2 - 0.04, br.y0 - 0.15, 0.08, br.y1 - br.y0 + 0.3), { amp: 0.003, step: 0.06, seed: Math.round(br.y0 * 10) });
        a.wash(board, "#6b4d33", 1, 0); a.ink(board, 0.9);
      }
    }
    // 지붕
    for (let i = 0; i < 2; i++) {
      a.wash(b.rafter[i], COL.woodCut, 1, 0); a.ink(b.rafter[i], 0.8);
      a.wash(b.soil[i], "#b59a74", 1, 0); a.hatch(b.soil[i], { gap: 5, alpha: 0.35 }); a.ink(b.soil[i], 0.8);
      const tc = S.season === "winter" ? "#e9e6df" : COL.tile;
      a.wash(b.tile[i], tc, 1, 0); a.bloom(b.tile[i], 0.5); a.ink(b.tile[i], 1.0);
      // 수키와 단면 (반원)
      const bumps = new Path2D(); const pts = b.tileTop[i];
      for (let k = 2; k < pts.length - 1; k += 2) { const [x, y] = pts[k]; bumps.moveTo(x + 0.11, y); bumps.arc(x, y, 0.11, 0, Math.PI); }
      ctx.fillStyle = S.season === "winter" ? "#f4f2ee" : COL.tileLt; ctx.fill(bumps); a.ink(bumps, 0.7, INK, 0.8);
    }
    a.wash(b.ridge, COL.tile, 1, 0); a.ink(b.ridge, 1.0);
    for (const pr of b.purlins) { a.wash(pr.path, COL.woodCut, 1, 0); a.ink(pr.path, 0.8); }
    // 습도계 (그림용)
    if (which === "su") drawGauge(a, b.X0 + D / 2 + 0.3, 2.2);
  }

  function drawRack(a, rk, which) {
    const warped = false;
    for (const p of rk.posts) { a.wash(p, COL.woodDk, 1, 0); a.ink(p, 0.7); }
    const zoomed = api.cam.s > 110;
    for (const bk of rk.tiers) {
      const p = blockShape(bk, warped);
      a.wash(p, mixc(COL.block, COL.blockLt, bk.tone), 1, 0);
      // 마구리
      const m = new Path2D(); m.rect(bk.x, bk.y - 0.005, 0.05, bk.h + 0.01); m.rect(bk.x + bk.w - 0.05, bk.y - 0.005, 0.05, bk.h + 0.01);
      ctx.fillStyle = COL.magu; ctx.fill(m);
      if (zoomed) {
        // 새긴 글자 줄 (세로줄)
        ctx.save(); ctx.strokeStyle = "rgba(30,20,12,.55)"; ctx.lineWidth = a.px(1);
        ctx.setLineDash([a.px(2.2), a.px(1.6)]);
        ctx.beginPath();
        for (let k = 0; k < 14; k++) { const x = bk.x + 0.08 + k * ((bk.w - 0.16) / 13); ctx.moveTo(x, bk.y + 0.03); ctx.lineTo(x, bk.y + bk.h - 0.03); }
        ctx.stroke(); ctx.setLineDash([]);
        // 구리 귀장식
        ctx.fillStyle = "#b98a4a";
        for (const [cx, cy] of [[bk.x, bk.y], [bk.x + bk.w - 0.05, bk.y], [bk.x, bk.y + bk.h - 0.03], [bk.x + bk.w - 0.05, bk.y + bk.h - 0.03]]) ctx.fillRect(cx, cy, 0.05, 0.03);
        ctx.restore();
      }
      a.ink(p, 0.6, INK, 0.75);
    }
    for (const bd of rk.boards) { a.wash(bd, COL.woodCut, 1, 0); a.ink(bd, 0.6); }
  }

  function drawSun(a, b) {
    const h = hour(), n = nightness();
    if (n > 0.6) return;
    // 서남향 건물: 오후에 앞면 창으로 빛 (그림용 각도)
    const k = smooth(9, 12, h) * (1 - smooth(16.5, 18.5, h)) * (S.season === "rainy" ? 0.25 : 1);
    if (k <= 0.02) return;
    const ang = (20 + (17 - Math.min(17, Math.max(9, h))) * 4.5) * Math.PI / 180; // 오후로 갈수록 낮게
    const dx = Math.cos(ang), dy = -Math.sin(ang);
    ctx.save(); ctx.globalCompositeOperation = "screen";
    for (const [y0, y1] of [WIN.frontLow, WIN.frontUp]) {
      const x0 = b.X0;
      const t0 = (y0 - FL) / -dy, t1 = (y1 - FL) / -dy;
      const beam = new Path2D();
      beam.moveTo(x0, y1); beam.lineTo(x0 + dx * t1, FL); beam.lineTo(x0 + dx * t0, FL); beam.lineTo(x0, y0); beam.closePath();
      const g = ctx.createLinearGradient(x0, y1, x0 + dx * t1, FL);
      g.addColorStop(0, `rgba(255,222,150,${0.4 * k})`); g.addColorStop(1, `rgba(255,214,130,${0.15 * k})`);
      ctx.fillStyle = g; ctx.fill(beam);
    }
    ctx.restore();
  }

  function drawGauge(a, x, y) {
    if (api.cam.s < 45) return;
    const r = 0.22;
    const face = new Path2D(); face.arc(x, y, r, 0, 7);
    a.wash(face, "#f6efdf", 1, 0); a.ink(face, 0.9);
    const arc = new Path2D(); arc.arc(x, y, r * 0.78, Math.PI * 0.15, Math.PI * 0.85); a.ink(arc, 0.6, "#7a3424", 0.8);
    const hum = S.mode === "concrete" ? 88 : 60 + Math.sin(sheet.time * 0.4) * 4 + (S.season === "rainy" ? 6 : S.season === "winter" ? -6 : 0);
    const ang = Math.PI * (0.85 - (hum / 100) * 0.7);
    ctx.save(); ctx.strokeStyle = "#b5452f"; ctx.lineWidth = a.lw(1.4); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * r * 0.75, y + Math.sin(ang) * r * 0.75); ctx.stroke(); ctx.restore();
  }

  function drawConcrete(a, b) {
    const X = b.X0;
    const box = inkPoly([[X - 0.25, FL], [X + D + 0.25, FL], [X + D + 0.25, 6.2], [X - 0.25, 6.2]], { amp: 0.006, step: 0.2, seed: 77 });
    const inner = inkPoly([[X + 0.15, FL], [X + D - 0.15, FL], [X + D - 0.15, 5.8], [X + 0.15, 5.8]], { amp: 0.004, step: 0.2, seed: 78 });
    a.wash(box, "#b9b8b2", 1, 0); a.hatch(box, { gap: 4, angle: -45, alpha: 0.3 }); a.ink(box, 1.2);
    const ig = ctx.createLinearGradient(0, FL, 0, 6); ig.addColorStop(0, "#6c6a64"); ig.addColorStop(1, "#8c8a83");
    a.wash(inner, ig, 1, 0); a.bloom(inner, 0.5);
    // 작은 고정창
    for (const [x, y] of [[X - 0.25, 3.6], [X + D - 0.15, 3.6]]) { const w = inkPoly(rect(x, y, 0.4, 0.5), { amp: 0.003, step: 0.06, seed: Math.round(x) }); a.wash(w, "#cfe0e8", 1, 0); a.ink(w, 0.9); }
    // 냉난방기
    const ac = inkPoly(rect(X + D - 1.4, 4.6, 1.0, 0.45), { amp: 0.004, step: 0.08, seed: 79 });
    a.wash(ac, "#e9e8e2", 1, 0); a.ink(ac, 0.8);
    const vent = new Path2D(); for (let k = 0; k < 4; k++) { vent.moveTo(X + D - 1.32, 4.68 + k * 0.08); vent.lineTo(X + D - 0.48, 4.68 + k * 0.08); } a.ink(vent, 0.5, INK, 0.7);
    // 판가 (같은 자리, 경판은 뒤틀림)
    for (const rk of b.racks) {
      for (const p of rk.posts) { a.wash(p, COL.woodDk, 1, 0); a.ink(p, 0.7); }
      for (const bk of rk.tiers) {
        const p = blockShape(bk, true);
        a.wash(p, mixc(COL.block, "#6f6a52", 0.3 + bk.tone * 0.3), 1, 0);
        if (bk.mold) { ctx.fillStyle = "rgba(220,228,205,.75)"; ctx.beginPath(); ctx.arc(bk.x + bk.w * (0.3 + bk.tone * 0.4), bk.y + 0.12, 0.06, 0, 7); ctx.arc(bk.x + bk.w * 0.2, bk.y + 0.07, 0.035, 0, 7); ctx.fill(); }
        a.ink(p, 0.6, INK, 0.75);
      }
      for (const bd of rk.boards) { a.wash(bd, COL.woodCut, 1, 0); a.ink(bd, 0.6); }
    }
    // 결로 물방울
    ctx.save(); ctx.fillStyle = "rgba(170,200,220,.9)";
    for (let k = 0; k < 26; k++) {
      const side = k % 2 ? X + 0.2 : X + D - 0.2, life = ((sheet.time * 0.15 + k * 0.137) % 1);
      const y = 5.6 - life * 4.6 - (k % 5) * 0.1;
      ctx.beginPath(); ctx.ellipse(side + (k % 2 ? 0.03 : -0.03), y, 0.035, 0.055, 0, 0, 7); ctx.fill();
    }
    ctx.restore();
    drawGauge(a, X + D / 2 + 0.3, 2.2);
    a.text("1972년식 콘크리트 창고 (비교용 상상 그림)", X + D / 2, 6.55, { wsize: 0.3, font: "Nanum Pen Script", weight: 400, col: "#2f4a6b", min: 12, max: 26 });
  }

  function drawCourtyard(a) {
    // 인경 자리: 돗자리, 경판, 종이 더미
    if (S.era === "joseon") {
      const mat = inkPoly(rect(-2.4, 0, 2.2, 0.04), { amp: 0.004, step: 0.1, seed: 501 });
      a.wash(mat, "#d4b878", 1, 0); a.ink(mat, 0.7);
      const board = inkPoly(rect(-0.95, 0.04, 0.72, 0.06), { amp: 0.003, step: 0.06, seed: 502 });
      a.wash(board, COL.block, 1, 0); a.ink(board, 0.7);
      const stack = inkPoly(rect(-2.25, 0.04, 0.55, 0.02 + printed.count * 0.012), { amp: 0.002, step: 0.06, seed: 503 });
      a.wash(stack, "#f8f2e2", 1, 0); a.ink(stack, 0.6);
      const ink = new Path2D(); ink.arc(-0.05, 0.1, 0.08, 0, 7); a.wash(ink, "#2a231c", 1, 0);
      // 빨랫줄에 말리는 종이
      const line = inkLine([[-3.2, 1.9], [-0.4, 2.05]], { amp: 0.01, step: 0.3, seed: 504 });
      a.ink(inkLine([[-3.2, 0], [-3.2, 2.0]], { seed: 505 }), 1.4, "#6b5238"); a.ink(inkLine([[-0.4, 0], [-0.4, 2.1]], { seed: 506 }), 1.4, "#6b5238");
      a.ink(line, 0.7, INK, 0.8);
      for (let k = 0; k < Math.min(5, printed.count); k++) { const x = -2.9 + k * 0.52, sw = Math.sin(sheet.time * 1.5 + k) * 0.03; const sh = toPath([[x, 1.93 + k * 0.025], [x + 0.38, 1.95 + k * 0.025], [x + 0.38 + sw, 1.45], [x + sw, 1.45]], true); a.wash(sh, "#fbf5e6", 1, 0); a.ink(sh, 0.5, INK, 0.7); const tl = new Path2D(); for (let j = 0; j < 5; j++) { tl.moveTo(x + 0.06 + j * 0.065, 1.88); tl.lineTo(x + 0.06 + j * 0.065 + sw, 1.52); } ctx.save(); ctx.setLineDash([a.px(1.5), a.px(1.2)]); a.ink(tl, 0.6, INK, 0.45); ctx.restore(); }
    }
  }

  // ---------- 사람과 바람 ----------
  sheet.layer((a) => {
    const n = nightness();
    for (const p of sheet.people) {
      if (!p.visible) continue;
      if (S.mode === "concrete" && p.x > S0 && p.x < S0 + D) continue;
      p.lantern = n > 0.55 && (p === inspector || p === inspector2 || p === printer);
      drawPerson(a, p);
      if (p.broom) { const f = p.facing, w = Math.sin(p.phase * Math.PI * 2) * 0.25; const br = new Path2D(); br.moveTo(p.x + f * 0.2, p.y + 0.85); br.lineTo(p.x + f * (0.55 + w), p.y + 0.04); a.ink(br, 1.4, "#6b5238"); const bristle = new Path2D(); for (let k = -3; k <= 3; k++) { bristle.moveTo(p.x + f * (0.55 + w), p.y + 0.12); bristle.lineTo(p.x + f * (0.55 + w) + k * 0.05, p.y); } a.ink(bristle, 0.8, "#8a6a3a"); }
    }
    // 새
    if (n < 0.5 && S.season !== "rainy") {
      ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = a.lw(1.1); ctx.globalAlpha = 0.8 * (1 - n * 2);
      for (const b of birds) { const w = Math.sin(sheet.time * 7 + b.ph) * 0.18; ctx.beginPath(); ctx.moveTo(b.x - 0.32, b.y + w); ctx.quadraticCurveTo(b.x - 0.12, b.y + 0.1, b.x, b.y); ctx.quadraticCurveTo(b.x + 0.12, b.y + 0.1, b.x + 0.32, b.y + w); ctx.stroke(); }
      ctx.restore();
    }
    if (S.flow) drawFlow(a);
  });

  function drawFlow(a) {
    const n = nightness();
    const col = S.season === "winter" ? "47,74,107" : S.season === "rainy" ? "42,96,128" : "47,74,107";
    ctx.save(); ctx.lineCap = "round";
    for (const pt of particles) {
      if (pt.alive <= 0.02) continue;
      const f = flowPaths[pt.f];
      const dir = windDir();
      const [x, y] = along(f, pt.s);
      const [tx, ty] = along(f, pt.s - Math.sign(dir || 1) * 0.9);
      const wig = noise1(pt.s * 0.8 + pt.id, pt.id % 7) * 0.12;
      const [, , ux, uy] = along(f, pt.s);
      const ox = -uy * wig, oy = ux * wig;
      const ins = inside(x, y);
      const al = (ins ? 0.75 : 0.5) * pt.alive * Math.min(1, Math.abs(dir) * 2 + 0.2);
      ctx.strokeStyle = n > 0.6 ? `rgba(210,225,245,${al})` : `rgba(${col},${al})`;
      ctx.lineWidth = a.px(ins ? 1.8 : 1.4);
      ctx.beginPath(); ctx.moveTo(tx + ox, ty + oy);
      ctx.quadraticCurveTo((x + tx) / 2 + ox - uy * 0.08, (y + ty) / 2 + oy + ux * 0.08, x + ox, y + oy); ctx.stroke();
      // 머리 (작은 갈고리)
      if (api.cam.s > 30) {
        const d = Math.sign(dir || 1), hx = ux * d, hy = uy * d, hl = a.px(5);
        ctx.beginPath(); ctx.moveTo(x + ox - hx * hl - hy * hl * 0.6, y + oy - hy * hl + hx * hl * 0.6); ctx.lineTo(x + ox, y + oy); ctx.lineTo(x + ox - hx * hl + hy * hl * 0.6, y + oy - hy * hl - hx * hl * 0.6); ctx.stroke();
      }
      // 습기 방울 (장마철)
      if (S.season === "rainy" && pt.id % 4 === 0) { ctx.fillStyle = `rgba(80,130,170,${al})`; ctx.beginPath(); ctx.ellipse(x + ox, y + oy - 0.12, a.px(1.8), a.px(2.6), 0, 0, 7); ctx.fill(); }
    }
    ctx.restore();
    // 바닥의 숨쉬기: 장마철엔 습기가 바닥으로, 겨울엔 바닥에서 올라옴
    if (S.mode !== "concrete" && (S.season === "rainy" || S.season === "winter")) {
      ctx.save();
      const down = S.season === "rainy";
      ctx.fillStyle = down ? "rgba(70,120,160,.75)" : "rgba(130,170,200,.65)";
      for (const b of [SU, BE]) for (let k = 0; k < 22; k++) {
        const life = (sheet.time * 0.35 + k * 0.173) % 1;
        const x = b.X0 + 0.5 + ((k * 0.397) % 1) * (D - 1);
        const y = down ? FL + 0.9 - life * 1.1 : FL - 0.15 + life * 1.0;
        ctx.globalAlpha = Math.sin(Math.PI * life) * 0.9;
        ctx.beginPath(); ctx.ellipse(x, y, a.px(2), a.px(3), 0, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
  }

  // 밤 색조
  sheet.layer((a) => {
    const n = nightness();
    const rainy = S.season === "rainy" ? 0.18 : 0;
    if (n <= 0.01 && !rainy) return;
    ctx.save(); ctx.globalCompositeOperation = "source-atop";
    if (rainy) { ctx.fillStyle = `rgba(70,84,96,${rainy})`; ctx.fillRect(0, 0, a.W, a.H); }
    if (n > 0.01) { ctx.fillStyle = `rgba(24,32,62,${0.66 * n})`; ctx.fillRect(0, 0, a.W, a.H); }
    ctx.restore();
  }, { screen: true });

  // 하늘
  sheet.layer((a) => {
    const n = nightness();
    ctx.save(); ctx.globalCompositeOperation = "destination-over";
    if (n > 0.05 && S.season !== "rainy") {
      const r = rng(4);
      ctx.fillStyle = `rgba(250,244,220,${n * 0.85})`;
      ctx.beginPath(); for (let k = 0; k < 160; k++) { const x = r() * 92 - 46, y = 6 + r() * 20, rr = a.px(0.6 + r() * 1.6); ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, 7); } ctx.fill();
      ctx.fillStyle = `rgba(246,236,206,${n})`; ctx.beginPath(); ctx.arc(-24, 20, 0.9, 0, 7); ctx.fill();
    }
    for (const c of clouds) {
      const cx = ((c.x + sheet.time * c.v + 48) % 96) - 48;
      const dark = S.season === "rainy" ? 0.45 : 0;
      ctx.fillStyle = mixc(mixc("#fbf6ea", "#9aa0a2", dark), "#3a4468", n); ctx.globalAlpha = 0.75 - n * 0.5 + dark * 0.2;
      ctx.beginPath(); for (const [dx, dy, r] of c.blobs) { ctx.moveTo(cx + dx + r, c.y + dy); ctx.arc(cx + dx, c.y + dy, r * (1 + dark * 0.5), 0, 7); } ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    a.screen((c) => {
      c.globalCompositeOperation = "destination-over";
      const [, hy] = a.w2s(0, 0), [, ty] = a.w2s(0, 24);
      const g = c.createLinearGradient(0, ty, 0, hy);
      const rainy = S.season === "rainy" ? 0.5 : 0;
      g.addColorStop(0, mixc(mixc("#cdd8d6", "#b7bcbc", rainy), "#141c38", n));
      g.addColorStop(1, mixc(mixc("#efe5cf", "#d9dad3", rainy), "#323b5e", n));
      c.fillStyle = g; c.fillRect(0, 0, a.W, a.H);
    });
  });

  // 등불
  sheet.layer((a) => {
    const n = nightness();
    if (n < 0.3) return;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (const p of sheet.people) {
      if (!p.visible || !p.lantern) continue;
      const x = p.x + p.facing * 0.3, y = p.y + 0.9;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 2.0);
      g.addColorStop(0, `rgba(255,190,90,${0.45 * n})`); g.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 2.0, 0, 7); ctx.fill();
    }
    ctx.restore();
  });

  // ---------- 이름표, 치수, 작은 그림 ----------
  const labelsOn = () => !root.querySelector(".pins").classList.contains("off");
  function leader(a, x, y, tx, ty, txt, opt = {}) {
    const p = new Path2D(); p.moveTo(x, y); p.lineTo(tx, ty);
    a.ink(p, 0.7, opt.col || INK, 0.75);
    a.dots([[x, y]], 2, opt.col || INK, 0.9);
    a.text(txt, tx + (tx > x ? a.px(5) : -a.px(5)), ty, { size: opt.size || 21, font: "Nanum Pen Script", weight: 400, align: tx > x ? "left" : "right", col: opt.col || INK });
  }
  function dimH(a, x0, x1, y, label, col = "#7a3424") {
    const p = new Path2D(); p.moveTo(x0, y); p.lineTo(x1, y);
    const t = a.px(5);
    p.moveTo(x0 + t, y + t); p.lineTo(x0, y); p.lineTo(x0 + t, y - t); p.moveTo(x1 - t, y + t); p.lineTo(x1, y); p.lineTo(x1 - t, y - t);
    p.moveTo(x0, y - a.px(8)); p.lineTo(x0, y + a.px(8)); p.moveTo(x1, y - a.px(8)); p.lineTo(x1, y + a.px(8));
    a.ink(p, 0.8, col, 0.9);
    a.text(label, (x0 + x1) / 2, y + a.px(10), { size: 13, col });
  }
  function dimV(a, x, y0, y1, label, col = "#7a3424") {
    const p = new Path2D(); p.moveTo(x, y0); p.lineTo(x, y1);
    const t = a.px(4);
    p.moveTo(x - t, y0 + t); p.lineTo(x, y0); p.lineTo(x + t, y0 + t); p.moveTo(x - t, y1 - t); p.lineTo(x, y1); p.lineTo(x + t, y1 - t);
    a.ink(p, 0.8, col, 0.9);
    a.text(label, x + a.px(6), (y0 + y1) / 2, { size: 12.5, col, align: "left" });
  }
  // 작은 그림 카드: 살창 정면, 경판 한 장
  function card(a, x0, y0, w, h, seed) {
    const c = inkPoly(rect(x0, y0, w, h), { amp: 0.02, step: 0.3, seed });
    ctx.save(); ctx.shadowColor = "rgba(60,45,25,.25)"; ctx.shadowBlur = 8; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 3;
    a.wash(c, "#f7f0df", 1, 0); ctx.restore();
    a.bloom(c, 0.3); a.ink(c, 1.0);
  }
  function drawWindowCard(a) {
    const x0 = -40.5, y0 = 10.5, w = 15.5, h = 9.3;
    if (!a.visible(x0, y0, x0 + w, y0 + h)) return;
    card(a, x0, y0, w, h, 611);
    a.text("살창 한 칸을 정면에서 보면", x0 + w / 2, y0 + h - 0.6, { wsize: 0.5, font: "Nanum Pen Script", weight: 400, min: 10, max: 30 });
    const bay = (bx, label, up, low) => {
      const bw = 5.6, by = y0 + 1.4, bh = 5.9;
      const wall = inkPoly(rect(bx, by, bw, bh), { amp: 0.012, step: 0.25, seed: Math.round(bx) });
      a.wash(wall, COL.wall, 1, 0); a.ink(wall, 0.9);
      const colL = inkPoly(rect(bx - 0.25, by, 0.3, bh), { amp: 0.006, step: 0.2, seed: 9 }), colR = inkPoly(rect(bx + bw - 0.05, by, 0.3, bh), { amp: 0.006, step: 0.2, seed: 10 });
      for (const c of [colL, colR]) { a.wash(c, COL.wood, 1, 0); a.ink(c, 0.8); }
      const win = (cx, cy, ww, hh, nb) => {
        const p = inkPoly(rect(cx - ww / 2, cy - hh / 2, ww, hh), { amp: 0.006, step: 0.15, seed: Math.round(cx * 7 + cy) });
        a.wash(p, "#4a4136", 1, 0);
        const bars = new Path2D(); for (let k = 1; k < nb; k++) { const xx = cx - ww / 2 + (ww * k) / nb; bars.rect(xx - 0.025, cy - hh / 2, 0.05, hh); }
        ctx.fillStyle = COL.wood; ctx.fill(bars);
        a.ink(p, 1.0);
      };
      win(bx + bw / 2, by + 4.6, up[0], up[1], up[2]);
      win(bx + bw / 2, by + 1.9, low[0], low[1], low[2]);
      a.text(label, bx + bw / 2, by - 0.55, { wsize: 0.42, font: "Nanum Pen Script", weight: 400, min: 10, max: 26 });
    };
    // 앞면: 아랫창이 윗창의 약 4배 / 뒷면: 윗창이 아랫창의 약 1.5배 (면적, 그림은 근사)
    bay(x0 + 1.4, "앞면 (남쪽): 아랫창 > 윗창 약 4배", [2.2, 0.7, 9], [4.0, 1.55, 16]);
    bay(x0 + 8.5, "뒷면 (북쪽): 윗창 > 아랫창 약 1.5배", [3.4, 1.15, 14], [2.8, 0.92, 11]);
  }
  function drawBlockCard(a) {
    const x0 = 22.5, y0 = 16.8, w = 17, h = 6.6;
    if (!a.visible(x0, y0, x0 + w, y0 + h)) return;
    card(a, x0, y0, w, h, 612);
    a.text("경판 한 장", x0 + w / 2, y0 + h - 0.6, { wsize: 0.5, font: "Nanum Pen Script", weight: 400, min: 10, max: 30 });
    // 경판 (가로 70cm x 세로 24cm 를 확대: 1cm = 0.17m)
    const k = 0.17, bw = 70 * k, bh = 24 * k, bx = x0 + (w - bw) / 2, by = y0 + 1.0;
    const p = inkPoly(rect(bx, by, bw, bh), { amp: 0.008, step: 0.2, seed: 613 });
    a.wash(p, COL.blockLt, 1, 0); a.bloom(p, 0.5);
    const m = new Path2D(); m.rect(bx - 0.35, by - 0.12, 0.7, bh + 0.24); m.rect(bx + bw - 0.35, by - 0.12, 0.7, bh + 0.24);
    ctx.fillStyle = COL.magu; ctx.fill(m); a.ink(m, 0.8);
    ctx.fillStyle = "#c08f4c"; for (const [cx, cy] of [[bx - 0.35, by - 0.12], [bx + bw - 0.05, by - 0.12], [bx - 0.35, by + bh - 0.18], [bx + bw - 0.05, by + bh - 0.18]]) ctx.fillRect(cx, cy, 0.4, 0.3);
    // 글자 (반대로 새긴 한자 느낌의 작은 획)
    if (api.cam.s > 18) {
      const r = rng(614); ctx.save(); ctx.strokeStyle = "rgba(30,20,12,.75)"; ctx.lineWidth = a.px(1);
      ctx.beginPath();
      for (let c = 0; c < 23; c++) for (let rr = 0; rr < 14; rr++) {
        const cx = bx + 0.6 + c * ((bw - 1.2) / 22), cy = by + bh - 0.35 - rr * ((bh - 0.7) / 13);
        const s = 0.09;
        for (let q = 0; q < 3; q++) { const t = r(); if (t < 0.5) { ctx.moveTo(cx - s, cy - s + q * s); ctx.lineTo(cx + s, cy - s + q * s); } else { ctx.moveTo(cx - s + q * s, cy - s); ctx.lineTo(cx - s + q * s, cy + s); } }
      }
      ctx.stroke(); ctx.restore();
    }
    a.ink(p, 1.0);
    a.text("가로 68~78cm · 세로 약 24cm · 두께 2.5~3cm · 무게 약 3~3.5kg", x0 + w / 2, y0 + 0.5, { wsize: 0.34, font: "Nanum Pen Script", weight: 400, min: 10, max: 22 });
    a.text("양 끝 마구리 + 네 귀 구리 장식 + 옻칠", x0 + w / 2, by + bh + 0.55, { wsize: 0.34, font: "Nanum Pen Script", weight: 400, min: 10, max: 22, col: "#7a3424" });
  }

  sheet.layer((a) => {
    const n = nightness(), s = api.cam.s;
    const on = labelsOn();
    drawWindowCard(a);
    drawBlockCard(a);
    if (!on) return;
    const ic = n > 0.6 ? "#f1e6cc" : INK;
    a.text("수다라장 修多羅藏", S0 + D / 2, 8.55, { wsize: 0.55, font: "Nanum Myeongjo", weight: 800, col: ic, min: 12, max: 30 });
    a.text("법보전 法寶殿", B0 + D / 2, 8.55, { wsize: 0.55, font: "Nanum Myeongjo", weight: 800, col: ic, min: 12, max: 30 });
    a.text("마당", 0, 6.4, { wsize: 0.42, font: "Nanum Pen Script", weight: 400, col: ic, min: 12, max: 24 });
    if (s > 30 && n < 0.6) {
      dimH(a, S0, S0 + D, -1.95, "측면 2칸 · 약 8.7m (28.6척)");
      dimH(a, B0, B0 + D, -1.95, "측면 2칸 · 약 8.7m (28.6척)");
    }
    if (s > 42) {
      leader(a, S0 - 0.05, (WIN.frontLow[0] + WIN.frontLow[1]) / 2, S0 - 1.4, 2.6, "앞면 아랫창 (크다)", { col: ic });
      leader(a, S0 - 0.05, (WIN.frontUp[0] + WIN.frontUp[1]) / 2, S0 - 1.4, 5.2, "앞면 윗창 (작다)", { col: ic });
      leader(a, B0 + D + 0.08, (WIN.backUp[0] + WIN.backUp[1]) / 2, B0 + D + 1.4, 5.2, "뒷면 윗창 (크다)", { col: ic });
      leader(a, B0 + D + 0.08, (WIN.backLow[0] + WIN.backLow[1]) / 2, B0 + D + 1.4, 2.0, "뒷면 아랫창 (작다)", { col: ic });
      if (S.mode !== "concrete") leader(a, S0 + 2.0, -0.6, S0 + 1.0, -2.9, "숯·횟가루·소금·모래를 다진 흙바닥", { col: "#3b2f22", size: 20 });
      leader(a, B0 + 4.6, 5.65, B0 + 6.2, 7.9, "서까래가 드러난 연등천장", { col: ic, size: 19 });
    }
    if (s > 80) {
      dimV(a, S0 + 1.25 - 0.25, FL, SHELF.bottom, "약 30cm 띄움");
      leader(a, S0 + 3.55 + 0.4, SHELF.bottom + SHELF.tier * 2 + 0.15, S0 + 3.0, 6.9, "판가 5단 (자료에 따라 6단)", { col: ic, size: 19 });
      if (S.mode !== "concrete") {
        const L = (k, y) => a.text(k, S0 + D + 0.35, y, { size: 13, col: "#3b2f22", align: "left", font: "Nanum Pen Script", weight: 400, min: 0 });
        L("흙", 0.35); L("소금", 0.16); L("숯", -0.15); L("모래·횟가루·찰흙", -0.85);
      }
    }
    if (S.flow && s > 26) {
      const dir = windDir();
      const txt = dir > 0.3 ? "낮: 골짜기에서 산으로 부는 바람 (원리를 단순화한 그림)" : dir < -0.3 ? "밤: 산에서 골짜기로 내려오는 바람 (원리를 단순화한 그림)" : "바람이 방향을 바꾸는 중";
      a.text(txt, -4, 11.2, { size: 20, font: "Nanum Pen Script", weight: 400, col: n > 0.6 ? "#cfe0f5" : "#2f4a6b" });
    }
    if (S.mode === "boards") a.text("일제강점기의 비막이 판자: 통풍을 막아 나중에 철거됐어요", -4, 10.2, { size: 20, font: "Nanum Pen Script", weight: 400, col: "#b5452f" });
  });

  // ---------- 매 프레임 ----------
  const clock = document.createElement("div");
  clock.className = "ov clockpill";
  root.appendChild(clock);
  let lastClock = "";
  sheet.onTick((dt) => {
    for (const p of sheet.people) if (p.visible) p.step(dt);
    for (const b of birds) { b.x += b.v * dt; if (b.x > 48) { b.x = -48; b.y = 11 + Math.random() * 6; } }
    // 바람 알갱이
    const dir = windDir();
    for (const pt of particles) {
      const f = flowPaths[pt.f];
      const [x, y] = along(f, pt.s);
      let v = (inside(x, y) ? 0.55 : 1.4) * (S.season === "winter" ? 1.3 : S.season === "rainy" ? 0.8 : 1);
      let block = 0;
      if (S.mode === "concrete" && inSu(x) && pt.f !== 3) block = 1;
      if (S.mode === "boards" && inside(x, y) && pt.id % 4 !== 0) block = 0.7;
      pt.alive += ((block ? 1 - block : 1) - pt.alive) * Math.min(1, dt * 2.5);
      pt.s += v * dir * dt * (block === 1 ? 0.15 : 1 - block * 0.6);
      if (pt.s > f.len) pt.s = 0;
      if (pt.s < 0) pt.s = f.len;
    }
    const h = hour(), hh = Math.floor(h), mm = Math.floor(((h - hh) * 60) / 10) * 10;
    const txt = `${S.era === "joseon" ? "조선 · 15세기 이후" : "오늘날"} · ${SEASON_NAME[S.season]} · ${hh < 12 ? "오전" : "오후"} ${hh % 12 === 0 ? 12 : hh % 12}시 ${String(mm).padStart(2, "0")}분`;
    if (txt !== lastClock) { clock.textContent = txt; lastClock = txt; }
  });

  // ---------- 핀 ----------
  const pin = (n, x, y, title, text, fig, zoom, when) => sheet.pin({ n, x, y, title, text, fig, zoom, when });
  pin(1, S0 + D / 2, 7.95, "수다라장", "앞쪽(남쪽) 건물이에요. 정면 15칸, 측면 2칸에 우진각지붕을 얹은 긴 건물로, 뒤쪽의 법보전과 똑같은 크기예요. 장식 없이 경판을 보관하는 기능만 생각해 지었어요.", "정면 15칸 · 측면 2칸", 10);
  pin(2, B0 + D / 2, 7.95, "법보전", "뒤쪽(북쪽) 건물이에요. 수다라장과 마주 보며 나란히 서 있고, 양 끝의 작은 동·서사간판전과 함께 위에서 보면 긴 네모(ㅁ자)를 이뤄요.", "4채가 ㅁ자 배치", 10);
  pin(3, S0 - 0.05, 1.7, "앞면 아랫창", "앞면은 아랫창이 크고 윗창이 작아요. 국가유산청 설명으로는 아래쪽 살창이 위쪽의 약 4배 크기예요. 골짜기에서 올라온 바람이 아래로 넉넉히 들어와요.", "아랫창 ≈ 윗창 × 4", 3.2);
  pin(4, B0 + D + 0.05, 3.3, "뒷면 윗창", "뒷면은 거꾸로 윗창이 크고 아랫창이 작아요. 위쪽이 아래쪽의 약 1.5배예요. 들어온 공기가 곧장 빠져나가지 않고 건물 안을 위아래로 돌고 나가게 한다고 설명해요.", "윗창 ≈ 아랫창 × 1.5", 3.2);
  pin(5, S0 + 2.0, 2.1, "판가 (경판 선반)", "경판을 세워 꽂는 선반이에요. 창으로 든 햇빛이 경판에 바로 닿지 않도록 벽에서 떨어뜨려 세우고, 흙바닥의 습기를 피하려고 바닥에서 30cm쯤 띄웠어요.", "벽에서 떨어짐 · 바닥에서 약 30cm", 3.2, () => S.mode !== "concrete");
  pin(6, S0 + 3.9, 3.2, "경판 사이의 바람길", "경판 양 끝에 두꺼운 마구리를 대어, 경판끼리 붙지 않고 좁은 틈이 생겨요. 이 틈이 굴뚝처럼 위아래로 공기를 통하게 해 경판 표면이 늘 마르게 해요.", "마구리 = 경판 두께의 약 2배", 1.8, () => S.mode !== "concrete");
  pin(7, S0 + 4.3, -0.2, "숨 쉬는 흙바닥", "바닥을 깊이 파고 숯, 횟가루, 소금, 모래 등을 다져 넣었다고 알려져 있어요. 습할 때는 습기를 빨아들이고 마를 때는 내뿜는다고 설명해요. 다만 직접 파 본 연구에서는 숯이 드문드문 보였을 뿐이라는 견해도 있어요.", "층의 순서와 두께는 설명용", 3.4, () => S.mode !== "concrete");
  pin(8, B0 + D / 2, 2.7, "높은 기둥", "건물 한가운데의 높은 기둥이 대들보와 마룻보를 받쳐요. 앞뒤 갓기둥은 배흘림이 큰 둥근 기둥이에요. 판전 4채의 기둥을 모두 세면 108개라고 해요.", "기둥 108개 (전해지는 이야기)", 5);
  pin(9, -0.6, 0.35, "마당의 인경 (상상 장면)", "경판에 먹을 바르고 한지를 얹어 문질러 찍는 일을 인경이라고 해요. 그림은 마당에서 찍는 모습을 상상해 그렸어요.", "", 3.6, () => S.era === "joseon");
  pin(10, -15.75, -1.6, "높은 축대", "장경판전은 해인사 안에서 가장 높은 곳에 축대를 쌓고 터를 마련했어요. 다른 건물과 떨어져 있어 해인사에 여러 번 큰불이 났을 때도 판전은 화를 피했다고 해요.", "", 6);
  pin(11, S0 + D / 2 + 0.3, 2.55, "안쪽 습도", "1979년 조사에서 판전 안 습도는 일 년 내내 약 50~70%로, 경판을 보관하기 알맞은 범위였어요. 바늘은 이 범위를 그림으로 보여 주는 장식이에요.", "연중 약 50~70%", 2.2);
  pin(12, 30.5, 20.0, "경판 한 장", "산벚나무가 가장 많고 돌배나무 등도 썼어요. 글자를 새긴 뒤 먹과 옻을 바르고, 양 끝에 마구리를 대고 네 귀를 구리로 감쌌어요. 한 면에 23행 14자 안팎이 새겨져 있어요.", "약 3~3.5kg", 8);

  // ---------- 장면 바꾸기 ----------
  function note(title, text) { sheet.showNote({ no: "장면", title, text }); }
  sheet.setActions([
    { label: "바람 보기 켜기 / 끄기", sub: "살창으로 드나드는 바람길", run: () => { S.flow = !S.flow; } },
    { label: "장마철로", sub: "비, 안개, 바닥이 습기를 빨아들여요", run: () => { S.season = "rainy"; note("장마철", "바깥은 비와 안개로 축축하지만, 흙바닥이 습기를 빨아들이고 살창으로 바람이 계속 드나들어 안쪽 습도가 크게 오르지 않는다고 설명해요. 파란 물방울이 바닥으로 스며드는 모습을 보세요."); } },
    { label: "겨울로", sub: "건조할 때는 바닥이 습기를 내놔요", run: () => { S.season = "winter"; note("겨울", "공기가 마르면 바닥 흙이 머금었던 습기를 내놓아 경판이 지나치게 마르거나 갈라지지 않게 돕는다고 해요. 겨울 판전 안은 꽤 추워요."); } },
    { label: "가을로", sub: "단풍 든 가야산", run: () => { S.season = "autumn"; } },
    { label: "봄으로", sub: "", run: () => { S.season = "spring"; } },
    { label: "낮 ↔ 밤", sub: "밤에는 바람이 거꾸로 (산바람)", run: () => setHour(nightness() > 0.5 ? 11 : 22) },
    { label: "현대식 콘크리트 창고에 넣으면?", sub: "1972년의 실험 이야기", run: () => { S.mode = S.mode === "concrete" ? "normal" : "concrete"; S.flow = true; if (S.mode === "concrete") { sheet.flyTo({ x: S0 + D / 2, y: 3.2, h: 8.5 }, 1100); note("콘크리트 창고 실험", "1972년 대통령 지시로 판전 근처에 최신 공법의 콘크리트 건물을 지었어요. 시험 삼아 경판 몇 장을 옮겨 두자 뒤틀림과 결로가 생겨 계획이 취소됐어요. 그 건물은 지금 스님들의 선방으로 쓰여요. 그림은 같은 자리에 놓고 비교한 상상도예요."); } } },
    { label: "비막이 판자를 달면?", sub: "일제강점기에 달았다가 뗀 판자", run: () => { S.mode = S.mode === "boards" ? "normal" : "boards"; S.flow = true; if (S.mode === "boards") note("비막이 판자", "일제강점기에 비가 들이치지 않도록 창밖에 판자를 달았는데, 오히려 통풍을 막는다는 지적을 받고 철거됐어요. 바람 알갱이가 얼마나 줄어드는지 보세요."); } },
    { label: "조선 시대로 / 오늘날로", sub: "인경하는 스님들 또는 살창 너머 관람객", run: () => { S.era = S.era === "joseon" ? "today" : "joseon"; applyEra(); } },
    { label: "살창 정면 그림 보기", sub: "앞면과 뒷면 한 칸 비교", run: () => sheet.flyTo({ x: -32.7, y: 15.1, h: 11 }, 1300) },
    { label: "경판 한 장 크게 보기", sub: "크기, 무게, 마구리", run: () => sheet.flyTo({ x: 31, y: 20, h: 8.5 }, 1300) },
  ]);

  sheet.setTour([
    { title: "8만 장 목판의 집", text: "가야산 중턱 해인사의 가장 높은 곳에 똑같은 긴 건물 두 채가 나란히 서 있어요. 왼쪽(남쪽)이 수다라장, 오른쪽(북쪽)이 법보전이에요. 여기에 고려 때 새긴 대장경판 8만여 장이 600년 가까이 보관되어 왔어요.", view: { x: -0.2, y: 3.4, h: 14.5 }, enter: () => { S.mode = "normal"; S.season = "spring"; S.flow = true; setHour(10.5); sheet.setSpeed(1); } },
    { title: "앞뒤가 다른 창", text: "앞면은 아랫창이 윗창의 약 4배, 뒷면은 윗창이 아랫창의 약 1.5배예요. 크기를 엇갈리게 해서 들어온 공기가 건물 안을 위아래로 돌고 나가요.", view: { x: -32.7, y: 15.1, h: 11 } },
    { title: "바람이 지나는 길", text: "파란 선이 바람이에요. 앞면 큰 아랫창으로 들어와 판가 사이를 올라 뒷면 큰 윗창으로 나가고, 다시 법보전으로 들어가요. 그림은 원리를 단순하게 보여 줘요.", view: { x: S0 + D / 2 + 2, y: 2.8, h: 8 }, tag: "장면 바꾸기에서 밤으로 바꾸면 바람이 거꾸로 흘러요" },
    { title: "판가와 마구리", text: "판가는 벽에서 떨어져 있고 바닥에서 30cm쯤 떠 있어요. 경판 양 끝의 마구리 덕분에 경판 사이에 틈이 생겨 굴뚝처럼 공기가 통해요.", view: { x: S0 + 2.4, y: 2.2, h: 3.4 } },
    { title: "숨 쉬는 바닥", text: "흙바닥 아래 숯, 횟가루, 소금, 모래를 다져 넣었다고 알려져 있어요. 장마철엔 습기를 빨아들이고 마른 철엔 내놓아요. 숯의 양은 연구자마다 의견이 달라요.", view: { x: S0 + 4.3, y: -0.1, h: 3.2 }, enter: () => { S.season = "rainy"; } },
    { title: "경판 한 장", text: "가로 68~78cm, 세로 약 24cm, 두께 2.5~3cm, 무게 약 3kg. 산벚나무를 주로 썼고 먹과 옻을 바르고 귀퉁이를 구리로 감쌌어요.", view: { x: 31, y: 20, h: 8.5 }, enter: () => { S.season = "spring"; } },
    { title: "현대식 창고의 실패", text: "1972년 최신 콘크리트 건물을 지어 경판 몇 장을 옮겨 보았지만 뒤틀림과 결로가 생겼어요. 기계 없이 바람과 흙으로 버티는 옛 판전을 이기지 못한 거예요.", view: { x: S0 + D / 2, y: 3.2, h: 8.5 }, enter: () => { S.mode = "concrete"; } },
    { title: "오늘의 판전", text: "판전은 1995년 유네스코 세계유산이 되었고, 대장경판은 2007년 세계기록유산이 되었어요. 오늘날 관람객은 살창 사이로 경판을 들여다봐요.", view: { x: -8, y: 3, h: 11 }, enter: () => { S.mode = "normal"; S.era = "today"; applyEra(); } },
  ]);

  const fontsReady = Promise.race([
    Promise.all(["21px 'Nanum Pen Script'", "700 13px 'Gowun Batang'", "800 16px 'Nanum Myeongjo'"].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  fontsReady.then(() => sheet.start());
  window.__panjeon = { S, sheet, setHour, nightness };
})();
