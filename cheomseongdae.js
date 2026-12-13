// 첨성대: 먹선과 담채로 그린 반단면도
// 좌표: 미터. x<0 남쪽, x>0 북쪽 (창이 난 방향을 따라 자른 단면, 동쪽에서 바라봄). y=0 지면.
(function () {
  const { createSheet, drawPerson, scriptedPerson, rng, noise1, wobble, toPath, rect, inkPoly, inkLine, INK } = Sog;
  const D2R = Math.PI / 180;
  const LAT = 35.83;

  // ---------- 치수 (한국민족문화대백과 기준) ----------
  const B1 = 0.395, BASE = 0.79;           // 기단 2단, 각 39.5cm
  const B1W = 5.36 / 2, B2W = 5.18 / 2;   // 기단 한 변 5.36m, 5.18m
  const CH = 8.08 / 27, NC = 27;          // 27단, 8.08m
  const yC = (c) => BASE + c * CH;
  const R = (c) => 2.55 - 0.0619 * c + 0.000796 * c * c; // 둘레 16m / 11.7m / 9.2m 에 맞춘 곡선
  const TK = (c) => 0.42 - 0.0033 * c;    // 벽 두께 (추정, 그림용)
  const Y_FILL = yC(12), Y_W0 = yC(12), Y_W1 = yC(15);
  const Y_TOP = yC(27);
  const CR = [[Y_TOP, Y_TOP + 0.26], [Y_TOP + 0.26, Y_TOP + 0.52]];
  const CW = 1.55; // 정자석 반 폭
  const TILT = Math.atan(0.2258 / 8.77); // 2021년 측정 북쪽 22.58cm

  const root = document.getElementById("sheet");
  const sheet = createSheet(root, {
    world: { x0: -46, x1: 46, y0: -5.5, y1: 31 },
    home: { x: -0.6, y: 4.9, h: 13.5 },
    minH: 1.1,
    title: "첨성대 잘라 보기",
    subject: "경주 첨성대 · 국보",
    drawing: "반단면도 · 창 방향(남에서 동으로 16°)",
    backHref: "index.html",
  });
  const { api } = sheet;
  const ctx = api.ctx;

  // ---------- 상태 ----------
  const S = {
    era: "silla",      // silla | today
    season: "spring",  // winter | spring | summer | autumn
    hourBase: 9.0,     // 시작 시각
    cutX: 0.15,        // 이 선 왼쪽은 단면, 오른쪽은 겉모습
    trails: false,
    quake: -1,         // 지진 시작 시간
    sunStudy: false,
  };
  const DEC = { winter: -23.44, spring: 0, summer: 23.44, autumn: 0 };
  const SUNRA = { winter: 18, spring: 0, summer: 6, autumn: 12 };
  const SEASON_NAME = { winter: "동지", spring: "춘분", summer: "하지", autumn: "추분" };
  const hour = () => (((S.hourBase + sheet.time / 6) % 24) + 24) % 24;
  const setHour = (h) => { S.hourBase = h - sheet.time / 6; };

  function sun() {
    const h = hour(), H = (h - 12) * 15 * D2R, d = DEC[S.season] * D2R, f = LAT * D2R;
    const alt = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H));
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(d) * Math.cos(f)); // 남=0, 서=+
    const rel = az + 16 * D2R; // 창 축(남동 16°) 기준
    const th = Math.atan2(Math.sin(alt), Math.cos(alt) * Math.cos(rel)); // 단면에 투영한 고도
    return { alt, az, rel, th };
  }
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const nightness = () => 1 - smooth(-8 * D2R, 5 * D2R, sun().alt);
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = (h) => h[0] === "#" ? [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] : h.match(/[\d.]+/g).slice(0, 3).map(Number);
  const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], t))).join(",")})`; };

  // ---------- 미리 만들어 둘 형태 ----------
  const R0 = rng(31);
  // 돌 (겉모습): 각 단마다 둘레를 나눈 돌
  const courses = [];
  for (let c = 0; c < NC; c++) {
    const yb = yC(c), yt = yC(c + 1), rb = R(c), rt = R(c + 1);
    const n = Math.max(11, Math.round(13.4 * Math.sqrt(R(c + 0.5) / R(13.5))));
    const off = (c % 2) * (Math.PI / n) + (R0() - 0.5) * 0.18;
    const joints = [];
    for (let k = 0; k <= n * 2; k++) joints.push(off + (k * Math.PI * 2) / n / 2 * 1);
    // 보이는 반원 (θ: 0=북쪽 오른쪽, π=남쪽 왼쪽)
    const stones = [];
    const step = (Math.PI * 2) / n;
    for (let k = -1; k < n; k++) {
      let a0 = off + k * step, a1 = a0 + step;
      const s0 = Math.max(0, a0), s1 = Math.min(Math.PI, a1);
      if (s1 <= s0) continue;
      const pts = [];
      const seg = 6;
      for (let j = 0; j <= seg; j++) { const a = s0 + ((s1 - s0) * j) / seg; pts.push([rt * Math.cos(a), yt - 0.012]); }
      for (let j = seg; j >= 0; j--) { const a = s0 + ((s1 - s0) * j) / seg; pts.push([rb * Math.cos(a), yb + 0.006]); }
      const mid = (s0 + s1) / 2;
      const win = c >= 12 && c < 15 && s1 > 165.7 * D2R; // 창이 걸치는 돌
      stones.push({
        path: toPath(wobble(pts, { closed: true, amp: 0.006, step: 0.12, seed: c * 31 + k }), true),
        mid, tone: R0(), win,
        specks: Array.from({ length: 4 }, () => { const a = s0 + (s1 - s0) * R0(); const yy = yb + CH * (0.15 + 0.7 * R0()); return [R(c + (yy - yb) / CH) * Math.cos(a), yy]; }),
        stain: R0() < 0.12,
      });
    }
    courses.push({ c, yb, yt, rb, rt, stones, n, off });
  }
  // 창(겉모습 쪽, 왼쪽 가장자리에 살짝 보임)
  const winElev = (() => {
    const pts = [];
    const a0 = 165.7 * D2R, a1 = Math.PI;
    for (let j = 0; j <= 8; j++) { const a = a0 + ((a1 - a0) * j) / 8; pts.push([R(15) * Math.cos(a), Y_W1]); }
    for (let j = 8; j >= 0; j--) { const a = a0 + ((a1 - a0) * j) / 8; pts.push([R(12) * Math.cos(a), Y_W0]); }
    return toPath(wobble(pts, { closed: true, amp: 0.006, step: 0.1, seed: 5 }), true);
  })();
  // 실루엣
  const silPts = [];
  for (let c = 0; c <= NC; c++) silPts.push([R(c), yC(c)]);
  const outline = [...silPts.map(([r, y]) => [-r, y]).reverse(), ...silPts.map(([r, y]) => [r, y])];
  const silhouette = toPath(wobble([[-R(0), BASE], ...silPts.map(([r, y]) => [-r, y]), [-R(NC), Y_TOP], [R(NC), Y_TOP], ...silPts.map(([r, y]) => [r, y]).reverse()], { closed: true, amp: 0.007, step: 0.12, seed: 2 }), true);
  const silInk1 = toPath(wobble(silPts.map(([r, y]) => [-r, y]), { amp: 0.01, step: 0.1, seed: 3 }));
  const silInk2 = toPath(wobble(silPts.map(([r, y]) => [r, y]), { amp: 0.01, step: 0.1, seed: 4 }));
  const silInk1b = toPath(wobble(silPts.map(([r, y]) => [-r - 0.01, y]), { amp: 0.016, step: 0.14, seed: 13 }));
  const silInk2b = toPath(wobble(silPts.map(([r, y]) => [r + 0.01, y]), { amp: 0.016, step: 0.14, seed: 14 }));

  // 단면: 벽 조각 (단마다 속면이 들쭉날쭉)
  const cutWall = { L: [], R: [] };
  const tails = [];
  for (let c = 0; c < NC; c++) {
    const yb = yC(c), yt = yC(c + 1);
    const tl = 0.04 + R0() * 0.12, tr = 0.04 + R0() * 0.12;
    tails.push([tl, tr]);
    const isWin = c >= 12 && c < 15;
    if (!isWin) {
      const ri0 = R(c) - TK(c) - tl, ri1 = R(c + 1) - TK(c) - tl;
      cutWall.L.push({ c, path: inkPoly([[-R(c), yb], [-R(c + 1), yt], [-ri1, yt], [-ri0, yb]], { amp: 0.005, step: 0.08, seed: 100 + c }) });
    }
    const ri0 = R(c) - TK(c) - tr, ri1 = R(c + 1) - TK(c) - tr;
    cutWall.R.push({ c, path: inkPoly([[R(c), yb], [R(c + 1), yt], [ri1, yt], [ri0, yb]], { amp: 0.005, step: 0.08, seed: 200 + c }) });
  }
  // 창 아래 평판석, 창 위 이맛돌
  const sill = inkPoly([[-R(12) + 0.02, Y_W0 - 0.2], [-R(12) + 1.2, Y_W0 - 0.2], [-R(12) + 1.2, Y_W0], [-R(12), Y_W0]], { amp: 0.005, step: 0.08, seed: 301 });
  const lintel = inkPoly([[-R(15), Y_W1], [-R(15) + 0.62, Y_W1], [-R(16) + 0.62, Y_W1 + CH], [-R(16), Y_W1 + CH]], { amp: 0.005, step: 0.08, seed: 302 });
  // 내부 (안쪽 먼 벽 영역)
  const innerPts = [];
  for (let c = 0; c <= NC; c++) innerPts.push([R(c) - TK(Math.min(c, 26)), yC(c)]);
  const innerArea = toPath([...innerPts.map(([r, y]) => [-r, y]), ...innerPts.map(([r, y]) => [r, y]).reverse()], true);
  // 흙 채움
  const fillPath = inkPoly([[-(R(0) - TK(0)), BASE], [R(0) - TK(0), BASE], [R(12) - TK(12), Y_FILL], [-(R(12) - TK(12)), Y_FILL]], { amp: 0.01, step: 0.12, seed: 401 });
  const fillStones = Array.from({ length: 70 }, () => {
    const y = BASE + 0.15 + R0() * (Y_FILL - BASE - 0.3), r = R((y - BASE) / CH) - TK(0) - 0.2;
    const x = (R0() * 2 - 1) * r, s = 0.07 + R0() * 0.13;
    const pts = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; const k = s * (0.7 + R0() * 0.5); return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.7]; });
    return toPath(pts, true);
  });
  const fillDots = Array.from({ length: 900 }, () => { const y = BASE + R0() * (Y_FILL - BASE); const r = R((y - BASE) / CH) - TK(0) - 0.12; return [(R0() * 2 - 1) * r, y]; });

  // 정자석 (19-20단, 25-26단): 먼 쪽 긴 돌 + 잘린 단면
  function beamSet(cLow) {
    const yb = yC(cLow), ym = yC(cLow + 1), yt = yC(cLow + 2);
    const ri = R(cLow) - TK(cLow) + 0.15;
    return {
      far: inkPoly([[-ri, yb], [ri, yb], [ri, ym], [-ri, ym]], { amp: 0.005, step: 0.1, seed: cLow * 7 }),
      cuts: [-0.48, 0.48].map((x, i) => inkPoly(rect(x - 0.16, ym, 0.32, yt - ym), { amp: 0.004, step: 0.06, seed: cLow * 11 + i })),
      y: [yb, ym, yt], ri,
    };
  }
  const beams = [beamSet(18), beamSet(24)];
  // 꼭대기 정자석
  const crown = CR.map(([y0, y1], i) => ({
    front: inkPoly(rect(-CW, y0, CW * 2, y1 - y0), { amp: 0.006, step: 0.1, seed: 500 + i }),
    ends: [-1, 1].map((sx) => inkPoly(rect(sx < 0 ? -CW : CW - 0.32, y0, 0.32, y1 - y0), { amp: 0.004, step: 0.06, seed: 520 + i * 3 + sx })),
    y0, y1,
  }));
  // 기단
  const base = [
    { y0: 0, y1: B1, w: B1W, n: 4 },
    { y0: B1, y1: BASE, w: B2W, n: 3 },
  ].map((b, i) => ({
    ...b,
    path: inkPoly(rect(-b.w, b.y0, b.w * 2, b.y1 - b.y0), { amp: 0.006, step: 0.12, seed: 600 + i }),
    joints: Array.from({ length: b.n - 1 }, (_, k) => -b.w + ((k + 1) * 2 * b.w) / b.n + (R0() - 0.5) * 0.4),
  }));
  // 땅 속 기초
  const footing = Array.from({ length: 90 }, () => {
    const x = (R0() * 2 - 1) * 3.0, y = -0.08 - R0() * 1.35, s = 0.08 + R0() * 0.14;
    return toPath(Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + R0(); const k = s * (0.6 + R0() * 0.5); return [x + Math.cos(a) * k * 1.2, y + Math.sin(a) * k * 0.6]; }), true);
  });
  const soilDots = Array.from({ length: 1600 }, () => [(R0() * 2 - 1) * 46, -R0() * 5.4]);

  // 사다리
  function ladder(x0, y0, x1, y1, w = 0.42, seed = 1) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    const rails = [-1, 1].map((s) => inkLine([[x0 + nx * w / 2 * s, y0 + ny * w / 2 * s], [x1 + nx * w / 2 * s, y1 + ny * w / 2 * s]], { amp: 0.006, step: 0.15, seed: seed + s }));
    const rungs = new Path2D();
    const n = Math.floor(L / 0.32);
    for (let i = 1; i <= n; i++) { const t = i / (n + 0.6); const cx = x0 + dx * t, cy = y0 + dy * t; rungs.moveTo(cx - nx * w / 2, cy - ny * w / 2); rungs.lineTo(cx + nx * w / 2, cy + ny * w / 2); }
    return { rails, rungs };
  }
  const LAD = {
    out: ladder(-3.55, 0, -1.98, Y_W0 + 0.35, 0.44, 11),
    in1: ladder(0.05, Y_FILL, 0.22, beams[0].y[1] + 0.02, 0.4, 21),
    in2: ladder(-0.42, beams[0].y[1], -0.3, Y_TOP + 0.02, 0.4, 31),
  };

  // ---------- 배경: 산, 고분, 나무 ----------
  const ridges = [
    { base: 0, amp: 7.5, f: 0.045, seed: 1, col: "#b7bfbd", a: 0.55, lift: 3.2 },
    { base: 0, amp: 5.5, f: 0.07, seed: 2, col: "#a7b1ae", a: 0.6, lift: 1.4 },
  ].map((r) => {
    const pts = [[-48, -0.2]];
    for (let x = -48; x <= 48; x += 0.6) pts.push([x, r.lift + Math.max(0, (noise1(x * r.f, r.seed) * 0.6 + noise1(x * r.f * 2.3, r.seed + 4) * 0.3 + 0.55)) * r.amp]);
    pts.push([48, -0.2]);
    return { ...r, path: toPath(pts, true), ridge: toPath(wobble(pts.slice(1, -1), { amp: 0.05, step: 0.6, seed: r.seed })) };
  });
  const mounds = [
    { x: 13.5, w: 7.5, h: 4.6 }, { x: 26, w: 10.5, h: 6.8 }, { x: 39, w: 6.5, h: 3.8 },
    { x: -22, w: 8.5, h: 5.2 },
  ].map((m, i) => {
    const pts = [];
    for (let j = 0; j <= 40; j++) { const t = (j / 40) * 2 - 1; pts.push([m.x + t * m.w, Math.pow(Math.max(0, 1 - t * t), 0.62) * m.h]); }
    const grass = new Path2D();
    const r = rng(70 + i);
    for (let k = 0; k < 120; k++) {
      const t = r() * 2 - 1, y = Math.pow(Math.max(0, 1 - t * t), 0.62) * m.h * (0.25 + r() * 0.75), x = m.x + t * m.w * Math.sqrt(1 - Math.pow(y / m.h, 1 / 0.62) * 0.0);
      const top = Math.pow(Math.max(0, 1 - t * t), 0.62) * m.h;
      if (y > top - 0.05) continue;
      grass.moveTo(x, y); grass.lineTo(x + 0.04, y + 0.16);
    }
    return { ...m, path: toPath(wobble(pts, { closed: true, amp: 0.03, step: 0.3, seed: 80 + i }), true), grass };
  });
  function pine(x, h, seed) {
    const r = rng(seed);
    const lean = (r() - 0.5) * 1.2;
    const trunk = inkLine([[x, 0], [x + lean * 0.2, h * 0.35], [x + lean * 0.55, h * 0.7], [x + lean * 0.7, h * 0.92]], { amp: 0.06, step: 0.4, seed });
    const clusters = Array.from({ length: 5 + Math.floor(r() * 3) }, (_, i) => {
      const t = 0.55 + r() * 0.45, cx = x + lean * 0.7 * t + (r() - 0.5) * h * 0.55, cy = h * t + (r() - 0.3) * h * 0.08;
      const w = h * (0.16 + r() * 0.12), hh = w * 0.38;
      const pts = [];
      for (let j = 0; j <= 18; j++) { const a = Math.PI * (j / 18); pts.push([cx - Math.cos(a) * w, cy + Math.sin(a) * hh * (1 + 0.25 * Math.sin(j * 1.7 + i))]); }
      pts.push([cx + w * 0.8, cy - hh * 0.25], [cx - w * 0.8, cy - hh * 0.25]);
      return toPath(wobble(pts, { closed: true, amp: 0.04, step: 0.15, seed: seed + i }), true);
    });
    const branches = new Path2D();
    clusters.forEach(() => {});
    return { trunk, clusters, x, h, kind: "pine", branches };
  }
  function cherry(x, h, seed) {
    const r = rng(seed);
    const trunk = inkLine([[x, 0], [x + 0.1, h * 0.45]], { amp: 0.05, step: 0.3, seed });
    const br = new Path2D();
    const tips = [];
    for (let i = 0; i < 7; i++) {
      const a = (-0.9 + (i / 6) * 1.8) * 0.9 + (r() - 0.5) * 0.3, L = h * (0.35 + r() * 0.25);
      const sx = x + 0.1, sy = h * 0.45;
      const tx = sx + Math.sin(a) * L, ty = sy + Math.cos(a) * L;
      br.moveTo(sx, sy); br.quadraticCurveTo(sx + Math.sin(a) * L * 0.4, sy + Math.cos(a) * L * 0.7, tx, ty);
      tips.push([tx, ty]);
    }
    const blobs = Array.from({ length: 34 }, () => { const t = tips[Math.floor(r() * tips.length)]; return [t[0] + (r() - 0.5) * h * 0.3, t[1] + (r() - 0.45) * h * 0.2, h * (0.05 + r() * 0.06)]; });
    return { trunk, br, blobs, x, h, kind: "cherry" };
  }
  const trees = [pine(8.6, 6.2, 3), pine(19.6, 7.4, 5), pine(33.5, 6.6, 9), pine(-15.5, 6.8, 11), pine(-29.5, 7.6, 13), pine(44, 6, 15),
    cherry(-9.6, 4.6, 21), cherry(-42, 4.2, 23), cherry(11.6, 4.0, 25)];
  // 초가 마을 (신라 시대)
  function house(x, w, seed) {
    const r = rng(seed);
    const wh = 1.7 + r() * 0.3, rh = 1.3 + r() * 0.3;
    const wall = inkPoly(rect(x - w / 2, 0, w, wh), { amp: 0.02, step: 0.3, seed });
    const roofPts = [];
    for (let j = 0; j <= 24; j++) { const t = j / 24; const xx = x - w / 2 - 0.45 + t * (w + 0.9); const yy = wh - 0.1 + Math.pow(Math.sin(Math.PI * t), 0.55) * rh; roofPts.push([xx, yy]); }
    roofPts.push([x + w / 2 + 0.45, wh - 0.25], [x - w / 2 - 0.45, wh - 0.25]);
    const roof = toPath(wobble(roofPts, { closed: true, amp: 0.03, step: 0.25, seed: seed + 1 }), true);
    const ropes = new Path2D();
    for (let k = 1; k < 4; k++) { const t = k / 4; ropes.moveTo(x - w / 2 - 0.3, wh - 0.1 + rh * t * 0.75); ropes.quadraticCurveTo(x, wh - 0.1 + rh * (t * 0.75 + 0.22), x + w / 2 + 0.3, wh - 0.1 + rh * t * 0.75); }
    for (let k = 0; k < 9; k++) { const xx = x - w / 2 - 0.2 + (k / 8) * (w + 0.4); ropes.moveTo(xx, wh - 0.2); ropes.lineTo(xx + (xx - x) * 0.05, wh + Math.pow(Math.sin(Math.PI * (k / 8) * 0.9 + 0.15), 0.55) * rh * 0.95); }
    const posts = new Path2D();
    for (const px of [x - w / 2 + 0.15, x - w / 6, x + w / 6, x + w / 2 - 0.15]) { posts.moveTo(px, 0); posts.lineTo(px, wh - 0.1); }
    const door = inkPoly(rect(x - w / 6 + 0.12, 0, w / 3 - 0.24, wh * 0.72), { amp: 0.01, step: 0.2, seed: seed + 2 });
    const chim = [x + w / 2 + 0.7, 0];
    return { x, w, wh, rh, wall, roof, ropes, posts, door, chim, chimney: inkPoly(rect(chim[0] - 0.18, 0, 0.36, 1.1), { amp: 0.01, step: 0.2, seed: seed + 3 }) };
  }
  const houses = [house(-41.5, 4.2, 61), house(-34.5, 3.6, 63), house(-29.2, 3.0, 65)];
  const clouds = Array.from({ length: 6 }, (_, i) => {
    const r = rng(300 + i);
    const blobs = Array.from({ length: 6 }, (_, k) => [(k - 2.5) * (0.9 + r() * 0.5), r() * 0.6, 0.9 + r() * 0.8]);
    return { x: -40 + i * 16 + r() * 6, y: 18 + r() * 7, blobs, v: 0.12 + r() * 0.1 };
  });
  const tuftsR = rng(91);
  const tufts = Array.from({ length: 260 }, () => { const x = (tuftsR() * 2 - 1) * 46; return Math.abs(x) < 3.2 ? null : [x, tuftsR()]; }).filter(Boolean);

  // ---------- 별 ----------
  const KS = 0.3; // 1도 = 0.3m
  const EYE = [0, 9.7];
  const POLE = [EYE[0] + 18 * Math.cos(LAT * D2R), EYE[1] + 18 * Math.sin(LAT * D2R)];
  const named = [
    // 북두칠성
    [11.06, 61.75, 2.0], [11.03, 56.38, 2.3], [11.9, 53.69, 2.4], [12.26, 57.03, 3.3], [12.9, 55.96, 1.8], [13.4, 54.93, 2.2], [13.79, 49.31, 1.9],
    // 카시오페이아
    [0.675, 56.5, 2.2], [0.153, 59.15, 2.3], [0.945, 60.7, 2.4], [1.43, 60.2, 2.7], [1.9, 63.67, 3.4],
  ];
  const SR = rng(7);
  const stars = [
    ...named.map(([ra, dec, m]) => ({ ra, p: 90 - dec, mag: m })),
    ...Array.from({ length: 260 }, () => ({ ra: SR() * 24, p: Math.acos(1 - SR() * 1.7) / D2R, mag: 2.6 + SR() * 2.6 })),
  ];
  const lst = () => ((SUNRA[S.season] + hour() - 12) * 15 + 360) % 360;

  // ---------- 사람들 ----------
  const OUTFIT = {
    official: { robe: "#d9cfbd", pants: "#cfc4ae", hat: "gat", long: true, trim: "#7a5a3a" },
    scribe: { robe: "#c7d0d4", pants: "#e8e1d3", hat: "gat", long: true },
    runner: { robe: "#c9a978", pants: "#e8e1d3", hat: "band" },
    woman: { robe: "#e7d7c0", pants: "#a65b4b", hat: "bun", long: true },
    kid: { robe: "#e0b45a", pants: "#efe9dc", hat: "topknot" },
  };
  const obs = scriptedPerson({
    name: "일관 (별을 보는 관리)", role: "따라가기", at: [-16, 0], outfit: OUTFIT.official, h: 1.62,
    steps: [
      { to: [-3.7, 0], say: "첨성대로 걸어가는 중이에요." },
      { wait: 1.2, say: "사다리 앞에 섰어요." },
      { to: [-2.05, Y_W0], pose: "climb", speed: 0.55, say: "바깥 사다리로 창까지 올라가요. 창 아래가 땅에서 약 4.4m예요." },
      { to: [-1.25, Y_W0], pose: "kneel", speed: 0.35, say: "높이 95cm쯤 되는 창을 몸을 숙여 통과해요." },
      { to: [-0.05, Y_FILL], say: "안쪽 바닥은 흙으로 채워져 창 높이와 거의 같아요." },
      { to: [0.18, beams[0].y[1]], pose: "climb", speed: 0.5, say: "안쪽 사다리로 19·20단 정자석까지 올라가요. (전해지는 해석)" },
      { wait: 1.2, say: "정자석 위에서 잠깐 숨을 골라요." },
      { to: [-0.32, beams[0].y[1]], say: "다음 사다리로 옮겨 가요." },
      { to: [-0.3, Y_TOP], pose: "climb", speed: 0.5, say: "25·26단을 지나 꼭대기로 올라가요." },
      { to: [0.35, Y_TOP], say: "꼭대기 판석 위에 섰어요." },
      { wait: 9, pose: "lookup", say: "하늘을 살피는 중이에요. 무엇을 보았는지 기록할 거예요." },
      { wait: 3, pose: "point", say: "아래 서기에게 본 것을 불러 줘요." },
      { to: [-0.3, Y_TOP], say: "다시 내려갈 준비를 해요." },
      { to: [-0.32, beams[0].y[1]], pose: "climb", speed: 0.6, say: "사다리를 내려가는 중이에요." },
      { to: [0.18, beams[0].y[1]], say: "아래 사다리로 옮겨 가요." },
      { to: [0.05, Y_FILL], pose: "climb", speed: 0.6, say: "흙 바닥까지 내려왔어요." },
      { to: [-1.25, Y_FILL], say: "창 쪽으로 걸어가요." },
      { to: [-2.05, Y_W0], pose: "kneel", speed: 0.35, say: "창을 빠져나가요." },
      { to: [-3.7, 0], pose: "climb", speed: 0.6, say: "바깥 사다리를 내려가요." },
      { to: [4.0, 0], say: "서기에게 가서 기록을 확인해요." },
      { wait: 5, pose: "point", say: "서기가 쓴 기록을 함께 살펴요." },
      { to: [-16, 0], say: "월성(궁궐) 쪽으로 돌아가요." },
      { wait: 3 },
    ],
  });
  const scribe = scriptedPerson({
    name: "서기", role: "따라가기", at: [4.6, 0], outfit: OUTFIT.scribe, h: 1.6, facing: -1,
    steps: [
      { face: -1 },
      { wait: 14, pose: "sit", say: "일관이 불러 주는 내용을 받아 적어요. (상상 장면)" },
      { wait: 4, pose: "lookup", say: "꼭대기를 올려다봐요." },
    ],
  });
  const runner = scriptedPerson({
    name: "전령", role: "따라가기", at: [-44, 0], outfit: OUTFIT.runner, h: 1.6,
    steps: [
      { to: [-6.5, 0], speed: 2.1, say: "월성에서 소식을 들고 달려와요." },
      { wait: 4, pose: "bow", say: "관리에게 인사하고 소식을 전해요." },
      { to: [-44, 0], speed: 2.1, say: "다시 궁궐로 돌아가요." },
      { wait: 6, hide: false },
    ],
  });
  const woman = scriptedPerson({
    name: "물동이를 인 사람", role: "따라가기", at: [44, 0], outfit: OUTFIT.woman, h: 1.55, jar: true,
    steps: [
      { to: [7.4, 0], speed: 0.8, say: "우물에 다녀오는 길이에요." },
      { wait: 3, pose: "lookup", say: "첨성대를 올려다봐요." },
      { to: [44, 0], speed: 0.8, say: "마을로 돌아가요." },
      { wait: 8 },
    ],
  });
  const kid = scriptedPerson({
    name: "아이", role: "따라가기", at: [-12, 0], outfit: OUTFIT.kid, h: 1.15,
    steps: [
      { to: [-6.8, 0], speed: 1.8, say: "탑 둘레를 뛰어다녀요." },
      { wait: 2, pose: "lookup", say: "꼭대기 사람이 보이나 봐요." },
      { to: [-13, 0], speed: 1.8 },
      { wait: 3, pose: "stand" },
    ],
  });
  const oxcart = scriptedPerson({
    name: "소달구지", role: "따라가기", at: [-46, 0], h: 1.5, ox: true,
    steps: [
      { to: [-17, 0], speed: 0.7, say: "농사지을 거리를 실은 소달구지가 지나가요." },
      { wait: 6, say: "소가 잠깐 쉬어 가요." },
      { to: [-46, 0], speed: 0.7, say: "마을 쪽으로 돌아가요." },
      { wait: 14 },
    ],
  });
  // 오늘날
  const MOD = {
    tourist: { robe: "#c55a45", pants: "#384a63", hat: "cap", capCol: "#2f3d52", shoe: "#ddd" },
    tourist2: { robe: "#f0e6c9", pants: "#6c7d62", hat: "bun", shoe: "#c9a" },
    guide: { robe: "#2f5c8a", pants: "#2b2b2b", hat: "cap", capCol: "#e9c14a" },
    rider: { robe: "#5f8f6d", pants: "#2b2b2b", hat: "helmet", capCol: "#f0f0ea" },
    kid2: { robe: "#e7a83a", pants: "#4b6fa8", hat: "topknot" },
  };
  const t1 = scriptedPerson({ name: "사진 찍는 여행객", role: "따라가기", at: [-10.5, 0], outfit: MOD.tourist, h: 1.7, phone: true,
    steps: [{ face: 1 }, { wait: 8, pose: "point", say: "첨성대를 배경으로 사진을 찍어요." }, { to: [-12.5, 0], speed: 0.6, say: "한 걸음 물러서서 다시 찍어 봐요." }, { face: 1 }, { wait: 6, pose: "point" }, { to: [-10.5, 0], speed: 0.6 }] });
  const t2 = scriptedPerson({ name: "여행객", role: "따라가기", at: [-8.6, 0], outfit: MOD.tourist2, h: 1.6, facing: -1,
    steps: [{ face: -1 }, { wait: 10, pose: "stand", say: "사진 찍히는 중이에요. 브이!" }, { wait: 5, pose: "lookup", say: "생각보다 작다고 놀라는 중이에요. 높이가 9m쯤이거든요." }] });
  const guide = scriptedPerson({ name: "문화관광해설사", role: "따라가기", at: [7.2, 0], outfit: MOD.guide, h: 1.65, flag: true,
    steps: [{ face: -1 }, { wait: 9, pose: "point", say: "\"첨성대는 북쪽으로 약 22cm 기울어 있어요\" 하고 설명하는 중이에요." }, { to: [9.5, 0], speed: 0.6 }, { face: -1 }, { wait: 7, pose: "point", say: "\"돌은 27단, 꼭대기 정자석까지 하면 29단이에요.\"" }, { to: [7.2, 0], speed: 0.6 }] });
  const listener = scriptedPerson({ name: "해설을 듣는 학생", role: "따라가기", at: [10.4, 0], outfit: MOD.kid2, h: 1.4, facing: -1,
    steps: [{ face: -1 }, { wait: 12, pose: "lookup", say: "해설을 들으며 꼭대기를 올려다봐요." }, { wait: 5, pose: "stand", say: "숙제로 학습지를 채우는 중이에요." }] });
  const rider = scriptedPerson({ name: "자전거 여행객", role: "따라가기", at: [-46, 0], outfit: MOD.rider, h: 1.65, bike: true,
    steps: [{ to: [46, 0], speed: 4.2, pose: "sit", say: "경주는 자전거로 유적을 도는 사람이 많아요." }, { hide: true }, { wait: 9 }, { jump: [-46, 0] }, { show: true }] });
  const ancients = [obs, scribe, runner, woman, kid, oxcart];
  const moderns = [t1, t2, guide, listener, rider];
  [...ancients, ...moderns].forEach((p) => sheet.addPerson(p));
  function applyEra() {
    ancients.forEach((p) => (p.visible = S.era === "silla"));
    moderns.forEach((p) => (p.visible = S.era === "today"));
  }
  applyEra();

  // 새
  const birds = Array.from({ length: 5 }, (_, i) => ({ x: -40 + i * 9, y: 13 + i * 1.3, v: 2.2 + (i % 3) * 0.6, ph: i }));

  // ---------- 그리기 ----------
  const COL = {
    granite: "#cdbf9f", graniteDk: "#a99a7c", graniteLt: "#e4d8bd",
    cut: "#d8c8a6", soil: "#b99f78", soilDk: "#8f7552", sky: "#e9e0c9",
  };
  function seasonPal() {
    const s = S.season, today = S.era === "today";
    return {
      grass: { winter: "#c4b48e", spring: today ? "#b8b45a" : "#a9b77f", summer: "#8fa86a", autumn: today ? "#c99aa6" : "#bfa86a" }[s],
      mound: { winter: "#c8b88f", spring: "#a6b483", summer: "#8ea66c", autumn: "#b9a46c" }[s],
      bloom: { winter: null, spring: today ? "#e8cf3a" : null, summer: null, autumn: today ? "#d98aa6" : null }[s],
      cherry: { winter: null, spring: "#efc3c8", summer: "#94ad6b", autumn: "#d8894a" }[s],
      snow: s === "winter",
    };
  }

  // 1) 배경
  sheet.layer((a) => {
    const pal = seasonPal();
    // 먼 산
    for (const r of ridges) {
      a.wash(r.path, r.col, r.a, 0);
      a.bloom(r.path, 0.35);
      a.ink(r.ridge, 0.7, "#5d6763", 0.45);
    }
    // 햇살
    const sn = sun(), n = nightness();
    if (n < 0.9 && sn.alt > 0) {
      const dx = Math.cos(sn.th), dy = Math.sin(sn.th);
      ctx.save(); ctx.globalAlpha = 0.16 * (1 - n); ctx.strokeStyle = "#e8b65a"; ctx.lineWidth = a.px(1);
      for (let k = -14; k <= 14; k++) { const ox = -dy * k * 2.2, oy = dx * k * 2.2; ctx.beginPath(); ctx.moveTo(-dx * 60 + ox, 5 + dy * 60 + oy); ctx.lineTo(dx * 20 + ox, 5 - dy * 20 + oy); ctx.stroke(); }
      ctx.restore();
    }
    // 고분
    for (const m of mounds) {
      if (!a.visible(m.x - m.w, 0, m.x + m.w, m.h)) continue;
      const g = ctx.createLinearGradient(m.x - m.w, 0, m.x + m.w, 0);
      g.addColorStop(0, pal.mound); g.addColorStop(0.45, mixc(pal.mound, "#f1ead8", 0.25)); g.addColorStop(1, mixc(pal.mound, "#4f5a3c", 0.25));
      a.wash(m.path, g, 0.95, 0);
      a.bloom(m.path, 0.5);
      a.ink(m.grass, 0.6, "#4d5a3a", 0.35);
      a.ink(m.path, 0.9, INK, 0.7);
      if (pal.snow) { ctx.save(); ctx.clip(m.path); ctx.fillStyle = "rgba(250,248,240,.75)"; ctx.beginPath(); ctx.ellipse(m.x - m.w * 0.15, m.h, m.w * 0.55, m.h * 0.35, 0, 0, 7); ctx.fill(); ctx.restore(); }
    }
    // 초가 마을
    if (S.era === "silla") for (const h of houses) drawHouse(a, h);
    else drawTown(a);
    // 나무
    for (const t of trees) drawTree(a, t, pal);
    // 지면 위 풀/꽃
    ctx.save();
    for (const [x, r] of tufts) {
      const h = 0.12 + r * 0.22;
      ctx.strokeStyle = pal.grass; ctx.globalAlpha = 0.9; ctx.lineWidth = a.lw(1.1);
      ctx.beginPath(); ctx.moveTo(x - 0.08, 0); ctx.lineTo(x - 0.12, h * 0.8); ctx.moveTo(x, 0); ctx.lineTo(x + 0.02, h); ctx.moveTo(x + 0.08, 0); ctx.lineTo(x + 0.14, h * 0.7); ctx.stroke();
      if (pal.bloom) { ctx.fillStyle = pal.bloom; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(x + 0.02, h + 0.03, 0.07 + r * 0.05, 0, 7); ctx.arc(x - 0.12, h * 0.8 + 0.03, 0.05, 0, 7); ctx.fill(); }
      if (pal.snow && r > 0.5) { ctx.fillStyle = "#faf7ee"; ctx.globalAlpha = 0.9; ctx.fillRect(x - 0.3, 0, 0.6, 0.05); }
    }
    ctx.restore();
    if (pal.bloom && S.season === "autumn") { // 핑크뮬리 안개
      for (const [x0, x1] of [[-30, -8], [9, 30]]) { const g = ctx.createLinearGradient(0, 0, 0, 1.1); g.addColorStop(0, "rgba(217,138,166,.55)"); g.addColorStop(1, "rgba(217,138,166,0)"); ctx.fillStyle = g; ctx.beginPath(); for (let x = x0; x <= x1; x += 0.5) ctx.lineTo(x, 0.6 + 0.25 * Math.sin(x * 1.3) + 0.15 * Math.sin(x * 3.1)); ctx.lineTo(x1, 0); ctx.lineTo(x0, 0); ctx.fill(); }
    }
    if (S.season === "spring" && S.era === "today") { // 유채밭 띠
      for (const [x0, x1] of [[-34, -8.5], [12, 36]]) { ctx.fillStyle = "rgba(232,207,58,.35)"; ctx.beginPath(); for (let x = x0; x <= x1; x += 0.5) ctx.lineTo(x, 0.45 + 0.12 * Math.sin(x * 2.1)); ctx.lineTo(x1, 0); ctx.lineTo(x0, 0); ctx.fill(); }
    }
    // 땅 속
    const gpath = toPath([[-48, 0], [48, 0], [48, -6], [-48, -6]], true);
    const sg = ctx.createLinearGradient(0, 0, 0, -5.5);
    sg.addColorStop(0, "#c6ad84"); sg.addColorStop(0.25, "#bfa47a"); sg.addColorStop(1, "#a58a63");
    a.wash(gpath, sg, 1, 0);
    a.bloom(gpath, 0.45);
    a.dots(soilDots, 0.9, "#6e5a3f", 0.35);
    // 지층 선
    for (const [y, s] of [[-0.45, 1], [-1.9, 2], [-3.6, 3]]) a.ink(toPath(wobble([[-48, y], [48, y]], { amp: 0.08, step: 0.8, seed: 40 + s })), 0.6, "#6e5a3f", 0.4);
    a.text("겉흙", -38, -0.25, { wsize: 0.32, font: "Nanum Pen Script", weight: 400, col: "#5b4a33", min: 11, max: 22 });
    a.text("모래·자갈 섞인 흙", -38, -1.2, { wsize: 0.32, font: "Nanum Pen Script", weight: 400, col: "#5b4a33", min: 11, max: 22 });
    a.text("단단한 바닥층", -38, -2.8, { wsize: 0.32, font: "Nanum Pen Script", weight: 400, col: "#5b4a33", min: 11, max: 22 });
    // 기초 잡석
    const pit = inkPoly([[-3.3, 0], [3.3, 0], [3.0, -1.5], [-3.0, -1.5]], { amp: 0.03, step: 0.3, seed: 77 });
    a.wash(pit, "#cbb995", 0.9, 0);
    for (const p of footing) { a.wash(p, "#d9cdb3", 1, 0); a.ink(p, 0.6, INK, 0.55); }
    a.ink(pit, 0.6, INK, 0.35);
    // 지면 선
    a.ink(toPath(wobble([[-48, 0], [48, 0]], { amp: 0.02, step: 0.5, seed: 90 })), 1.3, INK, 0.9);
    // 남/북 표시
    a.text("← 남쪽 (월성 방향)", -8, -0.45, { wsize: 0.34, font: "Nanum Pen Script", weight: 400, col: "#7a3424", min: 12, max: 26 });
    a.text("북쪽 (대릉원 방향) →", 8, -0.45, { wsize: 0.34, font: "Nanum Pen Script", weight: 400, col: "#7a3424", min: 12, max: 26 });
    // 오늘날 소품
    if (S.era === "today") drawModernProps(a);
    else drawSillaProps(a);
  });

  function drawHouse(a, h) {
    if (!a.visible(h.x - h.w, 0, h.x + h.w + 1, 4)) return;
    a.wash(h.chimney, "#b9a37f", 1, 0); a.ink(h.chimney, 0.8, INK, 0.8);
    a.wash(h.wall, "#dcc8a3", 1, 0); a.bloom(h.wall, 0.5);
    a.ink(h.posts, 1.6, "#6b5238", 0.9);
    a.wash(h.door, "#7b5f42", 0.9, 0); a.ink(h.door, 0.8, INK, 0.8);
    a.ink(h.wall, 0.9, INK, 0.85);
    const rc = S.season === "winter" ? "#d9cfb8" : "#bf9f5e";
    a.wash(h.roof, rc, 1, 0); a.bloom(h.roof, 0.6);
    a.ink(h.ropes, 0.7, "#6b5238", 0.6);
    a.ink(h.roof, 1.0, INK, 0.9);
    // 굴뚝 연기
    const t = sheet.time;
    ctx.save();
    for (let k = 0; k < 7; k++) {
      const life = ((t * 0.35 + k / 7) % 1);
      const x = h.chim[0] + life * 1.8 + Math.sin(life * 6 + k) * 0.25, y = 1.2 + life * 4.2, r = 0.25 + life * 0.9;
      ctx.globalAlpha = 0.28 * (1 - life); ctx.fillStyle = "#d9d4c8";
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  function drawTown(a) {
    // 오늘날: 한옥 지붕의 낮은 건물들 (경주 도심은 높은 건물이 적어요)
    const r = rng(5), night = nightness() > 0.5;
    for (let i = 0; i < 5; i++) {
      const x = -44 + i * 4.3 + r() * 0.8, w = 3.2 + r() * 0.8, h = 1.7 + r() * 0.4;
      const wall = inkPoly(rect(x, 0, w, h), { amp: 0.015, step: 0.3, seed: 900 + i });
      a.wash(wall, "#e2d6bd", 0.9, 0); a.ink(wall, 0.6, INK, 0.5);
      const win = new Path2D();
      for (let k = 0; k < 3; k++) win.rect(x + 0.35 + k * (w - 0.7) / 3, 0.55, (w - 0.7) / 3 - 0.2, 0.75);
      ctx.fillStyle = night ? "rgba(255,214,140,.9)" : "rgba(120,96,70,.45)"; ctx.fill(win);
      const roof = new Path2D();
      roof.moveTo(x - 0.75, h + 0.42);
      roof.quadraticCurveTo(x + 0.1, h + 0.6, x + 0.45, h + 0.95);
      roof.lineTo(x + w - 0.45, h + 0.95);
      roof.quadraticCurveTo(x + w - 0.1, h + 0.6, x + w + 0.75, h + 0.42);
      roof.quadraticCurveTo(x + w / 2, h - 0.12, x - 0.75, h + 0.42);
      roof.closePath();
      a.wash(roof, "#5c605f", 0.95, 0); a.ink(roof, 0.8, INK, 0.8);
    }
  }
  function drawTree(a, t, pal) {
    if (!a.visible(t.x - t.h, 0, t.x + t.h, t.h * 1.3)) return;
    if (t.kind === "pine") {
      a.ink(t.trunk, 3.2, "#5a4632", 0.95);
      a.ink(t.trunk, 1.0, INK, 0.9);
      for (const c of t.clusters) { a.wash(c, S.season === "winter" ? "#55654d" : "#4f6a4a", 0.88, 0.3); a.bloom(c, 0.4); a.ink(c, 0.7, INK, 0.7); }
    } else {
      a.ink(t.trunk, 3.4, "#5a4632", 0.95);
      a.ink(t.br, 1.6, "#4a3a2a", 0.9);
      if (pal.cherry) {
        ctx.save();
        ctx.fillStyle = mixc(pal.cherry, "#6b4a3a", 0.25); ctx.globalAlpha = 0.45;
        ctx.beginPath(); for (const [x, y, r] of t.blobs) { ctx.moveTo(x + r * 0.95, y - r * 0.15); ctx.arc(x, y - r * 0.15, r * 0.95, 0, 7); } ctx.fill();
        ctx.fillStyle = pal.cherry; ctx.globalAlpha = 0.6;
        ctx.beginPath(); for (const [x, y, r] of t.blobs) { ctx.moveTo(x + r * 0.8, y + r * 0.1); ctx.arc(x - r * 0.1, y + r * 0.1, r * 0.8, 0, 7); } ctx.fill();
        ctx.fillStyle = mixc(pal.cherry, "#ffffff", 0.45); ctx.globalAlpha = 0.7;
        ctx.beginPath(); for (const [x, y, r] of t.blobs) { ctx.moveTo(x - r * 0.2 + r * 0.35, y + r * 0.35); ctx.arc(x - r * 0.2, y + r * 0.35, r * 0.35, 0, 7); } ctx.fill();
        ctx.restore();
        // 떨어지는 꽃잎 (봄)
        if (S.season === "spring") {
          const tt = sheet.time; ctx.save(); ctx.fillStyle = pal.cherry; ctx.globalAlpha = 0.9;
          for (let k = 0; k < 8; k++) { const life = (tt * 0.12 + k / 8) % 1; const x = t.x + (k - 4) * 0.5 + life * 2.5 + Math.sin(life * 9 + k) * 0.3, y = t.h * 0.9 * (1 - life); ctx.beginPath(); ctx.ellipse(x, y, 0.06, 0.035, life * 6, 0, 7); ctx.fill(); }
          ctx.restore();
        }
      }
    }
  }

  function drawSillaProps(a) {
    // 서기의 돗자리와 책상
    const mat = inkPoly(rect(3.7, 0, 1.9, 0.05), { amp: 0.005, step: 0.1, seed: 701 });
    a.wash(mat, "#d4b878", 1, 0); a.ink(mat, 0.7);
    const desk = inkPoly(rect(3.85, 0.05, 0.62, 0.28), { amp: 0.004, step: 0.06, seed: 702 });
    a.wash(desk, "#8a6a48", 1, 0); a.ink(desk, 0.7);
    const paper = inkPoly(rect(3.9, 0.33, 0.5, 0.03), { amp: 0.003, step: 0.05, seed: 703 });
    a.wash(paper, "#f7f1e3", 1, 0); a.ink(paper, 0.5);
    // 사다리 (바깥)
    drawLadder(a, LAD.out, "#8b6a45");
  }
  function drawModernProps(a) {
    // 낮은 울타리
    ctx.save();
    for (const x0 of [-6.2, 6.2]) {
      for (let k = 0; k < 6; k++) { const x = x0 + Math.sign(x0) * k * 1.4; const post = inkPoly(rect(x - 0.05, 0, 0.1, 0.55), { amp: 0.003, step: 0.05, seed: 800 + k }); a.wash(post, "#7a6a55", 1, 0); a.ink(post, 0.6); }
      const rope = new Path2D(); for (let k = 0; k < 5; k++) { const x = x0 + Math.sign(x0) * k * 1.4, x2 = x + Math.sign(x0) * 1.4; rope.moveTo(x, 0.45); rope.quadraticCurveTo((x + x2) / 2, 0.32, x2, 0.45); }
      a.ink(rope, 0.8, "#5b4a33", 0.9);
    }
    // 안내판
    const board = inkPoly(rect(-15.6, 0.7, 1.5, 0.95), { amp: 0.004, step: 0.08, seed: 810 });
    const legs = inkLine([[-15.3, 0], [-15.3, 0.7]], { seed: 811 }), legs2 = inkLine([[-14.4, 0], [-14.4, 0.7]], { seed: 812 });
    a.ink(legs, 1.6, "#5b4a33"); a.ink(legs2, 1.6, "#5b4a33");
    a.wash(board, "#6f4f36", 1, 0); a.ink(board, 0.8);
    a.text("경주 첨성대", -14.85, 1.42, { wsize: 0.16, col: "#f4e8cc", min: 6, max: 30 });
    a.text("國寶", -14.85, 1.2, { wsize: 0.11, col: "#f4e8cc", min: 6, max: 20 });
    // 조명등
    for (const x of [-4.4, 4.4]) { const lamp = inkPoly([[x - 0.18, 0], [x + 0.18, 0], [x + 0.12, 0.22], [x - 0.12, 0.22]], { amp: 0.003, step: 0.05, seed: 820 + x }); a.wash(lamp, "#5d5a55", 1, 0); a.ink(lamp, 0.6); }
    // 벤치
    const bench = inkPoly(rect(12.6, 0.42, 1.6, 0.08), { amp: 0.003, step: 0.06, seed: 830 });
    a.wash(bench, "#8a6a48", 1, 0); a.ink(bench, 0.6);
    a.ink(inkLine([[12.8, 0], [12.8, 0.42]], { seed: 831 }), 1.4); a.ink(inkLine([[14.0, 0], [14.0, 0.42]], { seed: 832 }), 1.4);
  }
  function drawLadder(a, L, col) {
    for (const r of L.rails) { a.ink(r, 2.6, col, 1); a.ink(r, 0.7, INK, 0.8); }
    a.ink(L.rungs, 1.6, col, 1); a.ink(L.rungs, 0.5, INK, 0.6);
  }

  // 2) 첨성대 본체
  const shakeAngle = () => {
    if (S.quake < 0) return 0;
    const t = sheet.time - S.quake;
    if (t > 8) { S.quake = -1; return 0; }
    return 0.011 * Math.sin(t * 2 * Math.PI * 1.9) * Math.exp(-t / 2.6) * smooth(0, 0.4, t);
  };
  const towerAngle = () => (S.era === "today" ? -TILT : 0) + shakeAngle();

  sheet.layer((a) => {
    const sn = sun(), n = nightness();
    const litLeft = sn.th < Math.PI / 2;
    const ang = towerAngle();
    ctx.save();
    ctx.rotate(ang); // 기단 중심을 축으로 (0,0)
    // 겉모습 쪽 그리기
    drawBase(a, litLeft);
    // 단면 쪽 (cutX 왼쪽)
    ctx.save();
    ctx.beginPath(); ctx.rect(-10, BASE - 0.001, S.cutX + 10, 20); ctx.clip();
    drawSection(a, sn, n, litLeft);
    ctx.restore();
    // 겉모습 (cutX 오른쪽)
    ctx.save();
    ctx.beginPath(); ctx.rect(S.cutX, BASE - 0.001, 20, 20); ctx.clip();
    drawElevation(a, sn, n, litLeft);
    ctx.restore();
    drawCrown(a, litLeft);
    // 자르는 선
    const cut = inkLine([[S.cutX, BASE], [S.cutX, CR[1][1] + 0.5]], { amp: 0.004, step: 0.1, seed: 9 });
    ctx.setLineDash([a.px(7), a.px(5)]);
    a.ink(cut, 1.2, "#b5452f", 0.85);
    ctx.setLineDash([]);
    // 사람 (안쪽 사다리와 관측자는 탑 기울기를 따라)
    if (S.era === "silla") {
      ctx.save(); ctx.beginPath(); ctx.rect(-10, -1, S.cutX + 10, 20); ctx.clip();
      drawLadder(a, LAD.in1, "#9a7a52"); drawLadder(a, LAD.in2, "#9a7a52");
      ctx.restore();
    }
    ctx.restore();
  });

  function drawBase(a, litLeft) {
    for (const b of base) {
      const g = ctx.createLinearGradient(-b.w, 0, b.w, 0);
      g.addColorStop(0, litLeft ? COL.graniteLt : COL.graniteDk); g.addColorStop(1, litLeft ? COL.graniteDk : COL.graniteLt);
      a.wash(b.path, g, 1, 0);
      a.bloom(b.path, 0.45);
      // 단면 쪽은 빗금
      ctx.save(); ctx.beginPath(); ctx.rect(-10, b.y0, S.cutX + 10, b.y1 - b.y0); ctx.clip();
      a.hatch(b.path, { gap: 7, alpha: 0.4 });
      ctx.restore();
      const j = new Path2D(); for (const x of b.joints) { if (x > S.cutX) { j.moveTo(x, b.y0); j.lineTo(x + 0.01, b.y1); } }
      a.ink(j, 0.7, INK, 0.7);
      a.ink(b.path, 1.1, INK, 0.95);
    }
  }

  function drawElevation(a, sn, n, litLeft) {
    const lx = -Math.cos(sn.th), lz = 0.55; // 빛 방향 (x, 앞쪽)
    for (const C of courses) {
      if (!a.visible(-3, C.yb, 3, C.yt)) continue;
      for (const st of C.stones) {
        const nx = Math.cos(st.mid), nz = Math.sin(st.mid);
        let k = Math.max(0, nx * (-lx) * -1 * -1 + 0) ;
        k = 0.5 + 0.42 * (-nx * Math.cos(sn.th) * 1 + nz * lz) ; // 0..1 밝기
        k = Math.max(0.08, Math.min(1, k)) * (0.88 + st.tone * 0.24);
        const col = mixc(COL.graniteDk, COL.graniteLt, Math.min(1, k));
        a.wash(st.path, col, 1, 0);
        if (st.stain) a.wash(st.path, "#8e9a7e", 0.18, 0);
      }
      // 이음 선
      for (const st of C.stones) a.ink(st.path, 0.65, INK, 0.62);
      // 검은 점 (풍화)
      if (api.cam.s > 70) a.dots(C.stones.flatMap((s) => s.specks), 0.9, "#4a3e30", 0.35);
    }
    // 단마다 아래쪽이 살짝 어두운 돌 면 (둥글게 다듬은 느낌)
    ctx.save(); ctx.clip(silhouette);
    for (const C of courses) {
      if (!a.visible(-3, C.yb, 3, C.yt)) continue;
      const bg = ctx.createLinearGradient(0, C.yt, 0, C.yb);
      bg.addColorStop(0, "rgba(255,250,235,.16)"); bg.addColorStop(0.25, "rgba(255,250,235,0)"); bg.addColorStop(0.75, "rgba(60,45,30,0)"); bg.addColorStop(1, "rgba(60,45,30,.16)");
      ctx.fillStyle = bg; ctx.fillRect(-3, C.yb, 6, C.yt - C.yb);
    }
    ctx.restore();
    // 원통 음영
    const g = ctx.createLinearGradient(-2.6, 0, 2.6, 0);
    const sh = "rgba(70,55,35,", lt = "rgba(255,250,235,";
    if (litLeft) { g.addColorStop(0, lt + "0.18)"); g.addColorStop(0.35, lt + "0)"); g.addColorStop(0.7, sh + "0.10)"); g.addColorStop(1, sh + "0.34)"); }
    else { g.addColorStop(0, sh + "0.34)"); g.addColorStop(0.3, sh + "0.10)"); g.addColorStop(0.65, lt + "0)"); g.addColorStop(1, lt + "0.18)"); }
    ctx.fillStyle = g; ctx.fill(silhouette);
    a.bloom(silhouette, 0.5);
    // 창 (가장자리에 살짝)
    a.wash(winElev, "#2f281f", 0.9, 0);
    a.ink(winElev, 0.8);
    a.ink(silInk1, 1.5); a.ink(silInk2, 1.5); a.ink(silInk1b, 0.6, INK, 0.5); a.ink(silInk2b, 0.6, INK, 0.5);
    const topLine = inkLine([[-R(NC), Y_TOP], [R(NC), Y_TOP]], { seed: 8 });
    a.ink(topLine, 1.2);
  }

  function drawSection(a, sn, n, litLeft) {
    // 안쪽 먼 벽 (그늘진 속)
    const ig = ctx.createLinearGradient(0, BASE, 0, Y_TOP);
    ig.addColorStop(0, "#4a4136"); ig.addColorStop(0.42, "#5d5244"); ig.addColorStop(0.8, "#7a6d59"); ig.addColorStop(1, "#958667");
    a.wash(innerArea, ig, 1, 0);
    const hg = ctx.createLinearGradient(-2, 0, 2, 0);
    hg.addColorStop(0, "rgba(20,16,12,.35)"); hg.addColorStop(0.5, "rgba(20,16,12,0)"); hg.addColorStop(1, "rgba(20,16,12,.3)");
    ctx.fillStyle = hg; ctx.fill(innerArea);
    a.bloom(innerArea, 0.6);
    // 먼 벽의 단 줄눈과 세로 이음
    const jp = new Path2D();
    for (const C of courses) {
      const ri = C.rb - TK(C.c);
      jp.moveTo(-ri, C.yb); jp.lineTo(ri, C.yb);
      for (let k = 0; k < C.n; k++) { const t = C.off + (k * Math.PI * 2) / C.n + Math.PI; const s = Math.sin(t); if (s > 0) continue; const x = ri * Math.cos(t); jp.moveTo(x, C.yb); jp.lineTo(x * 0.99, C.yt); }
    }
    a.ink(jp, 0.6, "#241d15", 0.55);
    // 빛줄기 (창)
    drawWindowLight(a, sn, n);
    // 흙 채움
    a.wash(fillPath, COL.soil, 1, 0);
    a.bloom(fillPath, 0.55);
    a.dots(fillDots, 0.8, "#5b4630", 0.45);
    for (const p of fillStones) { a.wash(p, "#cbbd9e", 1, 0); a.ink(p, 0.55, INK, 0.65); }
    a.ink(fillPath, 0.9, INK, 0.8);
    // 정자석 (안쪽)
    for (const B of beams) {
      a.wash(B.far, "#9d8e70", 1, 0); a.ink(B.far, 0.9);
      for (const c of B.cuts) { a.wash(c, COL.cut, 1, 0); a.hatch(c, { gap: 5, alpha: 0.6 }); a.ink(c, 1.1); }
    }
    // 판석 (동쪽 절반, 잘려 나간 쪽이라 점선)
    const slab = toPath([[-R(NC) + TK(26), Y_TOP - 0.12], [R(NC) - TK(26), Y_TOP - 0.12]]);
    ctx.setLineDash([a.px(5), a.px(4)]); a.ink(slab, 1.1, INK, 0.8); ctx.setLineDash([]);
    // 잘린 벽
    for (const side of ["L", "R"]) {
      for (const w of cutWall[side]) {
        a.wash(w.path, mixc(COL.cut, "#c9b78f", (w.c % 3) * 0.2), 1, 0);
        a.hatch(w.path, { gap: 6, alpha: 0.5 });
        a.ink(w.path, 0.9, INK, 0.9);
      }
    }
    for (const p of [sill, lintel]) { a.wash(p, COL.cut, 1, 0); a.hatch(p, { gap: 6, alpha: 0.5 }); a.ink(p, 1.1); }
    // 창의 옆면 (벽 두께 안쪽으로 보이는 돌)
    const xo0 = -R(12), xo1 = -R(15), t0 = TK(12) + 0.08;
    const jamb = inkPoly([[xo0, Y_W0], [xo1, Y_W1], [xo1 + t0, Y_W1], [xo0 + t0, Y_W0]], { amp: 0.004, step: 0.08, seed: 303 });
    a.wash(jamb, "#b5a688", 1, 0);
    const jl = new Path2D(); jl.moveTo(xo0 + t0 * 0.5, Y_W0); jl.lineTo(xo1 + t0 * 0.5, Y_W1); jl.moveTo(xo0 + 0.02, Y_W0 + CH); jl.lineTo(xo0 + t0, Y_W0 + CH); jl.moveTo(xo0 + 0.03, Y_W0 + 2 * CH); jl.lineTo(xo0 + t0, Y_W0 + 2 * CH);
    a.ink(jl, 0.6, INK, 0.6);
    a.ink(jamb, 0.9, INK, 0.9);
  }

  function windowBeam(sn) {
    // 창 평면(투영)에서 빛이 지나는 구간 계산
    if (sn.alt <= 0 || sn.th >= Math.PI / 2) return null;
    if (Math.abs(sn.rel) > 67 * D2R) return null; // 너무 옆에서 들어오면 벽 두께에 막힘
    const xo = -R(13.5), t = TK(13), xi = xo + t;
    const tn = Math.tan(sn.th);
    const yTopIn = Y_W1 - t * tn;
    if (yTopIn <= Y_W0) return { blocked: true };
    const xu = xi + (yTopIn - Y_FILL) / tn;
    const xFar = R(12) - TK(12);
    return { xo, xi, t, tn, yTopIn, yLowOut: Y_W0 + t * tn, xu: Math.min(xu, xFar), patch: [xi, Math.min(xu, xFar)] };
  }
  function drawWindowLight(a, sn, n) {
    const b = windowBeam(sn);
    if (!b || b.blocked) return;
    const inten = (1 - n) * Math.max(0, Math.cos(sn.rel));
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const dx = Math.cos(sn.th), dy = -Math.sin(sn.th);
    // 바깥에서 들어오는 띠
    const far = 12;
    const beam = new Path2D();
    beam.moveTo(b.xo - dx * far, Y_W1 - dy * far);
    beam.lineTo(b.xi, b.yTopIn);
    beam.lineTo(b.xu, Y_FILL);
    beam.lineTo(b.xi, Y_FILL);
    beam.lineTo(b.xi - dx * far, Y_W0 - dy * far);
    beam.closePath();
    const g = ctx.createLinearGradient(b.xo - dx * far, Y_W1 - dy * far, b.xi, Y_FILL);
    g.addColorStop(0, "rgba(255,226,150,0)"); g.addColorStop(0.7, `rgba(255,222,140,${0.35 * inten})`); g.addColorStop(1, `rgba(255,214,120,${0.6 * inten})`);
    ctx.fillStyle = g; ctx.fill(beam);
    ctx.restore();
    // 바닥에 닿은 빛
    const patch = inkPoly(rect(b.patch[0], Y_FILL - 0.015, b.patch[1] - b.patch[0], 0.03), { amp: 0.002, step: 0.05, seed: 3 });
    a.wash(patch, "#ffd77a", 0.9 * inten, 0);
  }

  function drawCrown(a, litLeft) {
    for (const C of crown) {
      // 앞쪽 긴 돌 (겉모습 쪽만 정면, 단면 쪽은 잘림)
      const g = ctx.createLinearGradient(-CW, 0, CW, 0);
      g.addColorStop(0, litLeft ? COL.graniteLt : COL.graniteDk); g.addColorStop(1, litLeft ? COL.graniteDk : COL.graniteLt);
      ctx.save(); ctx.beginPath(); ctx.rect(S.cutX, C.y0 - 0.01, 10, 2); ctx.clip();
      a.wash(C.front, g, 1, 0); a.bloom(C.front, 0.4); a.ink(C.front, 1.1);
      ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(-10, C.y0 - 0.01, S.cutX + 10, 2); ctx.clip();
      a.wash(C.front, "#9d8e70", 1, 0); a.ink(C.front, 0.9);
      for (const e of C.ends) { a.wash(e, COL.cut, 1, 0); a.hatch(e, { gap: 5, alpha: 0.6 }); a.ink(e, 1.1); }
      ctx.restore();
    }
  }

  // 3) 사람
  sheet.layer((a) => {
    const n = nightness();
    for (const p of sheet.people) {
      if (!p.visible) continue;
      p.lantern = n > 0.5 && (p === obs || p === scribe || p === runner);
      const inTower = p === obs && p.x > -2.2 && p.y > 0.5;
      ctx.save();
      if (inTower) {
        ctx.rotate(towerAngle());
        if (p.x > S.cutX && p.y < Y_TOP - 0.05) { ctx.restore(); continue; } // 겉모습 뒤에 가려짐
      }
      if (p.bike) drawBike(a, p);
      if (p.ox) { drawOxCart(a, p); ctx.restore(); continue; }
      if (p === kid) drawDog(a, p);
      if (p.jar) drawJarPerson(a, p); else drawPerson(a, p.bike ? { ...p, y: p.y + 0.42 } : p);
      if (p.flag) drawFlag(a, p);
      if (p.phone && n > 0.4) { ctx.fillStyle = "rgba(200,230,255,.9)"; ctx.fillRect(p.x + p.facing * 0.36 - 0.04, p.y + 1.18, 0.08, 0.12); }
      ctx.restore();
    }
    // 새
    if (n < 0.5) {
      ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = a.lw(1.1); ctx.globalAlpha = 0.8 * (1 - n * 2);
      for (const b of birds) { const w = Math.sin(sheet.time * 7 + b.ph) * 0.18; ctx.beginPath(); ctx.moveTo(b.x - 0.32, b.y + w); ctx.quadraticCurveTo(b.x - 0.12, b.y + 0.1, b.x, b.y); ctx.quadraticCurveTo(b.x + 0.12, b.y + 0.1, b.x + 0.32, b.y + w); ctx.stroke(); }
      ctx.restore();
    }
  });
  function drawBike(a, p) {
    const y = p.y, x = p.x, rw = 0.33;
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = a.lw(1.1);
    const spin = sheet.time * 12;
    for (const cx of [x - 0.52, x + 0.52]) { ctx.beginPath(); ctx.arc(cx, y + rw, rw, 0, 7); ctx.stroke(); ctx.beginPath(); for (let k = 0; k < 3; k++) { const t = spin + (k * Math.PI) / 3; ctx.moveTo(cx + Math.cos(t) * rw, y + rw + Math.sin(t) * rw); ctx.lineTo(cx - Math.cos(t) * rw, y + rw - Math.sin(t) * rw); } ctx.globalAlpha = 0.4; ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.strokeStyle = "#3f6d8c"; ctx.lineWidth = a.lw(2);
    ctx.beginPath(); ctx.moveTo(x - 0.52, y + rw); ctx.lineTo(x - 0.05, y + 0.78); ctx.lineTo(x + 0.4, y + 0.78); ctx.lineTo(x + 0.52, y + rw); ctx.moveTo(x - 0.05, y + 0.78); ctx.lineTo(x + 0.05, y + rw); ctx.lineTo(x - 0.52, y + rw); ctx.moveTo(x + 0.4, y + 0.78); ctx.lineTo(x + 0.36, y + 0.98); ctx.stroke();
    ctx.restore();
  }
  function drawDog(a, k) {
    const f = k.facing, x = k.x - f * 0.9, y = 0, moving = k.pose === "walk";
    const ph = sheet.time * (moving ? 12 : 2);
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.9); ctx.lineCap = "round";
    const legs = new Path2D();
    for (const [lx, o] of [[-0.18, 0], [-0.1, 1.5], [0.14, 3], [0.2, 4.5]]) { const sw = moving ? Math.sin(ph + o) * 0.06 : 0; legs.moveTo(x + f * lx, 0.22); legs.lineTo(x + f * (lx + sw), 0.01); }
    ctx.strokeStyle = "#8a6440"; ctx.lineWidth = a.lw(2.2); ctx.stroke(legs);
    ctx.fillStyle = "#c28d55"; ctx.beginPath(); ctx.ellipse(x, 0.26, 0.25, 0.09, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + f * 0.27, 0.36, 0.09, 0.075, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + f * 0.24, 0.42); ctx.lineTo(x + f * 0.22, 0.5); ctx.lineTo(x + f * 0.29, 0.43); ctx.fill();
    ctx.strokeStyle = "#c28d55"; ctx.lineWidth = a.lw(2); ctx.beginPath(); ctx.moveTo(x - f * 0.24, 0.28); ctx.quadraticCurveTo(x - f * 0.36, 0.42 + Math.sin(sheet.time * 10) * 0.03, x - f * 0.3, 0.46); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.7); ctx.beginPath(); ctx.ellipse(x, 0.26, 0.25, 0.09, 0, 0, 7); ctx.stroke();
    ctx.restore();
  }
  function drawOxCart(a, p) {
    const f = p.facing, x = p.x, moving = p.pose === "walk";
    const ph = sheet.time * (moving ? 4 : 0);
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    // 수레
    const cx = x - f * 2.0;
    ctx.fillStyle = "#a07a4e"; ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.9);
    ctx.beginPath(); ctx.rect(cx - 0.9, 0.62, 1.8, 0.16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#c9b07a"; ctx.beginPath(); ctx.ellipse(cx, 0.98, 0.85, 0.32, 0, Math.PI, 0, true); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + f * 0.9, 0.7); ctx.lineTo(x + f * 0.2, 1.0); ctx.strokeStyle = "#6b5238"; ctx.lineWidth = a.lw(2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = a.lw(1.2);
    ctx.beginPath(); ctx.arc(cx, 0.55, 0.55, 0, 7); ctx.stroke();
    ctx.beginPath(); for (let k = 0; k < 4; k++) { const t = ph * -f + (k * Math.PI) / 4; ctx.moveTo(cx + Math.cos(t) * 0.55, 0.55 + Math.sin(t) * 0.55); ctx.lineTo(cx - Math.cos(t) * 0.55, 0.55 - Math.sin(t) * 0.55); } ctx.lineWidth = a.lw(0.8); ctx.stroke();
    // 소
    const legs = new Path2D();
    for (const [lx, o] of [[-0.55, 0], [-0.4, 1.6], [0.35, 3.1], [0.5, 4.7]]) { const sw = Math.sin(ph + o) * 0.1; legs.moveTo(x + f * lx, 0.75); legs.lineTo(x + f * (lx + sw), 0.02); }
    ctx.strokeStyle = "#6e4d30"; ctx.lineWidth = a.lw(4); ctx.stroke(legs);
    ctx.fillStyle = "#a8774a"; ctx.beginPath(); ctx.ellipse(x, 0.98, 0.78, 0.33, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.9); ctx.stroke();
    const hx = x + f * 0.86, hy = 1.06 + Math.sin(ph * 0.5) * 0.02;
    ctx.fillStyle = "#a8774a"; ctx.beginPath(); ctx.ellipse(hx, hy, 0.22, 0.17, f * -0.5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#e9dcc0"; ctx.lineWidth = a.lw(1.6); ctx.beginPath(); ctx.moveTo(hx - f * 0.05, hy + 0.14); ctx.quadraticCurveTo(hx - f * 0.12, hy + 0.32, hx + f * 0.02, hy + 0.34); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hx + f * 0.08, hy + 0.04, a.px(1.5), 0, 7); ctx.fill();
    ctx.strokeStyle = "#6e4d30"; ctx.lineWidth = a.lw(1.2); ctx.beginPath(); ctx.moveTo(x - f * 0.78, 1.05); ctx.quadraticCurveTo(x - f * 0.95, 0.85 + Math.sin(sheet.time * 3) * 0.05, x - f * 0.9, 0.6); ctx.stroke();
    ctx.restore();
  }
  function drawFlag(a, p) {
    const x = p.x + p.facing * 0.32, y = p.y + 0.95;
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = a.lw(1);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 1.25); ctx.stroke();
    ctx.fillStyle = "#e9c14a"; ctx.beginPath(); const w = Math.sin(sheet.time * 3) * 0.04; ctx.moveTo(x, y + 1.25); ctx.lineTo(x + 0.42, y + 1.14 + w); ctx.lineTo(x, y + 1.0); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawJarPerson(a, p) {
    drawPerson(a, { ...p, pose: p.pose === "walk" ? "walk" : p.pose });
    const hx = p.x, hy = p.y + p.h * 1.0;
    ctx.save(); ctx.fillStyle = "#9a6a48"; ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.9);
    ctx.beginPath(); ctx.ellipse(hx, hy + 0.1, 0.16, 0.13, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillRect(hx - 0.06, hy + 0.2, 0.12, 0.05); ctx.restore();
  }

  // 4) 밤 색조 (그린 것 위에만)
  sheet.layer((a) => {
    const n = nightness();
    if (n <= 0.01) return;
    ctx.save(); ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = `rgba(24,32,62,${0.68 * n})`; ctx.fillRect(0, 0, a.W, a.H);
    ctx.restore();
  }, { screen: true });

  // 5) 하늘 (그린 것 뒤로)
  sheet.layer((a) => {
    const n = nightness(), sn = sun();
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    // 별 (가까운 것부터: destination-over 이므로 먼저 그린 것이 위)
    if (n > 0.05) {
      const L = lst();
      const toXY = (st, extra = 0) => { const ang = (90 + (L - st.ra * 15) + extra) * D2R; const r = st.p * KS * 1.0 * (18 / (90 * KS)) * 0 + st.p * KS; return [POLE[0] + Math.cos(ang) * r * 1.0, POLE[1] + Math.sin(ang) * r * 1.0]; };
      for (const st of stars) {
        const [x, y] = toXY(st);
        if (y < 0) continue;
        const rr = Math.max(0.6, 3.1 - st.mag * 0.55);
        ctx.fillStyle = `rgba(250,244,220,${n * Math.min(1, 1.25 - st.mag * 0.17)})`;
        ctx.beginPath(); ctx.arc(x, y, a.px(rr), 0, 7); ctx.fill();
      }
      if (S.trails) {
        ctx.lineWidth = a.px(1);
        for (const st of stars) { if (st.mag > 4.2) continue; const ang = (90 + (L - st.ra * 15)) * D2R, r = st.p * KS; ctx.strokeStyle = `rgba(250,240,210,${0.5 * n})`; ctx.beginPath(); ctx.arc(POLE[0], POLE[1], r, ang - 50 * D2R, ang); ctx.stroke(); }
      }
      // 북극성
      const dip = named.slice(0, 7).map(([ra, dec]) => toXY({ ra, p: 90 - dec }));
      ctx.strokeStyle = `rgba(250,240,210,${0.35 * n})`; ctx.lineWidth = a.px(1);
      ctx.beginPath(); dip.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.lineTo(dip[0][0], dip[0][1]); ctx.stroke();
      S._dip = dip;
      ctx.fillStyle = `rgba(255,248,226,${n})`; ctx.beginPath(); ctx.arc(POLE[0], POLE[1], a.px(3.4), 0, 7); ctx.fill();
      // 달
      const mx = -16 + (hour() < 12 ? hour() + 24 : hour()) * 0.4 - 8, my = 21;
      ctx.fillStyle = `rgba(246,236,206,${n})`; ctx.beginPath(); ctx.arc(mx, my, 0.9, 0, 7); ctx.fill();
    }
    // 구름
    for (const c of clouds) {
      const cx = ((c.x + sheet.time * c.v + 48) % 96) - 48;
      ctx.fillStyle = mixc("#fbf6ea", "#3a4468", n); ctx.globalAlpha = 0.75 - n * 0.5;
      ctx.beginPath(); for (const [dx, dy, r] of c.blobs) { ctx.moveTo(cx + dx + r, c.y + dy); ctx.arc(cx + dx, c.y + dy, r, 0, 7); } ctx.fill();
      ctx.fillStyle = mixc("#d9cfbd", "#2a3152", n); ctx.globalAlpha = 0.5 - n * 0.35;
      ctx.beginPath(); for (const [dx, dy, r] of c.blobs) { ctx.moveTo(cx + dx + r * 1.02, c.y + dy - 0.25); ctx.arc(cx + dx, c.y + dy - 0.25, r * 1.02, 0, 7); } ctx.fill();
      ctx.globalAlpha = 1;
    }
    // 해
    if (sn.alt > -0.05) {
      const sx = -Math.cos(sn.th) * 24, sy = 4 + Math.sin(sn.th) * 24 * 0.95;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 4.5);
      g.addColorStop(0, `rgba(248,206,120,${0.55 * (1 - n)})`); g.addColorStop(1, "rgba(248,206,120,0)");
      ctx.fillStyle = `rgba(232,128,70,${0.9 * (1 - n)})`; ctx.beginPath(); ctx.arc(sx, sy, 0.95, 0, 7); ctx.fill();
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, 7); ctx.fill();
    }
    ctx.restore();
    // 하늘 바탕 (화면 좌표)
    a.screen((c) => {
      c.globalCompositeOperation = "destination-over";
      const [, hy] = a.w2s(0, 0), [, ty] = a.w2s(0, 26);
      const g = c.createLinearGradient(0, ty, 0, hy);
      const dawn = smooth(0, 0.25, 1 - Math.abs(n - 0.5) * 2) * 0.7;
      g.addColorStop(0, mixc(mixc("#cdd8d6", "#141c38", n), "#c9a4a0", dawn * 0.4));
      g.addColorStop(0.6, mixc(mixc("#e3e2d2", "#232c50", n), "#e6b48c", dawn * 0.6));
      g.addColorStop(1, mixc(mixc("#efe5cf", "#323b5e", n), "#efc49a", dawn));
      c.fillStyle = g; c.fillRect(0, 0, a.W, a.H);
    });
  });

  // 6) 빛 (밤 등불, 조명)
  sheet.layer((a) => {
    const n = nightness();
    if (n < 0.2) return;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (const p of sheet.people) {
      if (!p.visible || !p.lantern) continue;
      let x = p.x + p.facing * 0.3, y = p.y + 0.9;
      if (p === obs && p.x > -2.2 && p.y > 0.5) { const c = Math.cos(towerAngle()), s = Math.sin(towerAngle()); [x, y] = [x * c - y * s, x * s + y * c]; }
      const g = ctx.createRadialGradient(x, y, 0, x, y, 2.2);
      g.addColorStop(0, `rgba(255,190,90,${0.45 * n})`); g.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
    }
    if (S.era === "today") { // 야간 경관 조명
      for (const x of [-4.4, 4.4]) {
        const g = ctx.createRadialGradient(0, 3.5, 0, 0, 3.5, 6.5);
        g.addColorStop(0, `rgba(255,196,110,${0.18 * n})`); g.addColorStop(1, "rgba(255,196,110,0)");
        ctx.fillStyle = g; ctx.save(); ctx.rotate(towerAngle()); ctx.fill(silhouette); ctx.restore();
        const cone = new Path2D(); cone.moveTo(x, 0.2); cone.lineTo(x * 0.1 - 1.6 * Math.sign(x), 9.6); cone.lineTo(x * 0.1 + 1.0 * Math.sign(x), 9.6); cone.closePath();
        const cg = ctx.createLinearGradient(x, 0, 0, 9); cg.addColorStop(0, `rgba(255,210,140,${0.22 * n})`); cg.addColorStop(1, "rgba(255,210,140,0)");
        ctx.fillStyle = cg; ctx.fill(cone);
      }
    }
    ctx.restore();
  });

  // 7) 이름표, 치수선, 각도
  const labelsOn = () => !root.querySelector(".pins").classList.contains("off");
  function dimV(a, x, y0, y1, label, side = -1) {
    const p = new Path2D(); p.moveTo(x, y0); p.lineTo(x, y1);
    const t = a.px(5);
    p.moveTo(x - t, y0 + t); p.lineTo(x, y0); p.lineTo(x + t, y0 + t);
    p.moveTo(x - t, y1 - t); p.lineTo(x, y1); p.lineTo(x + t, y1 - t);
    p.moveTo(x - a.px(8), y0); p.lineTo(x + a.px(8), y0); p.moveTo(x - a.px(8), y1); p.lineTo(x + a.px(8), y1);
    a.ink(p, 0.8, "#7a3424", 0.9);
    a.text(label, x + side * a.px(8), (y0 + y1) / 2, { size: 13, col: "#7a3424", rot: -Math.PI / 2, base: side < 0 ? "bottom" : "top" });
  }
  function dimH(a, x0, x1, y, label) {
    const p = new Path2D(); p.moveTo(x0, y); p.lineTo(x1, y);
    const t = a.px(5);
    p.moveTo(x0 + t, y + t); p.lineTo(x0, y); p.lineTo(x0 + t, y - t);
    p.moveTo(x1 - t, y + t); p.lineTo(x1, y); p.lineTo(x1 - t, y - t);
    a.ink(p, 0.8, "#7a3424", 0.9);
    a.text(label, (x0 + x1) / 2, y + a.px(9), { size: 12.5, col: "#7a3424" });
  }
  function leader(a, x, y, tx, ty, txt, opt = {}) {
    const p = new Path2D(); p.moveTo(x, y); p.lineTo(tx, ty);
    a.ink(p, 0.7, INK, 0.75);
    a.dots([[x, y]], 2, INK, 0.9);
    a.text(txt, tx + (tx > x ? a.px(5) : -a.px(5)), ty, { size: opt.size || 21, font: "Nanum Pen Script", weight: 400, align: tx > x ? "left" : "right", col: opt.col || INK });
  }
  sheet.layer((a) => {
    const n = nightness(), sn = sun();
    const on = labelsOn();
    const ang = towerAngle();
    const s = api.cam.s;
    const inkc = n > 0.6 ? "#f1e6cc" : INK;
    if (on) {
      ctx.save(); ctx.rotate(ang);
      // 치수
      if (s > 26 && n < 0.5) {
        dimV(a, -4.6, 0, CR[1][1], "높이 약 9.2m (자료마다 9.07~9.4m)");
        dimV(a, 3.35, BASE, Y_TOP, "원통부 27단 · 8.08m", 1);
        if (s > 95) {
          dimH(a, -R(0), R(0), BASE + 0.22, "아래 둘레 16m (지름 약 5.1m)");
          dimH(a, -R(26.6), R(26.6), Y_TOP - 0.24, "꼭대기 둘레 9.2m");
          dimV(a, -R(14) - 0.32, Y_W0, Y_W1, "창 약 95cm");
        }
      }
      // 단 번호
      if (s > 55) {
        for (let c = 0; c < NC; c++) {
          const y = (yC(c) + yC(c + 1)) / 2;
          a.text(String(c + 1), R(c + 0.5) + 0.12, y, { size: 10.5, col: "#6b5a44", align: "left", weight: 700 });
        }
      }
      ctx.restore();
      // 손글씨 이름표 (확대했을 때)
      if (s > 34 && !S.sunStudy) {
        ctx.save(); ctx.rotate(ang);
        if (S.cutX > -1.0) leader(a, -1.2, 2.7, -6.2, 3.3, "12단까지 흙과 잡석으로 채움", { col: inkc });
        leader(a, -2.25, (Y_W0 + Y_W1) / 2 + 0.2, -6.2, 6.0, "창 (13~15단, 남동 16°)", { col: inkc });
        if (S.cutX > 0.5) leader(a, 0.5, beams[0].y[1] + 0.12, 4.6, 6.4, "안쪽 정자석 (19·20단)", { col: inkc });
        if (S.cutX > -0.4) leader(a, -0.48, beams[1].y[1] + 0.12, -6.2, 8.4, "안쪽 정자석 (25·26단)", { col: inkc });
        leader(a, 1.3, CR[1][1] - 0.1, 4.4, 10.2, "꼭대기 정자석 2단", { col: inkc });
        leader(a, 2.7, 0.55, 5.6, 1.6, "기단 2단 (한 변 5.36m, 5.18m)", { col: inkc });
        if (S.era === "silla") leader(a, -3.0, 2.0, -6.4, 1.6, "바깥 사다리 (전해지는 해석)", { col: inkc });
        ctx.restore();
        leader(a, -2.2, -0.9, -5.6, -1.05, "잡석과 받침돌로 다진 기초", { col: "#3b2f22", size: 20 });
      }
    }
    // 햇빛 실험 각도
    if (S.sunStudy || (on && s > 150)) {
      const b = windowBeam(sn);
      ctx.save(); ctx.rotate(ang);
      const ox = -R(13.5), oy = Y_W0;
      if (sn.alt > 0 && sn.th < Math.PI / 2) {
        const L = 2.6;
        const p = new Path2D();
        p.moveTo(ox - L, oy); p.lineTo(ox, oy);
        p.moveTo(ox, oy); p.lineTo(ox - Math.cos(sn.th) * L, oy + Math.sin(sn.th) * L);
        a.ink(p, 0.9, "#b5452f", 0.9);
        const arc = new Path2D(); arc.arc(ox, oy, 1.1, Math.PI - sn.th, Math.PI, false);
        a.ink(arc, 0.9, "#b5452f", 0.9);
        const deg = Math.round(sn.th / D2R);
        a.text(`${deg}°`, ox - 1.45 * Math.cos(sn.th / 2), oy + 1.45 * Math.sin(sn.th / 2), { size: 20, font: "Nanum Pen Script", weight: 400, col: "#b5452f" });
        const msg = !b ? "빛이 창에 닿지 않아요" : b.blocked ? "빛이 벽 두께에 막혀 안까지 못 들어와요" : `빛이 바닥 ${Math.round((b.patch[1] - b.patch[0]) * 100)}cm까지 닿아요`;
        a.text(msg, ox - 2.6, oy - 0.45, { size: 19, font: "Nanum Pen Script", weight: 400, col: "#b5452f", align: "left" });
      }
      ctx.restore();
    }
    // 북극성 고도 (밤)
    if (n > 0.5 && on) {
      const p = new Path2D(); p.moveTo(EYE[0], EYE[1]); p.lineTo(EYE[0] + 9, EYE[1]); p.moveTo(EYE[0], EYE[1]); p.lineTo(POLE[0], POLE[1]);
      ctx.setLineDash([a.px(4), a.px(4)]); a.ink(p, 0.8, "#f1e6cc", 0.7 * n); ctx.setLineDash([]);
      const arc = new Path2D(); arc.arc(EYE[0], EYE[1], 4, 0, LAT * D2R); a.ink(arc, 0.8, "#f1e6cc", 0.8 * n);
      a.text("북극성", POLE[0] + a.px(10), POLE[1], { size: 22, font: "Nanum Pen Script", weight: 400, col: "#fbf2d8", align: "left", alpha: n });
      a.text("고도 약 35.8° = 경주의 위도", EYE[0] + 4.6, EYE[1] + 1.25, { size: 19, font: "Nanum Pen Script", weight: 400, col: "#fbf2d8", align: "left", alpha: n });
      if (S._dip) { const cx = S._dip.reduce((s, p) => s + p[0], 0) / 7, cy = S._dip.reduce((s, p) => s + p[1], 0) / 7; a.text("북두칠성", cx, cy - 1.6, { size: 20, font: "Nanum Pen Script", weight: 400, col: "#fbf2d8", alpha: n * 0.9 }); }
      if (S.trails) a.text("별은 북극성을 중심으로 돌아요 (한 시간에 15°)", POLE[0] - 2, POLE[1] + 7.5, { size: 19, font: "Nanum Pen Script", weight: 400, col: "#fbf2d8", alpha: n });
    }
    // 기울기 (오늘날)
    if (S.era === "today" && on && s > 24) {
      const top = [Math.sin(TILT) * CR[1][1], Math.cos(TILT) * CR[1][1]];
      const p = new Path2D(); p.moveTo(0, BASE); p.lineTo(0, CR[1][1] + 0.6);
      ctx.setLineDash([a.px(3), a.px(4)]); a.ink(p, 0.9, "#2f4a6b", 0.9); ctx.setLineDash([]);
      a.text("연직선 · 북쪽으로 약 22.6cm 기울어짐 (2021년 측정, 그림도 실제 비율)", -1.9, CR[1][1] + 0.3, { size: 18, font: "Nanum Pen Script", weight: 400, col: n > 0.6 ? "#cfe0f5" : "#2f4a6b", align: "right" });
    }
    // 지진 무게중심 표시
    if (S.quake >= 0) {
      ctx.save(); ctx.rotate(ang);
      const cy = 2.6;
      const p = new Path2D(); p.arc(0, cy, a.px(9), 0, 7); p.moveTo(-a.px(13), cy); p.lineTo(a.px(13), cy); p.moveTo(0, cy - a.px(13)); p.lineTo(0, cy + a.px(13));
      a.ink(p, 1.3, "#b5452f", 1);
      a.text("무게중심은 아래쪽 (위치는 설명용)", a.px(16), cy, { size: 19, font: "Nanum Pen Script", weight: 400, col: "#b5452f", align: "left" });
      ctx.restore();
      // 땅의 떨림 선
      const t = sheet.time - S.quake;
      const w = new Path2D();
      for (let k = 0; k < 3; k++) { for (let x = -12; x <= 12; x += 0.3) { const y = -0.3 - k * 0.5 + Math.sin(x * 2 - t * 14 + k) * 0.08 * Math.exp(-t / 3); x === -12 ? w.moveTo(x, y) : w.lineTo(x, y); } }
      a.ink(w, 0.9, "#7a3424", 0.7);
    }
  });

  // ---------- 자르는 선 손잡이 ----------
  const handle = document.createElement("div");
  handle.className = "cut-handle";
  handle.innerHTML = `<span>⇆ 자르는 선</span>`;
  root.appendChild(handle);
  let dragCut = false;
  handle.addEventListener("pointerdown", (e) => { e.stopPropagation(); dragCut = true; handle.setPointerCapture(e.pointerId); });
  handle.addEventListener("pointermove", (e) => {
    if (!dragCut) return;
    const r = root.getBoundingClientRect();
    const [wx, wy] = api.s2w(e.clientX - r.left, e.clientY - r.top);
    const ang = -towerAngle();
    S.cutX = Math.max(-3.2, Math.min(3.2, wx * Math.cos(ang) - wy * Math.sin(ang)));
  });
  handle.addEventListener("pointerup", () => (dragCut = false));
  sheet.layer((a) => {
    const ang = towerAngle(), yy = CR[1][1] + 0.75;
    const x = S.cutX * Math.cos(ang) - yy * Math.sin(ang), y = S.cutX * Math.sin(ang) + yy * Math.cos(ang);
    const [sx, sy] = a.w2s(x, y);
    handle.style.transform = `translate(${sx}px, ${sy}px)`;
  }, { screen: true });

  // ---------- 시계 표시 ----------
  const clock = document.createElement("div");
  clock.className = "ov clockpill";
  root.appendChild(clock);
  let lastClock = "";
  function clockText() {
    const h = hour(), hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 10) * 10;
    const ampm = hh < 12 ? "오전" : "오후", h12 = hh % 12 === 0 ? 12 : hh % 12;
    return `${S.era === "silla" ? "신라 · 7세기" : "오늘날"} · ${SEASON_NAME[S.season]} · ${ampm} ${h12}시 ${String(mm).padStart(2, "0")}분`;
  }

  // ---------- 매 프레임 ----------
  sheet.onTick((dt, t) => {
    for (const p of sheet.people) if (p.visible || p.bike) p.step(dt);
    for (const b of birds) { b.x += b.v * dt; if (b.x > 48) { b.x = -48; b.y = 11 + Math.random() * 6; } }
    const txt = clockText();
    if (txt !== lastClock) { clock.textContent = txt; lastClock = txt; }
  });

  // ---------- 핀 ----------
  const sec = () => true;
  const P = (n, x, y, title, text, fig, opt = {}) => sheet.pin({ n, x, y, title, text, fig, zoom: opt.zoom, when: opt.when });
  P(1, -2.3, 0.4, "기단", "땅 위에 정사각형 돌 2단을 놓았어요. 아래 단은 한 변 5.36m, 위 단은 5.18m이고 두 단 모두 높이 39.5cm예요. 기단의 남쪽 변은 정남에서 동쪽으로 19° 돌아가 있어요.", "기단 남쪽 변: 정남에서 동쪽으로 19°", { zoom: 4 });
  P(2, 1.95, 2.6, "원통부 27단", "높이 약 30cm인 부채꼴 돌을 27단 쌓았어요. 27단의 높이는 8.08m예요. 둘레는 맨 아래가 16m, 14단이 11.7m, 27단이 9.2m라서 아래가 불룩한 병 모양이 돼요. 원통부에 쓰인 돌은 362개로 알려져 있어요.", "16m → 11.7m → 9.2m", { zoom: 7, when: () => 1.95 > S.cutX });
  P(3, -0.7, 2.5, "흙으로 채운 아랫부분", "속은 12단까지 흙과 잡석으로 채워져 있어요. 무게가 아래에 몰려 무게중심이 낮아지기 때문에, 2016년 규모 5.8 지진 때도 크게 다치지 않은 이유로 꼽혀요. 언제부터 채워졌는지는 확실하지 않아요.", "12단까지 채움", { zoom: 5, when: () => -0.7 < S.cutX });
  P(4, -2.05, 5.0, "창", "13단에서 15단에 걸쳐 한 변 약 95cm의 네모난 창이 있어요. 정남이 아니라 남쪽에서 동쪽으로 약 16° 돌아간 방향이에요. 사다리를 걸쳐 이 창으로 드나들었다고 보는 해석이 많아요.", "13~15단 · 약 95cm", { zoom: 3.2 });
  P(5, -1.3, Y_W0 - 0.1, "창 아래 평판석", "창의 아랫변은 커다란 판돌로 되어 있어서 안쪽으로 깊게 들어와요. 창으로 들어온 사람이 발을 딛기 좋은 자리예요.", "", { zoom: 2.6, when: () => -1.3 < S.cutX });
  P(6, 0.75, beams[0].y[1] + 0.15, "안쪽 정자석 (19·20단)", "19단과 20단에는 긴 돌을 우물 정(井) 자 모양으로 걸쳐 놓았어요. 원통을 안에서 붙잡아 주는 구조로, 지진에 강한 이유 중 하나로 꼽혀요. 안쪽에서 오르내릴 때 발판으로 썼을 거라는 해석도 있어요.", "井 자 모양 돌", { zoom: 2.8, when: () => 0.75 < S.cutX + 1.2 });
  P(7, -0.75, beams[1].y[1] + 0.15, "안쪽 정자석 (25·26단)", "25단과 26단에도 같은 방식의 정자석이 있어요. 두 곳의 정자석이 위아래에서 원통을 단단히 묶어 줘요.", "", { zoom: 2.8, when: () => -0.75 < S.cutX });
  P(8, 1.25, CR[1][1] + 0.05, "꼭대기 정자석", "맨 위에는 긴 돌 네 개를 井 자로 짠 정자석이 2단으로 놓여 있어요. 2016년 지진 때 이 정자석의 남동쪽 모서리가 약 5cm 더 벌어진 것이 확인됐어요.", "2016년 지진: 5cm 벌어짐", { zoom: 2.6 });
  P(9, 0.2, Y_TOP - 0.12, "꼭대기 판석", "27단의 동쪽 절반은 판돌로 덮여 있어요. 나머지 절반에는 나무판을 깔았을 것으로 짐작해요. 이 그림에서는 동쪽 절반이 잘려 나간 쪽이라 점선으로 그렸어요.", "추정: 나머지 절반은 나무판", { zoom: 2.4, when: () => 0.2 < S.cutX });
  P(10, 0.4, -0.75, "땅 속 기초", "땅속에는 잡석과 목침 크기의 받침돌이 깔려 있고, 기단 서쪽으로는 자연석이 일렬로 놓여 있어요. 땅을 1.5m 넘게 파고 모래와 자갈을 깔았다는 설명도 있지만, 이 그림의 깊이는 설명용이에요.", "", { zoom: 5 });
  P(11, -2.95, 1.8, "바깥 사다리", "바깥에서 창까지 사다리를 걸치고 올랐다는 해석이에요. 실제 사다리가 남아 있지는 않아요. 그림의 사다리는 이해를 돕기 위한 상상이에요.", "전해지는 해석", { zoom: 6, when: () => S.era === "silla" });
  P(12, 1.35, 6.8, "돌 하나하나", "돌은 바깥면만 둥글게 다듬고, 안쪽 끝은 다듬지 않아 들쭉날쭉해요. 접착제 없이 서로 엇갈려 쌓아 무게로 버티는 구조예요. 크게 확대하면 단 번호와 돌 이음이 보여요.", "", { zoom: 2.2, when: () => 1.35 > S.cutX });

  // ---------- 장면 바꾸기 ----------
  function note(title, text) { sheet.showNote({ no: "장면", title, text }); }
  sheet.setActions([
    { label: "신라 시대로", sub: "관측하러 오르는 일관과 서기 (상상 장면)", run: () => { S.era = "silla"; applyEra(); note("신라 시대 (7세기)", "선덕여왕 때(632~647) 세운 것으로 전해져요. 사람을 눌러 따라가 보세요. 일관이 창으로 들어가 안쪽 사다리로 꼭대기까지 올라가요."); } },
    { label: "오늘날로", sub: "울타리, 여행객, 해설사, 자전거", run: () => { S.era = "today"; applyEra(); note("오늘날", "지금은 안에 들어갈 수 없어요. 탑은 북쪽으로 약 22.6cm 기울어 있는데, 그림도 실제 비율대로 살짝 기울였어요. 밤에는 조명이 켜져요."); } },
    { label: "낮 ↔ 밤", sub: "밤에는 별과 북극성이 보여요", run: () => { const nh = nightness() > 0.5 ? 10 : 22; setHour(nh); } },
    { label: "별의 자취 보기", sub: "북극성을 중심으로 도는 별", run: () => { S.trails = !S.trails; if (nightness() < 0.5) setHour(22); sheet.flyTo({ x: 9, y: 14, h: 30 }, 1400); } },
    { label: "햇빛 실험: 동지 정오", sub: "태양 고도 약 31°", run: () => sunExp("winter") },
    { label: "햇빛 실험: 춘분 정오", sub: "태양 고도 약 54°", run: () => sunExp("spring") },
    { label: "햇빛 실험: 하지 정오", sub: "태양 고도 약 78°", run: () => sunExp("summer") },
    { label: "계절: 가을 (추분)", sub: "오늘날이면 핑크뮬리가 피어요", run: () => { S.season = "autumn"; } },
    { label: "지진 흔들기", sub: "2016년 규모 5.8 지진을 떠올리며", run: quake },
    { label: "겉모습만 / 속만 보기", sub: "자르는 선을 끝으로 옮겨요", run: () => { S.cutX = S.cutX > -3 ? -3.2 : 3.2; } },
    { label: "관측자 따라가기", sub: "카메라가 일관을 따라가요", run: () => { if (S.era !== "silla") { S.era = "silla"; applyEra(); } followObs(); } },
  ]);
  function sunExp(season) {
    S.season = season; S.sunStudy = true; setHour(12); sheet.setSpeed(0);
    sheet.flyTo({ x: -2.2, y: 4.9, h: 5.2 }, 1200);
    const alt = Math.round(90 - LAT + DEC[season]);
    const b = windowBeam(sun());
    const res = !b ? "빛이 창에 닿지 않아요." : b.blocked ? "해가 너무 높아서 빛이 벽 두께에 막혀요. 창 안쪽 바닥은 그늘이에요." : `빛이 창을 지나 안쪽 바닥을 약 ${Math.round((b.patch[1] - b.patch[0]) * 100)}cm 비춰요.`;
    note(`${SEASON_NAME[season]} 정오 · 태양 고도 약 ${alt}°`, `${res} 그림 속 수치는 단면을 단순화해 계산한 값이에요. 첨성대가 절기를 재는 데 쓰였다는 주장도 있지만 확실하지 않은 해석이에요. 시간을 다시 흐르게 하려면 1× 버튼을 누르세요.`);
  }
  function quake() {
    S.quake = sheet.time; if (sheet.speed === 0) sheet.setSpeed(1);
    sheet.flyTo({ x: 0, y: 4.6, h: 13 }, 700);
    note("지진 흔들기", "2016년 9월 12일 규모 5.8 지진 때 첨성대는 북쪽으로 약 2cm 더 기울고 꼭대기 정자석 모서리가 5cm 벌어졌지만 무너지지 않았어요. 흙으로 채운 아랫부분 덕에 무게중심이 낮고, 둥근 단면과 안쪽 정자석이 버텨 준 덕분으로 분석돼요. 흔들림은 과장해서 보여 줘요.");
  }
  function followObs() { if (sheet.speed === 0) sheet.setSpeed(1); sheet.follow(obs, 6); }
  // 계절 버튼 그룹 (메뉴 외에 빠르게)
  // ---------- 둘러보기 ----------
  sheet.setTour([
    { title: "별을 보던 돌탑?", text: "경주 시내 한가운데, 대릉원과 월성 사이 평지에 선 돌탑이에요. 신라 선덕여왕 때 세워진 것으로 전해지고, 흔히 동양에서 가장 오래된 천문대로 불려요. 왼쪽 절반은 잘라서 속을, 오른쪽 절반은 겉모습을 보여 줘요.", view: { x: -0.6, y: 4.9, h: 13.5 }, enter: () => { S.era = "silla"; applyEra(); setHour(10); sheet.setSpeed(1); S.sunStudy = false; } },
    { title: "기단: 정사각형 받침", text: "정사각형 돌 2단이 원통을 받쳐요. 한 변 5.36m, 5.18m. 남쪽 변이 정남에서 동쪽으로 19° 돌아가 있어서, 방위를 일부러 맞춘 것인지 연구자들이 궁금해해요.", view: { x: 0, y: 0.6, h: 4.2 } },
    { title: "27단, 병 모양 몸통", text: "부채꼴 돌을 27단 쌓아 8.08m. 둘레가 16m에서 9.2m로 줄어드는데, 아래쪽이 더 빨리 줄어들어 부드러운 병 모양이 돼요. 원통부의 돌은 362개로 알려져 있어요.", view: { x: 1.4, y: 4.6, h: 9.5 }, place: "오른쪽 겉모습" },
    { title: "속은 12단까지 흙", text: "안쪽 아랫부분은 흙과 잡석으로 꽉 차 있어요. 덕분에 무게중심이 낮아 지진에 잘 버텨요. 창의 아랫변과 흙 바닥 높이가 거의 같다는 점도 눈여겨보세요.", view: { x: -0.8, y: 2.8, h: 5.4 }, place: "왼쪽 단면" },
    { title: "13~15단의 창", text: "한 변 약 95cm. 바깥에 사다리를 걸치고 이 창으로 들어갔다는 해석이 많아요. 일관을 눌러 따라가 보세요.", view: { x: -2.4, y: 4.6, h: 4 }, tag: "사람을 누르면 따라가요" },
    { title: "안쪽의 井 자 돌", text: "19·20단과 25·26단에 긴 돌을 井 자로 걸쳤어요. 원통을 안에서 붙잡는 구조이고, 오르내릴 때 발판이 되었을 수도 있어요.", view: { x: 0, y: 7.4, h: 4.2 } },
    { title: "꼭대기에서 하늘 보기", text: "맨 위 정자석 2단 안쪽이 관측하던 자리로 여겨져요. 밤에는 북극성이 경주의 위도와 같은 약 35.8° 높이에 떠요.", view: { x: 4, y: 12, h: 18 }, enter: () => setHour(22) },
    { title: "햇빛 실험", text: "정오의 해는 동지 약 31°, 춘분 약 54°, 하지 약 78° 높이에 떠요. 해가 낮을수록 빛이 창 안쪽 깊이 들어와요. 장면 바꾸기 메뉴에서 직접 비교해 보세요.", view: { x: -2.2, y: 4.9, h: 5.2 }, enter: () => { S.season = "winter"; S.sunStudy = true; setHour(12); sheet.setSpeed(0); } },
    { title: "오늘의 첨성대", text: "지금은 북쪽으로 약 22.6cm 기울어 있어요. 2016년 지진 때 2cm 더 기울었지만 무너지지 않았어요. 기단 북쪽 땅이 조금씩 가라앉고 있어 꾸준히 살피고 있어요.", view: { x: 0, y: 5, h: 14 }, enter: () => { S.era = "today"; applyEra(); S.sunStudy = false; S.season = "spring"; setHour(15); sheet.setSpeed(1); } },
    { title: "정말 천문대였을까?", text: "천문대라는 설이 가장 널리 알려졌지만, 꼭대기가 좁고 오르내리기 불편해 상징적인 제단이나 기념물이었다는 주장도 있어요. 아래 글에서 여러 해석을 비교해 보세요.", view: { x: -0.6, y: 4.9, h: 13.5 }, enter: () => { S.era = "silla"; applyEra(); } },
  ]);

  // ---------- 시작 ----------
  const fontsReady = Promise.race([
    Promise.all(["21px 'Nanum Pen Script'", "700 13px 'Gowun Batang'", "800 16px 'Nanum Myeongjo'"].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  fontsReady.then(() => sheet.start());
  window.__cheom = { S, sheet, sun, setHour, windowBeam };
})();
