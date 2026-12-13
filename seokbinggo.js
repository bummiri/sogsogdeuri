// 경주 석빙고: 먹선과 담채로 그린 세로 단면도
// 좌표: 미터. x<0 남쪽(출입구, 월성 안쪽), x>0 북쪽(성둑 바깥). y=0 출입구 앞 땅.
(function () {
  const { createSheet, drawPerson, scriptedPerson, rng, noise1, wobble, toPath, rect, inkPoly, inkLine, INK } = Sog;
  const D2R = Math.PI / 180;

  // ---------- 치수 (국가유산 지식이음 · 국가유산청) ----------
  const LEN = 18.8;            // 빙실 길이 1,880cm
  const WID = 5.94;            // 너비 594cm
  const HGT = 4.97;            // 높이 497cm (가장 높은 곳)
  const DOOR_W = 2.01, DOOR_H = 1.78; // 출입구
  const SLOPE = Math.tan(3.5 * D2R);  // 바닥 경사 약 3~5°
  const FL0 = -1.6;            // 남쪽 바닥 높이 (그림용)
  const floorY = (x) => FL0 - Math.max(0, Math.min(LEN, x)) * SLOPE;
  const CEIL = floorY(LEN) + HGT; // 천장 꼭대기
  const SW = 1.2, NW = 0.8;    // 남벽, 북벽 두께 (그림용)
  const RIBS = [1.6, 5.2, 8.8, 12.4, 16.0];
  const VENTS = [3.4, 10.6, 17.4];
  const SLAB = 0.45, CLAY = 0.6;
  const STAIR_N = 8, STAIR_T = 0.3, STAIR_R = -floorY(STAIR_N * STAIR_T) / STAIR_N;

  const root = document.getElementById("sheet");
  const sheet = createSheet(root, {
    world: { x0: -46, x1: 48, y0: -13, y1: 20 },
    home: { x: 8.6, y: 1.2, h: 15 },
    minH: 1.4,
    title: "석빙고 잘라 보기",
    subject: "경주 석빙고 · 보물",
    drawing: "세로 단면도 · 남북 방향",
    hint: "끌어서 옮기기 · 휠이나 두 손가락으로 확대 · 위쪽 달력으로 계절을 바꿔요",
    backHref: "index.html",
  });
  const { api } = sheet;
  const ctx = api.ctx;

  // ---------- 상태 ----------
  const S = {
    era: "joseon",
    m0: 0.15,            // 시작 달 (0 = 1월 초)
    ventsOpen: true,
    straw: true,
    inset: false,
    trap: 0,             // 환기구를 막았을 때 천장 아래 고인 더운 공기 (0~1)
    loss: 0,             // 추가로 녹아 없어진 얼음 비율
    lastY: 0,
  };
  const month = () => ((((S.m0 + sheet.time / 8) % 12) + 12) % 12);
  const setMonth = (m) => { S.m0 = m - sheet.time / 8; S.loss = 0; S.trap = 0; };
  // 12월 1일부터 센 달 수
  const cyc = () => (month() - 11 + 12) % 12;
  const PH = { fill: [0, 1.8], closed: [1.8, 3.65], dist: [3.65, 10.75], empty: [10.75, 12] };
  const phase = () => { const y = cyc(); return y < 1.8 ? "fill" : y < 3.65 ? "closed" : y < 10.75 ? "dist" : "empty"; };
  const baseStock = () => {
    const y = cyc();
    if (y < 1.8) return y / 1.8;
    if (y < 3.65) return 1;
    if (y < 10.75) return 1 - ((y - 3.65) / (10.75 - 3.65)) * 0.95;
    return 0;
  };
  const stock = () => (S.era === "today" ? 0 : Math.max(0, baseStock() - S.loss));
  const heat = () => 0.5 - 0.5 * Math.cos((2 * Math.PI * (month() - 0.55)) / 12); // 0 한겨울, 1 한여름
  const meltRate = () => {
    if (stock() <= 0.001) return 0;
    let r = 0.15 + heat() * 0.85;
    if (!S.ventsOpen) r *= 1 + S.trap * 1.4;
    if (!S.straw) r *= 2.4;
    return r;
  };
  const doorOpen = () => S.era === "today" ? false : phase() === "fill" || phase() === "dist" || phase() === "empty";
  const MONTH_NAME = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"];
  const PHASE_NAME = { fill: "얼음 캐서 쌓는 때 (장빙)", closed: "문을 닫고 지키는 때", dist: "얼음을 꺼내 나누는 때 (반빙)", empty: "빈 빙고를 손보는 때" };

  const mix = (a, b, t) => a + (b - a) * t;
  const hex = (h) => h[0] === "#" ? [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] : h.match(/[\d.]+/g).slice(0, 3).map(Number);
  const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], t))).join(",")})`; };
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const winterish = () => { const m = month(); return m < 1.9 || m > 11.4; };
  const season = () => { const m = month(); return m < 2 || m >= 11.4 ? "winter" : m < 5 ? "spring" : m < 8.6 ? "summer" : "autumn"; };

  // ---------- 지형 ----------
  function surface(x) {
    if (x < -27.5) return -7.0;
    if (x < -21) return mix(-7.0, 0, smooth(-27.5, -21, x));
    if (x < -1.2) return 0;
    if (x < 23) return 3.6 + 1.7 * Math.sin(Math.min(1, (x + 1.2) / 18) * Math.PI / 2) + noise1(x * 0.4, 3) * 0.06;
    if (x < 32) return mix(5.3, -6.5, smooth(23, 32, x));
    if (x < 36) return -7.0;
    return -6.0;
  }
  const R0 = rng(41);
  const terrPts = [[-48, -13]];
  for (let x = -48; x <= 48.01; x += 0.25) {
    if (Math.abs(x + 1.2) < 0.13) { terrPts.push([-1.2, 0], [-1.2, surface(-1.19)]); continue; }
    terrPts.push([x, surface(x)]);
  }
  terrPts.push([48, -13]);
  const terrain = toPath(terrPts, true);
  const ridgeLine = toPath(wobble(terrPts.slice(1, -1), { amp: 0.02, step: 0.4, seed: 7 }));
  const soilDots = [];
  while (soilDots.length < 2600) { const x = -46 + R0() * 94, y = -13 + R0() * 19; if (y < surface(x) - 0.08) soilDots.push([x, y]); }
  const pebbles = Array.from({ length: 140 }, () => {
    let x, y; do { x = -46 + R0() * 94; y = -12.5 + R0() * 18; } while (y > surface(x) - 0.3);
    const s = 0.05 + R0() * 0.12;
    return toPath(Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 6.283 + R0(); const k = s * (0.6 + R0() * 0.5); return [x + Math.cos(a) * k * 1.3, y + Math.sin(a) * k * 0.7]; }), true);
  });
  // 진흙층 (천장 위), 성둑 흙
  const clayPts = [];
  for (let x = -0.05; x <= LEN + 0.05; x += 0.3) clayPts.push([x, CEIL + SLAB + 0.02 + noise1(x * 0.7, 9) * 0.03]);
  const clayTop = clayPts.map(([x, y]) => [x, y + CLAY]).reverse();
  const clay = toPath(wobble([...clayPts, ...clayTop], { closed: true, amp: 0.012, step: 0.2, seed: 21 }), true);

  // 빙실 빈 공간
  const stairPts = [];
  for (let k = 0; k < STAIR_N; k++) {
    stairPts.push([k * STAIR_T, -k * STAIR_R], [(k + 1) * STAIR_T, -k * STAIR_R], [(k + 1) * STAIR_T, -(k + 1) * STAIR_R]);
  }
  const voidPts = [[-SW, 0], [-SW, DOOR_H], [0, DOOR_H], [0, CEIL], [LEN, CEIL], [LEN, floorY(LEN)], ...[...stairPts].reverse().slice(0, 1), [STAIR_N * STAIR_T, floorY(STAIR_N * STAIR_T)]];
  // 바닥선을 따라 다시 계단 위로
  const voidPath = (() => {
    const p = [[-SW, 0], [-SW, DOOR_H], [0, DOOR_H], [0, CEIL], [LEN, CEIL], [LEN, floorY(LEN)]];
    for (let x = LEN; x >= STAIR_N * STAIR_T; x -= 0.5) p.push([x, floorY(x)]);
    p.push(...[...stairPts].reverse());
    p.push([0, 0]);
    return toPath(p, true);
  })();
  const stairsBody = inkPoly([[0, 0], ...stairPts, [STAIR_N * STAIR_T, floorY(STAIR_N * STAIR_T) - 0.35], [0, floorY(0) - 0.35]], { amp: 0.004, step: 0.08, seed: 31 });
  const stairLines = toPath(wobble([[0, 0], ...stairPts], { amp: 0.004, step: 0.08, seed: 32 }));
  // 벽 (잘린 면)
  const southWall = inkPoly([[-SW, DOOR_H], [0, DOOR_H], [0, CEIL + SLAB], [-SW, CEIL + SLAB + 0.2], [-SW, surface(-1.19) + 0.02], [-SW - 0.05, surface(-1.19)]], { amp: 0.005, step: 0.1, seed: 33 });
  const southLow = inkPoly([[-SW, -0.02], [0, -0.02], [0, floorY(0) - 0.5], [-SW, floorY(0) - 0.5]], { amp: 0.005, step: 0.1, seed: 34 });
  const lip = inkPoly([[-0.1, DOOR_H], [0.32, DOOR_H], [0.32, DOOR_H + 0.38], [-0.1, DOOR_H + 0.38]], { amp: 0.004, step: 0.06, seed: 35 });
  const northWall = inkPoly([[LEN, floorY(LEN) - 0.5], [LEN + NW, floorY(LEN) - 0.5], [LEN + NW, CEIL + SLAB + 0.1], [LEN, CEIL + SLAB]], { amp: 0.005, step: 0.1, seed: 36 });
  const wallCourses = (x0, x1, y0, y1, seed) => { const p = new Path2D(); const r = rng(seed); for (let y = y0 + 0.42; y < y1 - 0.1; y += 0.38 + r() * 0.12) { p.moveTo(x0, y); p.lineTo(x1, y + (r() - 0.5) * 0.02); let x = x0 + r() * 0.5; while (x < x1 - 0.2) { p.moveTo(x, y); p.lineTo(x, y + 0.4); x += 0.5 + r() * 0.6; } } return p; };
  const swJoints = wallCourses(-SW, 0, DOOR_H + 0.3, CEIL + SLAB, 51);
  const nwJoints = wallCourses(LEN, LEN + NW, floorY(LEN) - 0.5, CEIL + SLAB, 52);
  // 천장: 홍예(잘린 마루) + 장대석
  const ribCuts = RIBS.map((x, i) => inkPoly(rect(x - 0.35, CEIL - 0.42, 0.7, SLAB + 0.42), { amp: 0.004, step: 0.06, seed: 60 + i }));
  const slabs = [];
  const edges = [0, ...RIBS.flatMap((x) => [x - 0.35, x + 0.35]), LEN];
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i], b = edges[i + 1];
    const vent = VENTS.find((v) => v > a && v < b);
    if (vent) {
      slabs.push(inkPoly(rect(a, CEIL, vent - 0.3 - a, SLAB), { amp: 0.004, step: 0.08, seed: 70 + i }));
      slabs.push(inkPoly(rect(vent + 0.3, CEIL, b - vent - 0.3, SLAB), { amp: 0.004, step: 0.08, seed: 80 + i }));
    } else slabs.push(inkPoly(rect(a, CEIL, b - a, SLAB), { amp: 0.004, step: 0.08, seed: 70 + i }));
  }
  // 환기구: 아래 넓고 위 좁음
  const ventGeo = VENTS.map((v, i) => {
    const top = surface(v) + 0.55;
    const inner = [[v - 0.3, CEIL], [v + 0.3, CEIL], [v + 0.17, top], [v - 0.17, top]];
    const wallL = inkPoly([[v - 0.5, CEIL + SLAB], [v - 0.3, CEIL + SLAB], [v - 0.17, top], [v - 0.32, top]], { amp: 0.004, step: 0.06, seed: 90 + i });
    const wallR = inkPoly([[v + 0.3, CEIL + SLAB], [v + 0.5, CEIL + SLAB], [v + 0.32, top], [v + 0.17, top]], { amp: 0.004, step: 0.06, seed: 95 + i });
    // 덮개돌 (근래에 석탑 옥개석을 얹음)
    const capPts = [];
    for (let j = 0; j <= 16; j++) { const t = j / 16; const xx = v - 0.75 + 1.5 * t; capPts.push([xx, top + 0.22 + 0.08 * Math.pow(Math.abs(t - 0.5) * 2, 3) + (1 - Math.abs(t - 0.5) * 2) * 0.12]); }
    capPts.push([v + 0.62, top + 0.12], [v - 0.62, top + 0.12]);
    const cap = toPath(wobble(capPts, { closed: true, amp: 0.006, step: 0.08, seed: 99 + i }), true);
    const props = [inkPoly(rect(v - 0.3, top, 0.08, 0.13), { seed: 120 + i }), inkPoly(rect(v + 0.22, top, 0.08, 0.13), { seed: 125 + i })];
    return { v, top, inner: toPath(inner, true), wallL, wallR, cap, props, plug: inkPoly(rect(v - 0.32, CEIL + SLAB * 0.2, 0.64, 0.3), { amp: 0.004, step: 0.06, seed: 130 + i }) };
  });
  // 안쪽 먼 벽의 줄눈 (궁륭면)
  const farJoints = (() => {
    const p = new Path2D();
    const spring = CEIL - 2.97;
    for (let k = 1; k < 9; k++) { const phi = (k / 9) * (Math.PI / 2); const y = spring + 2.97 * Math.sin(phi); p.moveTo(0, y); p.lineTo(LEN, y); }
    for (let y = spring - 0.45; y > floorY(0) + 0.1; y -= 0.45) { p.moveTo(0, y); p.lineTo(LEN, y); }
    return p;
  })();
  const farRibs = RIBS.map((x, i) => inkPoly([[x - 0.33, CEIL - 0.4], [x + 0.33, CEIL - 0.4], [x + 0.33, floorY(x + 0.33)], [x - 0.33, floorY(x - 0.33)]], { amp: 0.004, step: 0.1, seed: 140 + i }));
  // 배수로와 배수관
  const drainPipe = (() => { const x0 = LEN, y0 = floorY(LEN) - 0.12, x1 = 29.6, y1 = -3.35; return { x0, y0, x1, y1, path: inkPoly([[x0 - 0.1, y0 - 0.12], [x1, y1 - 0.12], [x1, y1 + 0.12], [x0 - 0.1, y0 + 0.12]], { amp: 0.004, step: 0.15, seed: 150 }) }; })();
  // ㄱ자 날개벽 (서쪽, 잘린 면 너머로 보임)
  const wing = inkPoly([[-4.4, 0], [-SW, 0], [-SW, 2.9], [-4.4, 2.3]], { amp: 0.008, step: 0.15, seed: 160 });
  const wingJoints = wallCourses(-4.4, -SW, 0, 2.5, 161);
  const facade = inkPoly([[-SW - 0.02, DOOR_H], [-SW - 0.02, surface(-1.19)], [-SW - 0.32, surface(-1.19) + 0.05], [-SW - 0.32, DOOR_H]], { amp: 0.004, step: 0.1, seed: 162 });

  // 얼음 더미
  const ICE_X0 = 3.3, ICE_X1 = LEN - 0.35, COLW = 0.5, LAYH = 0.25;
  const columns = [];
  for (let x = ICE_X1 - COLW; x >= ICE_X0 - 0.01; x -= COLW) {
    const base = floorY(x + COLW) + 0.14;
    const top = CEIL - 0.75;
    const n = Math.floor((top - base) / LAYH);
    const blocks = [];
    for (let k = 0; k < n; k++) {
      const y = base + k * LAYH;
      blocks.push({ path: inkPoly(rect(x + 0.03, y + 0.025, COLW - 0.06, LAYH - 0.05), { amp: 0.003, step: 0.05, seed: Math.round(x * 100) + k }), x, y, tone: R0() });
    }
    columns.push({ x, base, blocks });
  }
  const allBlocks = columns.flatMap((c) => c.blocks);
  const TOTAL = allBlocks.length;

  // 배경
  const hills = [{ col: "#b9c0bb", a: 0.55, amp: 6, f: 0.05, seed: 3, lift: -1 }, { col: "#a9b3ae", a: 0.55, amp: 4, f: 0.08, seed: 4, lift: -3 }].map((r) => {
    const pts = [[-48, -8]];
    for (let x = -48; x <= 48; x += 0.6) pts.push([x, r.lift + Math.max(0, noise1(x * r.f, r.seed) * 0.6 + noise1(x * r.f * 2.3, r.seed + 4) * 0.3 + 0.55) * r.amp]);
    pts.push([48, -8]);
    return { ...r, path: toPath(pts, true), ridge: toPath(wobble(pts.slice(1, -1), { amp: 0.05, step: 0.6, seed: r.seed })) };
  });
  function bigTree(x, h, seed, kind) {
    const r = rng(seed);
    const base = surface(x);
    const trunk = inkLine([[x, base], [x + (r() - 0.5) * 0.4, base + h * 0.4], [x + (r() - 0.5) * 0.8, base + h * 0.7]], { amp: 0.05, step: 0.3, seed });
    const br = new Path2D();
    const blobs = [];
    for (let i = 0; i < 6; i++) { const a = -1 + (i / 5) * 2, L = h * (0.25 + r() * 0.2); const sx = x, sy = base + h * 0.45; br.moveTo(sx, sy); br.quadraticCurveTo(sx + a * L * 0.3, sy + L * 0.7, sx + a * L, sy + L * 0.9); }
    for (let i = 0; i < (kind === "pine" ? 6 : 30); i++) blobs.push([x + (r() - 0.5) * h * 0.75, base + h * (0.62 + r() * 0.3), h * (kind === "pine" ? 0.2 : 0.08 + r() * 0.07)]);
    return { x, h, base, trunk, br, blobs, kind };
  }
  const trees = [bigTree(-16, 8.5, 3, "zel"), bigTree(-9.5, 6.2, 5, "zel"), bigTree(-40.5, 5.5, 7, "zel"), bigTree(25.5, 5, 9, "pine"), bigTree(38.5, 7, 11, "zel"), bigTree(44, 6, 13, "zel"), bigTree(-23.5, 4.2, 15, "pine")];
  const grassBlades = Array.from({ length: 420 }, () => { const x = -21 + R0() * 53; return [x, R0()]; }).filter(([x]) => x < -SW - 0.4 || x > -SW + 0.1);
  const clouds = Array.from({ length: 5 }, (_, i) => { const r = rng(300 + i); return { x: -40 + i * 20 + r() * 6, y: 12 + r() * 5, blobs: Array.from({ length: 6 }, (_, k) => [(k - 2.5) * (0.9 + r() * 0.5), r() * 0.6, 0.8 + r() * 0.8]), v: 0.1 + r() * 0.1 }; });

  // ---------- 사람 ----------
  const O = {
    cutter: { robe: "#c9b48c", pants: "#e8e1d3", hat: "band", band: "#efe7d6" },
    carrier: { robe: "#b99a6e", pants: "#e6dfcf", hat: "band", band: "#e7dccb" },
    official: { robe: "#d9cfbd", pants: "#cfc4ae", hat: "gat", long: true, trim: "#7a5a3a" },
    keeper: { robe: "#c7d0d4", pants: "#e8e1d3", hat: "gat", long: true },
    soldier: { robe: "#6f8aa3", pants: "#e8e1d3", hat: "gat", long: false, trim: "#b5452f" },
    servant: { robe: "#d8c6a2", pants: "#efe9dc", hat: "topknot" },
    tourist: { robe: "#c55a45", pants: "#384a63", hat: "cap", capCol: "#2f3d52", shoe: "#ddd" },
    tourist2: { robe: "#4f7a68", pants: "#2b2b2b", hat: "bun", shoe: "#c9a" },
  };
  const stackFrontX = () => { const n = Math.round(stock() * TOTAL); const k = Math.min(TOTAL - 1, Math.max(0, n)); const b = allBlocks[k]; return b ? b.x - 0.35 : LEN - 1; };
  const people = [];
  const P = (def, when) => { const p = scriptedPerson(def); p.when = when; people.push(p); sheet.addPerson(p); return p; };
  const isWinterFill = () => S.era === "joseon" && phase() === "fill";
  const isDist = () => S.era === "joseon" && phase() === "dist";
  const insideTarget = (dx = 0, extra = {}) => { const o = { ...extra }; Object.defineProperty(o, "to", { enumerable: true, get() { const x = Math.max(STAIR_N * STAIR_T + 0.4, stackFrontX() - 0.2 + dx); return [x, floorY(x)]; } }); return o; };
  const pathIn = [[-1.6, 0], [0.05, 0], [STAIR_N * STAIR_T + 0.2, floorY(STAIR_N * STAIR_T + 0.2)]];
  const pathOut = [[STAIR_N * STAIR_T + 0.2, floorY(STAIR_N * STAIR_T + 0.2)], [0.05, 0], [-1.6, 0]];

  P({ name: "채빙공 (얼음 캐는 사람)", role: "따라가기", at: [-36, -7.0], outfit: O.cutter, tool: "axe", facing: 1,
    steps: [{ wait: 6, pose: "strike", rate: 1.1, say: "도끼로 얼음 면을 나누고 있어요. 얼음은 네 치(약 12cm) 넘게 얼어야 떴어요." }, { wait: 2, pose: "stand", say: "잠깐 허리를 펴요." }] }, isWinterFill);
  P({ name: "채빙공", role: "따라가기", at: [-33.2, -7.0], outfit: O.cutter, tool: "pole", facing: -1,
    steps: [{ wait: 5, pose: "pull", rate: 0.9, say: "잘라 낸 얼음 덩이를 갈고리로 끌어내요. 한 덩이는 약 20kg이었어요." }, { wait: 2, pose: "stand" }] }, isWinterFill);
  P({ name: "불 지키는 사람", role: "따라가기", at: [-25.6, surface(-25.6)], outfit: O.servant, facing: -1,
    steps: [{ wait: 10, pose: "kneel", say: "강가에 장작불을 피워 일꾼들이 얼지 않게 해요." }] }, isWinterFill);
  const carrierSteps = (delay) => [
    { wait: delay },
    { to: [-30.5, -7.0], speed: 0.9, say: "강 위에서 얼음 덩이를 지게에 받아요." },
    { wait: 2.2, pose: "bow", run: null, say: "얼음을 싣는 중이에요." },
    { run: (p) => (p.load = true) },
    { to: [-26.5, surface(-26.5)], speed: 0.7, pose: "carry", say: "칡 끈을 감아 미끄러지지 않게 하고 언덕을 올라요." },
    { to: [-21, 0], speed: 0.7, pose: "carry" },
    { to: pathIn[0], speed: 0.9, pose: "carry", say: "석빙고로 얼음을 나르는 중이에요. (운빙)" },
    { to: pathIn[1], speed: 0.8, pose: "carry", say: "작은 출입구로 몸을 숙여 들어가요." },
    { to: pathIn[2], speed: 0.6, pose: "carry", say: "계단을 내려가요. 안은 바깥보다 훨씬 서늘해요." },
    insideTarget(-0.4, { speed: 0.8, pose: "carry", say: "쌓는 곳까지 가요." }),
    { wait: 1.5, pose: "bow", say: "얼음을 내려놓아요." },
    { run: (p) => (p.load = false) },
    { to: pathOut[0], speed: 1.0 },
    { to: pathOut[1], speed: 0.6, pose: "walk" },
    { to: pathOut[2], speed: 0.9 },
    { to: [-21, 0], speed: 1.0 },
    { to: [-26.5, surface(-26.5)], speed: 0.9 },
  ];
  P({ name: "운빙꾼 (지게로 나르는 사람)", role: "따라가기", at: [-30.5, -7.0], outfit: O.carrier, jige: true, steps: carrierSteps(0) }, isWinterFill);
  P({ name: "운빙꾼", role: "따라가기", at: [-21, 0], outfit: O.carrier, jige: true, steps: carrierSteps(14) }, isWinterFill);
  P({ name: "저장공 (얼음 쌓는 사람)", role: "따라가기", at: [12, floorY(12)], outfit: O.servant, lantern: true,
    steps: [insideTarget(-0.9, { speed: 0.6, pose: "walk" }), { wait: 4, pose: "work", rate: 0.7, say: "얼음 덩이 사이사이에 짚과 왕겨를 채워 넣어요. 숙련된 저장공의 일이에요." }, { wait: 2, pose: "kneel", say: "바닥에 짚을 고르게 깔아요." }] }, () => S.era === "joseon" && (phase() === "fill"));
  P({ name: "감독하는 관리", role: "따라가기", at: [-3.4, 0], outfit: O.official, facing: 1,
    steps: [{ face: 1 }, { wait: 8, pose: "point", say: "얼음 수와 상태를 살피며 장빙을 감독해요." }, { wait: 4, pose: "stand" }] }, isWinterFill);
  // 닫힌 때: 문지기
  P({ name: "빙고를 지키는 군사", role: "따라가기", at: [-2.6, 0], outfit: O.soldier, facing: -1,
    steps: [{ face: -1 }, { wait: 9, pose: "stand", say: "춘분 개빙제 전까지 문을 닫고 지켜요." }, { to: [-6, 0], speed: 0.6, say: "둘레를 한 바퀴 살펴요." }, { face: 1 }, { wait: 3 }, { to: [-2.6, 0], speed: 0.6 }] }, () => S.era === "joseon" && phase() === "closed");
  // 반빙
  P({ name: "고직 (창고지기)", role: "따라가기", at: [-2.9, 0], outfit: O.keeper, facing: 1,
    steps: [{ face: 1 }, { wait: 10, pose: "point", say: "누구에게 얼음 몇 덩이를 내주었는지 장부에 적어요." }, { wait: 4, pose: "stand" }] }, isDist);
  const takerSteps = (delay) => [
    { wait: delay }, { run: (p) => (p.load = false) },
    { to: [-14, 0], speed: 1.0, say: "관청에서 얼음을 받으러 온 하인이에요." },
    { to: pathIn[0], speed: 1.0 },
    { to: pathIn[1], speed: 0.7, say: "문을 여닫을 때마다 더운 바깥 공기가 조금씩 들어와요." },
    { to: pathIn[2], speed: 0.6 },
    insideTarget(-0.4, { speed: 0.8, say: "맨 앞 얼음부터 꺼내요." }),
    { wait: 2, pose: "bow" }, { run: (p) => (p.load = true) },
    { to: pathOut[0], speed: 0.7, pose: "carry" },
    { to: pathOut[1], speed: 0.5, pose: "carry" },
    { to: pathOut[2], speed: 0.8, pose: "carry", say: "녹기 전에 서둘러 가져가요." },
    { to: [-21, 0], speed: 1.1, pose: "carry" },
    { to: [-28, surface(-28)], speed: 1.1, pose: "carry" },
    { run: (p) => (p.load = false) },
  ];
  P({ name: "얼음 받으러 온 하인", role: "따라가기", at: [-21, 0], outfit: O.servant, jige: true, steps: takerSteps(0) }, isDist);
  P({ name: "얼음 받으러 온 하인", role: "따라가기", at: [-21, 0], outfit: O.carrier, jige: true, steps: takerSteps(12) }, isDist);
  // 빈 빙고 손보기
  P({ name: "지붕을 손보는 일꾼", role: "따라가기", at: [5, surface(5)], outfit: O.carrier, facing: 1,
    steps: [{ wait: 6, pose: "work", say: "갈대와 풀로 빙고 둘레를 덮어 다음 겨울을 준비해요." }, { to: [9, surface(9)], speed: 0.5 }, { wait: 6, pose: "work" }, { to: [5, surface(5)], speed: 0.5 }] }, () => S.era === "joseon" && phase() === "empty");
  P({ name: "바닥을 고르는 일꾼", role: "따라가기", at: [9, floorY(9)], outfit: O.servant, lantern: true, facing: 1,
    steps: [{ wait: 6, pose: "work", say: "빈 빙고 안을 고치고 배수로를 치워요." }, { to: [14, floorY(14)], speed: 0.5 }, { wait: 6, pose: "work" }, { to: [9, floorY(9)], speed: 0.5 }] }, () => S.era === "joseon" && phase() === "empty");
  // 오늘날
  P({ name: "관람객", role: "따라가기", at: [-2.2, 0], outfit: O.tourist, facing: 1, steps: [{ face: 1 }, { wait: 9, pose: "point", say: "철문 사이로 안을 들여다봐요. 지금은 얼음을 넣지 않아요." }, { to: [-7, 0], speed: 0.6 }, { face: 1 }, { wait: 5, pose: "lookup", say: "지붕 위로 솟은 환기구를 올려다봐요." }, { to: [-2.2, 0], speed: 0.6 }] }, () => S.era === "today");
  P({ name: "관람객", role: "따라가기", at: [-5.6, 0], outfit: O.tourist2, h: 1.55, facing: 1, steps: [{ face: 1 }, { wait: 12, pose: "stand", say: "석빙고비를 읽고 있어요. 1738년에 세운 비석이에요." }, { wait: 4, pose: "lookup" }] }, () => S.era === "today");

  // 소달구지 (얼음 운반)
  const ox = scriptedPerson({ name: "얼음 실은 소달구지", role: "따라가기", at: [-21, 0], h: 1.5, ox: true,
    steps: [{ to: [-3.2, 0], speed: 0.6, say: "지게나 소달구지로 얼음을 빙고까지 옮겼어요." }, { wait: 6, say: "얼음을 내리는 중이에요." }, { to: [-20.5, 0], speed: 0.6 }, { wait: 8 }] });
  ox.when = isWinterFill; people.push(ox); sheet.addPerson(ox);

  function applyVis() { for (const p of people) p.visible = !!p.when(); }

  // ---------- 공기, 물 입자 ----------
  const wisps = Array.from({ length: 46 }, (_, i) => ({ alive: false, i }));
  const drops = Array.from({ length: 40 }, () => ({ alive: false }));
  const flows = Array.from({ length: 50 }, () => ({ alive: false }));
  const RW = rng(5);
  function spawnWisp(w) {
    const fromDoor = doorOpen() && heat() > 0.35 && RW() < 0.45;
    if (fromDoor) { w.x = 0.1; w.y = DOOR_H - 0.25 - RW() * 0.6; }
    else { w.x = 0.5 + RW() * (LEN - 1); w.y = CEIL - 0.55 - RW() * 0.6; }
    w.vent = VENTS.reduce((b, v) => (Math.abs(v - w.x) < Math.abs(b - w.x) ? v : b), VENTS[0]);
    w.stage = "ceil"; w.t = 0; w.alive = true; w.life = 1; w.ph = RW() * 6;
  }
  function stepAir(dt) {
    const h = heat();
    const spawnRate = 0.4 + h * 2.2;
    for (const w of wisps) {
      if (!w.alive) { if (RW() < dt * spawnRate / 6) spawnWisp(w); continue; }
      w.t += dt; w.ph += dt * 3;
      if (w.stage === "ceil") {
        const ty = CEIL - 0.6 + Math.sin(w.ph) * 0.06;
        w.y += (ty - w.y) * Math.min(1, dt * 1.2);
        const dx = w.vent - w.x; w.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 0.9);
        if (Math.abs(dx) < 0.12) {
          if (S.ventsOpen) { w.stage = "shaft"; }
          else { w.stage = "trap"; w.tx = 0.5 + RW() * (LEN - 1); }
        }
      } else if (w.stage === "shaft") {
        const g = ventGeo.find((q) => q.v === w.vent);
        w.y += dt * 1.1; w.x = w.vent + Math.sin(w.ph) * 0.05;
        if (w.y > g.top + 0.2) { w.stage = "out"; }
      } else if (w.stage === "out") {
        w.y += dt * 0.8; w.x += dt * 0.35 + Math.sin(w.ph) * 0.01; w.life -= dt * 0.45;
        if (w.life <= 0) w.alive = false;
      } else if (w.stage === "trap") {
        const ty = CEIL - 0.55 - S.trap * 1.6 + Math.sin(w.ph) * 0.1;
        w.y += (ty - w.y) * Math.min(1, dt * 0.8);
        const dx = w.tx - w.x; w.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 0.35);
        if (Math.abs(dx) < 0.1) w.tx = 0.5 + RW() * (LEN - 1);
        if (S.ventsOpen) w.stage = "ceil";
      }
    }
    if (!S.ventsOpen) S.trap = Math.min(1, S.trap + dt * 0.05 * (0.3 + h));
    else S.trap = Math.max(0, S.trap - dt * 0.2);
  }
  function stepWater(dt) {
    const mr = meltRate();
    const st = stock();
    if (st > 0.01 && phase() !== "closed" || st > 0.01) {
      for (const d of drops) {
        if (!d.alive) {
          if (RW() < dt * mr * 3 / 4) {
            const n = Math.round(st * TOTAL); const b = allBlocks[Math.floor(RW() * Math.max(1, n))];
            if (b) { d.x = b.x + 0.05 + RW() * 0.4; d.y = b.y + 0.02; d.vy = 0; d.alive = true; }
          }
          continue;
        }
        d.vy -= dt * 6; d.y += d.vy * dt;
        if (d.y < floorY(d.x) + 0.02) { d.alive = false; const f = flows.find((q) => !q.alive); if (f) { f.x = d.x; f.alive = true; f.stage = "floor"; } }
      }
    }
    for (const f of flows) {
      if (!f.alive) continue;
      if (f.stage === "floor") { f.x += dt * 0.9; f.y = floorY(f.x) - 0.05; if (f.x >= LEN - 0.05) { f.stage = "pipe"; f.t = 0; } }
      else if (f.stage === "pipe") { f.t += dt / 6; const p = drainPipe; f.x = mix(p.x0, p.x1, f.t); f.y = mix(p.y0, p.y1, f.t); if (f.t >= 1) { f.stage = "slope"; f.t = 0; } }
      else { f.x += dt * 0.5; f.y = surface(f.x) + 0.03; f.t += dt; if (f.t > 3) f.alive = false; }
    }
    // 추가 손실 (환기구 막음/짚 뺌)
    const extra = (!S.ventsOpen ? S.trap * 0.6 : 0) + (!S.straw ? 0.9 : 0);
    if (st > 0 && phase() !== "fill") S.loss += dt * extra * heat() * 0.006;
  }

  // ---------- 그리기 ----------
  const COL = { stone: "#cdbf9f", cut: "#d8c8a6", soil: "#b99f78", clay: "#a8765a", ice: "#dbe9ef", straw: "#d8b867" };
  // 1) 배경과 땅
  sheet.layer((a) => {
    const sea = season();
    for (const r of hills) { a.wash(r.path, r.col, r.a, 0); a.bloom(r.path, 0.35); a.ink(r.ridge, 0.7, "#5d6763", 0.4); }
    // 먼 첨성대 (월성 북쪽)
    drawFarCheom(a, 43.5, -6.0);
    // 나무 (뒤)
    for (const t of trees) drawBigTree(a, t, sea);
    // 땅 (단면)
    const g = ctx.createLinearGradient(0, 6, 0, -13);
    g.addColorStop(0, "#c8ae82"); g.addColorStop(0.3, "#bea27a"); g.addColorStop(1, "#a08660");
    a.wash(terrain, g, 1, 0);
    a.bloom(terrain, 0.45);
    a.dots(soilDots, 0.9, "#6e5a3f", 0.32);
    for (const p of pebbles) { a.wash(p, "#d4c6a8", 1, 0); a.ink(p, 0.5, INK, 0.5); }
    // 진흙층
    a.wash(clay, COL.clay, 0.9, 0); a.bloom(clay, 0.4);
    a.hatch(clay, { gap: 4, angle: -45, col: "#5a3a26", w: 0.7, alpha: 0.35 });
    a.ink(clay, 0.7, INK, 0.6);
    // 강 / 해자
    drawWater(a, -46, -27.2, -7.0, sea);
    drawWater(a, 32, 36, -6.75, sea, true);
    // 땅 위 풀
    ctx.save();
    const gcol = { winter: "#b9ab88", spring: "#9fb575", summer: "#7fa060", autumn: "#bfa86a" }[sea];
    ctx.strokeStyle = gcol; ctx.lineWidth = a.lw(1.1);
    ctx.beginPath();
    for (const [x, r] of grassBlades) { const y = surface(x), h = 0.1 + r * 0.2; ctx.moveTo(x - 0.06, y); ctx.lineTo(x - 0.1, y + h * 0.8); ctx.moveTo(x, y); ctx.lineTo(x + 0.02, y + h); ctx.moveTo(x + 0.06, y); ctx.lineTo(x + 0.11, y + h * 0.7); }
    ctx.stroke();
    // 잔디 담채 (봉토와 땅 위)
    const gw = new Path2D(); gw.moveTo(-21, 0.0);
    for (let x = -21; x <= 31.5; x += 0.25) { if (Math.abs(x + 1.2) < 0.13) { gw.lineTo(-1.2, 0); gw.lineTo(-1.2, surface(-1.19)); continue; } gw.lineTo(x, surface(x)); }
    for (let x = 31.5; x >= -21; x -= 0.25) { if (Math.abs(x + 1.2) < 0.13) { gw.lineTo(-1.2, surface(-1.19) - 0.28); gw.lineTo(-1.2, -0.22); continue; } gw.lineTo(x, surface(x) - 0.22 - Math.max(0, noise1(x * 1.3, 2)) * 0.1); }
    gw.closePath();
    a.wash(gw, gcol, 0.75, 0); a.bloom(gw, 0.5);
    // 잔디 띠 (봉토)
    ctx.lineWidth = a.lw(2.6); ctx.globalAlpha = 0.65; ctx.beginPath();
    for (let x = -1.15; x < 31.5; x += 0.2) { const y = surface(x); x === -1.15 ? ctx.moveTo(x, y - 0.03) : ctx.lineTo(x, y - 0.03); }
    ctx.stroke();
    ctx.restore();
    if (sea === "winter") { // 눈
      ctx.save(); ctx.fillStyle = "rgba(250,248,240,.9)"; ctx.beginPath();
      ctx.moveTo(-21, 0.0); for (let x = -21; x < 31; x += 0.25) { const y = surface(x); if (Math.abs(x + 1.2) < 0.12) { ctx.lineTo(-1.2, 0.06); ctx.lineTo(-1.2, y); continue; } ctx.lineTo(x, y + 0.08 + Math.max(0, noise1(x * 0.8, 5)) * 0.08); }
      for (let x = 31; x > -21; x -= 0.25) { const y = surface(x); if (Math.abs(x + 1.2) < 0.12) { ctx.lineTo(-1.2, y - 0.02); ctx.lineTo(-1.2, -0.02); continue; } ctx.lineTo(x, y - 0.02); }
      ctx.fill(); ctx.restore();
    }
    a.ink(ridgeLine, 1.2, INK, 0.9);
    // 지층선
    for (const [y, s] of [[-4.2, 1], [-8.8, 2]]) a.ink(toPath(wobble([[-27, y], [48, y]], { amp: 0.08, step: 0.8, seed: 40 + s })), 0.6, "#6e5a3f", 0.35);
    a.text("월성 안쪽 (남쪽) ←", -12, -0.5, { wsize: 0.34, font: "Nanum Pen Script", weight: 400, col: "#7a3424", min: 12, max: 26 });
    a.text("→ 성둑 바깥 (북쪽)", 27.5, -4.8, { wsize: 0.34, font: "Nanum Pen Script", weight: 400, col: "#7a3424", min: 12, max: 26 });
    a.text("월성 북쪽 성둑을 파고 지은 반지하 창고", 9.4, -6.6, { wsize: 0.36, font: "Nanum Pen Script", weight: 400, col: "#5b4a33", min: 12, max: 26 });
    a.text("남천 (월성 남쪽을 흐르는 내 · 거리는 줄여 그림)", -36, -9.1, { wsize: 0.36, font: "Nanum Pen Script", weight: 400, col: "#2f4a6b", min: 12, max: 26 });
    a.text("해자", 34, -7.6, { wsize: 0.34, font: "Nanum Pen Script", weight: 400, col: "#2f4a6b", min: 12, max: 24 });
    // 석빙고비
    drawStele(a, -7.2);
    // 장작불
    if (isWinterFill()) drawFire(a, -26.4, surface(-26.4));
    // 강가에 쌓인 얼음
    if (isWinterFill()) { for (let k = 0; k < 5; k++) { const p = inkPoly(rect(-29.8 + (k % 3) * 0.48, -7.0 + Math.floor(k / 3) * 0.22, 0.44, 0.2), { amp: 0.003, step: 0.05, seed: 700 + k }); a.wash(p, COL.ice, 1, 0); a.ink(p, 0.6, INK, 0.6); } }
  });

  function drawFarCheom(a, x, y) {
    ctx.save(); ctx.globalAlpha = 0.5;
    const pts = []; for (let c = 0; c <= 27; c++) { const r = 2.55 - 0.0619 * c + 0.000796 * c * c; pts.push([r, 0.79 + c * 0.3]); }
    const p = toPath([[x - 2.68, y], [x + 2.68, y], [x + 2.68, y + 0.79], ...pts.map(([r, yy]) => [x + r, y + yy]), [x + 1.55, y + 8.89], [x + 1.55, y + 9.4], [x - 1.55, y + 9.4], [x - 1.55, y + 8.89], ...pts.map(([r, yy]) => [x - r, y + yy]).reverse(), [x - 2.68, y + 0.79]], true);
    a.wash(p, "#bcb29a", 1, 0); a.ink(p, 0.8, INK, 0.8);
    ctx.restore();
    a.text("멀리 첨성대", x, y + 10.3, { wsize: 0.4, font: "Nanum Pen Script", weight: 400, col: "#5b4a33", min: 11, max: 24 });
  }
  function drawBigTree(a, t, sea) {
    if (!a.visible(t.x - t.h, t.base, t.x + t.h, t.base + t.h * 1.3)) return;
    a.ink(t.trunk, 4, "#5a4632", 0.95); a.ink(t.trunk, 1, INK, 0.8);
    a.ink(t.br, 1.6, "#4a3a2a", 0.9);
    if (t.kind === "pine") {
      ctx.save(); ctx.fillStyle = "#4f6a4a"; ctx.globalAlpha = 0.85; ctx.beginPath();
      for (const [x, y, r] of t.blobs) { ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 0.38, 0, 0, 7); } ctx.fill(); ctx.restore();
      return;
    }
    const col = { winter: null, spring: "#a9c27a", summer: "#6f9256", autumn: "#d08a45" }[sea];
    if (!col) return;
    ctx.save();
    ctx.fillStyle = mixc(col, "#3b3326", 0.3); ctx.globalAlpha = 0.5; ctx.beginPath();
    for (const [x, y, r] of t.blobs) { ctx.moveTo(x + r, y - r * 0.2); ctx.arc(x, y - r * 0.2, r, 0, 7); } ctx.fill();
    ctx.fillStyle = col; ctx.globalAlpha = 0.7; ctx.beginPath();
    for (const [x, y, r] of t.blobs) { ctx.moveTo(x + r * 0.8, y + r * 0.1); ctx.arc(x - r * 0.1, y + r * 0.1, r * 0.8, 0, 7); } ctx.fill();
    ctx.fillStyle = mixc(col, "#ffffff", 0.35); ctx.globalAlpha = 0.6; ctx.beginPath();
    for (const [x, y, r] of t.blobs) { ctx.moveTo(x - r * 0.2 + r * 0.35, y + r * 0.35); ctx.arc(x - r * 0.2, y + r * 0.35, r * 0.35, 0, 7); } ctx.fill();
    ctx.restore();
  }
  function drawWater(a, x0, x1, y, sea, moat) {
    const frozen = sea === "winter";
    const body = toPath([[x0, y], [x1, y], [x1 - 0.4, y - 1.2], [x0, y - 1.2]], true);
    a.wash(body, frozen ? "#9fb4c0" : "#7f9db0", 0.9, 0);
    a.bloom(body, 0.4);
    if (frozen) {
      const ice = inkPoly(rect(x0, y - 0.22, x1 - x0, 0.22), { amp: 0.006, step: 0.3, seed: moat ? 9 : 8 });
      a.wash(ice, "#e5eef2", 1, 0);
      const cracks = new Path2D(); const r = rng(moat ? 2 : 1);
      for (let k = 0; k < (x1 - x0) / 1.5; k++) { const x = x0 + r() * (x1 - x0); cracks.moveTo(x, y); cracks.lineTo(x + (r() - 0.5) * 0.3, y - 0.22); }
      a.ink(cracks, 0.5, "#5d7480", 0.6);
      a.ink(ice, 0.8, INK, 0.7);
      if (!moat && isWinterFill()) { // 떠낸 구멍
        for (const hx of [-35.2, -32.4]) { const hole = inkPoly(rect(hx, y - 0.22, 0.45, 0.23), { amp: 0.003, step: 0.05, seed: Math.round(hx) }); a.wash(hole, "#3f5d6e", 1, 0); a.ink(hole, 0.6); }
      }
    } else {
      const rip = new Path2D(); const t = sheet.time;
      for (let k = 0; k < (x1 - x0) / 1.2; k++) { const x = x0 + ((k * 1.2 + t * 0.3) % (x1 - x0)); rip.moveTo(x, y - 0.05); rip.lineTo(x + 0.5, y - 0.05); }
      a.ink(rip, 0.6, "#e9f0f2", 0.7);
      a.ink(toPath([[x0, y], [x1, y]]), 0.8, "#3d5a6b", 0.8);
    }
  }
  function drawStele(a, x) {
    const base = inkPoly(rect(x - 0.55, 0, 1.1, 0.28), { amp: 0.004, step: 0.06, seed: 801 });
    const body = inkPoly(rect(x - 0.355, 0.28, 0.71, 1.665), { amp: 0.004, step: 0.06, seed: 802 });
    const roofPts = [[x - 0.62, 1.94], [x + 0.62, 1.94], [x + 0.52, 2.06], [x + 0.2, 2.2], [x - 0.2, 2.2], [x - 0.52, 2.06]];
    const roof = inkPoly(roofPts, { amp: 0.004, step: 0.05, seed: 803 });
    for (const p of [base, body, roof]) { a.wash(p, "#c3b89f", 1, 0); a.bloom(p, 0.4); a.ink(p, 0.9); }
    const lines = new Path2D(); for (let k = 0; k < 6; k++) { const xx = x - 0.25 + k * 0.1; lines.moveTo(xx, 1.75); lines.lineTo(xx, 0.5); }
    ctx.setLineDash([a.px(2), a.px(2.5)]); a.ink(lines, 0.6, INK, 0.45); ctx.setLineDash([]);
  }
  function drawFire(a, x, y) {
    const t = sheet.time;
    const logs = new Path2D(); logs.moveTo(x - 0.4, y + 0.05); logs.lineTo(x + 0.4, y + 0.15); logs.moveTo(x - 0.35, y + 0.15); logs.lineTo(x + 0.38, y + 0.04);
    a.ink(logs, 3, "#5a3d26");
    ctx.save();
    for (let k = 0; k < 5; k++) {
      const f = 0.75 + 0.25 * Math.sin(t * 9 + k * 1.7);
      const fx = x + (k - 2) * 0.1, h = (0.55 - Math.abs(k - 2) * 0.12) * f;
      ctx.fillStyle = k % 2 ? "rgba(240,150,60,.85)" : "rgba(250,206,90,.9)";
      ctx.beginPath(); ctx.moveTo(fx - 0.1, y + 0.12); ctx.quadraticCurveTo(fx - 0.08, y + 0.12 + h * 0.6, fx + Math.sin(t * 5 + k) * 0.04, y + 0.12 + h); ctx.quadraticCurveTo(fx + 0.08, y + 0.12 + h * 0.6, fx + 0.1, y + 0.12); ctx.fill();
    }
    for (let k = 0; k < 6; k++) { const life = (t * 0.4 + k / 6) % 1; ctx.globalAlpha = 0.25 * (1 - life); ctx.fillStyle = "#cfc9bd"; ctx.beginPath(); ctx.arc(x + life * 0.8 + Math.sin(life * 7) * 0.15, y + 0.8 + life * 3, 0.15 + life * 0.5, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  // 2) 석빙고 본체
  sheet.layer((a) => {
    const open = doorOpen();
    // 서쪽 날개벽 (너머로 보임)
    a.wash(wing, "#bdb193", 1, 0); a.bloom(wing, 0.4); a.ink(wingJoints, 0.6, INK, 0.5); a.ink(wing, 0.9);
    // 빙실 안 (먼 벽)
    const ig = ctx.createLinearGradient(0, CEIL, 0, floorY(LEN));
    ig.addColorStop(0, "#5e5547"); ig.addColorStop(0.5, "#4a4338"); ig.addColorStop(1, "#3b352d");
    a.wash(voidPath, ig, 1, 0);
    const lg = ctx.createLinearGradient(-SW, 0, 9, 0);
    lg.addColorStop(0, `rgba(240,225,190,${open ? 0.45 : 0.08})`); lg.addColorStop(1, "rgba(240,225,190,0)");
    ctx.fillStyle = lg; ctx.fill(voidPath);
    a.bloom(voidPath, 0.55);
    ctx.save(); ctx.clip(voidPath);
    a.ink(farJoints, 0.6, "#1f1a14", 0.45);
    for (const r of farRibs) { a.wash(r, "#6d6352", 0.9, 0); a.ink(r, 0.7, "#1f1a14", 0.7); }
    // 차가운 공기 (바닥에 고임)
    const st = stock();
    if (st > 0.01 || S.era === "joseon") {
      const cold = 0.12 + st * 0.22;
      const cg = ctx.createLinearGradient(0, floorY(LEN), 0, floorY(LEN) + 2.6);
      cg.addColorStop(0, `rgba(150,195,225,${cold})`); cg.addColorStop(1, "rgba(150,195,225,0)");
      ctx.fillStyle = cg; ctx.fill(voidPath);
    }
    // 고인 더운 공기
    if (S.trap > 0.02) {
      const hg = ctx.createLinearGradient(0, CEIL, 0, CEIL - 0.8 - S.trap * 2.2);
      hg.addColorStop(0, `rgba(226,120,70,${0.45 * S.trap})`); hg.addColorStop(1, "rgba(226,120,70,0)");
      ctx.fillStyle = hg; ctx.fill(voidPath);
    }
    ctx.restore();
    // 얼음 더미
    drawIce(a, st);
    // 바닥 (배수로)
    const groove = inkLine([[STAIR_N * STAIR_T, floorY(STAIR_N * STAIR_T) - 0.06], [LEN, floorY(LEN) - 0.06]], { amp: 0.004, step: 0.2, seed: 170 });
    a.ink(groove, 2.2, "#2b241c", 0.75);
    a.ink(toPath(wobble([[STAIR_N * STAIR_T, floorY(STAIR_N * STAIR_T)], [LEN, floorY(LEN)]], { amp: 0.006, step: 0.2, seed: 171 })), 1.1, INK, 0.9);
    // 배수관
    a.wash(drainPipe.path, "#4a4035", 1, 0); a.ink(drainPipe.path, 0.8, INK, 0.8);
    // 계단
    a.wash(stairsBody, COL.cut, 1, 0); a.hatch(stairsBody, { gap: 6, alpha: 0.45 }); a.ink(stairLines, 1.1); a.ink(stairsBody, 0.7, INK, 0.6);
    // 벽 (잘린 면)
    for (const w of [southWall, southLow, northWall]) { a.wash(w, COL.cut, 1, 0); a.hatch(w, { gap: 6, alpha: 0.5 }); a.ink(w, 1.1); }
    a.ink(swJoints, 0.6, INK, 0.5); a.ink(nwJoints, 0.6, INK, 0.5);
    a.wash(lip, COL.cut, 1, 0); a.hatch(lip, { gap: 5, alpha: 0.6 }); a.ink(lip, 1);
    a.wash(facade, "#c6b996", 1, 0); a.ink(facade, 0.9);
    // 천장
    for (const s of slabs) { a.wash(s, "#d3c4a2", 1, 0); a.hatch(s, { gap: 6, alpha: 0.45 }); a.ink(s, 1.0); }
    for (const r of ribCuts) { a.wash(r, "#c7b791", 1, 0); a.hatch(r, { gap: 4, angle: -45, alpha: 0.55 }); a.ink(r, 1.2); }
    // 환기구
    for (const g of ventGeo) {
      ctx.save(); ctx.fillStyle = "#3a332b"; ctx.globalAlpha = 0.95; ctx.fill(g.inner); ctx.restore();
      for (const w of [g.wallL, g.wallR]) { a.wash(w, COL.cut, 1, 0); a.hatch(w, { gap: 5, alpha: 0.5 }); a.ink(w, 0.9); }
      for (const p of g.props) { a.wash(p, "#b8ab8c", 1, 0); a.ink(p, 0.6); }
      a.wash(g.cap, "#bfb396", 1, 0); a.bloom(g.cap, 0.4); a.ink(g.cap, 1.0);
      if (!S.ventsOpen) { a.wash(g.plug, "#8a6a48", 1, 0); a.ink(g.plug, 0.9); const x = new Path2D(); x.moveTo(g.v - 0.25, CEIL + SLAB * 0.25); x.lineTo(g.v + 0.25, CEIL + SLAB * 0.45); a.ink(x, 0.7, INK, 0.7); }
    }
    // 문
    if (S.era === "today") {
      const bars = new Path2D(); for (let k = 0; k < 7; k++) { const x = -0.25 + k * 0.035; bars.moveTo(-0.28 - 0.0 + k * 0.04, 0); }
      const grill = new Path2D(); for (let k = 0; k <= 8; k++) { const y = (k / 8) * DOOR_H; } 
      const g2 = new Path2D(); for (let k = 0; k <= 6; k++) { const yy = 0.05 + k * 0.28; g2.moveTo(-0.32, yy); g2.lineTo(-0.18, yy); } g2.moveTo(-0.25, 0); g2.lineTo(-0.25, DOOR_H);
      a.ink(g2, 1.6, "#2b2b2b", 0.9);
    } else if (!open) {
      const door = inkPoly(rect(-0.32, 0, 0.16, DOOR_H), { amp: 0.003, step: 0.06, seed: 180 });
      a.wash(door, "#7b5a3c", 1, 0); a.ink(door, 0.9);
      const bands = new Path2D(); for (const y of [0.3, 0.9, 1.5]) { bands.moveTo(-0.32, y); bands.lineTo(-0.16, y); } a.ink(bands, 1.2, "#3a2a1c");
    } else {
      // 열린 문짝 (안쪽으로 젖힘)
      const door = inkPoly([[-0.3, 0], [-0.14, 0], [0.4, 0.12], [0.4, DOOR_H - 0.12], [-0.14, DOOR_H], [-0.3, DOOR_H]].slice(0, 6), { amp: 0.003, step: 0.06, seed: 181 });
      const leaf = inkPoly([[-0.2, 0.02], [0.45, 0.1], [0.45, DOOR_H - 0.1], [-0.2, DOOR_H - 0.02]], { amp: 0.003, step: 0.06, seed: 182 });
      a.wash(leaf, "#7b5a3c", 0.95, 0); a.ink(leaf, 0.8);
    }
    // 장작 깔개 (얼음 아래)
  });

  function drawIce(a, st) {
    if (S.era === "today") return;
    const n = Math.round(st * TOTAL);
    if (n <= 0) {
      // 빈 바닥에 짚
      if (phase() === "empty" || phase() === "fill") { const bed = inkPoly([[ICE_X0, floorY(ICE_X0) + 0.02], [ICE_X1, floorY(ICE_X1) + 0.02], [ICE_X1, floorY(ICE_X1) + 0.12], [ICE_X0, floorY(ICE_X0) + 0.12]], { amp: 0.004, step: 0.2, seed: 190 }); a.wash(bed, COL.straw, 0.9, 0); }
      return;
    }
    const filled = allBlocks.slice(0, n);
    // 짚 바탕 (덩이 사이 틈으로 보임)
    if (S.straw) {
      let minX = Infinity; for (const b of filled) minX = Math.min(minX, b.x);
      const tops = new Map(); for (const b of filled) tops.set(b.x, Math.max(tops.get(b.x) || 0, b.y + LAYH));
      const pts = [];
      const xs = [...tops.keys()].sort((p, q) => p - q);
      pts.push([xs[0] - 0.06, floorY(xs[0]) + 0.02]);
      for (const x of xs) { pts.push([x - 0.02, tops.get(x) + 0.12], [x + COLW + 0.02, tops.get(x) + 0.12]); }
      pts.push([xs[xs.length - 1] + COLW + 0.03, floorY(xs[xs.length - 1] + COLW) + 0.02]);
      const straw = toPath(wobble(pts, { closed: true, amp: 0.01, step: 0.12, seed: 191 }), true);
      a.wash(straw, COL.straw, 1, 0);
      a.hatch(straw, { gap: 3, angle: 45, col: "#8a6a2a", w: 0.6, alpha: 0.5 });
      a.ink(straw, 0.8, "#6b5228", 0.8);
    }
    const wet = !S.straw ? 0.25 : 0;
    const showBlocks = api.cam.s > 14;
    if (!showBlocks) return;
    for (const b of filled) {
      a.wash(b.path, mixc(COL.ice, "#a9c6d4", b.tone * 0.5 + wet), 1, 0);
    }
    const hl = new Path2D(); for (const b of filled) { hl.moveTo(b.x + 0.06, b.y + LAYH - 0.05); hl.lineTo(b.x + COLW - 0.1, b.y + LAYH - 0.05); }
    a.ink(hl, 0.8, "#ffffff", 0.75);
    ctx.save(); ctx.globalAlpha = 0.55; for (const b of filled) { ctx.strokeStyle = "#4d6470"; ctx.lineWidth = a.lw(0.6); ctx.stroke(b.path); } ctx.restore();
  }

  // 3) 사람, 입자
  sheet.layer((a) => {
    for (const p of sheet.people) {
      if (!p.visible) continue;
      if (p.ox) { drawOxCart(a, p); continue; }
      if (p.jige) drawJige(a, p, true);
      drawPerson(a, p);
      if (p.jige) drawJige(a, p, false);
      if (p.tool) drawTool(a, p);
      if (p.lantern) drawLantern(a, p);
    }
    // 더운 공기
    ctx.save(); ctx.lineCap = "round";
    for (const w of wisps) {
      if (!w.alive) continue;
      const al = (w.stage === "out" ? w.life : 1) * 0.8;
      ctx.strokeStyle = `rgba(200,84,48,${al})`; ctx.lineWidth = a.lw(1.3);
      ctx.beginPath();
      for (let k = 0; k <= 6; k++) { const t = k / 6; const x = w.x - 0.22 + t * 0.44, y = w.y + Math.sin(w.ph + t * 6) * 0.05; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
    // 물
    ctx.fillStyle = "rgba(90,150,200,.9)";
    for (const d of drops) { if (!d.alive) continue; ctx.beginPath(); ctx.ellipse(d.x, d.y, a.px(1.6), a.px(2.4), 0, 0, 7); ctx.fill(); }
    ctx.strokeStyle = "rgba(90,150,200,.95)"; ctx.lineWidth = a.lw(1.6);
    for (const f of flows) { if (!f.alive) continue; ctx.beginPath(); ctx.moveTo(f.x - 0.12, f.y); ctx.lineTo(f.x + 0.05, f.y); ctx.stroke(); }
    ctx.restore();
  });

  function drawJige(a, p, behind) {
    const f = p.facing, h = p.h || 1.62, x = p.x, y = p.y;
    const lean = p.pose === "carry" ? 0.18 : 0;
    const bx = x - f * (0.16 + lean * 0.3), by = y + h * 0.42;
    if (behind) {
      const fr = new Path2D();
      fr.moveTo(bx, by - 0.35); fr.lineTo(bx - f * 0.05, by + 0.75);
      fr.moveTo(bx - f * 0.12, by - 0.35); fr.lineTo(bx - f * 0.18, by + 0.75);
      fr.moveTo(bx - f * 0.12, by + 0.1); fr.lineTo(bx - f * 0.45, by + 0.1);
      a.ink(fr, 2.2, "#6b4f33", 1); a.ink(fr, 0.6, INK, 0.7);
      if (p.load) {
        const ice = inkPoly(rect(bx - f * 0.12 - (f > 0 ? 0.32 : 0), by + 0.1, 0.32, 0.45), { amp: 0.003, step: 0.05, seed: 3 });
        a.wash(ice, COL.ice, 1, 0); a.ink(ice, 0.7, "#4d6470", 0.9);
        const rope = new Path2D(); rope.moveTo(bx - f * 0.12, by + 0.32); rope.lineTo(bx - f * 0.44, by + 0.3); a.ink(rope, 1, "#8a6a2a");
      }
    }
  }
  function drawTool(a, p) {
    const f = p.facing, h = p.h || 1.62;
    const ph = p.phase || 0;
    if (p.tool === "axe") {
      const w = Math.max(0, Math.sin(ph * Math.PI * 2));
      const ang = 0.6 + w * 1.6;
      const sx = p.x + f * 0.02, sy = p.y + h * 0.82;
      const ex = sx + f * Math.sin(ang) * h * 0.38, ey = sy - Math.cos(ang) * h * 0.38;
      const tx = ex + f * Math.sin(ang + 0.4) * 0.55, ty = ey - Math.cos(ang + 0.4) * 0.55;
      const hd = new Path2D(); hd.moveTo(ex, ey); hd.lineTo(tx, ty);
      a.ink(hd, 2, "#6b4f33"); a.ink(hd, 0.6, INK);
      ctx.save(); ctx.fillStyle = "#6c6f72"; ctx.beginPath(); ctx.ellipse(tx, ty, 0.1, 0.05, ang, 0, 7); ctx.fill(); ctx.restore();
      if (w > 0.9) a.dots([[tx + f * 0.1, ty - 0.05], [tx + f * 0.18, ty + 0.02], [tx + f * 0.05, ty + 0.04]], 1.4, "#e5eef2", 0.9);
    } else if (p.tool === "pole") {
      const hx = p.x + f * 0.3, hy = p.y + h * 0.62;
      const pl = new Path2D(); pl.moveTo(hx - f * 0.3, hy + 0.35); pl.lineTo(hx + f * 1.0, p.y - 0.1);
      a.ink(pl, 1.8, "#6b4f33"); a.ink(pl, 0.5, INK);
      const ice = inkPoly(rect(p.x + f * 0.95 - 0.22, p.y - 0.2, 0.44, 0.2), { amp: 0.003, step: 0.05, seed: 6 });
      a.wash(ice, COL.ice, 1, 0); a.ink(ice, 0.6, "#4d6470");
    }
  }
  function drawLantern(a, p) {
    const lx = p.x + p.facing * 0.32, ly = p.y + 0.95;
    ctx.save();
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 1.6);
    g.addColorStop(0, "rgba(255,200,110,.45)"); g.addColorStop(1, "rgba(255,200,110,0)");
    ctx.globalCompositeOperation = "screen"; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, 1.6, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#f3c56b"; ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.8);
    ctx.beginPath(); ctx.ellipse(lx, ly, 0.06, 0.08, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawOxCart(a, p) {
    const f = p.facing, x = p.x, moving = p.pose === "walk";
    const ph = sheet.time * (moving ? 4 : 0);
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    const cx = x - f * 2.0;
    ctx.fillStyle = "#a07a4e"; ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.9);
    ctx.beginPath(); ctx.rect(cx - 0.9, 0.62, 1.8, 0.16); ctx.fill(); ctx.stroke();
    for (let k = 0; k < 6; k++) { ctx.fillStyle = mixc(COL.ice, "#a9c6d4", (k % 3) * 0.2); ctx.beginPath(); ctx.rect(cx - 0.85 + (k % 3) * 0.56, 0.78 + Math.floor(k / 3) * 0.2, 0.52, 0.18); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx + f * 0.9, 0.7); ctx.lineTo(x + f * 0.2, 1.0); ctx.strokeStyle = "#6b5238"; ctx.lineWidth = a.lw(2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = a.lw(1.2);
    ctx.beginPath(); ctx.arc(cx, 0.55, 0.55, 0, 7); ctx.stroke();
    ctx.beginPath(); for (let k = 0; k < 4; k++) { const t = ph * -f + (k * Math.PI) / 4; ctx.moveTo(cx + Math.cos(t) * 0.55, 0.55 + Math.sin(t) * 0.55); ctx.lineTo(cx - Math.cos(t) * 0.55, 0.55 - Math.sin(t) * 0.55); } ctx.lineWidth = a.lw(0.8); ctx.stroke();
    const legs = new Path2D();
    for (const [lx, o] of [[-0.55, 0], [-0.4, 1.6], [0.35, 3.1], [0.5, 4.7]]) { const sw = Math.sin(ph + o) * 0.1; legs.moveTo(x + f * lx, 0.75); legs.lineTo(x + f * (lx + sw), 0.02); }
    ctx.strokeStyle = "#6e4d30"; ctx.lineWidth = a.lw(4); ctx.stroke(legs);
    ctx.fillStyle = "#a8774a"; ctx.beginPath(); ctx.ellipse(x, 0.98, 0.78, 0.33, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.9); ctx.stroke();
    const hx = x + f * 0.86, hy = 1.06 + Math.sin(ph * 0.5) * 0.02;
    ctx.fillStyle = "#a8774a"; ctx.beginPath(); ctx.ellipse(hx, hy, 0.22, 0.17, f * -0.5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#e9dcc0"; ctx.lineWidth = a.lw(1.6); ctx.beginPath(); ctx.moveTo(hx - f * 0.05, hy + 0.14); ctx.quadraticCurveTo(hx - f * 0.12, hy + 0.32, hx + f * 0.02, hy + 0.34); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hx + f * 0.08, hy + 0.04, a.px(1.5), 0, 7); ctx.fill();
    ctx.restore();
  }

  // 4) 하늘 (뒤로)
  sheet.layer((a) => {
    const h = heat();
    ctx.save(); ctx.globalCompositeOperation = "destination-over";
    for (const c of clouds) {
      const cx = ((c.x + sheet.time * c.v + 48) % 96) - 48;
      ctx.fillStyle = "#fbf6ea"; ctx.globalAlpha = 0.75; ctx.beginPath(); for (const [dx, dy, r] of c.blobs) { ctx.moveTo(cx + dx + r, c.y + dy); ctx.arc(cx + dx, c.y + dy, r, 0, 7); } ctx.fill();
      ctx.fillStyle = "#d9cfbd"; ctx.globalAlpha = 0.5; ctx.beginPath(); for (const [dx, dy, r] of c.blobs) { ctx.moveTo(cx + dx + r, c.y + dy - 0.25); ctx.arc(cx + dx, c.y + dy - 0.25, r, 0, 7); } ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 해 (여름엔 높고 뜨겁게)
    const sx = -14, sy = 7 + h * 8;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 3.5 + h * 2);
    g.addColorStop(0, `rgba(248,196,110,${0.35 + h * 0.4})`); g.addColorStop(1, "rgba(248,196,110,0)");
    ctx.fillStyle = mixc("#e8b070", "#e3703f", h); ctx.beginPath(); ctx.arc(sx, sy, 0.8, 0, 7); ctx.fill();
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 3.5 + h * 2, 0, 7); ctx.fill();
    ctx.restore();
    a.screen((c) => {
      c.globalCompositeOperation = "destination-over";
      const [, hy] = a.w2s(0, -6), [, ty] = a.w2s(0, 18);
      const gg = c.createLinearGradient(0, ty, 0, hy);
      const w = winterish();
      gg.addColorStop(0, w ? "#c9d2d6" : mixc("#cdd8d6", "#c7d6dc", h));
      gg.addColorStop(1, w ? "#ebe6da" : "#efe5cf");
      c.fillStyle = gg; c.fillRect(0, 0, a.W, a.H);
    });
  });

  // 5) 햇볕 화살표, 이름표, 치수
  const labelsOn = () => !root.querySelector(".pins").classList.contains("off");
  function leader(a, x, y, tx, ty, txt, col = INK, size = 20) {
    const p = new Path2D(); p.moveTo(x, y); p.lineTo(tx, ty);
    a.ink(p, 0.7, col, 0.75); a.dots([[x, y]], 2, col, 0.9);
    a.text(txt, tx + (tx > x ? a.px(5) : -a.px(5)), ty, { size, font: "Nanum Pen Script", weight: 400, align: tx > x ? "left" : "right", col });
  }
  function dimH(a, x0, x1, y, label) {
    const p = new Path2D(); const t = a.px(5);
    p.moveTo(x0, y); p.lineTo(x1, y);
    p.moveTo(x0 + t, y + t); p.lineTo(x0, y); p.lineTo(x0 + t, y - t); p.moveTo(x1 - t, y + t); p.lineTo(x1, y); p.lineTo(x1 - t, y - t);
    p.moveTo(x0, y - a.px(8)); p.lineTo(x0, y + a.px(8)); p.moveTo(x1, y - a.px(8)); p.lineTo(x1, y + a.px(8));
    a.ink(p, 0.8, "#7a3424", 0.9);
    a.text(label, (x0 + x1) / 2, y - a.px(10), { size: 13, col: "#7a3424" });
  }
  function dimV(a, x, y0, y1, label, side = 1) {
    const p = new Path2D(); const t = a.px(5);
    p.moveTo(x, y0); p.lineTo(x, y1);
    p.moveTo(x - t, y0 + t); p.lineTo(x, y0); p.lineTo(x + t, y0 + t); p.moveTo(x - t, y1 - t); p.lineTo(x, y1); p.lineTo(x + t, y1 - t);
    a.ink(p, 0.8, "#7a3424", 0.9);
    a.text(label, x + side * a.px(8), (y0 + y1) / 2, { size: 13, col: "#7a3424", rot: -Math.PI / 2, base: side < 0 ? "bottom" : "top" });
  }
  sheet.layer((a) => {
    const s = api.cam.s, h = heat();
    // 햇볕 화살표 (봉토)
    if (h > 0.4 && s > 18) {
      const p = new Path2D();
      for (const [x, y] of [[2, surface(2)], [7, surface(7)], [13, surface(13)]]) {
        const sx = x - 3, sy = y + 3.2;
        p.moveTo(sx, sy); p.lineTo(x - 0.15, y + 0.2);
        p.moveTo(x - 0.15, y + 0.2); p.lineTo(x - 0.45, y + 0.36); p.moveTo(x - 0.15, y + 0.2); p.lineTo(x - 0.2, y + 0.55);
      }
      a.ink(p, 1.1, "#d07a32", 0.55 + h * 0.3);
      if (labelsOn()) a.text("햇볕은 잔디와 두꺼운 흙이 먼저 받아요", 6, 8.7, { size: 19, font: "Nanum Pen Script", weight: 400, col: "#a4521f" });
    }
    if (!labelsOn()) return;
    if (s > 26) {
      dimH(a, 0, LEN, floorY(LEN) - 0.95, "빙실 길이 18.8m");
      dimV(a, LEN + NW + 0.7, floorY(LEN), CEIL, "높이 4.97m", 1);
      if (s > 50) dimV(a, -SW - 0.6, 0, DOOR_H, "출입구 1.78m", -1);
    }
    if (s > 22) {
      leader(a, VENTS[1], ventGeo[1].top + 0.35, VENTS[1] + 2.4, 8.0, "환기구 3곳 (아래는 넓고 위는 좁게)");
      leader(a, 14.0, CEIL + SLAB + CLAY * 0.5, 15.2, 7.4, "진흙층 (열을 막는 겉지붕)");
      leader(a, RIBS[2] + 0.2, CEIL - 0.3, 6.2, -4.6, "홍예 5개 (돌 무지개 틀)");
      leader(a, 14.6, floorY(14.6) - 0.06, 15.5, -5.1, "바닥 가운데 배수로 · 북쪽으로 약 3~5° 기울어짐");
      leader(a, -0.2, DOOR_H + 0.2, -4.4, 4.3, "작은 출입구와 위쪽 턱 (바깥 공기를 덜 들임)");
      if (stock() > 0.05) leader(a, ICE_X0 + 6, floorY(ICE_X0 + 6) + 1.2, 5.4, 1.0 + 0.0, "얼음 덩이 사이 짚과 왕겨", "#f1e6cc");
    }
    if (S.trap > 0.2) a.text("빠져나가지 못한 더운 공기가 천장 아래 고여요", 9.4, CEIL - 1.5 - S.trap, { size: 20, font: "Nanum Pen Script", weight: 400, col: "#ffd2a8" });
  });

  // 6) 온도계와 녹는 빠르기 (화면 좌표)
  sheet.layer((a) => {
    if (a.W < 760) return;
    a.screen((c) => {
      const x0 = 16, y0 = 72, w = 210, h = 150;
      c.fillStyle = "rgba(246,239,223,.94)"; c.strokeStyle = INK; c.lineWidth = 1.5;
      c.fillRect(x0, y0, w, h); c.strokeRect(x0, y0, w, h);
      c.fillStyle = INK; c.font = "400 19px 'Nanum Pen Script'"; c.textAlign = "left"; c.textBaseline = "top";
      c.fillText("온도 느낌 (개념도)", x0 + 10, y0 + 6);
      const out = heat(), st = stock();
      const inside = S.era === "today" ? 0.25 + out * 0.3 : Math.min(1, 0.08 + out * 0.1 + (!S.ventsOpen ? S.trap * 0.18 : 0) + (!S.straw ? 0.08 : 0) + (st < 0.02 ? out * 0.3 : 0));
      const therm = (tx, v, label) => {
        const top = y0 + 34, bot = y0 + h - 34;
        c.strokeStyle = INK; c.lineWidth = 1.3; c.fillStyle = "#fbf6ea";
        c.beginPath(); c.roundRect(tx - 6, top, 12, bot - top, 6); c.fill(); c.stroke();
        c.beginPath(); c.arc(tx, bot + 6, 10, 0, 7); c.fillStyle = mixc("#4c8fc0", "#d0503a", v); c.fill(); c.stroke();
        const lv = bot - (bot - top - 6) * v;
        c.fillRect(tx - 3, lv, 6, bot - lv + 2);
        c.fillStyle = INK; c.textAlign = "center"; c.font = "400 17px 'Nanum Pen Script'"; c.fillText(label, tx, bot + 18);
      };
      therm(x0 + 36, out, "바깥");
      therm(x0 + 86, inside, "빙실");
      // 녹는 빠르기 게이지
      const gx = x0 + 160, gy = y0 + 96, r = 36;
      c.strokeStyle = INK; c.lineWidth = 1.3; c.beginPath(); c.arc(gx, gy, r, Math.PI, 0); c.stroke();
      for (let k = 0; k <= 4; k++) { const an = Math.PI + (k / 4) * Math.PI; c.beginPath(); c.moveTo(gx + Math.cos(an) * (r - 6), gy + Math.sin(an) * (r - 6)); c.lineTo(gx + Math.cos(an) * r, gy + Math.sin(an) * r); c.stroke(); }
      const mr = Math.min(1, meltRate() / 3);
      const an = Math.PI + mr * Math.PI;
      c.strokeStyle = "#b5452f"; c.lineWidth = 2.2; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + Math.cos(an) * (r - 4), gy + Math.sin(an) * (r - 4)); c.stroke();
      c.fillStyle = INK; c.textAlign = "center"; c.font = "400 17px 'Nanum Pen Script'";
      c.fillText("얼음 녹는 빠르기", gx, gy + 8);
      c.fillText("느림       빠름", gx, gy + 26);
      c.fillText(st > 0.01 ? `남은 얼음 ${Math.round(st * 100)}%` : "얼음 없음", gx, y0 + 34);
    });
  }, { screen: true });

  // 7) 가로 단면 (B-B)
  sheet.layer((a) => {
    if (!S.inset) return;
    a.screen((c) => {
      const w = 320, h = 250, x0 = a.W - w - 70, y0 = 70;
      c.fillStyle = "rgba(246,239,223,.97)"; c.strokeStyle = INK; c.lineWidth = 1.5;
      c.fillRect(x0, y0, w, h); c.strokeRect(x0, y0, w, h);
      c.fillStyle = INK; c.font = "800 15px 'Nanum Myeongjo'"; c.textAlign = "left"; c.textBaseline = "top";
      c.fillText("가로 단면 (동서 방향)", x0 + 12, y0 + 10);
      const k = 26, cx = x0 + w / 2, fy = y0 + h - 36;
      const half = (WID / 2) * k, spring = (HGT - WID / 2) * k, R = (WID / 2) * k;
      // 봉토
      c.fillStyle = "#c8ae82"; c.beginPath(); c.moveTo(x0 + 10, fy + 20); c.lineTo(x0 + 10, fy - spring - R * 0.6); c.quadraticCurveTo(cx, fy - spring - R - 70, x0 + w - 10, fy - spring - R * 0.6); c.lineTo(x0 + w - 10, fy + 20); c.closePath(); c.fill();
      c.strokeStyle = "#7fa060"; c.lineWidth = 3; c.beginPath(); c.moveTo(x0 + 10, fy - spring - R * 0.6); c.quadraticCurveTo(cx, fy - spring - R - 70, x0 + w - 10, fy - spring - R * 0.6); c.stroke();
      // 진흙
      c.fillStyle = COL.clay; c.beginPath(); c.arc(cx, fy - spring, R + 0.5 * k + 0.6 * k, Math.PI, 0); c.lineTo(cx + half + 0.5 * k + 0.6 * k, fy); c.lineTo(cx - half - 1.1 * k, fy); c.closePath(); c.fill();
      // 돌 (홍예)
      c.fillStyle = "#d3c4a2"; c.beginPath(); c.arc(cx, fy - spring, R + 0.5 * k, Math.PI, 0); c.lineTo(cx + half + 0.5 * k, fy); c.lineTo(cx - half - 0.5 * k, fy); c.closePath(); c.fill();
      c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
      // 홍예 돌 이음
      c.lineWidth = 0.8; c.beginPath(); for (let i = 1; i < 12; i++) { const an = Math.PI + (i / 12) * Math.PI; c.moveTo(cx + Math.cos(an) * R, fy - spring + Math.sin(an) * R); c.lineTo(cx + Math.cos(an) * (R + 0.5 * k), fy - spring + Math.sin(an) * (R + 0.5 * k)); } c.stroke();
      // 안쪽
      c.fillStyle = "#4a4338"; c.beginPath(); c.arc(cx, fy - spring, R, Math.PI, 0); c.lineTo(cx + half, fy); c.lineTo(cx - half, fy); c.closePath(); c.fill(); c.stroke();
      // 얼음
      const st = stock();
      if (st > 0.01 && S.era !== "today") {
        const hh = Math.min(spring + R * 0.7, (CEIL - 0.75 - floorY(10)) * k);
        if (S.straw) { c.fillStyle = COL.straw; c.fillRect(cx - half + 6, fy - hh - 4, half * 2 - 12, hh + 2); }
        c.fillStyle = COL.ice; c.strokeStyle = "#4d6470"; c.lineWidth = 0.6;
        for (let yy = 0; yy < hh - 6; yy += 0.25 * k) for (let xx = -half + 10; xx < half - 18; xx += 0.45 * k) { c.fillRect(cx + xx, fy - yy - 0.25 * k + 2, 0.45 * k - 3, 0.25 * k - 3); c.strokeRect(cx + xx, fy - yy - 0.25 * k + 2, 0.45 * k - 3, 0.25 * k - 3); }
      }
      // 치수
      c.strokeStyle = "#7a3424"; c.fillStyle = "#7a3424"; c.lineWidth = 1; c.beginPath(); c.moveTo(cx - half, fy + 12); c.lineTo(cx + half, fy + 12); c.stroke();
      c.font = "13px 'Gowun Batang'"; c.textAlign = "center"; c.fillText("너비 5.94m", cx, fy + 15);
      c.fillStyle = INK; c.font = "400 17px 'Nanum Pen Script'"; c.textAlign = "left";
      c.fillText("홍예: 돌을 무지개 모양으로 틀어 올림", x0 + 12, y0 + 30);
      c.fillText("(곡선은 그림용 단순화)", x0 + 12, y0 + 48);
    });
  }, { screen: true });

  // ---------- 달력 막대 ----------
  const bar = document.createElement("div");
  bar.className = "ov monthbar";
  bar.innerHTML = `<div class="mb-cells">${MONTH_NAME.map((m, i) => `<button data-m="${i}">${m}</button>`).join("")}</div><div class="mb-label"></div>`;
  root.appendChild(bar);
  bar.querySelectorAll("button").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); setMonth(+b.dataset.m + 0.15); }));
  let lastLabel = "", lastCell = -1;

  // ---------- 매 프레임 ----------
  sheet.onTick((dt) => {
    const y = cyc();
    if (y < S.lastY - 1) { S.loss = 0; }
    S.lastY = y;
    applyVis();
    for (const p of sheet.people) if (p.visible) p.step(dt);
    stepAir(dt); stepWater(dt);
    const mi = Math.floor(month());
    if (mi !== lastCell) { bar.querySelectorAll("button").forEach((b, i) => b.classList.toggle("on", i === mi)); lastCell = mi; }
    const lbl = `${S.era === "today" ? "오늘날" : "조선 후기"} · ${MONTH_NAME[mi]} · ${S.era === "today" ? "지금은 얼음을 넣지 않아요" : PHASE_NAME[phase()]}`;
    if (lbl !== lastLabel) { bar.querySelector(".mb-label").textContent = lbl; lastLabel = lbl; }
  });

  // ---------- 핀 ----------
  const pin = (n, x, y, title, text, fig, zoom) => sheet.pin({ n, x, y, title, text, fig, zoom });
  pin(1, -0.6, DOOR_H * 0.5, "출입구", "남쪽에 너비 2.01m, 높이 1.78m의 출입구가 있어요. 입구를 작게 만들고 위쪽에 턱을 두어 바깥 공기가 덜 들어오게 했어요. 입구 이맛돌에는 1741년(신유년)에 자리를 옮겨 고쳐 지었다는 글이 새겨져 있어요.", "2.01m × 1.78m", 4);
  pin(2, -3.6, 1.6, "ㄱ자 날개벽", "입구 양옆에 ㄱ자 모양 돌담을 둘러 바람이 빙실로 곧장 들이치지 않게 했어요. 그림은 동쪽 벽을 잘라 내고 서쪽 벽만 보여 줘요.", "", 5);
  pin(3, 1.2, -0.8, "계단", "출입구가 바닥보다 높아서 계단을 내려가야 빙실 바닥에 닿아요. 반지하 구조라 바깥보다 온도 변화가 작아요.", "", 4);
  pin(4, RIBS[1], CEIL - 0.2, "홍예 5개", "안쪽에는 다듬은 돌로 무지개 모양 홍예 5개를 동서로 틀어 올렸어요. 그림에서 천장에 붙은 빗금 덩어리가 홍예의 꼭대기를 자른 면이고, 안쪽 벽의 세로 띠가 홍예의 다리예요.", "홍예 5개 · 사이에 장대석", 5);
  pin(5, 7.0, CEIL + SLAB * 0.5, "장대석 천장", "홍예와 홍예 사이에는 길쭉한 장대석을 걸쳐 천장을 만들었어요. 열을 잘 전하는 화강암 안쪽 지붕이에요.", "", 4);
  pin(6, VENTS[0], ventGeo[0].top + 0.45, "환기구", "천장 세 곳에 바깥으로 통하는 환기구가 있어요. 아래가 넓고 위가 좁은 기둥 모양이라 바람이 불 때 빙실 안 공기가 잘 빠져나가요. 지금 얹힌 덮개돌은 근래 수리 때 석탑의 옥개석을 쓴 것으로, 원래 것은 아니에요.", "3곳", 4);
  pin(7, 12.0, CEIL + SLAB + CLAY * 0.5, "이중 지붕", "지붕은 두 겹이에요. 안쪽은 화강암, 바깥쪽은 단열 효과가 높은 진흙으로 덮었어요. 그 위에 흙을 두껍게 쌓았어요.", "안: 화강암 · 밖: 진흙", 5);
  pin(8, 15.5, surface(15.5) + 0.15, "잔디 지붕", "봉토 위에 잔디를 심어 여름 햇볕의 열을 막았어요. 멀리서 보면 고분처럼 보이는 이유예요.", "", 6);
  pin(9, 10.0, floorY(10) - 0.06, "비탈진 바닥과 배수로", "바닥은 안쪽(북쪽)으로 갈수록 낮아지고, 가운데에 배수로가 있어요. 녹은 물이 고이지 않고 흘러 나가야 얼음이 덜 녹아요. 경사는 자료에 따라 약 3~4° 또는 5°로 소개돼요.", "약 3~5°", 4);
  pin(10, LEN + 0.4, floorY(LEN) - 0.15, "북쪽 배수구", "북벽 바닥 가운데의 배수구로 물이 빠져나가요. 2014년에는 북쪽 아래 집수구가 막혀 물 빠짐이 나빠진 것을 정비했어요.", "2014년 정비", 4);
  pin(11, 7.4, floorY(7.4) + 1.0, "얼음과 짚", "얼음 덩이 사이와 위아래를 짚, 왕겨, 갈대로 채웠어요. 단열재 역할을 하고, 얼음이 조금 녹을 때 주변 열을 빼앗아 안쪽을 더 차갑게 지켜 줘요.", "짚 · 왕겨 · 갈대", 4);
  pin(12, -7.2, 1.2, "석빙고비", "석빙고 옆 비석에는 1738년(영조 14) 경주 부윤 조명겸이 나무 빙고를 돌로 고쳐 쌓았다는 내용이 새겨져 있어요. 비신 높이는 166.5cm예요.", "1738년", 4);
  pin(13, -34.2, -6.7, "얼음 뜨는 곳", "조선의 기록을 보면 강얼음이 네 치(약 12cm) 넘게 얼어야 떠냈어요. 한 덩이는 길이 약 45cm, 폭 약 30cm, 무게 약 20kg이었어요. 경주 석빙고가 어느 강에서 얼음을 떴는지는 기록이 뚜렷하지 않아, 가까운 남천으로 그렸어요.", "추정 장면", 6);

  // ---------- 장면 바꾸기 ----------
  const note = (title, text) => sheet.showNote({ no: "장면", title, text });
  sheet.setActions([
    { label: "얼음 캐러 가기", sub: "1월, 언 강에서 얼음 뜨기", run: () => { S.era = "joseon"; setMonth(0.3); sheet.flyTo({ x: -30, y: -4.5, h: 9 }, 1300); note("한겨울 얼음 뜨기", "강이 네 치(약 12cm) 넘게 얼면 도끼로 얼음 면을 나눠 떠냈어요. 강가에는 장작불을 피우고 약을 갖춰 다친 사람을 돌봤고, 얼음 위에는 칡 끈을 깔아 미끄러지지 않게 했다고 전해요. 운빙꾼을 눌러 빙고까지 따라가 보세요."); } },
    { label: "한여름으로", sub: "7월, 얼음을 꺼내 나누는 때", run: () => { S.era = "joseon"; setMonth(6.4); sheet.flyTo({ x: 8.6, y: 1.2, h: 15 }, 1000); note("한여름의 석빙고", "춘분에 문을 연 뒤 얼음을 꺼내 관청과 관리, 병자와 죄수에게까지 나눠 주었어요. 바깥은 덥지만 반지하 빙실 바닥에는 찬 공기가 고여 있어요."); } },
    { label: "환기구 막아 보기 / 열기", sub: "더운 공기가 갈 곳을 잃으면?", run: toggleVents },
    { label: "짚 빼 보기 / 넣기", sub: "얼음 사이 단열재가 없으면?", run: toggleStraw },
    { label: "가로 단면 보기", sub: "홍예 모양을 동서 방향으로", run: () => { S.inset = !S.inset; } },
    { label: "공기 흐름 크게 보기", sub: "천장 아래와 환기구", run: () => { sheet.flyTo({ x: 9, y: 2.6, h: 7 }, 1000); } },
    { label: "녹은 물 따라가기", sub: "배수로에서 성둑 바깥까지", run: () => { sheet.flyTo({ x: 23, y: -2.6, h: 8 }, 1100); } },
    { label: "오늘날 / 조선 후기", sub: "지금은 얼음 없이 문화유산으로", run: () => { S.era = S.era === "today" ? "joseon" : "today"; note(S.era === "today" ? "오늘날" : "조선 후기", S.era === "today" ? "지금은 철문으로 막혀 있고 얼음을 넣지 않아요. 문틈으로 안을 들여다볼 수 있어요. 1963년 보물로 지정되었어요." : "1738년 돌로 고쳐 쌓은 뒤 경주의 얼음 창고로 쓰였어요."); } },
  ]);
  function toggleVents() {
    S.ventsOpen = !S.ventsOpen;
    if (!S.ventsOpen && heat() < 0.5) setMonth(6.2);
    sheet.flyTo({ x: 9, y: 1.6, h: 10 }, 900);
    note(S.ventsOpen ? "환기구를 열었어요" : "환기구를 막았어요", S.ventsOpen ? "고였던 더운 공기가 다시 환기구로 빠져나가요. 찬 공기는 무거워 바닥에 머물러요." : "지붕으로 스며든 열과 출입구로 들어온 더운 공기가 빠져나가지 못해 천장 아래에 고이고, 점점 아래로 내려와요. 그만큼 얼음이 빨리 녹아요. 원리를 보여 주는 개념 실험이에요.");
  }
  function toggleStraw() {
    S.straw = !S.straw;
    if (!S.straw && heat() < 0.5) setMonth(6.2);
    sheet.flyTo({ x: 10, y: -0.4, h: 7.5 }, 900);
    note(S.straw ? "짚을 다시 넣었어요" : "짚을 뺐어요", S.straw ? "짚과 왕겨가 얼음 덩이 사이를 메워 열이 덜 들어와요." : "얼음 덩이가 공기와 바로 닿아 더 빨리 녹아요. 떨어지는 물방울이 늘어나는 것을 보세요. 원리를 보여 주는 개념 실험이에요.");
  }

  // ---------- 둘러보기 ----------
  sheet.setTour([
    { title: "땅속에 숨은 얼음 창고", text: "경주 월성 북쪽 성둑을 파고 지은 반지하 돌 창고예요. 겉에서 보면 무덤처럼 둥근 언덕과 굴뚝 같은 환기구 세 개만 보여요. 1738년 나무 빙고를 돌로 고쳐 쌓았어요.", view: { x: 8.6, y: 1.2, h: 15 }, enter: () => { S.era = "joseon"; S.ventsOpen = true; S.straw = true; S.inset = false; setMonth(6.3); sheet.setSpeed(1); } },
    { title: "작은 문, 높은 턱", text: "출입구는 너비 2.01m, 높이 1.78m. 입구를 작게 만들고 위쪽에 턱을 둬 더운 바깥 공기가 덜 들어오게 했어요. 양옆의 ㄱ자 벽은 바람을 막아요.", view: { x: -1.6, y: 0.8, h: 5 } },
    { title: "계단을 내려가면", text: "바닥은 출입구보다 낮고, 안쪽으로 갈수록 더 낮아져요. 길이 18.8m, 너비 5.94m, 높이 4.97m의 빙실이에요.", view: { x: 6, y: -0.2, h: 8 } },
    { title: "돌 무지개 다섯 개", text: "홍예 다섯 개를 틀어 올리고 그 사이에 장대석을 걸쳐 천장을 만들었어요. 가로 단면을 함께 보면 둥근 천장 모양을 알 수 있어요.", view: { x: 9, y: 1.4, h: 8 }, enter: () => { S.inset = true; } },
    { title: "더운 공기의 출구", text: "따뜻한 공기는 가벼워 천장 쪽으로 올라가요. 천장 세 곳의 환기구로 빠져나가고, 차가운 공기는 바닥에 머물러요. 붉은 물결이 더운 공기예요.", view: { x: 10.6, y: 3.2, h: 6.5 }, enter: () => { S.inset = false; } },
    { title: "두꺼운 지붕과 잔디", text: "안쪽은 화강암, 바깥은 진흙, 그 위에 두꺼운 흙과 잔디. 햇볕의 열이 빙실까지 닿기 어렵게 겹겹이 막았어요.", view: { x: 8, y: 4.4, h: 7 } },
    { title: "얼음 사이의 짚", text: "얼음 덩이 사이사이를 짚과 왕겨로 메웠어요. 녹은 물은 비탈진 바닥의 배수로를 따라 북쪽으로 흘러 나가요.", view: { x: 11, y: -0.6, h: 6 } },
    { title: "한겨울, 강에서 얼음 뜨기", text: "강얼음이 네 치(약 12cm) 넘게 얼면 얼음을 떴어요. 한 덩이는 약 20kg. 지게와 소달구지로 빙고까지 날랐어요. 경주에서 어느 강을 썼는지는 추정이에요.", view: { x: -28, y: -3.5, h: 10 }, enter: () => setMonth(0.3) },
    { title: "춘분에 문을 열다", text: "얼음을 채운 뒤 문을 닫고 지키다가, 춘분 무렵 문을 열어 여름 내내 나눠 주었어요. 위쪽 달력을 눌러 1년의 흐름을 직접 넘겨 보세요.", view: { x: 2, y: 0.5, h: 11 }, enter: () => setMonth(4.2) },
    { title: "녹은 물은 어디로", text: "배수로로 모인 물은 북벽 아래 배수구를 지나 성둑 바깥으로 빠져요. 2014년에는 막힌 집수구를 정비하기도 했어요.", view: { x: 23, y: -2.6, h: 8 }, enter: () => setMonth(7.2) },
  ]);

  // ---------- 시작 ----------
  Promise.race([
    Promise.all(["21px 'Nanum Pen Script'", "700 13px 'Gowun Batang'", "800 16px 'Nanum Myeongjo'"].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 2500)),
  ]).then(() => { applyVis(); sheet.start(); });
  window.__binggo = { S, sheet, setMonth, stock, phase, month };
})();
