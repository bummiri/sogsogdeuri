// 석굴암: 먹선과 담채로 그린 세로 단면도 (전실에서 주실까지 중심축을 따라 자름)
// 좌표: 미터. x<0 동쪽(입구, 동해), x>0 서쪽(토함산 안쪽). y=0 주실 바닥.
(function () {
  const { createSheet, drawPerson, scriptedPerson, rng, noise1, wobble, toPath, rect, inkPoly, inkLine, INK } = Sog;
  const D2R = Math.PI / 180;

  // ---------- 치수 (한국민족문화대백과 등, 높이는 일부 그림용 추정) ----------
  const C = 1.0;            // 주실 중심 x
  const R = 3.4;            // 주실 반지름 (최대 지름 6.8m)
  const YS = 4.7;           // 돔이 시작되는 높이 (그림용 추정)
  const XF = C - R;         // 주실 앞 벽 안쪽 (-2.4)
  const XB = C + R;         // 주실 뒤 벽 안쪽 (4.4)
  const PX = C + 3.7 / 3;   // 대좌 중심: 주실 중앙에서 대좌 지름의 1/3 뒤
  const PED_R = 1.85, PED_H = 1.6, BUD_H = 3.26;
  const PAS0 = -5.2, PAS_H = 3.0;          // 비도(통로) 시작, 높이
  const HALL0 = -9.4;                       // 전실 앞
  const CAP_R = 1.25;                       // 천개석 반지름 (그림용)
  const CAP_Y = YS + Math.sqrt(R * R - CAP_R * CAP_R);
  const STONE = 0.62;                       // 돔 돌 두께 (그림용)

  const root = document.getElementById("sheet");
  const sheet = createSheet(root, {
    world: { x0: -44, x1: 30, y0: -6, y1: 22 },
    home: { x: -1.6, y: 4.6, h: 13.5 },
    minH: 1.4,
    title: "석굴암 잘라 보기",
    subject: "경주 석굴암 석굴 · 국보",
    drawing: "세로 단면도 · 동지 해돋이 방향 축",
    backHref: "index.html",
  });
  const { api } = sheet;
  const ctx = api.ctx;

  const S = { era: "silla", dawn: false, flow: true, mound: true, sight: false };
  const ERA_NAME = { build: "8세기 · 짓는 중 (상상 장면)", silla: "8세기 · 완성 (상상 복원)", repair: "1913~1915 · 일제의 콘크리트 보수", today: "1964년 이후 · 오늘날" };

  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = (h) => h[0] === "#" ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : h.match(/[\d.]+/g).slice(0, 3).map(Number);
  const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], t))).join(",")})`; };
  const R0 = rng(41);

  // ---------- 땅 ----------
  function slope(x) { return x < -16 ? -0.3 + (x + 16) * 0.22 : x < -6 ? 0 : (x + 6) * 0.42; }
  function moundTop(x, era) {
    const top = era === "today" ? 12.0 : era === "repair" ? 0 : era === "build" ? 0 : 10.6;
    const w = era === "today" ? 10.2 : 8.8;
    const u = (x - C) / w;
    return Math.abs(u) < 1 ? top * Math.pow(1 - u * u, 0.75) : 0;
  }
  function surf(x, era) { return Math.max(slope(x), moundTop(x, era)); }
  const terrain = {};
  for (const era of ["build", "silla", "repair", "today"]) {
    const pts = [[-46, -7]];
    for (let x = -46; x <= 32; x += 0.25) {
      let y = surf(x, era);
      if (x > HALL0 && x < PAS0) y = 0;
      pts.push([x, y]);
    }
    pts.push([32, -7]);
    terrain[era] = { fill: toPath(pts, true), line: toPath(wobble(pts.slice(1, -1), { amp: 0.03, step: 0.3, seed: 3 })) };
  }

  // ---------- 껍질 (돔 + 벽 둘레의 층) ----------
  function shell(r0, r1, frontBottom = PAS_H, seg = 48) {
    const pts = [];
    pts.push([C + r0, -0.3], [C + r1, -0.3], [C + r1, YS]);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI; pts.push([C + r1 * Math.cos(a), YS + r1 * Math.sin(a)]); }
    pts.push([C - r1, frontBottom], [C - r0, frontBottom]);
    for (let i = seg; i >= 0; i--) { const a = (i / seg) * Math.PI; pts.push([C + r0 * Math.cos(a), YS + r0 * Math.sin(a)]); }
    return pts;
  }
  const stoneShell = inkPoly(shell(R, R + STONE), { amp: 0.008, step: 0.15, seed: 11 });
  const rubbleShell = toPath(shell(R + STONE, R + STONE + 0.9), true);
  const conc1 = inkPoly(shell(R + STONE, R + STONE + 0.95), { amp: 0.012, step: 0.2, seed: 12 });
  const gap = toPath(shell(R + STONE + 0.95, R + STONE + 1.95), true);
  const conc2 = inkPoly(shell(R + STONE + 1.95, R + STONE + 2.55), { amp: 0.012, step: 0.2, seed: 13 });
  // 돌 이음 (단면)
  const stoneJoints = (() => {
    const p = new Path2D();
    for (let a = 8; a < 180; a += 11) { const t = a * D2R; if (Math.abs(Math.cos(t) * R) < CAP_R + 0.05 && Math.sin(t) > 0.8) continue; p.moveTo(C + R * Math.cos(t), YS + R * Math.sin(t)); p.lineTo(C + (R + STONE) * Math.cos(t), YS + (R + STONE) * Math.sin(t)); }
    for (let y = 0.6; y < YS; y += 0.78) { p.moveTo(XB, y); p.lineTo(XB + STONE, y); if (y > PAS_H) { p.moveTo(XF, y); p.lineTo(XF - STONE, y); } }
    return p;
  })();
  // 주먹돌 (3줄 x 10개, 단면에는 양쪽으로 꼬리가 보임)
  const KNOB_ROWS = [24, 41, 57];
  const knobCuts = KNOB_ROWS.flatMap((deg, i) => [0, 1].map((side) => {
    const t = (side ? deg : 180 - deg) * D2R, c = Math.cos(t), s = Math.sin(t), nx = -s, ny = c;
    const r0 = R - 0.16, r1 = R + STONE + 0.75, hw = 0.13;
    const pts = [[C + r0 * c + nx * hw, YS + r0 * s + ny * hw], [C + r1 * c + nx * hw * 1.2, YS + r1 * s + ny * hw * 1.2], [C + r1 * c - nx * hw * 1.2, YS + r1 * s - ny * hw * 1.2], [C + r0 * c - nx * hw, YS + r0 * s - ny * hw]];
    return inkPoly(pts, { amp: 0.004, step: 0.06, seed: 50 + i * 2 + side });
  }));
  // 천개석
  const capstone = inkPoly([[C - CAP_R - 0.25, CAP_Y - 0.05], [C + CAP_R + 0.25, CAP_Y - 0.05], [C + CAP_R + 0.15, CAP_Y + 0.62], [C - CAP_R - 0.15, CAP_Y + 0.62]], { amp: 0.006, step: 0.1, seed: 70 });
  const capCracks = inkLine([[C - 0.4, CAP_Y - 0.05], [C - 0.3, CAP_Y + 0.25], [C - 0.45, CAP_Y + 0.62]], { amp: 0.01, step: 0.05, seed: 71 });
  const capCracks2 = inkLine([[C + 0.5, CAP_Y - 0.05], [C + 0.42, CAP_Y + 0.3], [C + 0.55, CAP_Y + 0.62]], { amp: 0.01, step: 0.05, seed: 72 });
  const capLotus = (() => { const p = new Path2D(); for (let k = 0; k < 9; k++) { const x0 = C - CAP_R + (k / 9) * 2 * CAP_R, x1 = x0 + (2 * CAP_R) / 9; p.moveTo(x0, CAP_Y - 0.03); p.quadraticCurveTo((x0 + x1) / 2, CAP_Y - 0.28, x1, CAP_Y - 0.03); } return p; })();

  // 비도 지붕돌, 전실 벽
  const passRoof = inkPoly(rect(PAS0, PAS_H, XF - STONE - PAS0 + 0.01, 0.55), { amp: 0.006, step: 0.1, seed: 80 });
  const facades = {};
  for (const era of ["silla", "today", "repair"]) {
    const top = era === "repair" ? 5.2 : surf(PAS0 + 0.35, era) + 0.15;
    facades[era] = { path: inkPoly([[PAS0 - 0.35, PAS_H + 0.55], [PAS0 + 0.45, PAS_H + 0.55], [PAS0 + 0.45, top], [PAS0 - 0.35, top - 0.25]], { amp: 0.008, step: 0.12, seed: 81 }), joints: (() => { const j = new Path2D(); for (let y = PAS_H + 1.1; y < top - 0.3; y += 0.55) { j.moveTo(PAS0 - 0.35, y); j.lineTo(PAS0 + 0.45, y); } return j; })() };
  }
  const floorSlab = inkPoly(rect(HALL0 - 0.3, -0.32, XB + STONE - HALL0 + 0.3, 0.32), { amp: 0.006, step: 0.2, seed: 82 });

  // 안쪽 공간 (먼 벽이 보이는 곳)
  const cavity = (() => {
    const p = new Path2D();
    p.moveTo(XB, 0); p.lineTo(XB, YS);
    for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI; p.lineTo(C + R * Math.cos(a), YS + R * Math.sin(a)); }
    p.lineTo(XF, PAS_H); p.lineTo(PAS0, PAS_H); p.lineTo(PAS0, 0); p.closePath();
    return p;
  })();
  const hallWall = inkPoly(rect(HALL0, 0, PAS0 - HALL0, 3.3), { amp: 0.008, step: 0.15, seed: 83 });

  // ---------- 먼 벽의 조각들 ----------
  // 주실 벽 판석 (먼 쪽 반원, 7~8매가 보임)
  const panels = [];
  const NP = 8;
  for (let k = 0; k < NP; k++) {
    const p0 = Math.PI - (k / NP) * Math.PI, p1 = Math.PI - ((k + 1) / NP) * Math.PI;
    const x0 = C + R * Math.cos(p0), x1 = C + R * Math.cos(p1);
    const mid = (p0 + p1) / 2, fore = Math.sin(mid);
    panels.push({ x0, x1, mid, fore, kind: k === NP / 2 || k === NP / 2 - 1 ? "back" : k < 2 ? "deva" : k < 3 ? "bodhi" : "monk", seed: k });
  }
  const niches = Array.from({ length: 5 }, (_, k) => { const m = Math.PI - ((k + 0.5) / 5) * Math.PI; return { x: C + R * 0.985 * Math.cos(m), fore: Math.sin(m), k }; });

  // ---------- 본존불 (옆모습, 동쪽을 봄) ----------
  function budPaths() {
    // 대좌 중심 PX, 대좌 윗면 PED_H 기준. 왼쪽(-x)을 바라봄.
    const ox = PX - 0.05, oy = PED_H;
    const T = (pts) => pts.map(([x, y]) => [ox + x, oy + y]);
    const legs = inkPoly(T([[0.85, 0.02], [-1.18, 0.02], [-1.38, 0.18], [-1.36, 0.5], [-1.15, 0.78], [-0.6, 0.9], [0.2, 0.92], [0.78, 0.78], [0.92, 0.4]]), { amp: 0.006, step: 0.06, seed: 90 });
    const body = inkPoly(T([[0.62, 0.8], [0.7, 1.35], [0.66, 1.95], [0.5, 2.3], [0.22, 2.42], [0.12, 2.52], [-0.16, 2.52], [-0.24, 2.4], [-0.46, 2.22], [-0.52, 1.92], [-0.44, 1.4], [-0.36, 0.9]]), { amp: 0.006, step: 0.06, seed: 91 });
    const head = new Path2D(); head.arc(ox - 0.03, oy + 2.82, 0.33, 0, Math.PI * 2);
    const ush = new Path2D(); ush.arc(ox + 0.0, oy + 3.12, 0.19, Math.PI * 0.95, Math.PI * 0.05 + Math.PI * 2);
    const nose = inkLine(T([[-0.34, 2.92], [-0.42, 2.8], [-0.34, 2.76]]), { amp: 0.002, step: 0.03, seed: 92 });
    const ear = inkLine(T([[0.08, 2.92], [0.14, 2.78], [0.12, 2.58], [0.06, 2.55]]), { amp: 0.002, step: 0.03, seed: 93 });
    const eye = inkLine(T([[-0.28, 2.86], [-0.2, 2.84]]), { amp: 0.001, step: 0.03, seed: 94 });
    const arm = inkPoly(T([[-0.05, 2.3], [-0.24, 2.25], [-0.34, 1.62], [-0.62, 1.05], [-1.05, 0.86], [-1.2, 0.72], [-1.24, 0.5], [-1.12, 0.52], [-1.02, 0.7], [-0.6, 0.86], [-0.2, 1.5], [0.08, 2.15]]), { amp: 0.004, step: 0.05, seed: 95 });
    const lapHand = inkPoly(T([[-0.5, 0.92], [-0.18, 0.95], [-0.12, 1.02], [-0.48, 1.02]]), { amp: 0.003, step: 0.04, seed: 96 });
    const folds = new Path2D();
    const f = (a, b, c) => { folds.moveTo(ox + a[0], oy + a[1]); folds.quadraticCurveTo(ox + b[0], oy + b[1], ox + c[0], oy + c[1]); };
    f([0.45, 2.34], [0.2, 1.7], [-0.36, 1.2]); f([0.55, 1.95], [0.3, 1.4], [-0.32, 1.0]); f([0.62, 1.5], [0.4, 1.15], [0.0, 0.92]);
    f([-1.25, 0.32], [-0.6, 0.45], [0.4, 0.3]); f([-1.15, 0.6], [-0.5, 0.7], [0.5, 0.58]); f([-0.9, 0.12], [-0.2, 0.22], [0.7, 0.15]);
    const curls = []; for (let i = 0; i < 26; i++) { const a = Math.PI * (0.1 + 0.8 * R0()), r = 0.24 + R0() * 0.08; curls.push([ox - 0.03 + Math.cos(a) * r, oy + 2.82 + Math.sin(a) * r]); }
    for (let i = 0; i < 8; i++) { const a = Math.PI * (0.1 + 0.8 * R0()); curls.push([ox + Math.cos(a) * 0.12, oy + 3.12 + Math.sin(a) * 0.1]); }
    return { legs, body, head, ush, nose, ear, eye, arm, lapHand, folds, curls, forehead: [ox - 0.33, oy + 2.98] };
  }
  const B = budPaths();
  // 대좌
  const PED = (() => {
    const x = PX;
    const base = inkPoly(rect(x - PED_R, 0, PED_R * 2, 0.24), { amp: 0.004, step: 0.1, seed: 100 });
    const low = inkPoly([[x - PED_R, 0.24], [x + PED_R, 0.24], [x + PED_R * 0.82, 0.62], [x - PED_R * 0.82, 0.62]], { amp: 0.004, step: 0.1, seed: 101 });
    const mid = inkPoly(rect(x - 1.05, 0.62, 2.1, 0.46), { amp: 0.004, step: 0.1, seed: 102 });
    const up = inkPoly([[x - 1.12, 1.08], [x + 1.12, 1.08], [x + PED_R * 0.95, 1.46], [x - PED_R * 0.95, 1.46]], { amp: 0.004, step: 0.1, seed: 103 });
    const top = inkPoly(rect(x - PED_R * 0.92, 1.46, PED_R * 1.84, 0.14), { amp: 0.004, step: 0.1, seed: 104 });
    const petals = new Path2D();
    for (let k = 0; k < 9; k++) { const a = x - PED_R * 0.82 + (k / 9) * PED_R * 1.64, b = a + PED_R * 1.64 / 9; petals.moveTo(a, 0.62); petals.quadraticCurveTo((a + b) / 2, 0.2, b, 0.62); }
    for (let k = 0; k < 9; k++) { const a = x - PED_R * 0.95 + (k / 9) * PED_R * 1.9, b = a + PED_R * 1.9 / 9; petals.moveTo(a, 1.46); petals.quadraticCurveTo((a + b) / 2, 1.0, b, 1.46); }
    const pillars = new Path2D(); for (const dx of [-0.7, 0, 0.7]) { pillars.moveTo(x + dx - 0.1, 0.62); pillars.lineTo(x + dx - 0.1, 1.08); pillars.moveTo(x + dx + 0.1, 0.62); pillars.lineTo(x + dx + 0.1, 1.08); }
    return { base, low, mid, up, top, petals, pillars };
  })();
  // 광배 (뒷벽, 예배자 눈높이에서 머리 뒤에 오도록)
  const HALO = { x: XB, y: 5.25, r: 1.12 };

  // ---------- 배경 ----------
  const ridges = [
    { amp: 6.5, f: 0.05, seed: 1, col: "#b9c0bb", a: 0.55, lift: 2.5, x0: -46, x1: 32 },
    { amp: 4.5, f: 0.08, seed: 6, col: "#a9b3ad", a: 0.5, lift: 4.5, x0: 0, x1: 32 },
  ].map((r) => {
    const pts = [[r.x0, -2]];
    for (let x = r.x0; x <= r.x1; x += 0.6) pts.push([x, r.lift + Math.max(0, x * 0.25) + Math.max(0, noise1(x * r.f, r.seed) * 0.6 + noise1(x * r.f * 2.3, r.seed + 4) * 0.3 + 0.5) * r.amp]);
    pts.push([r.x1, -2]);
    return { ...r, path: toPath(pts, true), ridge: toPath(wobble(pts.slice(1, -1), { amp: 0.05, step: 0.6, seed: r.seed })) };
  });
  function pine(x, h, seed) {
    const r = rng(seed);
    const lean = (r() - 0.5) * 1.4;
    const gy = surf(x, "silla");
    const trunk = inkLine([[x, gy], [x + lean * 0.2, gy + h * 0.35], [x + lean * 0.55, gy + h * 0.7], [x + lean * 0.7, gy + h * 0.92]], { amp: 0.05, step: 0.4, seed });
    const clusters = Array.from({ length: 5 + Math.floor(r() * 3) }, (_, i) => {
      const t = 0.55 + r() * 0.45, cx = x + lean * 0.7 * t + (r() - 0.5) * h * 0.55, cy = gy + h * t + (r() - 0.3) * h * 0.08;
      const w = h * (0.16 + r() * 0.12), hh = w * 0.38;
      const pts = [];
      for (let j = 0; j <= 18; j++) { const a = Math.PI * (j / 18); pts.push([cx - Math.cos(a) * w, cy + Math.sin(a) * hh * (1 + 0.25 * Math.sin(j * 1.7 + i))]); }
      pts.push([cx + w * 0.8, cy - hh * 0.25], [cx - w * 0.8, cy - hh * 0.25]);
      return toPath(wobble(pts, { closed: true, amp: 0.04, step: 0.15, seed: seed + i }), true);
    });
    return { trunk, clusters, x, h, gy };
  }
  const trees = [pine(-20, 6.4, 3), pine(-27, 5.8, 5), pine(-34, 6.6, 7), pine(13.5, 6.2, 9), pine(19, 7.0, 11), pine(25.5, 6.4, 13), pine(-13.2, 5.0, 15)];
  const grass = (() => { const r = rng(9); return Array.from({ length: 320 }, () => { const x = -44 + r() * 74; return [x, r()]; }); })();
  const soilDots = Array.from({ length: 2400 }, () => { const x = -46 + R0() * 78; return [x, -6 + R0() * (surf(x, "silla") + 6)]; });
  const rubble = Array.from({ length: 140 }, () => {
    const a = R0() * Math.PI, rr = R + STONE + 0.1 + R0() * 0.75, side = R0();
    let x, y;
    if (side < 0.62) { x = C + rr * Math.cos(a); y = YS + rr * Math.sin(a); }
    else { x = side < 0.85 ? C + rr : C - rr; y = (side < 0.85 ? 0 : PAS_H) + R0() * (YS - (side < 0.85 ? 0 : PAS_H)); }
    const s = 0.09 + R0() * 0.12;
    return toPath(Array.from({ length: 6 }, (_, i) => { const t = (i / 6) * Math.PI * 2 + R0() * 0.4; const k = s * (0.6 + R0() * 0.5); return [x + Math.cos(t) * k, y + Math.sin(t) * k * 0.75]; }), true);
  });
  const clouds = Array.from({ length: 5 }, (_, i) => { const r = rng(300 + i); return { x: -40 + i * 16 + r() * 6, y: 15 + r() * 5, blobs: Array.from({ length: 6 }, (_, k) => [(k - 2.5) * (0.9 + r() * 0.5), r() * 0.6, 0.9 + r() * 0.8]), v: 0.1 + r() * 0.1 }; });
  const drops = (() => { const r = rng(17); return Array.from({ length: 160 }, () => { const u = r(); if (u < 0.55) { const a = Math.PI * (0.05 + 0.9 * r()), rr = R * (0.35 + 0.6 * r()); return [C + rr * Math.cos(a), YS + Math.sqrt(Math.max(0, R * R - (rr * Math.cos(a)) ** 2)) * (0.3 + 0.7 * r()), r()]; } return [XF + r() * (XB - XF), 0.4 + r() * (YS - 0.4), r()]; }); })();

  // ---------- 사람 ----------
  const O = {
    monk: { robe: "#8f8a80", pants: "#8f8a80", hat: "monk", long: true, skin: "#e3c49e" },
    monk2: { robe: "#a39a8a", pants: "#a39a8a", hat: "monk", long: true, trim: "#9b4a35" },
    noble: { robe: "#c9b98f", pants: "#e6dcc8", hat: "gat", long: true, trim: "#6b4a2e" },
    mason: { robe: "#e6dcc8", pants: "#d8ccb2", hat: "band" },
    mason2: { robe: "#c9b38c", pants: "#e6dcc8", hat: "topknot" },
    worker: { robe: "#bdb6a6", pants: "#6f6a60", hat: "band", band: "#f0ece2" },
    engineer: { robe: "#3f3a34", pants: "#3f3a34", hat: "cap", capCol: "#2b2824" },
    visitor: { robe: "#c55a45", pants: "#384a63", hat: "cap", capCol: "#2f3d52", shoe: "#ddd" },
    visitor2: { robe: "#e7dcbf", pants: "#5e6f55", hat: "bun" },
    kid: { robe: "#e7a83a", pants: "#4b6fa8", hat: "topknot" },
  };
  const P = [];
  const add = (era, def) => { const p = scriptedPerson(def); p.era = era; sheet.addPerson(p); P.push(p); return p; };
  // 8세기 완성
  add("silla", { name: "예불하는 스님", role: "따라가기", at: [-7.2, 0], outfit: O.monk2, h: 1.62, steps: [{ face: 1 }, { wait: 6, pose: "bow", say: "전실에서 본존불을 향해 예를 올려요." }, { wait: 4, pose: "stand", say: "고개를 들면 본존불의 머리 뒤에 광배가 딱 맞게 보여요." }, { to: [-3.4, 0], say: "비도를 지나 주실로 들어가요." }, { to: [-1.2, 0], say: "본존불 둘레를 오른쪽으로 돌며 예를 올려요 (우요)." }, { wait: 5, pose: "bow" }, { to: [-7.2, 0] }] });
  add("silla", { name: "신라의 귀족 (김대성을 떠올리며)", role: "따라가기", at: [-13, 0], outfit: O.noble, h: 1.66, steps: [{ to: [-10.2, 0], speed: 0.6, say: "전생의 부모를 위해 석불사를 지었다고 『삼국유사』가 전해요." }, { wait: 8, pose: "lookup", say: "석굴을 올려다봐요." }, { to: [-14, 0], speed: 0.6 }, { wait: 6 }] });
  add("silla", { name: "샘물을 긷는 스님", role: "따라가기", at: [-15, 0], outfit: O.monk, h: 1.6, steps: [{ to: [-12.2, 0], say: "석굴 앞으로 흘러나온 샘물을 길어요. (전해지는 이야기)" }, { wait: 5, pose: "kneel" }, { to: [-18, slope(-18)], say: "절로 돌아가요." }, { wait: 5 }] });
  // 짓는 중
  const capP = { y: CAP_Y + 2.2 };
  add("build", { name: "도르래를 당기는 석공", role: "따라가기", at: [10.4, slope(10.4)], outfit: O.mason, h: 1.6, steps: [{ face: -1 }, { wait: 20, pose: "pull", rate: 0.9, say: "줄을 당겨 천개석을 천천히 내려요. (상상 장면)" }] });
  add("build", { name: "함께 당기는 석공", role: "따라가기", at: [11.6, slope(11.6)], outfit: O.mason2, h: 1.6, steps: [{ face: -1 }, { wait: 20, pose: "pull", rate: 0.9, say: "하나, 둘! 무게가 20톤에 이른다고 알려진 돌이에요." }] });
  add("build", { name: "돔 위의 석공", role: "따라가기", at: [-1.4, YS + Math.sqrt((R + STONE) ** 2 - 2.4 ** 2)], outfit: O.mason, h: 1.6, steps: [{ face: 1 }, { wait: 9, pose: "point", say: "\"조금 더 왼쪽!\" 천개석 자리를 맞춰요." }, { wait: 5, pose: "push", say: "돌을 손으로 살짝 밀어 맞춰요." }] });
  add("build", { name: "판석을 새기는 석공", role: "따라가기", at: [-12.6, 0], outfit: O.mason2, h: 1.6, steps: [{ face: -1 }, { wait: 14, pose: "work", rate: 2.2, say: "판석에 보살을 새겨요. 화강암은 아주 단단해요." }] });
  add("build", { name: "감독하는 스님", role: "따라가기", at: [-8.0, 0], outfit: O.monk2, h: 1.62, steps: [{ face: 1 }, { wait: 10, pose: "lookup", say: "천개석이 제자리에 앉기를 지켜봐요." }, { to: [-9.5, 0], speed: 0.5 }, { face: 1 }, { wait: 6, pose: "point" }, { to: [-8.0, 0], speed: 0.5 }] });
  add("build", { name: "돌을 나르는 일꾼", role: "따라가기", at: [-20, slope(-20)], outfit: O.mason, h: 1.58, carryItem: "#cfc4ad", steps: [{ to: [-10.5, 0], pose: "carry", speed: 0.7, say: "다듬은 돌을 등에 지고 올라와요." }, { wait: 3 }, { to: [-20, slope(-20)], speed: 0.9 }, { wait: 2 }] });
  // 1913~15
  add("repair", { name: "콘크리트를 나르는 인부", role: "따라가기", at: [12, slope(12)], outfit: O.worker, h: 1.62, carryItem: "#9a9890", steps: [{ to: [5.6, surf(5.6, "repair") + 0.0], pose: "carry", speed: 0.6, say: "시멘트를 지고 돔 위로 올라가요. 철도 공사 기술자들이 맡았다고 해요." }, { wait: 3, pose: "work" }, { to: [12, slope(12)], speed: 0.8 }, { wait: 2 }] });
  add("repair", { name: "시멘트를 바르는 인부", role: "따라가기", at: [-0.5, YS + Math.sqrt((R + STONE + 0.97) ** 2 - 1.5 ** 2)], outfit: O.worker, h: 1.62, steps: [{ wait: 12, pose: "work", rate: 1.6, say: "돔 위에 두께 1m쯤의 콘크리트를 덮어요. 이것이 습기 문제의 시작이 돼요." }] });
  add("repair", { name: "공사 감독", role: "따라가기", at: [-11.2, 0], outfit: O.engineer, h: 1.68, steps: [{ face: 1 }, { wait: 10, pose: "point", say: "\"기차 터널처럼 단단히 굳혀라.\" 돌 사이 숨구멍까지 막혀 버려요." }] });
  add("repair", { name: "인부", role: "따라가기", at: [-14, 0], outfit: O.worker, h: 1.6, steps: [{ face: 1 }, { wait: 12, pose: "work", rate: 1.4, say: "모래와 자갈, 시멘트를 섞어요." }] });
  // 오늘날
  add("today", { name: "유리벽 앞의 관람객", role: "따라가기", at: [-6.3, 0], outfit: O.visitor, h: 1.7, steps: [{ face: 1 }, { wait: 14, pose: "lookup", say: "유리벽 너머로 본존불을 봐요. 안으로는 들어갈 수 없어요." }] });
  add("today", { name: "관람객", role: "따라가기", at: [-7.4, 0], outfit: O.visitor2, h: 1.58, steps: [{ face: 1 }, { wait: 10, pose: "stand", say: "실내는 사진 촬영이 금지돼 있어요." }, { wait: 6, pose: "lookup" }] });
  add("today", { name: "아이", role: "따라가기", at: [-8.6, 0], outfit: O.kid, h: 1.15, steps: [{ face: 1 }, { wait: 9, pose: "point", say: "\"부처님이 생각보다 커요!\" 본존불 높이는 3.26m예요." }] });
  add("today", { name: "스님", role: "따라가기", at: [-10.6, 0], outfit: O.monk, h: 1.62, steps: [{ face: 1 }, { wait: 12, pose: "bow", say: "목조 전실 안에서 예불을 올려요." }] });
  add("today", { name: "등산객", role: "따라가기", at: [-30, slope(-30)], outfit: O.visitor2, h: 1.6, steps: [{ to: [-13.5, 0], speed: 0.8, say: "불국사에서 토함산 길을 걸어 올라왔어요." }, { wait: 4, pose: "lookup" }, { to: [-30, slope(-30)], speed: 0.9 }, { wait: 6 }] });
  function applyEra() { for (const p of P) p.visible = p.era === S.era; }
  applyEra();

  // ---------- 색 ----------
  const COL = { stone: "#d9cfb9", stoneDk: "#b5a88e", cut: "#ddd0b2", soil: "#b99f78", conc: "#a9a8a2", granite: "#e6e0d1" };
  const dawnK = () => (S.dawn ? 1 : 0);

  // ---------- 1) 하늘과 먼 풍경 ----------
  sheet.layer((a) => {
    a.screen((c) => {
      const [, hy] = a.w2s(0, -2), [, ty] = a.w2s(0, 20);
      const g = c.createLinearGradient(0, ty, 0, hy);
      const d = dawnK();
      g.addColorStop(0, mixc("#cfd8d4", "#7f86a6", d));
      g.addColorStop(0.65, mixc("#e4e1d0", "#e9b493", d));
      g.addColorStop(1, mixc("#efe5cf", "#f3c98c", d));
      c.fillStyle = g; c.fillRect(0, 0, a.W, a.H);
    });
  }, { screen: true });
  sheet.layer((a) => {
    const d = dawnK();
    // 구름
    for (const c of clouds) {
      const cx = ((c.x + sheet.time * c.v + 46) % 78) - 46;
      ctx.fillStyle = mixc("#fbf6ea", "#f6d3b5", d); ctx.globalAlpha = 0.7;
      ctx.beginPath(); for (const [dx, dy, r] of c.blobs) { ctx.moveTo(cx + dx + r, c.y + dy); ctx.arc(cx + dx, c.y + dy, r, 0, 7); } ctx.fill();
      ctx.fillStyle = mixc("#d9cfbd", "#c99a8a", d); ctx.globalAlpha = 0.45;
      ctx.beginPath(); for (const [dx, dy, r] of c.blobs) { ctx.moveTo(cx + dx + r, c.y + dy - 0.25); ctx.arc(cx + dx, c.y + dy - 0.25, r, 0, 7); } ctx.fill();
      ctx.globalAlpha = 1;
    }
    // 동해 (멀리)
    const seaY = 1.4;
    const sea = toPath([[-46, seaY], [-14, seaY], [-14, -7], [-46, -7]], true);
    const sg = ctx.createLinearGradient(0, seaY, 0, -3);
    sg.addColorStop(0, mixc("#9fb4b5", "#c99a86", d * 0.6)); sg.addColorStop(1, mixc("#7f9a9e", "#8f7a7a", d * 0.5));
    a.wash(sea, sg, 0.9, 0); a.bloom(sea, 0.4);
    const waves = new Path2D();
    for (let k = 0; k < 26; k++) { const x = -45 + ((k * 7.3) % 30), y = seaY - 0.3 - (k % 6) * 0.45, w = 0.6 + (k % 3) * 0.3; const o = Math.sin(sheet.time * 0.8 + k) * 0.15; waves.moveTo(x + o, y); waves.quadraticCurveTo(x + o + w / 2, y + 0.12, x + o + w, y); }
    a.ink(waves, 0.6, "#4e6468", 0.5);
    a.text("동해", -40, seaY + 0.6, { wsize: 0.5, font: "Nanum Pen Script", weight: 400, col: "#4e6468", min: 12, max: 28 });
    // 해
    if (S.dawn) {
      const sx = -33, sy = seaY + 0.35 + Math.min(1.4, ((sheet.time - S.dawnT) || 0) * 0.04);
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 6);
      g.addColorStop(0, "rgba(250,190,110,.65)"); g.addColorStop(1, "rgba(250,190,110,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 6, 0, 7); ctx.fill();
      ctx.fillStyle = "#e5703f"; ctx.beginPath(); ctx.arc(sx, sy, 0.9, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(240,150,90,.5)"; ctx.fillRect(sx - 2.5, seaY - 0.6, 5, 0.12); ctx.fillRect(sx - 1.6, seaY - 1.1, 3.2, 0.1);
    }
    // 먼 능선
    for (const r of ridges) { a.wash(r.path, mixc(r.col, "#b89a9a", d * 0.4), r.a, 0); a.bloom(r.path, 0.35); a.ink(r.ridge, 0.7, "#5d6763", 0.4); }
  });

  // ---------- 2) 산, 땅, 층 ----------
  sheet.layer((a) => {
    const era = S.era, T = terrain[era];
    // 땅 단면 전체
    const g = ctx.createLinearGradient(0, 12, 0, -6);
    g.addColorStop(0, "#c9b48a"); g.addColorStop(0.5, "#bfa77d"); g.addColorStop(1, "#a88d65");
    a.wash(T.fill, g, 1, 0);
    a.bloom(T.fill, 0.5);
    ctx.save(); ctx.clip(T.fill); a.dots(soilDots, 0.9, "#6e5a3f", 0.3); ctx.restore();
    // 덮은 흙(봉토) 표시
    if (era === "silla" || era === "today") {
      const mt = toPath([...Array.from({ length: 61 }, (_, i) => { const x = C - 10.3 + (i / 60) * 20.6; return [x, Math.max(moundTop(x, era) - 0.02, slope(x))]; })], true);
      ctx.save(); ctx.clip(T.fill); a.wash(mt, "#a99068", 0.25, 0); ctx.restore();
    }
    // 풀
    ctx.save(); ctx.strokeStyle = "#7f8f5a"; ctx.lineWidth = a.lw(1.1); ctx.globalAlpha = 0.9;
    ctx.beginPath();
    for (const [x, r] of grass) {
      if (x > HALL0 - 0.2 && x < PAS0) continue;
      if (era === "repair" && Math.abs(x - C) < 6.5) continue;
      const y = surf(x, era), h = 0.14 + r * 0.22;
      ctx.moveTo(x - 0.08, y); ctx.lineTo(x - 0.13, y + h * 0.8); ctx.moveTo(x, y); ctx.lineTo(x + 0.02, y + h); ctx.moveTo(x + 0.08, y); ctx.lineTo(x + 0.14, y + h * 0.7);
    }
    ctx.stroke(); ctx.restore();
    // 나무
    for (const t of trees) {
      if (era === "repair" && Math.abs(t.x - C) < 9) continue;
      if (!a.visible(t.x - t.h, t.gy - 1, t.x + t.h, t.gy + t.h * 1.3)) continue;
      a.ink(t.trunk, 3.2, "#5a4632", 0.95); a.ink(t.trunk, 1.0, INK, 0.9);
      for (const c of t.clusters) { a.wash(c, "#4f6a4a", 0.88, 0.3); a.bloom(c, 0.4); a.ink(c, 0.7, INK, 0.7); }
    }
    a.ink(T.line, 1.3, INK, 0.9);

    // 층: 시대마다 다름 (바깥에서 안쪽 순서)
    if (era === "today") {
      a.wash(conc2, COL.conc, 1, 0); a.hatch(conc2, { gap: 4, angle: -45, alpha: 0.35 }); dotsIn(a, conc2, 0.25); a.ink(conc2, 1.0);
      a.wash(gap, "#3b3630", 0.9, 0);
    }
    if (era === "repair" || era === "today") {
      a.wash(conc1, era === "repair" ? "#b3b2ab" : COL.conc, 1, 0); a.hatch(conc1, { gap: 4, angle: -45, alpha: 0.35 }); dotsIn(a, conc1, 0.25); a.ink(conc1, 1.0);
    }
    if (era === "silla" || era === "build") {
      a.wash(rubbleShell, "#c7b48d", 1, 0);
      for (const p of rubble) { a.wash(p, "#d8ccb0", 1, 0); a.ink(p, 0.5, INK, 0.55); }
    }
    // 바닥 판석
    a.wash(floorSlab, COL.cut, 1, 0); a.hatch(floorSlab, { gap: 5, alpha: 0.45 }); a.ink(floorSlab, 0.9);
    // 샘물 길
    drawWater(a, era);
  });
  function dotsIn(a, path, alpha) {
    ctx.save(); ctx.clip(path); a.dots(concDots, 0.8, "#4a4842", alpha); ctx.restore();
  }
  const concDots = Array.from({ length: 900 }, () => { const t = R0() * Math.PI, rr = R + STONE + R0() * 2.6, s = R0(); return s < 0.6 ? [C + rr * Math.cos(t), YS + rr * Math.sin(t)] : [s < 0.8 ? C + rr : C - rr, R0() * YS]; });

  function drawWater(a, era) {
    const y0 = -0.75;
    const ch = inkPoly([[XB + 0.2, y0 - 0.22], [-15.5, y0 - 0.6], [-15.5, y0 - 0.2], [XB + 0.2, y0 + 0.18]], { amp: 0.006, step: 0.2, seed: 120 });
    if (era === "silla" || era === "build") {
      a.wash(ch, "#8fb0b8", 0.85, 0);
      ctx.save(); ctx.clip(ch); ctx.strokeStyle = "rgba(240,250,255,.8)"; ctx.lineWidth = a.lw(1);
      ctx.setLineDash([a.px(6), a.px(9)]); ctx.lineDashOffset = sheet.time * 30;
      ctx.beginPath(); ctx.moveTo(XB, y0); ctx.lineTo(-15.5, y0 - 0.4); ctx.stroke(); ctx.restore();
      a.ink(ch, 0.8, "#3e5a60", 0.8);
      // 앞마당으로 흘러나옴
      const pool = inkPoly([[-15.5, -0.95], [-12.8, -0.62], [-12.6, -0.02], [-15.7, -0.02]], { amp: 0.01, step: 0.2, seed: 121 });
      a.wash(pool, "#9fbcc2", 0.6, 0);
    } else if (era === "today") {
      // 배수관
      const pipe = inkPoly([[XB + 0.2, -1.05], [-15.5, -1.5], [-15.5, -1.3], [XB + 0.2, -0.85]], { amp: 0.004, step: 0.2, seed: 122 });
      a.wash(pipe, "#7b7f80", 0.9, 0); a.ink(pipe, 0.8);
    } else {
      ctx.setLineDash([a.px(4), a.px(5)]); a.ink(ch, 0.8, "#3e5a60", 0.6); ctx.setLineDash([]);
    }
  }

  // ---------- 3) 석굴 안 ----------
  sheet.layer((a) => {
    const era = S.era;
    if (era === "repair") drawScaffold(a);
    // 안쪽 공간 (어둑한 먼 벽)
    const ig = ctx.createLinearGradient(PAS0, 0, XB, 0);
    ig.addColorStop(0, "#8a7d66"); ig.addColorStop(0.35, "#6e6352"); ig.addColorStop(1, "#5a5044");
    a.wash(cavity, ig, 1, 0);
    a.bloom(cavity, 0.6);
    // 돔 안쪽 고리
    const rings = new Path2D();
    for (let k = 1; k <= 6; k++) { const al = (k / 6.6) * (Math.asin((CAP_Y - YS) / R)); const y = YS + R * Math.sin(al), w = R * Math.cos(al); rings.moveTo(C - w, y); rings.lineTo(C + w, y); }
    for (let k = 1; k < 10; k++) { const ph = Math.PI - (k / 10) * Math.PI; const pth = new Path2D(); }
    // 세로 이음 (자오선)
    for (let k = 1; k < 10; k++) { const ph = (k / 10) * Math.PI; rings.moveTo(C + R * Math.cos(ph), YS); for (let j = 1; j <= 12; j++) { const al = (j / 12) * Math.asin((CAP_Y - YS) / R); rings.lineTo(C + R * Math.cos(al) * Math.cos(ph), YS + R * Math.sin(al)); } }
    a.ink(rings, 0.6, "#2b241b", 0.5);
    // 주먹돌 머리 (안쪽에서 보임)
    for (const deg of KNOB_ROWS) {
      const al = deg * D2R, y = YS + R * Math.sin(al), w = R * Math.cos(al);
      for (let k = 0; k < 5; k++) {
        const ph = Math.PI - ((k + 0.5) / 5) * Math.PI, x = C + w * Math.cos(ph), f = Math.sin(ph);
        ctx.fillStyle = "rgba(25,20,14,.35)"; ctx.beginPath(); ctx.ellipse(x + 0.04, y - 0.06, 0.14 * (0.4 + 0.6 * f), 0.11, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#b8ac92"; ctx.beginPath(); ctx.ellipse(x, y, 0.13 * (0.4 + 0.6 * f), 0.1, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.7); ctx.stroke();
      }
    }
    // 감실 (10개 중 먼 쪽 5개)
    for (const n of niches) {
      const w = 0.62 * (0.35 + 0.65 * n.fore), y0 = YS - 1.25, h = 1.15;
      const nich = new Path2D(); nich.moveTo(n.x - w / 2, y0); nich.lineTo(n.x - w / 2, y0 + h * 0.7); nich.quadraticCurveTo(n.x, y0 + h * 1.15, n.x + w / 2, y0 + h * 0.7); nich.lineTo(n.x + w / 2, y0); nich.closePath();
      a.wash(nich, "#3d352b", 0.9, 0); a.ink(nich, 0.7, INK, 0.8);
      seated(a, n.x, y0 + 0.05, 0.75, w * 0.8, "#cfc4ad");
    }
    // 처마 띠
    const band = inkLine([[XF, YS - 1.4], [XB, YS - 1.4]], { amp: 0.004, step: 0.2, seed: 130 });
    a.ink(band, 1.0, INK, 0.7);
    // 판석 15매 중 먼 쪽 8매
    for (const pn of panels) {
      const y0 = 0.42, y1 = y0 + 2.42;
      const pp = inkPoly(rect(Math.min(pn.x0, pn.x1), y0, Math.abs(pn.x1 - pn.x0), y1 - y0), { amp: 0.004, step: 0.15, seed: 140 + pn.seed });
      a.wash(pp, mixc("#a0947c", "#c2b69c", pn.fore), 1, 0);
      a.ink(pp, 0.7, INK, 0.75);
      reliefFigure(a, (pn.x0 + pn.x1) / 2, y0 + 0.12, 2.15, Math.abs(pn.x1 - pn.x0) * 0.8, pn.kind, pn.fore);
    }
    const plinth = inkPoly(rect(XF, 0, XB - XF, 0.42), { amp: 0.004, step: 0.2, seed: 150 });
    a.wash(plinth, "#8d8169", 1, 0); a.ink(plinth, 0.7, INK, 0.7);
    // 비도 먼 벽: 사천왕 2구, 금강역사
    const pw = inkPoly(rect(PAS0, 0, XF - PAS0, PAS_H), { amp: 0.004, step: 0.2, seed: 151 });
    a.wash(pw, "#9a8e76", 1, 0); a.ink(pw, 0.7, INK, 0.7);
    for (const [x, w] of [[-4.4, 0.95], [-3.1, 0.95]]) reliefFigure(a, x, 0.15, 2.5, w, "king", 1);
    // 팔각기둥 (주실 입구)
    for (const x of [XF - 0.05]) {
      const col = inkPoly(rect(x - 0.17, 0, 0.34, PAS_H), { amp: 0.003, step: 0.1, seed: 152 });
      a.wash(col, "#d4c9b0", 1, 0); a.ink(col, 0.8);
      const lot = inkPoly(rect(x - 0.22, 1.3, 0.44, 0.28), { amp: 0.003, step: 0.06, seed: 153 }); a.wash(lot, "#e0d6bf", 1, 0); a.ink(lot, 0.7);
    }
    if (era === "repair" || era === "today") { // 1910년대에 얹은 아치돌
      const arch = new Path2D(); arch.moveTo(XF - 0.25, PAS_H - 0.05); arch.quadraticCurveTo(XF + 0.1, PAS_H - 0.55, XF + 0.5, PAS_H - 0.05);
      a.ink(arch, 2.4, "#cfc4ad", 1); a.ink(arch, 0.8, INK, 0.9);
    }
    // 전실 먼 벽: 팔부중
    if (era !== "build") {
      a.wash(hallWall, "#a99d84", 1, 0); a.bloom(hallWall, 0.5); a.ink(hallWall, 0.8, INK, 0.8);
      for (let k = 0; k < 4; k++) reliefFigure(a, HALL0 + 0.55 + k * 1.05, 0.12, 2.3, 0.85, "guard", 1);
    } else {
      // 짓는 중: 전실 벽 아직 없음, 돌무더기
      const pile = inkPoly([[HALL0 + 0.2, 0], [HALL0 + 2.8, 0], [HALL0 + 2.2, 0.8], [HALL0 + 0.8, 0.9]], { amp: 0.04, step: 0.2, seed: 154 });
      a.wash(pile, "#cfc4ad", 1, 0); a.ink(pile, 0.8);
      const blk = inkPoly(rect(-13.8, 0, 1.2, 2.2), { amp: 0.004, step: 0.1, seed: 155 });
      a.wash(blk, "#ddd3bd", 1, 0); a.ink(blk, 0.8);
      reliefFigure(a, -13.2, 0.1, 2.0, 0.9, "bodhi", 1, 0.5);
    }
    // 대좌
    for (const k of ["base", "low", "mid", "up", "top"]) { a.wash(PED[k], k === "mid" ? "#d3c8b0" : "#e1d8c4", 1, 0); }
    const pg = ctx.createLinearGradient(PX - PED_R, 0, PX + PED_R, 0); pg.addColorStop(0, "rgba(255,250,235,.2)"); pg.addColorStop(1, "rgba(60,48,30,.25)");
    for (const k of ["base", "low", "mid", "up", "top"]) { ctx.fillStyle = pg; ctx.fill(PED[k]); a.ink(PED[k], 0.9); }
    a.ink(PED.petals, 0.7, INK, 0.75); a.ink(PED.pillars, 0.6, INK, 0.6);
    // 본존불
    const bg = ctx.createLinearGradient(PX - 1.4, 0, PX + 0.9, 0);
    bg.addColorStop(0, "#f0ebde"); bg.addColorStop(0.6, "#e2dbc9"); bg.addColorStop(1, "#c8bea6");
    for (const p of [B.legs, B.body]) { a.wash(p, bg, 1, 0); a.bloom(p, 0.35); }
    a.wash(B.head, "#ece6d8", 1, 0); a.wash(B.ush, "#e4dccb", 1, 0);
    a.dots(B.curls, 1.6, "#6b604e", 0.6);
    a.ink(B.legs, 1.1); a.ink(B.body, 1.1); a.ink(B.head, 1.0); a.ink(B.ush, 0.9);
    a.wash(B.arm, "#ebe5d6", 1, 0); a.ink(B.arm, 1.0);
    a.wash(B.lapHand, "#ebe5d6", 1, 0); a.ink(B.lapHand, 0.8);
    a.ink(B.folds, 0.7, INK, 0.6); a.ink(B.nose, 0.8); a.ink(B.ear, 0.8); a.ink(B.eye, 0.9);
    // 백호
    ctx.fillStyle = S.dawn && era !== "today" ? "#fff4cf" : "#e9e2d2"; ctx.beginPath(); ctx.arc(B.forehead[0] + 0.02, B.forehead[1], a.px(2.2), 0, 7); ctx.fill();
    // 짓는 중: 홍예틀(나무 받침)
    if (era === "build") {
      const cen = new Path2D();
      for (const r of [R - 0.05, R - 0.35]) { cen.moveTo(C - r, YS); for (let i = 0; i <= 30; i++) { const al = (i / 30) * Math.PI; const yy = YS + r * Math.sin(al); if (Math.abs(r * Math.cos(al)) < CAP_R + 0.1 && yy > CAP_Y - 0.4) continue; cen.lineTo(C + r * Math.cos(al), yy); } }
      for (let k = 0; k <= 8; k++) { const al = (k / 8) * Math.PI; cen.moveTo(C + (R - 0.35) * Math.cos(al), YS + (R - 0.35) * Math.sin(al)); cen.lineTo(C + (R - 0.35) * Math.cos(al) * 0.3, YS + 0.2); }
      for (const x of [XF + 0.4, XB - 0.4]) { cen.moveTo(x, 0); cen.lineTo(x, YS); }
      a.ink(cen, 2.2, "#8b6a45", 0.95); a.ink(cen, 0.6, INK, 0.7);
    }
    // 결로 물방울
    const nd = { build: 0, silla: 10, repair: 150, today: 24 }[era];
    if (nd) {
      ctx.save(); ctx.clip(cavity);
      for (let i = 0; i < nd; i++) {
        const [x, y, r] = drops[i];
        const drip = ((sheet.time * 0.2 + r) % 1);
        ctx.fillStyle = "rgba(210,235,245,.9)"; ctx.beginPath(); ctx.ellipse(x, y - (r > 0.7 ? drip * 0.25 : 0), a.px(2.2), a.px(3), 0, 0, 7); ctx.fill();
        ctx.strokeStyle = "rgba(40,70,90,.6)"; ctx.lineWidth = a.px(0.7); ctx.stroke();
      }
      if (era === "repair") { // 이끼, 얼룩
        ctx.fillStyle = "rgba(70,110,60,.28)";
        for (let i = 0; i < 40; i++) { const [x, y, r] = drops[i + 100 > 159 ? i : i + 100]; ctx.beginPath(); ctx.ellipse(x + 0.2, y - 0.1, 0.25 + r * 0.35, 0.12 + r * 0.15, r, 0, 7); ctx.fill(); }
      }
      ctx.restore();
    }
    // 잘린 돌 (돔과 벽)
    a.wash(stoneShell, COL.cut, 1, 0);
    a.hatch(stoneShell, { gap: 6, alpha: 0.5 });
    a.ink(stoneJoints, 0.7, INK, 0.75);
    a.ink(stoneShell, 1.2);
    for (const k of knobCuts) { a.wash(k, "#e4d9bf", 1, 0); a.hatch(k, { gap: 5, alpha: 0.55 }); a.ink(k, 1.0); }
    // 광배 (뒷벽에 붙은 연꽃 원판, 단면이라 얇게 보임)
    const hal = new Path2D(); hal.ellipse(HALO.x - 0.1, HALO.y, 0.13, HALO.r, 0, Math.PI / 2, Math.PI * 1.5);
    a.wash(hal, "#ece3cc", 1, 0); a.ink(hal, 0.9);
    const hp = new Path2D(); for (let k = -4; k <= 4; k++) { const y = HALO.y + (k / 4.5) * HALO.r; hp.moveTo(HALO.x - 0.02, y); hp.lineTo(HALO.x - 0.2 * Math.sqrt(Math.max(0, 1 - ((y - HALO.y) / HALO.r) ** 2)), y); } a.ink(hp, 0.5, INK, 0.6);
    // 천개석
    const capY = era === "build" ? capP.y : CAP_Y;
    ctx.save(); ctx.translate(0, capY - CAP_Y);
    a.wash(capstone, COL.cut, 1, 0); a.hatch(capstone, { gap: 5, alpha: 0.5 }); a.ink(capLotus, 0.8, INK, 0.8); a.ink(capstone, 1.2);
    if (era !== "build") { a.ink(capCracks, 1.0, "#5b2b1e", 0.9); a.ink(capCracks2, 1.0, "#5b2b1e", 0.9); }
    ctx.restore();
    // 비도 지붕, 정면 벽
    a.wash(passRoof, COL.cut, 1, 0); a.hatch(passRoof, { gap: 6, alpha: 0.5 }); a.ink(passRoof, 1.1);
    if (era !== "build") { const F = facades[era]; a.wash(F.path, COL.cut, 1, 0); a.hatch(F.path, { gap: 6, alpha: 0.5 }); a.ink(F.joints, 0.6, INK, 0.6); a.ink(F.path, 1.0); }
    // 앞 벽 (비도 위) 의 돌 쌓기
    const fw = inkPoly([[XF - STONE, PAS_H + 0.55], [XF, PAS_H + 0.55], [XF, YS], [XF - STONE, YS]], { amp: 0.004, step: 0.1, seed: 156 });
    a.wash(fw, COL.cut, 1, 0); a.hatch(fw, { gap: 6, alpha: 0.5 }); a.ink(fw, 1.0);
    // 오늘날: 목조 전실, 유리벽, 공기 조절 장치
    if (era === "today") drawHall(a);
    // 짓는 중: 도르래와 받침대
    if (era === "build") drawCrane(a);
    // 8세기: 전실 지붕 논쟁 (점선)
    if (era === "silla") {
      const q = new Path2D(); q.moveTo(HALL0 - 0.6, 3.6); q.lineTo(HALL0 + 0.8, 5.4); q.lineTo(PAS0 - 0.2, 5.4); q.lineTo(PAS0 + 0.2, 4.9);
      ctx.setLineDash([a.px(5), a.px(5)]); a.ink(q, 1.0, "#2f4a6b", 0.75); ctx.setLineDash([]);
    }
  });

  function seated(a, x, y, h, w, col) {
    const p = new Path2D();
    p.moveTo(x - w * 0.5, y); p.lineTo(x + w * 0.5, y); p.quadraticCurveTo(x + w * 0.45, y + h * 0.35, x + w * 0.2, y + h * 0.4);
    p.quadraticCurveTo(x + w * 0.28, y + h * 0.7, x + w * 0.12, y + h * 0.75); p.arc(x, y + h * 0.84, w * 0.14, 0, Math.PI); p.quadraticCurveTo(x - w * 0.28, y + h * 0.7, x - w * 0.2, y + h * 0.4); p.quadraticCurveTo(x - w * 0.45, y + h * 0.35, x - w * 0.5, y); p.closePath();
    a.wash(p, col, 1, 0); a.ink(p, 0.6, INK, 0.8);
  }
  function reliefFigure(a, x, y, h, w, kind, fore, alpha = 1) {
    if (w < 0.08) return;
    const r = rng(Math.round(x * 100 + h * 10));
    const p = new Path2D();
    const sh = w * 0.42, hip = w * 0.36;
    const top = y + h * 0.84;
    p.moveTo(x - sh, top - 0.05); p.quadraticCurveTo(x - sh - w * 0.05, y + h * 0.5, x - hip * (kind === "guard" || kind === "king" ? 1.2 : 0.9), y);
    p.lineTo(x + hip * (kind === "guard" || kind === "king" ? 1.2 : 0.9), y); p.quadraticCurveTo(x + sh + w * 0.05, y + h * 0.5, x + sh, top - 0.05); p.closePath();
    const col = kind === "monk" ? "#cbbfa4" : kind === "back" ? "#d6cbb2" : "#c8bc9f";
    a.wash(p, col, alpha, 0);
    a.ink(p, 0.6, INK, 0.65 * alpha);
    // 머리, 두광
    const hr = w * 0.17;
    if (kind !== "monk" && kind !== "guard") { const halo = new Path2D(); halo.arc(x, top + hr * 0.9, hr * 2.0, 0, 7); a.ink(halo, 0.6, INK, 0.45 * alpha); }
    const hd = new Path2D(); hd.arc(x, top + hr * 0.9, hr, 0, 7); a.wash(hd, "#d6cbb2", alpha, 0); a.ink(hd, 0.6, INK, 0.7 * alpha);
    if (kind === "bodhi" || kind === "back") { const cr = new Path2D(); cr.moveTo(x - hr, top + hr * 1.5); cr.lineTo(x - hr * 0.5, top + hr * 2.3); cr.lineTo(x, top + hr * 1.7); cr.lineTo(x + hr * 0.5, top + hr * 2.3); cr.lineTo(x + hr, top + hr * 1.5); a.ink(cr, 0.6, INK, 0.6 * alpha); }
    if (kind === "guard" || kind === "king") { const hm = new Path2D(); hm.moveTo(x - hr * 1.1, top + hr * 1.2); hm.lineTo(x, top + hr * 2.4); hm.lineTo(x + hr * 1.1, top + hr * 1.2); a.ink(hm, 0.8, INK, 0.7 * alpha); }
    // 옷 주름
    const fl = new Path2D();
    for (let k = 0; k < 4; k++) { const t = 0.2 + k * 0.17; fl.moveTo(x - hip * 0.8, y + h * t); fl.quadraticCurveTo(x + (r() - 0.5) * w * 0.3, y + h * (t + 0.08), x + hip * 0.8, y + h * t); }
    if (kind === "king") { fl.moveTo(x + sh * 0.9, top - 0.2); fl.lineTo(x + sh * 1.6, top + 0.5); }
    if (kind === "monk") { fl.moveTo(x - hip, y + h * 0.6); fl.lineTo(x + hip * 0.4, top - 0.1); }
    a.ink(fl, 0.5, INK, 0.45 * alpha);
  }

  function drawHall(a) {
    // 1960년대에 지은 목조 전실 (기와지붕)
    const x0 = -11.9, x1 = PAS0 + 0.2, top = 3.6;
    const posts = new Path2D();
    for (const x of [x0 + 0.2, -9.0, -6.6, x1 - 0.1]) { posts.moveTo(x, 0); posts.lineTo(x, top); }
    // 먼 쪽 창살 벽
    const lat = new Path2D();
    for (const [a0, a1] of [[x0 + 0.3, -9.1], [-8.9, -6.7]]) { for (let x = a0 + 0.2; x < a1; x += 0.24) { lat.moveTo(x, 1.0); lat.lineTo(x, top - 0.3); } for (let y = 1.0; y < top - 0.3; y += 0.24) { lat.moveTo(a0, y); lat.lineTo(a1, y); } }
    ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, -6.6 - x0, top); ctx.clip();
    a.wash(toPath(rect(x0, 0, -6.6 - x0, top), true), "#d9cdb0", 0.65, 0);
    ctx.restore();
    a.ink(lat, 0.5, "#6b4f34", 0.55);
    a.ink(posts, 4.0, "#7a5a3a", 1); a.ink(posts, 0.8, INK, 0.9);
    const beam = inkPoly(rect(x0, top, x1 - x0, 0.32), { amp: 0.004, step: 0.1, seed: 160 });
    a.wash(beam, "#8a6a48", 1, 0); a.ink(beam, 0.9);
    // 단청 띠
    const dan = toPath(rect(x0, top + 0.1, x1 - x0, 0.1), true); a.wash(dan, "#4f7a68", 0.9, 0);
    // 지붕
    const roof = new Path2D();
    roof.moveTo(x0 - 1.6, top + 0.55); roof.quadraticCurveTo(x0 - 0.4, top + 0.55, x0 + 1.4, top + 2.6);
    roof.lineTo(x1 + 0.3, top + 2.6); roof.lineTo(x1 + 0.3, top + 0.45); roof.quadraticCurveTo(x0 + 1, top + 0.2, x0 - 1.6, top + 0.55); roof.closePath();
    a.wash(roof, "#5f6362", 1, 0); a.bloom(roof, 0.5);
    const tiles = new Path2D(); for (let k = 0; k < 7; k++) { const t = k / 7; tiles.moveTo(x0 - 1.4 + t * 2.6, top + 0.5 + t * 2.0); tiles.lineTo(x1 + 0.3, top + 0.5 + t * 2.0); }
    a.ink(tiles, 0.6, "#2b2d2c", 0.6); a.ink(roof, 1.1);
    const ridge = inkPoly(rect(x0 + 1.2, top + 2.6, x1 - x0 - 0.9, 0.3), { amp: 0.004, step: 0.1, seed: 161 }); a.wash(ridge, "#4b4f4e", 1, 0); a.ink(ridge, 0.9);
    // 유리벽
    const gl = toPath(rect(PAS0 - 0.06, 0, 0.12, PAS_H), true);
    a.wash(gl, "#bfe0ea", 0.55, 0); a.ink(gl, 0.8, "#2f4a6b", 0.9);
    const hl = new Path2D(); hl.moveTo(PAS0 - 0.05, 0.6); hl.lineTo(PAS0 + 0.05, 1.4); hl.moveTo(PAS0 - 0.05, 1.7); hl.lineTo(PAS0 + 0.05, 2.1); a.ink(hl, 1.0, "#ffffff", 0.9);
    // 공기 조절 장치 (기계실)
    const mx = 9.2, my = slope(9.2) - 2.6;
    const room = inkPoly(rect(mx - 1.2, my, 2.6, 1.8), { amp: 0.006, step: 0.1, seed: 162 });
    a.wash(room, "#9aa0a2", 1, 0); a.ink(room, 0.9);
    const fan = new Path2D(); fan.arc(mx + 0.1, my + 0.9, 0.5, 0, 7); a.ink(fan, 0.8);
    const blade = new Path2D(); const t = sheet.time * 6; for (let k = 0; k < 3; k++) { const an = t + (k * 2 * Math.PI) / 3; blade.moveTo(mx + 0.1, my + 0.9); blade.lineTo(mx + 0.1 + Math.cos(an) * 0.45, my + 0.9 + Math.sin(an) * 0.45); } a.ink(blade, 1.0);
    const duct = inkPoly([[mx - 1.2, my + 0.7], [XB + STONE + 0.1, 1.2], [XB + STONE + 0.1, 1.55], [mx - 1.2, my + 1.05]], { amp: 0.004, step: 0.2, seed: 163 });
    a.wash(duct, "#b4b9ba", 1, 0); a.ink(duct, 0.8);
  }
  function drawCrane(a) {
    const topY = CAP_Y + 6.2;
    const legs = new Path2D();
    legs.moveTo(C - 4.6, YS + 0.9); legs.lineTo(C, topY); legs.lineTo(C + 4.9, YS + 2.2);
    legs.moveTo(C - 4.6, YS + 0.9); legs.lineTo(C - 4.9, -0.3 + 0); legs.moveTo(C + 4.9, YS + 2.2); legs.lineTo(C + 5.3, slope(C + 5.3));
    legs.moveTo(C - 3.2, YS + 2.9); legs.lineTo(C + 3.5, YS + 3.9);
    a.ink(legs, 3.2, "#8b6a45", 1); a.ink(legs, 0.8, INK, 0.85);
    // 도르래
    const pul = new Path2D(); pul.arc(C, topY - 0.25, 0.28, 0, 7); a.wash(pul, "#a07a4e", 1, 0); a.ink(pul, 0.9);
    // 줄
    const rope = new Path2D(); rope.moveTo(C, capP.y + 0.62); rope.lineTo(C, topY - 0.25); rope.lineTo(C + 0.28, topY - 0.25); rope.lineTo(10.0, slope(10.0) + 1.1);
    rope.moveTo(C - 0.8, capP.y + 0.62); rope.lineTo(C, capP.y + 1.3); rope.lineTo(C + 0.8, capP.y + 0.62);
    a.ink(rope, 1.0, "#5b4630", 0.95);
    // 비계 발판
    const plank = inkPoly(rect(C - 2.6, YS + R + STONE - 0.05, 1.6, 0.1), { amp: 0.004, step: 0.1, seed: 170 }); a.wash(plank, "#a8865a", 1, 0); a.ink(plank, 0.7);
  }
  function drawScaffold(a) {
    const sc = new Path2D();
    for (let k = -4; k <= 4; k++) { const x = C + k * 1.25; const r = R + STONE + 1.3; if (Math.abs(x - C) > r) continue; const y = YS + Math.sqrt(r * r - (x - C) ** 2); sc.moveTo(x, YS - 1.5); sc.lineTo(x, y + 0.6); }
    for (let y = YS; y < YS + R + STONE + 1.4; y += 1.1) { const r = R + STONE + 1.3, hw = Math.sqrt(Math.max(0, r * r - (y - YS) ** 2)); sc.moveTo(C - hw, y); sc.lineTo(C + hw, y); }
    a.ink(sc, 1.8, "#8b6a45", 0.9); a.ink(sc, 0.5, INK, 0.6);
    // 시멘트 반죽판
    const pan = inkPoly([[-14.9, 0], [-12.9, 0], [-13.1, 0.25], [-14.7, 0.25]], { amp: 0.004, step: 0.1, seed: 171 }); a.wash(pan, "#8d8a83", 1, 0); a.ink(pan, 0.8);
    const sacks = inkPoly(rect(-16.6, 0, 1.0, 0.55), { amp: 0.01, step: 0.1, seed: 172 }); a.wash(sacks, "#e2d8c0", 1, 0); a.ink(sacks, 0.8);
    a.text("시멘트", -16.1, 0.28, { wsize: 0.2, font: "Nanum Pen Script", weight: 400, min: 9, max: 18 });
  }

  // ---------- 4) 사람 ----------
  sheet.layer((a) => {
    for (const p of sheet.people) { if (!p.visible) continue; drawPerson(a, p); }
  });

  // ---------- 5) 공기와 습기 흐름, 햇빛 ----------
  function arrowPath(a, pts, t, col, w = 1.6, alpha = 0.9) {
    const p = toPath(pts);
    ctx.save(); ctx.setLineDash([a.px(10), a.px(8)]); ctx.lineDashOffset = -t * 40;
    a.ink(p, w, col, alpha); ctx.restore();
    const [x1, y1] = pts[pts.length - 1], [x0, y0] = pts[pts.length - 2];
    const an = Math.atan2(y1 - y0, x1 - x0), L = a.px(10);
    const h = new Path2D(); h.moveTo(x1 - Math.cos(an - 0.45) * L, y1 - Math.sin(an - 0.45) * L); h.lineTo(x1, y1); h.lineTo(x1 - Math.cos(an + 0.45) * L, y1 - Math.sin(an + 0.45) * L);
    a.ink(h, w, col, alpha);
  }
  const arc = (r, a0, a1, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const t = (a0 + ((a1 - a0) * i) / n) * D2R; return [C + r * Math.cos(t), YS + r * Math.sin(t)]; });
  sheet.layer((a) => {
    const era = S.era, t = sheet.time;
    // 햇빛 (동지 해돋이)
    if (S.dawn) {
      const sx = -33, sy = 1.75, [fx, fy] = B.forehead;
      const blocked = era === "today" ? -11.9 : null;
      const ex = blocked ?? fx, ey = blocked ? sy + (fy - sy) * ((blocked - sx) / (fx - sx)) : fy;
      ctx.save(); ctx.globalCompositeOperation = "screen";
      const g = ctx.createLinearGradient(sx, sy, ex, ey); g.addColorStop(0, "rgba(255,200,120,.05)"); g.addColorStop(1, "rgba(255,206,130,.75)");
      ctx.strokeStyle = g; ctx.lineWidth = a.px(10); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.lineWidth = a.px(3); ctx.strokeStyle = "rgba(255,236,190,.9)"; ctx.beginPath(); ctx.moveTo(sx + (ex - sx) * 0.5, sy + (ey - sy) * 0.5); ctx.lineTo(ex, ey); ctx.stroke();
      if (!blocked) { const gg = ctx.createRadialGradient(fx, fy, 0, fx, fy, 0.7); gg.addColorStop(0, "rgba(255,240,200,.95)"); gg.addColorStop(1, "rgba(255,240,200,0)"); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(fx, fy, 0.7, 0, 7); ctx.fill(); }
      ctx.restore();
    }
    if (!S.flow) return;
    if (era === "silla") {
      arrowPath(a, arc(R + STONE + 0.45, 12, 80), t, "#2f6b7a");
      arrowPath(a, arc(R + STONE + 0.45, 168, 100), t, "#2f6b7a");
      arrowPath(a, [[C + 0.2, YS + R + STONE + 1.0], [C + 0.4, 11.6], [C + 1.2, 12.6]], t, "#2f6b7a", 1.3, 0.7);
      arrowPath(a, [[PAS0 - 2.5, 1.6], [XF + 0.4, 1.8], [C - 1.0, 2.6]], t, "#b5452f", 1.4, 0.75);
      arrowPath(a, [[C + 2.6, 0.35], [C + 0.5, -0.45], [-6, -0.7]], t, "#2f6b7a", 1.4, 0.8);
    } else if (era === "repair") {
      const loop = Array.from({ length: 25 }, (_, i) => { const an = (i / 24) * Math.PI * 1.7 + t * 0.2; return [C - 0.4 + Math.cos(an) * 1.7, 5.6 + Math.sin(an) * 1.0]; });
      arrowPath(a, loop, t, "#2f4a6b", 1.4, 0.8);
      const X = new Path2D(); for (const deg of [30, 90, 150]) { const tt = deg * D2R, r = R + STONE + 0.5, x = C + r * Math.cos(tt), y = YS + r * Math.sin(tt), s = 0.3; X.moveTo(x - s, y - s); X.lineTo(x + s, y + s); X.moveTo(x - s, y + s); X.lineTo(x + s, y - s); }
      a.ink(X, 2.2, "#b5452f", 0.9);
      arrowPath(a, [[C + 3, 12.5], [C + 2.6, 10.6], [C + 2.2, YS + R + STONE + 0.95]], t, "#2f6b7a", 1.4, 0.8);
    } else if (era === "today") {
      arrowPath(a, [[XB + STONE + 0.1, 1.38], [XB - 0.3, 1.5], [C + 0.8, 2.2], [C - 0.6, 3.6]], t, "#4f7a68", 1.5, 0.85);
      arrowPath(a, [[C - 1.4, 5.6], [C + 1.2, 6.4], [XB - 0.6, 5.0]], t, "#4f7a68", 1.2, 0.6);
    }
  });

  // ---------- 6) 이름표와 치수 ----------
  const labelsOn = () => !root.querySelector(".pins").classList.contains("off");
  function leader(a, x, y, tx, ty, txt, col = INK, size = 21) {
    const p = new Path2D(); p.moveTo(x, y); p.lineTo(tx, ty); a.ink(p, 0.7, col, 0.75); a.dots([[x, y]], 2, col, 0.9);
    a.text(txt, tx + (tx > x ? a.px(5) : -a.px(5)), ty, { size, font: "Nanum Pen Script", weight: 400, align: tx > x ? "left" : "right", col });
  }
  function dimH(a, x0, x1, y, label) {
    const p = new Path2D(), t = a.px(5); p.moveTo(x0, y); p.lineTo(x1, y);
    p.moveTo(x0 + t, y + t); p.lineTo(x0, y); p.lineTo(x0 + t, y - t); p.moveTo(x1 - t, y + t); p.lineTo(x1, y); p.lineTo(x1 - t, y - t);
    a.ink(p, 0.8, "#7a3424", 0.9); a.text(label, (x0 + x1) / 2, y + a.px(9), { size: 12.5, col: "#7a3424" });
  }
  function dimV(a, x, y0, y1, label) {
    const p = new Path2D(), t = a.px(5); p.moveTo(x, y0); p.lineTo(x, y1);
    p.moveTo(x - t, y0 + t); p.lineTo(x, y0); p.lineTo(x + t, y0 + t); p.moveTo(x - t, y1 - t); p.lineTo(x, y1); p.lineTo(x + t, y1 - t);
    a.ink(p, 0.8, "#7a3424", 0.9); a.text(label, x + a.px(8), (y0 + y1) / 2, { size: 12.5, col: "#7a3424", rot: -Math.PI / 2, base: "top" });
  }
  sheet.layer((a) => {
    const era = S.era, s = api.cam.s;
    if (S.sight) {
      const eye = [-7.6, 1.55], tgt = [HALO.x, HALO.y];
      const p = new Path2D(); p.moveTo(eye[0], eye[1]); p.lineTo(tgt[0], tgt[1]);
      ctx.setLineDash([a.px(6), a.px(5)]); a.ink(p, 1.1, "#b5452f", 0.9); ctx.setLineDash([]);
      a.text("예배자의 눈 → 본존불 머리 → 광배가 한 줄에", -7.4, 2.3, { size: 20, font: "Nanum Pen Script", weight: 400, col: "#b5452f", align: "left" });
      const c0 = new Path2D(); c0.moveTo(C, -0.1); c0.lineTo(C, 0.5); c0.moveTo(PX, -0.1); c0.lineTo(PX, 0.5); a.ink(c0, 1.2, "#b5452f");
      a.text("주실 중심", C, -0.35, { size: 16, font: "Nanum Pen Script", weight: 400, col: "#b5452f" });
      a.text("대좌 중심 (약 1.2m 뒤)", PX + 0.3, -0.35, { size: 16, font: "Nanum Pen Script", weight: 400, col: "#b5452f", align: "left" });
    }
    if (!labelsOn()) return;
    if (s > 30) {
      dimH(a, XF, XB, 0.2, "주실 최대 지름 6.8m");
      if (s > 60) { dimV(a, PX + 1.0, PED_H, PED_H + BUD_H, "본존불 3.26m"); dimV(a, PX + PED_R + 0.05, 0, PED_H, "대좌 약 1.6m"); }
    }
    if (s > 30) {
      const c = era === "today" ? "#f1e6cc" : INK;
      leader(a, C, CAP_Y + 0.35, -4.2, 12.2, "천개석 (세 조각으로 갈라짐)");
      leader(a, C + (R + STONE + 0.5) * Math.cos(57 * D2R), YS + (R + STONE + 0.5) * Math.sin(57 * D2R), 7.4, 11.4, "주먹돌 (돔 밖으로 길게 박힌 돌)");
      if (era === "silla") { leader(a, C - (R + STONE + 0.5) * Math.cos(30 * D2R), YS + (R + STONE + 0.5) * Math.sin(30 * D2R), -9.5, 9.6, "자갈·잡석 층 (숨 쉬는 틈, 주장)"); leader(a, -8, -0.85, -12, -2.2, "바닥 아래 샘물 (전해지는 해석)", "#2f5a66"); leader(a, HALL0 + 1.2, 5.2, -13.5, 7.2, "전실 지붕이 있었을까? (논쟁 중)", "#2f4a6b"); }
      if (era === "repair") { leader(a, C - (R + STONE + 0.5) * Math.cos(35 * D2R), YS + (R + STONE + 0.5) * Math.sin(35 * D2R), -9.8, 9.8, "콘크리트 약 1m (1913~1915)"); leader(a, C - 0.8, 6.3, -9.5, 7.6, "숨이 막혀 맺힌 물방울과 이끼", "#2f4a6b"); }
      if (era === "today") { leader(a, C - (R + STONE + 2.2) * Math.cos(35 * D2R), YS + (R + STONE + 2.2) * Math.sin(35 * D2R), -10.4, 11.4, "두 번째 콘크리트 돔 (1960년대)"); leader(a, C - (R + STONE + 1.45) * Math.cos(55 * D2R), YS + (R + STONE + 1.45) * Math.sin(55 * D2R), -9.2, 13.0, "두 돔 사이 약 1m의 빈 공간"); leader(a, PAS0, 2.4, -3.6, -1.9, "유리벽", "#2f4a6b"); leader(a, 9.2, slope(9.2) - 1.0, 14.5, 1.6, "공기 조절 장치 (1966년부터)"); }
      if (era === "build") { leader(a, C - 2.8, YS + 1.6, -9.5, 9.0, "나무 받침틀 (홍예틀, 추정)"); leader(a, C + 0.3, capP.y + 0.9, 6.5, 16.5, "천개석을 내리는 도르래 (상상 장면)"); }
      leader(a, HALO.x, HALO.y + 0.6, 8.6, 7.6, "광배 (지름 약 2.24m)");
    }
  });

  // ---------- 핀 ----------
  const pin = (n, x, y, title, text, fig, opt = {}) => sheet.pin({ n, x, y, title, text, fig, zoom: opt.zoom, when: opt.when });
  pin(1, -7.6, 2.6, "전실", "네모난 앞방으로 예배를 올리던 곳이에요. 양쪽 벽에 팔부중이 4구씩 마주 서 있어요. 처음부터 지붕이 있었는지는 알 수 없어서, 지붕 없이 열린 공간이었다고 보는 의견도 있어요.", "논쟁 중: 전실 지붕", { zoom: 6 });
  pin(2, -3.8, 2.0, "비도 (통로)", "전실과 주실을 잇는 좁은 통로예요. 입구 좌우에 금강역사 2구, 통로 양옆에 사천왕 4구가 서 있어요. 주실 입구에는 팔각기둥 2개가 서 있는데, 그 위를 가로지르는 아치돌은 1910년대 첫 수리 때 얹은 것이에요.", "", { zoom: 5 });
  pin(3, PX - 0.9, PED_H + 1.6, "본존불", "높이 3.26m의 좌상으로, 오른손 끝으로 땅을 가리키는 항마촉지인을 하고 있어요. 대좌와 함께 처음 놓인 자리에서 한 번도 움직이지 않은 유일한 조각이에요. 석가모니불이라는 견해가 많지만 아미타불, 비로자나불이라는 주장도 있어요.", "높이 3.26m", { zoom: 5.5 });
  pin(4, PX + 0.4, 0.85, "연꽃 대좌", "높이 약 1.6m, 지름 약 3.7m예요. 주실 한가운데가 아니라 대좌 지름의 1/3쯤 뒤로 물려 놓았어요. 앞에서 올려다보면 불상이 가운데 앉은 것처럼 보이도록 계산한 배치예요.", "중심에서 약 1.2m 뒤", { zoom: 4.5 });
  pin(5, C - 1.6, 1.7, "판석 15매", "벽은 높이 약 2.42m의 화강암 판석 15매를 둘러 세운 것이에요. 보살, 천신, 석가모니의 제자들을 새겼고, 본존불 바로 뒤에는 십일면관음보살이 있어요. 본존불을 뺀 조각은 모두 앞면만 새긴 부조예요.", "주실 조각 24구, 모두 38구", { zoom: 5 });
  pin(6, C + 1.7, YS - 0.7, "감실 10개", "돔이 시작되는 자리 바로 아래에 작은 감실 10개가 둘려 있어요. 원래 모두 조각이 있었을 것으로 보이지만 지금은 8구만 남아 있어요.", "10개 중 8구", { zoom: 4 });
  pin(7, C - 1.2, CAP_Y - 0.5, "천개석", "돔 꼭대기를 덮는 연꽃무늬 돌로, 무게가 약 20톤에 이른다고 알려져 있어요. 『삼국유사』에는 돌이 세 조각으로 갈라지자 김대성이 잠든 사이 천신이 내려와 완성해 놓았다는 이야기가 있어요. 실제로 천개석은 세 부분으로 갈라져 있어요.", "약 20톤 · 세 조각", { zoom: 4 });
  pin(8, C + (R + STONE + 0.55) * Math.cos(41 * D2R), YS + (R + STONE + 0.55) * Math.sin(41 * D2R), "주먹돌", "돔 사이사이에 길쭉한 돌을 박아 끝은 안쪽으로, 꼬리는 바깥 흙 속으로 길게 뻗게 했어요. 지렛대처럼 윗돌의 힘을 받아 주어, 아랫돌이 먼저 무너지지 않는 한 돌이 따로 떨어지지 않는 구조예요. 30개 안팎으로 알려져 있어요.", "", { zoom: 4 });
  pin(9, C, YS + R + 0.3, "돔 천장", "360여 개의 넓적한 돌을 쌓아 둥근 천장을 만들었어요. 땅을 파낸 굴이 아니라 돌을 쌓아 만든 뒤 흙을 덮은 인공 석굴이라 세계에서도 드문 방식이에요. 주실 지름은 재는 곳에 따라 6.58~6.8m로 조금씩 달라요.", "돌 360여 개", { zoom: 9 });
  pin(10, -9.0, -0.9, "샘물", "석굴 아래로 샘물이 흘러 바닥을 차게 하고, 습기가 조각 대신 바닥에 맺히게 했다는 해석이 있어요. 일제강점기 수리 때 이 물길이 사라졌다고 지적돼요. 1960년대에는 지하수 배수 시설을 만들었어요.", "전해지는 해석", { zoom: 6 });
  pin(11, C + 5.6, 8.6, "덮은 층", "신라 때는 돔 위에 자갈과 흙을 덮어 공기가 드나들었다고 보는 주장이 있어요. 1913~1915년 보수 때 이 자리에 약 1m 두께 콘크리트를 씌웠고, 1960년대에는 그 위로 약 1m 띄워 콘크리트 돔을 하나 더 씌웠어요.", "8세기 → 1915 → 1964", { zoom: 9 });

  // ---------- 장면 바꾸기 ----------
  function note(title, text) { sheet.showNote({ no: "장면", title, text }); }
  function setEra(e, msg) { S.era = e; applyEra(); sheet.setDrawing(`세로 단면도 · ${ERA_NAME[e]}`); if (msg) note(ERA_NAME[e], msg); }
  sheet.setActions([
    { label: "8세기: 짓는 중", sub: "나무 받침틀과 천개석 (상상 장면)", run: () => setEra("build", "본존불을 먼저 앉히고 둘레에 돌을 쌓아 올린 뒤 마지막으로 천개석을 얹었다고 보는 견해가 많아요. 도르래와 받침틀은 상상해서 그린 것이에요.") },
    { label: "8세기: 완성 (상상 복원)", sub: "자갈층, 샘물, 열린 전실", run: () => setEra("silla", "돌 돔 위에 자갈과 흙을 덮고, 바닥 아래로 샘물이 흘렀다고 보는 해석을 그렸어요. 공기 흐름은 학자들의 주장을 단순하게 보여 줘요.") },
    { label: "1913~1915: 콘크리트 보수", sub: "숨구멍이 막히고 물방울이 맺혀요", run: () => setEra("repair", "석굴을 완전히 해체했다가 다시 쌓으며 돔과 벽 뒤를 콘크리트로 덮었어요. 1917년부터 물이 새고 습기가 차서 1920~1923년 다시 방수 공사를 했고, 1927년에는 이끼를 없애려 증기로 씻기까지 했어요.") },
    { label: "1964년 이후: 오늘날", sub: "이중 돔, 목조 전실, 유리벽", run: () => setEra("today", "1961~1964년 공사로 첫 콘크리트 위에 약 1m 띄워 두 번째 돔을 씌우고, 전실 앞에 기와 목조 건물을 지었어요. 그래도 습기가 잡히지 않아 1966년부터 기계로 공기를 조절해요. 지금은 유리벽 밖에서만 볼 수 있어요.") },
    { label: "동짓날 해돋이", sub: "본존불이 바라보는 방향 (전해지는 해석)", run: () => { S.dawn = !S.dawn; S.dawnT = sheet.time; if (S.dawn) { sheet.flyTo({ x: -14, y: 3.4, h: 15 }, 1300); note("동짓날 해돋이", S.era === "today" ? "본존불은 동지 무렵 해가 뜨는 방향을 바라본다고 알려져 있어요. 하지만 오늘날은 목조 전실이 막고 있어 햇빛이 직접 들어오지 않아요." : "본존불은 동해, 그중에서도 동지 무렵 해가 뜨는 방향(동남쪽으로 약 30°)을 바라본다는 주장이 있어요. 그림은 그 해석을 따라 햇빛이 백호에 닿는 모습을 그렸어요."); } } },
    { label: "예배자의 눈으로 보기", sub: "대좌를 뒤로 물린 까닭", run: () => { S.sight = !S.sight; sheet.flyTo({ x: -1.4, y: 3.2, h: 9 }, 1100); } },
    { label: "공기 흐름 켜기 / 끄기", sub: "시대마다 다른 습기 이야기", run: () => { S.flow = !S.flow; } },
  ]);

  // ---------- 둘러보기 ----------
  sheet.setTour([
    { title: "돌로 쌓은 인공 동굴", text: "석굴암은 바위를 파낸 굴이 아니라, 화강암을 다듬어 쌓은 뒤 흙을 덮어 만든 인공 석굴이에요. 토함산 중턱에서 동해를 바라봐요. 그림은 입구에서 본존불까지 한가운데를 세로로 자른 모습이에요.", view: { x: -1.6, y: 4.6, h: 13.5 }, enter: () => { setEra("silla"); S.dawn = false; S.sight = false; } },
    { title: "전실과 비도", text: "네모난 전실 벽에는 팔부중 8구, 통로 입구에는 금강역사 2구, 통로에는 사천왕 4구가 서서 안쪽을 지켜요. 네모(땅)에서 둥근 방(하늘)으로 들어가는 구성이에요.", view: { x: -5.6, y: 2.2, h: 6.5 } },
    { title: "본존불과 대좌", text: "높이 3.26m의 본존불이 높이 1.6m의 연꽃 대좌 위에 앉아 있어요. 대좌는 방 한가운데가 아니라 조금 뒤로 물려 놓았어요. 앞에서 올려다볼 때 가운데 앉은 것처럼 보이게 하려는 계산이에요.", view: { x: 1.8, y: 2.8, h: 6.4 }, enter: () => { S.sight = true; } },
    { title: "둘레의 조각들", text: "높이 2.42m 판석 15매에 보살과 제자들을 새겼고, 위쪽 감실 10개에는 작은 조각을 모셨어요. 주실의 조각은 모두 24구, 석굴 전체로는 38구예요.", view: { x: 1, y: 3.2, h: 6.5 }, enter: () => { S.sight = false; } },
    { title: "360여 개의 돌로 만든 돔", text: "넓적한 돌을 둥글게 쌓고, 사이사이에 주먹돌을 박아 바깥으로 길게 뻗게 했어요. 꼭대기 천개석은 약 20톤이고 세 조각으로 갈라져 있어요.", view: { x: 1, y: 8.2, h: 7.5 } },
    { title: "어떻게 지었을까", text: "본존불을 먼저 앉히고, 받침틀 위로 돌을 쌓아 올린 뒤 천개석을 얹었을 거예요. 그림의 도르래와 받침틀은 상상한 장면이에요.", view: { x: 2, y: 8, h: 16 }, enter: () => setEra("build") },
    { title: "숨 쉬던 석굴 (주장)", text: "돔 위 자갈층으로 공기가 드나들고, 바닥 아래 샘물이 바닥을 차게 해서 습기가 조각 대신 바닥에 맺혔다는 해석이 있어요. 확실한 증거로 확인된 것은 아니에요.", view: { x: -1, y: 3.6, h: 13 }, enter: () => { setEra("silla"); S.flow = true; } },
    { title: "1913~1915년, 콘크리트", text: "해체 뒤 다시 쌓으면서 돔과 벽 뒤를 약 1m 콘크리트로 덮었어요. 그 뒤 물이 새고 습기가 차 이끼와 곰팡이가 피었어요.", view: { x: 0.5, y: 5.6, h: 13 }, enter: () => setEra("repair") },
    { title: "오늘날의 석굴암", text: "1960년대에 두 번째 콘크리트 돔과 목조 전실을 더했고, 1966년부터 기계로 습도와 온도를 조절해요. 관람객은 유리벽 밖에서 봐요.", view: { x: -2, y: 5.4, h: 14 }, enter: () => setEra("today") },
    { title: "동짓날 아침", text: "본존불은 동지 무렵 해 뜨는 방향을 바라본다는 주장이 있어요. 신라 때의 열린 전실이라면 첫 햇살이 이마의 백호에 닿았을까요?", view: { x: -14, y: 3.4, h: 15 }, enter: () => { setEra("silla"); S.dawn = true; S.dawnT = sheet.time; } },
  ]);

  // ---------- 시대 표시 ----------
  const pill = document.createElement("div"); pill.className = "ov clockpill"; root.appendChild(pill);
  let lastPill = "";
  sheet.onTick((dt) => {
    for (const p of sheet.people) if (p.visible) p.step(dt);
    if (S.era === "build") capP.y = CAP_Y + 1.1 + Math.cos(sheet.time * 0.25) * 1.1;
    const txt = ERA_NAME[S.era] + (S.dawn ? " · 동짓날 해돋이" : "");
    if (txt !== lastPill) { pill.textContent = txt; lastPill = txt; }
  });

  const fontsReady = Promise.race([
    Promise.all(["21px 'Nanum Pen Script'", "700 13px 'Gowun Batang'", "800 16px 'Nanum Myeongjo'"].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  fontsReady.then(() => sheet.start());
  window.__seok = { S, sheet, setEra };
})();
