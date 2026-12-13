// 자격루: 보루각 안의 스스로 치는 물시계, 움직이는 단면도
// 좌표: 미터, y=0 지면. 보루각을 앞에서 잘라 낸 모습.
(function () {
  const { createSheet, drawPerson, scriptedPerson, rng, noise1, wobble, toPath, rect, inkPoly, inkLine, INK } = Sog;

  // ---------- 치수 ----------
  const FL = 0.55;                 // 마루 높이
  const COLX = 8.6, COLTOP = 5.65; // 기둥
  // 물시계 받침 (추정 배치: 대·중·소 1열 3단)
  const TIER = [
    { x0: -7.2, x1: -5.8, top: 4.0 },
    { x0: -5.8, x1: -4.7, top: 3.35 },
    { x0: -4.7, x1: -3.6, top: 2.7 },
  ];
  const V = { // 파수호
    big: { cx: -6.5, y: 4.0, w: 0.94, h: 0.71, kind: "bowl" },   // 1536년 유물 대파수호 지름 약 94cm, 높이 약 71cm
    mid: { cx: -5.25, y: 3.35, w: 0.6, h: 0.5, kind: "jar" },    // 중파수호 (복원안 기준, 크기 추정)
    small: { cx: -4.15, y: 2.7, w: 0.465, h: 0.405, kind: "jar" }, // 유물 작은 파수호 지름 46.5cm, 높이 40.5cm
  };
  const SS = { cx: -2.5, w: 0.37, h: 1.96 };  // 수수호 외경 37cm, 높이 196cm
  const SS2 = { cx: -1.15, w: 0.37, h: 1.96 }; // 쉬는 수수호
  const BM = { x0: -2.2, x1: -1.9, y1: 4.75 }; // 방목
  const CAB = { x0: 2.0, x1: 6.3, t1: 2.0, t2: 3.4, top: 5.0 }; // 시보장치 함
  const FIG = { bell: 3.15, drum: 4.6, gong: 5.9 };
  const REL = { x0: 0.7, x1: 1.45, y0: FL + 0.1, y1: 1.55 }; // 철환방출기구
  const GATE = 26, BELLHOUSE = 37;

  const root = document.getElementById("sheet");
  const sheet = createSheet(root, {
    world: { x0: -19, x1: 44, y0: -2.6, y1: 15 },
    home: { x: 0.2, y: 4.9, h: 12.6 },
    minH: 0.9,
    title: "자격루 잘라 보기",
    subject: "보루각 자격루 · 1434년",
    drawing: "보루각 단면도 · 2007년 복원안을 바탕으로",
    backHref: "index.html",
  });
  const { api } = sheet;
  const ctx = api.ctx;

  // ---------- 상태 ----------
  const S = {
    mode: "sejong",   // sejong | relic
    relicLayout: "right", // right(1열 3단) | wrong(2단, 이전 때 잘못 배치)
    hourBase: 11.7,
    slow: false,
    bigLevel: 0.85,
    refill: false,
    events: [],
    wheelIdx: 6, wheelAnim: 0,   // 현재 위로 올라온 12신 (오=6)
    riseT: 1,
    strike: { bell: 0, drum: 0, gong: 0 },
    relay: [],
    toast: null,
  };
  const TIME_SCALE = 12; // 1시간 = 12초 (1배속)
  const hour = () => (((S.hourBase + sheet.time / TIME_SCALE) % 24) + 24) % 24;
  const setHour = (h) => { S.hourBase = h - sheet.time / TIME_SCALE; lastHour = h; };
  const cycleF = (h = hour()) => (((h - 11.5) % 24) + 24) % 24 / 24; // 11시 30분에 물을 갈고 살대를 바꿈 (단순화)
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const nightness = () => { const v = Math.sin(((hour() - 6) / 12) * Math.PI); return 1 - smooth(-0.18, 0.12, v); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = (h) => h[0] === "#" ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : h.match(/[\d.]+/g).slice(0, 3).map(Number);
  const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], t))).join(",")})`; };

  const SI = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
  const SIH = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const ANIMAL = ["쥐", "소", "범", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
  const siOf = (h) => Math.floor(((h + 1) % 24) / 2);
  function gyeongjeom(h) {
    if (!(h >= 19 || h < 5)) return null;
    const hs = (h - 19 + 24) % 24;
    return { g: Math.floor(hs / 2) + 1, j: Math.floor((hs % 2) / 0.4) + 1 };
  }

  // ---------- 형태 미리 만들기 ----------
  const R0 = rng(7);
  function vesselPts(v) {
    const { cx, y, w, h, kind } = v, pts = [];
    const prof = kind === "bowl"
      ? (t) => (0.56 + 0.44 * Math.pow(t, 0.7)) * (t > 0.9 ? 1.02 : 1)
      : (t) => 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.08)) * (t < 0.85 ? 1 : 0.85) + (t > 0.88 ? 0.08 : 0);
    const n = 20;
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push([cx + (w / 2) * prof(t), y + h * t]); }
    for (let i = n; i >= 0; i--) { const t = i / n; pts.push([cx - (w / 2) * prof(t), y + h * t]); }
    return pts;
  }
  const vessels = Object.fromEntries(Object.entries(V).map(([k, v], i) => [k, { ...v, pts: vesselPts(v), path: inkPoly(vesselPts(v), { amp: 0.004, step: 0.05, seed: 10 + i }) }]));
  const tierPaths = TIER.map((t, i) => {
    const p = inkPoly(rect(t.x0, FL, t.x1 - t.x0, t.top - FL), { amp: 0.008, step: 0.15, seed: 20 + i });
    const j = new Path2D();
    for (let y = FL + 0.42; y < t.top - 0.1; y += 0.42) { j.moveTo(t.x0, y); j.lineTo(t.x1, y); const off = ((y * 10) | 0) % 2 ? 0.35 : 0.7; for (let x = t.x0 + off; x < t.x1 - 0.1; x += 0.7) { j.moveTo(x, y); j.lineTo(x, Math.min(t.top, y + 0.42)); } }
    return { p, j, t };
  });
  const cylPath = (c) => inkPoly(rect(c.cx - c.w / 2, FL, c.w, c.h), { amp: 0.003, step: 0.06, seed: c.cx * 10 });
  const ssPath = cylPath(SS), ss2Path = cylPath(SS2);
  const bmPath = inkPoly(rect(BM.x0, FL, BM.x1 - BM.x0, BM.y1 - FL), { amp: 0.003, step: 0.08, seed: 41 });
  // 물길 (용머리 관)
  function pipe(x0, y0, x1, y1, sag = 0.12) {
    const p = new Path2D(); p.moveTo(x0, y0); p.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag, x1, y1); return { p, x0, y0, x1, y1 };
  }
  const pipes = [
    pipe(-6.03, 4.18, -5.3, 3.98, 0.18),
    pipe(-4.96, 3.45, -4.2, 3.2, 0.12),
    pipe(-3.93, 2.82, -2.5, 2.64, 0.08),
  ];
  const overflow = new Path2D(); overflow.moveTo(-3.92, 3.02); overflow.lineTo(-3.5, 3.02); overflow.lineTo(-3.45, FL + 0.32);
  // 홈통 (작은 구슬 길, 큰 구슬 길)
  const TRK1 = [[BM.x1, 1.22], [REL.x0 + 0.12, 1.12]];
  const TRK2 = [[REL.x1, 0.92], [CAB.x1 - 0.1, 0.72]];
  const trackY = (trk, x) => { const [[a, b], [c, d]] = trk; return b + ((x - a) / (c - a)) * (d - b); };
  function trough(trk, seed) {
    const [[a, b], [c, d]] = trk;
    return inkPoly([[a, b - 0.06], [c, d - 0.06], [c, d + 0.03], [a, b + 0.03]], { amp: 0.003, step: 0.1, seed });
  }
  const trough1 = trough(TRK1, 51), trough2 = trough(TRK2, 52);
  // 보루각 건물
  const roofOuter = (() => {
    const pts = [];
    for (let i = 0; i <= 30; i++) { const t = i / 30; const x = -11.2 + t * 6.2; pts.push([x, 5.9 + Math.pow(t, 1.55) * 3.3 - (t < 0.12 ? (0.12 - t) * 2.6 : 0) + 0.32 * (t < 0.04 ? 1 : 0)]); }
    pts.push([5.0, 9.2]);
    for (let i = 30; i >= 0; i--) { const t = i / 30; const x = 11.2 - t * 6.2; pts.push([x, 5.9 + Math.pow(t, 1.55) * 3.3 - (t < 0.12 ? (0.12 - t) * 2.6 : 0) + 0.32 * (t < 0.04 ? 1 : 0)]); }
    return pts;
  })();
  const roofPath = toPath(wobble(roofOuter, { amp: 0.02, step: 0.25, seed: 61 }), false);
  const roofInner = roofOuter.map(([x, y]) => [x * 0.985, y - 0.5]);
  const roofCut = toPath(wobble([...roofOuter, ...roofInner.reverse()], { closed: true, amp: 0.012, step: 0.25, seed: 62 }), true);
  const ridge = inkPoly([[-5.3, 9.15], [5.3, 9.15], [5.6, 9.75], [-5.6, 9.75]], { amp: 0.01, step: 0.2, seed: 63 });
  const tileLines = (() => { const p = new Path2D(); for (let k = 1; k < 4; k++) { roofOuter.forEach(([x, y], i) => { const yy = y - k * 0.1; i ? p.lineTo(x * (1 - k * 0.004), yy) : p.moveTo(x * (1 - k * 0.004), yy); }); } return p; })();
  const rafters = (() => { const p = new Path2D(); for (let x = -9.5; x <= 9.5; x += 0.55) { const y = 5.6 + Math.max(0, 3.1 - Math.abs(x) * 0.36); p.moveTo(x, Math.min(y, 8.7)); p.lineTo(x * 0.98, 5.55); } return p; })();
  const beamMain = inkPoly(rect(-8.9, 5.55, 17.8, 0.42), { amp: 0.008, step: 0.2, seed: 64 });
  const beamTop = inkPoly(rect(-5.2, 7.15, 10.4, 0.36), { amp: 0.008, step: 0.2, seed: 65 });
  const posts = [-2.6, 2.6].map((x, i) => inkPoly(rect(x - 0.14, 5.97, 0.28, 1.18), { amp: 0.004, step: 0.1, seed: 66 + i }));
  const cols = [-COLX, COLX].map((x, i) => inkPoly(rect(x - 0.2, FL, 0.4, COLTOP - FL), { amp: 0.006, step: 0.12, seed: 70 + i }));
  const backCols = [-4.3, 0, 4.3].map((x, i) => inkPoly(rect(x - 0.17, FL, 0.34, COLTOP - FL), { amp: 0.006, step: 0.12, seed: 74 + i }));
  const platform = inkPoly(rect(-9.6, 0, 19.2, FL), { amp: 0.008, step: 0.2, seed: 80 });
  const steps = [0, 1].map((k) => inkPoly(rect(9.6 + 0, 0, 1.2 - k * 0.6, FL * (1 - k * 0.5)), { amp: 0.005, step: 0.1, seed: 82 + k }));
  const planks = (() => { const p = new Path2D(); for (let x = -9.4; x < 9.4; x += 0.3) { p.moveTo(x, FL); p.lineTo(x, FL - 0.06); } return p; })();
  // 뒷벽 창살
  const lattice = (() => {
    const p = new Path2D();
    for (const [x0, x1] of [[-8.3, -4.5], [-4.1, -0.2], [0.2, 4.1], [4.5, 8.3]]) {
      const y0 = 2.0, y1 = 4.9;
      p.rect(x0 + 0.15, y0, x1 - x0 - 0.3, y1 - y0);
      for (let x = x0 + 0.15; x < x1 - 0.15; x += 0.16) { p.moveTo(x, y0); p.lineTo(x, y1); }
      for (const yy of [y0 + 0.4, (y0 + y1) / 2, y1 - 0.4]) { p.moveTo(x0 + 0.15, yy); p.lineTo(x1 - 0.15, yy); p.moveTo(x0 + 0.15, yy + 0.06); p.lineTo(x1 - 0.15, yy + 0.06); }
    }
    return p;
  })();
  // 함 (시보장치)
  const cabFrame = [
    inkPoly(rect(CAB.x0 - 0.12, FL, 0.16, CAB.top - FL + 0.25), { amp: 0.004, step: 0.1, seed: 91 }),
    inkPoly(rect(CAB.x1 - 0.04, FL, 0.16, CAB.top - FL + 0.25), { amp: 0.004, step: 0.1, seed: 92 }),
    inkPoly(rect(CAB.x0 - 0.12, CAB.t1 - 0.08, CAB.x1 - CAB.x0 + 0.28, 0.12), { amp: 0.003, step: 0.1, seed: 93 }),
    inkPoly(rect(CAB.x0 - 0.12, CAB.t2 - 0.08, CAB.x1 - CAB.x0 + 0.28, 0.12), { amp: 0.003, step: 0.1, seed: 94 }),
  ];
  const cabTop = inkPoly([[CAB.x0 - 0.35, CAB.top], [CAB.x1 + 0.35, CAB.top], [CAB.x1 + 0.2, CAB.top + 0.42], [CAB.x0 - 0.2, CAB.top + 0.42]], { amp: 0.004, step: 0.1, seed: 95 });
  const cabCut = [ // 앞판을 잘라 낸 단면 조각
    inkPoly(rect(CAB.x0 - 0.12, CAB.t1 - 0.08, 0.5, 0.12), { amp: 0.003, step: 0.06, seed: 96 }),
  ];

  // ---------- 배경 ----------
  const mountain = (() => { const pts = [[-20, 0]]; for (let x = -20; x <= 45; x += 0.5) { const peak = Math.exp(-Math.pow((x - 6) / 9, 2)) * 7.5 + Math.exp(-Math.pow((x + 14) / 7, 2)) * 4.5 + Math.exp(-Math.pow((x - 30) / 10, 2)) * 5; pts.push([x, 3 + peak + noise1(x * 0.35, 3) * 0.5 + noise1(x * 1.3, 4) * 0.15]); } pts.push([45, 0]); return { path: toPath(pts, true), ridge: inkLine(pts.slice(1, -1), { amp: 0.03, step: 0.5, seed: 5 }) }; })();
  const wallLine = inkPoly(rect(-19, 0, 63, 1.7), { amp: 0.01, step: 0.4, seed: 101 });
  const pines = [[-15.5, 5.6, 3], [14.2, 6.2, 5], [19.5, 5, 7], [42, 5.5, 9], [-11.8, 4.6, 11]].map(([x, h, s]) => {
    const r = rng(s); const lean = (r() - 0.5) * 1.1;
    const trunk = inkLine([[x, 0], [x + lean * 0.3, h * 0.4], [x + lean * 0.7, h * 0.85]], { amp: 0.05, step: 0.4, seed: s });
    const cl = Array.from({ length: 5 }, (_, i) => { const t = 0.55 + r() * 0.4, cx = x + lean * 0.7 * t + (r() - 0.5) * h * 0.5, cy = h * t, w = h * (0.15 + r() * 0.1), hh = w * 0.4; const pts = []; for (let j = 0; j <= 16; j++) { const a = Math.PI * (j / 16); pts.push([cx - Math.cos(a) * w, cy + Math.sin(a) * hh]); } pts.push([cx + w * 0.8, cy - hh * 0.3], [cx - w * 0.8, cy - hh * 0.3]); return toPath(wobble(pts, { closed: true, amp: 0.03, step: 0.15, seed: s + i }), true); });
    return { trunk, cl };
  });
  const stars = Array.from({ length: 140 }, () => [-19 + R0() * 63, 6 + R0() * 9, R0()]);
  const soilDots = Array.from({ length: 700 }, () => [-19 + R0() * 63, -R0() * 2.5]);

  // ---------- 사람 ----------
  const FLR = FL;
  const officer = scriptedPerson({
    name: "누국 관원", role: "따라가기", at: [-0.35, FLR], h: 1.62, facing: -1,
    outfit: { robe: "#3f5f86", pants: "#e8e1d3", hat: "gat", long: true, trim: "#b5452f" },
    steps: [
      { face: -1 },
      { wait: 10, pose: "lookup", say: "수수호 위로 떠오른 잣대의 눈금을 읽어요. 기계가 제대로 치는지 사람이 늘 확인했어요." },
      { to: [1.75, FLR], speed: 0.7, say: "시보장치 쪽으로 가서 구슬 길을 살펴봐요." },
      { face: 1 }, { wait: 8, pose: "point", say: "쇠구슬이 제자리에 쌓여 있는지 확인해요." },
      { to: [-0.35, FLR], speed: 0.7, say: "다시 물시계 앞으로 돌아가요." },
    ],
  });
  const scribe = scriptedPerson({
    name: "기록하는 관원", role: "따라가기", at: [7.25, FLR], h: 1.58, facing: -1,
    outfit: { robe: "#6b7f6a", pants: "#e8e1d3", hat: "gat", long: true },
    steps: [{ face: -1 }, { wait: 16, pose: "sit", say: "시각과 이상한 일을 일지에 적어요. (상상 장면)" }, { wait: 4, pose: "lookup", say: "종소리를 듣고 고개를 들어요." }],
  });
  const carrier = scriptedPerson({
    name: "물을 채우는 사람", role: "따라가기", at: [-16, 0], h: 1.58,
    outfit: { robe: "#d9c7a5", pants: "#e8e1d3", hat: "band" },
    steps: [
      { to: [-13.2, 0], speed: 0.9, say: "우물에서 물을 길어요." },
      { wait: 4, pose: "work", say: "두레박으로 물을 퍼 담아요." },
      { run: (p) => (p.carryItem = "#8a6a48") },
      { to: [-9.9, 0], pose: "carry", speed: 0.8, say: "물동이를 지고 보루각으로 가요." },
      { to: [-9.3, FLR], pose: "carry", speed: 0.6 },
      { to: [-7.95, FLR], pose: "carry", speed: 0.8 },
      { to: [-7.3, 4.0], pose: "climb", speed: 0.5, say: "사다리로 맨 위 큰 파수호까지 올라가요." },
      { to: [-7.05, 4.0], speed: 0.4 },
      { face: 1 },
      { run: () => (S.refill = true) },
      { wait: 5, pose: "work", say: "큰 파수호에 물을 부어요. 물이 넉넉해야 아래로 흐르는 물이 고르게 돼요." },
      { run: (p) => (p.carryItem = null) },
      { to: [-7.95, FLR], pose: "climb", speed: 0.6, say: "사다리를 내려가요." },
      { to: [-9.3, FLR], speed: 0.8 },
      { to: [-16, 0], speed: 0.9, say: "다시 우물로 가요." },
      { wait: 20 },
    ],
  });
  const guard = scriptedPerson({
    name: "문을 지키는 군사", role: "따라가기", at: [12.5, 0], h: 1.66, spear: true,
    outfit: { robe: "#7a2f26", pants: "#3a332c", hat: "gat", long: false },
    steps: [{ to: [16.5, 0], speed: 0.6, say: "보루각 둘레를 지켜요." }, { wait: 5 }, { to: [12.2, 0], speed: 0.6 }, { wait: 6, say: "자리를 지키며 종소리를 기다려요." }],
  });
  const relayDrummer = { x: GATE + 0.9, y: 2.95, h: 0.85, facing: -1, pose: "stand", phase: 0, outfit: { robe: "#7a2f26", pants: "#3a332c", hat: "gat" }, visible: true, name: "광화문 북 치는 군사", role: "멀리", status: "보루각의 신호를 받아 북을 쳐서 도성에 시각을 알려요." };
  // 유물 전시실 사람들
  const visitor1 = scriptedPerson({ name: "관람객", role: "따라가기", at: [-0.8, FLR], h: 1.66, phone: true, outfit: { robe: "#c55a45", pants: "#384a63", hat: "cap", capCol: "#2f3d52", shoe: "#ddd" },
    steps: [{ face: -1 }, { wait: 9, pose: "point", say: "수수호에 새겨진 용을 사진으로 찍어요." }, { to: [2.8, FLR], speed: 0.6 }, { face: -1 }, { wait: 8, pose: "lookup", say: "높이 196cm, 사람 키보다 큰 물통이에요." }, { to: [-0.8, FLR], speed: 0.6 }] });
  const visitor2 = scriptedPerson({ name: "어린이 관람객", role: "따라가기", at: [1.6, FLR], h: 1.2, outfit: { robe: "#e7a83a", pants: "#4b6fa8", hat: "topknot" },
    steps: [{ face: -1 }, { wait: 12, pose: "lookup", say: "\"이게 정말 시계예요?\"" }, { wait: 4, pose: "stand" }] });
  const docent = scriptedPerson({ name: "전시 해설사", role: "따라가기", at: [4.8, FLR], h: 1.62, flag: false, outfit: { robe: "#2f5c8a", pants: "#2b2b2b", hat: "bun" },
    steps: [{ face: -1 }, { wait: 10, pose: "point", say: "\"남은 것은 물통 다섯 개뿐이에요. 인형과 구슬 장치는 기록을 보고 다시 만들었어요.\"" }, { wait: 8, pose: "stand", say: "\"이전 때 작은 항아리 둘을 나란히 놓은 건 잘못이었대요.\"" }] });
  const sejongPeople = [officer, scribe, carrier, guard];
  const relicPeople = [visitor1, visitor2, docent];
  [...sejongPeople, ...relicPeople].forEach((p) => sheet.addPerson(p));
  sheet.addPerson(relayDrummer);
  function applyMode() {
    sejongPeople.forEach((p) => (p.visible = S.mode === "sejong"));
    relicPeople.forEach((p) => (p.visible = S.mode === "relic"));
    relayDrummer.visible = S.mode === "sejong";
    sheet.setDrawing(S.mode === "sejong" ? "보루각 단면도 · 2007년 복원안을 바탕으로" : "남은 유물 · 1536년(중종 31) 물통 5점");
  }
  applyMode();

  // ---------- 사건 (구슬 → 인형) ----------
  let lastHour = hour();
  const BALL_T = { drop: 0.9, roll1: 1.5, rel: 0.4, roll2: 2.0 };
  function rackY(h, kind) { return SS.h + FL + 0.12 + cycleF(h) * 1.95 + (kind === "si" ? 0 : 0.0); }
  function fire(kind, count, label, h, opts = {}) {
    const trig = kind === "bell" ? FIG.bell : kind === "drum" ? FIG.drum : FIG.gong;
    S.events.push({ kind, count, label, t: 0, trig, smallY: Math.min(BM.y1 - 0.15, rackY(h)), rack: kind === "bell" ? "si" : "gj", struck: 0, demo: !!opts.demo, special: opts.special, si: opts.si });
  }
  function scheduleBetween(h0, h1) {
    // h0 → h1 (같은 날 안에서, 넘어가면 둘로 나눔)
    if (h1 < h0) { scheduleBetween(h0, 24); scheduleBetween(0, h1); return; }
    for (let k = 0; k < 24; k += 2) if (k > h0 && k <= h1) {
      const si = siOf(k);
      if (k === 22) fire("bell", 28, "인정", k, { special: "injeong", si });
      else if (k === 4) fire("bell", 33, "파루", k, { special: "paru", si });
      else fire("bell", 1, `${SI[si]}시 정각`, k, { si });
    }
    for (const g0 of [19, 21, 23, 1, 3]) {
      for (let j = 0; j < 5; j++) {
        const t = (g0 + j * 0.4) % 24;
        if (t > h0 && t <= h1) {
          const g = ((g0 - 19 + 24) % 24) / 2 + 1;
          if (j === 0) fire("drum", g, `${g}경`, t); else fire("gong", j + 1, `${g}경 ${j + 1}점`, t);
        }
      }
    }
    // 물 갈기
    if (11.5 > h0 && 11.5 <= h1) S.drain = 1;
  }
  function ballPos(e) {
    let t = e.t;
    const x0 = (BM.x0 + BM.x1) / 2;
    if (t < BALL_T.drop) { const k = t / BALL_T.drop; return { small: [x0, mix(e.smallY, 1.25, k * k)] }; }
    t -= BALL_T.drop;
    if (t < BALL_T.roll1) { const k = t / BALL_T.roll1; const x = mix(TRK1[0][0], TRK1[1][0], k); return { small: [x, trackY(TRK1, x) + 0.05] }; }
    t -= BALL_T.roll1;
    if (t < BALL_T.rel) { const k = t / BALL_T.rel; return { small: [REL.x0 + 0.2, mix(1.17, 0.75, k)], big: [REL.x1 - 0.08, 1.0], kick: k }; }
    t -= BALL_T.rel;
    if (t < BALL_T.roll2) { const k = t / BALL_T.roll2; const x = mix(REL.x1, e.trig, k * (2 - k)); return { big: [x, trackY(TRK2, x) + 0.09] }; }
    t -= BALL_T.roll2;
    return { big: [e.trig, Math.max(FL + 0.12, trackY(TRK2, e.trig) + 0.09 - t * 1.2)], lever: Math.min(1, t / 0.25), post: t };
  }
  const STRIKE_START = BALL_T.drop + BALL_T.roll1 + BALL_T.rel + BALL_T.roll2 + 0.3;
  function strikeInterval(e) { return e.count > 6 ? 0.32 : 0.6; }
  function eventDone(e) { return e.t > STRIKE_START + e.count * strikeInterval(e) + 1.2; }

  // ---------- 매 프레임 ----------
  const clock = document.createElement("div"); clock.className = "ov clockpill"; root.appendChild(clock);
  const toast = document.createElement("div"); toast.className = "ov jg-toast"; root.appendChild(toast);
  let lastClock = "";
  const demoTarget = { x: 0, y: 1, h: 0.5, name: "쇠구슬 하나 따라가기", role: "작동 원리", status: "", visible: false };
  function showToast(txt, sec = 5) { toast.innerHTML = txt; toast.classList.add("show"); clearTimeout(showToast.t); showToast.t = setTimeout(() => toast.classList.remove("show"), sec * 1000); }

  sheet.onTick((dt, t, rawDt) => {
    const h = hour();
    if (S.mode === "sejong" && dt > 0) scheduleBetween(lastHour, h);
    lastHour = h;
    for (const p of sheet.people) if (p.step && (p.visible)) p.step(dt);
    // 큰 파수호 물높이
    S.bigLevel = Math.max(0.25, S.bigLevel - dt * 0.004);
    if (S.refill) { S.bigLevel = Math.min(0.95, S.bigLevel + dt * 0.12); if (S.bigLevel >= 0.95) S.refill = false; }
    if (S.drain) { S.drain = Math.max(0, S.drain - dt * 0.4); }
    // 사건 진행 (실제 시간 기준, 일시정지면 멈춤)
    const run = sheet.speed > 0 ? rawDt * (S.slow ? 0.38 : 1) : 0;
    for (const e of S.events) {
      const before = e.t; e.t += run;
      const st = STRIKE_START, iv = strikeInterval(e);
      if (before < st && e.t >= st) {
        if (e.kind === "bell" && e.si != null && !e.demo) { S.wheelFrom = S.wheelIdx; S.wheelIdx = e.si; S.wheelAnim = 0; S.riseT = 0; }
        if (e.kind === "bell" && e.demo) { S.wheelFrom = S.wheelIdx; S.wheelIdx = (S.wheelIdx + 1) % 12; S.wheelAnim = 0; S.riseT = 0; }
        if (e.special === "injeong") showToast("<b>인정</b> · 종을 28번 쳐요. 이 신호를 받아 종루에서도 종을 치고 도성 문을 닫았어요.", 7);
        else if (e.special === "paru") showToast("<b>파루</b> · 종을 33번 쳐요. 통행금지가 풀리고 도성 문이 열려요.", 7);
        else if (!S.slow) showToast(`<b>${e.label}</b> · ${e.kind === "bell" ? "종" : e.kind === "drum" ? "북" : "징"}${e.count > 1 ? ` ${e.count}번` : ""}`, 2.6);
      }
      const n0 = Math.floor((before - st) / iv), n1 = Math.floor((e.t - st) / iv);
      if (e.t >= st && n1 > n0 && n1 < e.count) {
        S.strike[e.kind] = 1;
        if (e.kind !== "gong") S.relay.push({ t: 0, kind: e.kind, x: e.kind === "bell" && e.special ? BELLHOUSE : GATE });
      }
    }
    S.events = S.events.filter((e) => !eventDone(e));
    for (const k in S.strike) S.strike[k] = Math.max(0, S.strike[k] - run * 3.2);
    S.wheelAnim = Math.min(1, S.wheelAnim + run * 0.9);
    S.riseT = Math.min(1, S.riseT + run * 0.7);
    for (const r of S.relay) r.t += run;
    S.relay = S.relay.filter((r) => r.t < 3.2);
    relayDrummer.pose = S.relay.some((r) => r.x === GATE && r.t > 0.8 && r.t < 1.6) ? "strike" : "stand";
    relayDrummer.phase = (relayDrummer.phase + rawDt * 2) % 1;
    // 천천히 보기
    if (S.slow) {
      const e = S.events.find((x) => x.demo);
      if (!e) { S.slow = false; sheet.closeNote(); }
      else {
        const bp = ballPos(e), pos = bp.big || bp.small;
        demoTarget.x = pos[0]; demoTarget.y = pos[1] - 0.3;
        const tt = e.t;
        demoTarget.status = tt < BALL_T.drop ? "1. 수수호의 물이 차올라 잣대가 떠오르면, 잣대 끝이 방목 속 동판을 밀어 작은 구슬 하나를 떨어뜨려요. 물의 높이(연속된 양)를 구슬 하나(낱개 신호)로 바꾸는 순간이에요."
          : tt < BALL_T.drop + BALL_T.roll1 ? "2. 작은 구슬이 홈통을 따라 굴러가요. 크기가 탄알만 해서 이것만으로는 인형을 움직일 힘이 모자라요."
          : tt < BALL_T.drop + BALL_T.roll1 + BALL_T.rel ? "3. 작은 구슬이 철환방출기구의 걸쇠를 건드리면, 기다리던 달걀만 한 큰 쇠구슬이 풀려나요. 작은 힘으로 큰 힘을 풀어 주는 에너지 증폭이에요."
          : tt < STRIKE_START - 0.3 ? "4. 큰 쇠구슬이 긴 홈통을 굴러 시보장치 아래로 가요."
          : "5. 큰 쇠구슬이 지렛대를 눌러 막대를 밀어 올리면, 위층 인형이 종을 치고 가운데층 12신이 한 칸 돌아 다음 시의 신이 시패를 들고 올라와요.";
      }
    }
    const txt = clockText();
    if (txt !== lastClock) { clock.textContent = txt; lastClock = txt; }
  });
  function clockText() {
    const h = hour(), hh = Math.floor(h), mm = Math.floor(((h - hh) * 60) / 10) * 10;
    const ampm = hh < 12 ? "오전" : "오후", h12 = hh % 12 === 0 ? 12 : hh % 12;
    const gj = gyeongjeom(h);
    const head = S.mode === "sejong" ? "세종 16년(1434)" : "오늘날 전시실";
    return `${head} · ${SI[siOf(h)]}시 · ${ampm} ${h12}시 ${String(mm).padStart(2, "0")}분${gj ? ` · ${gj.g}경 ${gj.j}점` : ""}`;
  }

  // ---------- 그리기 ----------
  const BRONZE = "#8f7c4c", BRONZE_LT = "#c3ad78", PATINA = "#6f8b78", WOOD = "#8a6a48", WOOD_LT = "#b08a5e", RED = "#a8442f", GREEN = "#4f7a68";
  const WATER = "#8fb3bd";

  // 1) 배경과 땅
  sheet.layer((a) => {
    const n = nightness();
    a.wash(mountain.path, "#aab3ad", 0.75, 0); a.bloom(mountain.path, 0.4); a.ink(mountain.ridge, 0.8, "#55605a", 0.5);
    // 궁궐 담
    if (S.mode === "sejong") {
      a.wash(wallLine, "#b9a183", 0.9, 0); a.bloom(wallLine, 0.4);
      const tiles = inkPoly([[-19, 1.7], [44, 1.7], [44, 2.05], [-19, 2.05]], { amp: 0.01, step: 0.4, seed: 102 });
      a.wash(tiles, "#5c605f", 0.95, 0); a.ink(tiles, 0.7, INK, 0.6); a.ink(wallLine, 0.7, INK, 0.5);
      drawGate(a); drawBellHouse(a);
      for (const p of pines) { a.ink(p.trunk, 3, "#5a4632", 0.95); a.ink(p.trunk, 0.9, INK, 0.8); for (const c of p.cl) { a.wash(c, "#4f6a4a", 0.88, 0.3); a.bloom(c, 0.4); a.ink(c, 0.7, INK, 0.65); } }
      // 우물
      const well = inkPoly(rect(-14.2, 0, 1.3, 0.75), { amp: 0.01, step: 0.15, seed: 103 });
      a.wash(well, "#bdb09a", 1, 0); a.ink(well, 0.9);
      const wf = new Path2D(); wf.moveTo(-14.1, 0.75); wf.lineTo(-14.1, 1.9); wf.moveTo(-13.0, 0.75); wf.lineTo(-13.0, 1.9); wf.moveTo(-14.3, 1.9); wf.lineTo(-12.8, 1.9);
      a.ink(wf, 1.6, WOOD); a.text("우물", -13.55, 2.2, { wsize: 0.3, font: "Nanum Pen Script", weight: 400, min: 11, max: 24, col: "#5b4a33" });
    }
    // 땅
    const g = toPath([[-20, 0], [45, 0], [45, -3], [-20, -3]], true);
    const sg = ctx.createLinearGradient(0, 0, 0, -2.6); sg.addColorStop(0, "#c6ad84"); sg.addColorStop(1, "#a58a63");
    a.wash(g, sg, 1, 0); a.bloom(g, 0.4); a.dots(soilDots, 0.9, "#6e5a3f", 0.35);
    a.ink(inkLine([[-20, 0], [45, 0]], { amp: 0.02, step: 0.5, seed: 104 }), 1.3, INK, 0.9);
    // 박석 (마당 돌)
    const pav = new Path2D(); for (let x = -19; x < 44; x += 0.9 + ((x * 7) % 1) * 0.3) { pav.moveTo(x, 0); pav.lineTo(x + 0.05, -0.12); }
    a.ink(pav, 0.6, INK, 0.5);
    // 초석
    for (const x of [-COLX, COLX, -4.3, 0, 4.3]) { const c = inkPoly(rect(x - 0.32, -0.55, 0.64, 0.55), { amp: 0.006, step: 0.1, seed: 105 + x }); a.wash(c, "#cdbf9f", 1, 0); a.hatch(c, { gap: 6, alpha: 0.4 }); a.ink(c, 0.8); }
  });

  function drawGate(a) {
    // 멀리 보이는 광화문 (작게, 흐리게)
    const x = GATE, s = 0.62;
    ctx.save(); ctx.globalAlpha = 0.9;
    const base = inkPoly(rect(x - 4.2 * s, 0, 8.4 * s, 3.8 * s), { amp: 0.01, step: 0.3, seed: 110 });
    a.wash(base, "#cfc2a6", 1, 0); a.bloom(base, 0.4);
    const arches = new Path2D(); for (const dx of [-2.6, 0, 2.6]) { arches.moveTo(x + (dx - 0.8) * s, 0); arches.lineTo(x + (dx - 0.8) * s, 1.6 * s); arches.arc(x + dx * s, 1.6 * s, 0.8 * s, Math.PI, 0, true); arches.lineTo(x + (dx + 0.8) * s, 0); }
    ctx.fillStyle = "#3a332c"; ctx.fill(arches); a.ink(arches, 0.7); a.ink(base, 0.8);
    for (const [y0, w, hh] of [[3.8, 7.2, 1.3], [5.5, 5.8, 1.2]]) {
      const body = inkPoly(rect(x - (w / 2) * s * 0.85, y0 * s, w * s * 0.85, hh * 0.9 * s), { amp: 0.006, step: 0.2, seed: 111 + y0 });
      a.wash(body, RED, 0.85, 0); a.ink(body, 0.6);
      const roof = new Path2D(); const ry = (y0 + hh * 0.9) * s; roof.moveTo(x - (w / 2 + 1.1) * s, ry + 0.05); roof.quadraticCurveTo(x - (w / 2) * s, ry - 0.1, x - (w / 2 - 0.9) * s, ry + 0.75 * s); roof.lineTo(x + (w / 2 - 0.9) * s, ry + 0.75 * s); roof.quadraticCurveTo(x + (w / 2) * s, ry - 0.1, x + (w / 2 + 1.1) * s, ry + 0.05); roof.closePath();
      a.wash(roof, "#5c605f", 1, 0); a.ink(roof, 0.8);
    }
    a.text("광화문", x, -0.5, { wsize: 0.36, font: "Nanum Pen Script", weight: 400, min: 12, max: 26, col: "#7a3424" });
    ctx.restore();
    // 북 치는 군사 (자리: 첫 층 누각 앞)
    relayDrummer.x = x + 1.1; relayDrummer.y = 3.8 * s;
    const drum = inkPoly(rect(x - 0.1, 3.8 * s + 0.12, 0.5, 0.42), { amp: 0.004, step: 0.05, seed: 115 });
    a.wash(drum, RED, 1, 0); a.ink(drum, 0.6);
  }
  function drawBellHouse(a) {
    const x = BELLHOUSE, s = 0.62;
    const base = inkPoly(rect(x - 3.2 * s, 0, 6.4 * s, 1.6 * s), { amp: 0.01, step: 0.3, seed: 120 });
    a.wash(base, "#cfc2a6", 1, 0); a.ink(base, 0.8);
    const colsP = new Path2D(); for (const dx of [-2.6, -0.9, 0.9, 2.6]) { colsP.moveTo(x + dx * s, 1.6 * s); colsP.lineTo(x + dx * s, 4.6 * s); }
    a.ink(colsP, 2.2, RED, 0.9);
    const roof = new Path2D(); const ry = 4.6 * s; roof.moveTo(x - 4.1 * s, ry); roof.quadraticCurveTo(x - 3 * s, ry - 0.15, x - 1.8 * s, ry + 1.4 * s); roof.lineTo(x + 1.8 * s, ry + 1.4 * s); roof.quadraticCurveTo(x + 3 * s, ry - 0.15, x + 4.1 * s, ry); roof.closePath();
    a.wash(roof, "#5c605f", 1, 0); a.ink(roof, 0.8);
    const bell = new Path2D(); bell.moveTo(x - 0.55 * s, 2.0 * s); bell.quadraticCurveTo(x - 0.6 * s, 3.7 * s, x, 3.9 * s); bell.quadraticCurveTo(x + 0.6 * s, 3.7 * s, x + 0.55 * s, 2.0 * s); bell.closePath();
    a.wash(bell, BRONZE, 1, 0); a.ink(bell, 0.8);
    a.text("종루 (멀리)", x, -0.5, { wsize: 0.36, font: "Nanum Pen Script", weight: 400, min: 12, max: 26, col: "#7a3424" });
  }

  // 2) 보루각 건물 (세종) 또는 전시실 (유물)
  sheet.layer((a) => {
    if (S.mode === "relic") { drawGallery(a); return; }
    // 기단
    a.wash(platform, "#cdbf9f", 1, 0); a.bloom(platform, 0.4); a.hatch(platform, { gap: 7, alpha: 0.35 }); a.ink(platform, 1.1);
    for (const s of steps) { a.wash(s, "#cdbf9f", 1, 0); a.ink(s, 0.8); }
    // 실내 바탕 (그늘)
    const inner = toPath([[-9.2, FL], [9.2, FL], [9.2, 5.6], [5.2, 8.7], [-5.2, 8.7], [-9.2, 5.6]], true);
    const ig = ctx.createLinearGradient(0, FL, 0, 8.7); ig.addColorStop(0, "#7a6a52"); ig.addColorStop(0.6, "#6a5b46"); ig.addColorStop(1, "#4d4234");
    a.wash(inner, ig, 1, 0); a.bloom(inner, 0.55);
    // 뒷벽 창살 (빛이 스며듦)
    const n = nightness();
    ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = mixc("#e9dcbc", "#2a2a3a", n);
    for (const [x0, x1] of [[-8.3, -4.5], [-4.1, -0.2], [0.2, 4.1], [4.5, 8.3]]) ctx.fillRect(x0 + 0.15, 2.0, x1 - x0 - 0.3, 2.9);
    ctx.restore();
    a.ink(lattice, 0.6, "#4a3826", 0.85);
    const wallBand = new Path2D(); wallBand.rect(-9.2, FL, 18.4, 1.45); wallBand.rect(-9.2, 4.9, 18.4, 0.65);
    a.wash(wallBand, "#d7c6a3", 0.9, 0); a.bloom(wallBand, 0.5);
    for (const c of backCols) { a.wash(c, "#7b5a3c", 1, 0); a.ink(c, 0.8, INK, 0.7); }
    // 들보, 서까래, 동자주
    a.ink(rafters, 1.1, "#3e3024", 0.75);
    a.wash(beamTop, WOOD, 1, 0); a.ink(beamTop, 0.9);
    for (const p of posts) { a.wash(p, WOOD, 1, 0); a.ink(p, 0.8); }
    a.wash(beamMain, WOOD, 1, 0); a.bloom(beamMain, 0.5); a.ink(beamMain, 1.0);
    // 단청 띠
    const dc = new Path2D(); dc.rect(-8.9, 5.62, 17.8, 0.1); a.wash(dc, GREEN, 0.85, 0);
    const dc2 = new Path2D(); for (let x = -8.6; x < 8.6; x += 0.6) { dc2.moveTo(x + 0.1, 5.82); dc2.arc(x + 0.1, 5.82, 0.08, 0, 7); } a.wash(dc2, RED, 0.8, 0);
    // 지붕 단면
    a.wash(roofCut, "#cbbd9e", 1, 0); a.hatch(roofCut, { gap: 6, alpha: 0.5 }); a.ink(roofCut, 1.0);
    a.ink(tileLines, 0.6, "#3a3a3a", 0.5);
    ctx.save(); ctx.lineWidth = a.lw(5.5); ctx.strokeStyle = "#4e5352"; ctx.stroke(roofPath); ctx.restore();
    a.ink(roofPath, 1.2);
    a.wash(ridge, "#4e5352", 1, 0); a.ink(ridge, 1);
    a.text("報漏閣", 0, 6.15, { wsize: 0.34, font: "Nanum Myeongjo", weight: 800, min: 9, max: 40, col: "#f3e6c4" });
    // 마루
    a.ink(planks, 0.6, INK, 0.6);
    const fl = inkLine([[-9.6, FL], [9.6, FL]], { seed: 130 }); a.ink(fl, 1.1);
    // 기둥 (잘린 앞기둥은 단면)
    for (const c of cols) { a.wash(c, "#9a7450", 1, 0); a.hatch(c, { gap: 5, alpha: 0.5 }); a.ink(c, 1.0); }
    // 물시계와 장치
    drawClock(a);
    drawCabinet(a);
    drawBalls(a);
  });

  function vesselWash(a, v, level) {
    const g = ctx.createLinearGradient(v.cx - v.w / 2, 0, v.cx + v.w / 2, 0);
    g.addColorStop(0, BRONZE_LT); g.addColorStop(0.35, BRONZE); g.addColorStop(1, "#5f5233");
    a.wash(v.path, g, 1, 0);
    a.wash(v.path, PATINA, 0.25, 0);
    a.bloom(v.path, 0.5);
    // 물 (잘라 낸 단면: 위쪽 반을 열어 보여 줌)
    if (level != null) {
      ctx.save(); ctx.clip(v.path);
      const wy = v.y + v.h * level;
      ctx.fillStyle = WATER; ctx.globalAlpha = 0.85; ctx.fillRect(v.cx - v.w, v.y + 0.03, v.w * 2, wy - v.y - 0.03);
      ctx.globalAlpha = 1; ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.fillRect(v.cx - v.w, wy - 0.012, v.w * 2, 0.02);
      // 앞쪽 테두리 (잘린 두께)
      ctx.restore();
      const rim = new Path2D(); rim.moveTo(v.pts[0][0], v.pts[0][1]); v.pts.slice(0, v.pts.length / 2).forEach(([x, y]) => rim.lineTo(x, y));
      a.ink(rim, 2.4, "#5f5233", 0.9);
    }
    a.ink(v.path, 1.1);
    // 띠 장식
    const band = new Path2D(); band.moveTo(v.cx - v.w * 0.47, v.y + v.h * 0.8); band.lineTo(v.cx + v.w * 0.47, v.y + v.h * 0.8); band.moveTo(v.cx - v.w * 0.42, v.y + v.h * 0.25); band.lineTo(v.cx + v.w * 0.42, v.y + v.h * 0.25);
    a.ink(band, 0.6, "#4a3e25", 0.6);
  }
  function drawDragonHead(a, x, y, f = 1) {
    const p = new Path2D();
    p.moveTo(x, y + 0.05); p.quadraticCurveTo(x + f * 0.1, y + 0.14, x + f * 0.2, y + 0.06); p.lineTo(x + f * 0.24, y - 0.01); p.quadraticCurveTo(x + f * 0.12, y - 0.06, x, y - 0.04); p.closePath();
    a.wash(p, BRONZE, 1, 0); a.ink(p, 0.7);
    a.dots([[x + f * 0.13, y + 0.06]], 1.2, INK, 0.9);
    const horn = new Path2D(); horn.moveTo(x + f * 0.06, y + 0.1); horn.quadraticCurveTo(x - f * 0.02, y + 0.2, x - f * 0.1, y + 0.18); a.ink(horn, 0.8);
  }
  function drawClock(a) {
    const f = cycleF(), n = nightness();
    // 받침단
    for (const T of tierPaths) { a.wash(T.p, "#cfc2a6", 1, 0); a.bloom(T.p, 0.45); a.ink(T.j, 0.6, INK, 0.5); a.ink(T.p, 1.0); }
    // 사다리 (물 붓는 사람용)
    const lad = new Path2D(); const lx0 = -8.05, lx1 = -7.32;
    for (const dx of [-0.2, 0.2]) { lad.moveTo(lx0 + dx, FL); lad.lineTo(lx1 + dx, 4.0); }
    for (let k = 1; k < 11; k++) { const t = k / 11; lad.moveTo(mix(lx0, lx1, t) - 0.2, mix(FL, 4.0, t)); lad.lineTo(mix(lx0, lx1, t) + 0.2, mix(FL, 4.0, t)); }
    a.ink(lad, 2.2, WOOD_LT); a.ink(lad, 0.6, INK, 0.6);
    // 파수호들
    vesselWash(a, vessels.big, S.bigLevel);
    vesselWash(a, vessels.mid, 0.72);
    vesselWash(a, vessels.small, 0.82);
    // 관과 물줄기
    for (const p of pipes) { a.ink(p.p, 3.4, BRONZE); a.ink(p.p, 0.7, INK, 0.8); drawDragonHead(a, p.x1 - 0.18, p.y1 + 0.02, 1); }
    const tt = sheet.time;
    ctx.save(); ctx.strokeStyle = WATER; ctx.lineWidth = a.lw(1.6); ctx.setLineDash([a.px(4), a.px(4)]); ctx.lineDashOffset = -tt * 30;
    for (const p of pipes) { ctx.beginPath(); ctx.moveTo(p.x1 + 0.04, p.y1); ctx.lineTo(p.x1 + 0.04, p.y1 - 0.22); ctx.stroke(); }
    ctx.restore();
    // 넘침관
    a.ink(overflow, 2.6, BRONZE); a.ink(overflow, 0.6, INK, 0.8);
    const basin = inkPoly([[-3.75, FL], [-3.15, FL], [-3.1, FL + 0.3], [-3.8, FL + 0.3]], { amp: 0.003, step: 0.05, seed: 140 });
    a.wash(basin, "#7a6a55", 1, 0); a.ink(basin, 0.8);
    ctx.save(); ctx.fillStyle = WATER; for (let k = 0; k < 3; k++) { const life = (tt * 0.9 + k / 3) % 1; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(-3.45, FL + 0.32 + (1 - life) * 0.0 - life * 0.0 + 0.0, 0.0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(-3.45, mix(FL + 0.3, FL + 0.32, life), 0.02, 0.03, 0, 0, 7); ctx.fill(); } ctx.restore();
    // 수수호 (반을 잘라 속을 보여 줌)
    for (const [c, path, active] of [[SS2, ss2Path, false], [SS, ssPath, true]]) {
      const g = ctx.createLinearGradient(c.cx - c.w / 2, 0, c.cx + c.w / 2, 0);
      g.addColorStop(0, BRONZE_LT); g.addColorStop(0.4, BRONZE); g.addColorStop(1, "#5a4e30");
      a.wash(path, g, 1, 0); a.wash(path, PATINA, 0.25, 0); a.bloom(path, 0.5);
      // 용 무늬
      const dr = new Path2D(); for (let k = 0; k < 7; k++) { const y = FL + 0.25 + k * 0.24; dr.moveTo(c.cx - c.w * 0.38, y); dr.bezierCurveTo(c.cx - c.w * 0.1, y + 0.12, c.cx + c.w * 0.1, y - 0.06, c.cx + c.w * 0.38, y + 0.1); }
      a.ink(dr, 0.6, "#4a3e25", 0.55);
      if (active) {
        // 단면 창: 앞면을 잘라 물과 부전을 보여 줌
        const win = inkPoly(rect(c.cx - c.w * 0.36, FL + 0.08, c.w * 0.72, c.h - 0.12), { amp: 0.002, step: 0.05, seed: 141 });
        a.wash(win, "#3b3428", 1, 0);
        const drainK = S.drain ? S.drain : 0;
        const wl = FL + 0.1 + f * 1.75 * (1 - drainK);
        S._wl = wl;
        ctx.save(); ctx.clip(win); ctx.fillStyle = WATER; ctx.globalAlpha = 0.9; ctx.fillRect(c.cx - 1, FL, 2, wl - FL); ctx.restore();
        const fl = inkPoly(rect(c.cx - c.w * 0.3, wl - 0.04, c.w * 0.6, 0.07), { amp: 0.002, step: 0.04, seed: 142 });
        a.wash(fl, WOOD_LT, 1, 0); a.ink(fl, 0.7);
        // 잣대 (살대)
        const top = wl + 1.95;
        const rod = inkPoly(rect(c.cx - 0.035, wl, 0.07, top - wl), { amp: 0.002, step: 0.06, seed: 143 });
        a.wash(rod, "#d8c08a", 1, 0); a.ink(rod, 0.7);
        const tick = new Path2D(); for (let y = wl + 0.1; y < top - 0.05; y += 0.0812) { const big = Math.round((y - wl) / 0.0812) % 4 === 0; tick.moveTo(c.cx - 0.035, y); tick.lineTo(c.cx + (big ? 0.03 : 0.0), y); }
        a.ink(tick, 0.5, INK, 0.8);
        // 잣대 끝 팔 (방목 동판을 밀어 줌)
        const arm = new Path2D(); arm.moveTo(c.cx, top); arm.lineTo(BM.x0 + 0.02, top); a.ink(arm, 1.6, "#5a4632");
        S._rodTop = top;
        a.ink(win, 0.8);
      } else {
        a.text("쉬는 수수호 (번갈아 씀)", c.cx, FL + c.h + 0.22, { wsize: 0.12, font: "Nanum Pen Script", weight: 400, min: 11, max: 22, col: "#f1e6cc" });
      }
      a.ink(path, 1.1);
    }
    // 방목
    const bg = ctx.createLinearGradient(BM.x0, 0, BM.x1, 0); bg.addColorStop(0, WOOD_LT); bg.addColorStop(1, WOOD);
    a.wash(bmPath, bg, 1, 0); a.bloom(bmPath, 0.4);
    // 작은 구슬 선반 (12시용 / 경점용)
    const used = (hh, kind) => { const fNow = cycleF(), fb = cycleF(hh); return fb < fNow; };
    const dotsSi = [], dotsGj = [];
    for (let k = 0; k < 24; k += 2) if (!used(k)) dotsSi.push([BM.x0 + 0.08, rackY(k)]);
    for (const g0 of [19, 21, 23, 1, 3]) for (let j = 0; j < 5; j++) { const t = (g0 + j * 0.4) % 24; if (!used(t)) dotsGj.push([BM.x1 - 0.08, rackY(t)]); }
    a.dots(dotsSi, Math.max(1.5, 0.028 * api.cam.s), "#d6d0c4", 1); a.dots(dotsSi, Math.max(0.6, 0.012 * api.cam.s), "#6b6b6b", 0.6);
    a.dots(dotsGj, Math.max(1.5, 0.028 * api.cam.s), "#d6d0c4", 1); a.dots(dotsGj, Math.max(0.6, 0.012 * api.cam.s), "#6b6b6b", 0.6);
    // 동판 표시
    if (S._rodTop) { const dp = new Path2D(); dp.rect(BM.x0 + 0.02, S._rodTop - 0.02, BM.x1 - BM.x0 - 0.04, 0.04); a.wash(dp, "#c08a4a", 1, 0); a.ink(dp, 0.6); }
    a.ink(bmPath, 1.0);
    const hole = new Path2D(); hole.arc((BM.x0 + BM.x1) / 2, 1.25, 0.05, 0, 7); a.wash(hole, "#2a231c", 1, 0);
  }

  function drawCabinet(a) {
    const n = nightness();
    // 함 속 배경
    const back = inkPoly(rect(CAB.x0, FL, CAB.x1 - CAB.x0, CAB.top - FL), { amp: 0.004, step: 0.1, seed: 150 });
    const bg = ctx.createLinearGradient(0, FL, 0, CAB.top); bg.addColorStop(0, "#5a4a38"); bg.addColorStop(1, "#7a6248");
    a.wash(back, bg, 1, 0); a.bloom(back, 0.5);
    // 아래층: 지렛대와 막대
    for (const [k, x] of Object.entries(FIG)) {
      const ev = S.events.find((e) => e.kind === k && e.t > STRIKE_START - 0.3 - 0.0);
      const lift = S.strike[k];
      const tilt = ev ? 0.25 : 0;
      const lv = new Path2D(); const py = 0.95;
      lv.moveTo(x - 0.45, py - tilt * 0.45 * 0.6); lv.lineTo(x + 0.45, py + tilt * 0.45 * 0.6);
      a.ink(lv, 2.6, WOOD_LT); a.ink(lv, 0.6, INK, 0.7);
      const piv = new Path2D(); piv.moveTo(x - 0.08, FL + 0.02); piv.lineTo(x, py - 0.02); piv.lineTo(x + 0.08, FL + 0.02); piv.closePath(); a.wash(piv, WOOD, 1, 0); a.ink(piv, 0.6);
      const cup = new Path2D(); cup.arc(x - 0.45, py + 0.04 - tilt * 0.27, 0.08, 0, Math.PI, true); a.ink(cup, 1.2, WOOD);
      const rod = new Path2D(); rod.moveTo(x + 0.42, py + tilt * 0.27); rod.lineTo(x + 0.42, CAB.t2 + 0.15 + lift * 0.12); a.ink(rod, 1.4, "#4a3826", 0.9);
      // 다 쓴 구슬 통
      const bin = inkPoly(rect(x - 0.62, FL, 0.34, 0.2), { amp: 0.002, step: 0.04, seed: 160 + x }); a.wash(bin, WOOD, 1, 0); a.ink(bin, 0.6);
    }
    // 가운데층: 12신 평륜
    const cx = (CAB.x0 + CAB.x1) / 2, cy = CAB.t1 + 0.28, rx = 1.75, ry = 0.3;
    const rot = mix(S.wheelFrom ?? S.wheelIdx, S.wheelIdx + ((S.wheelFrom ?? S.wheelIdx) > S.wheelIdx ? 12 : 0), smooth(0, 1, S.wheelAnim));
    const wheel = new Path2D(); wheel.ellipse(cx, cy, rx, ry, 0, 0, 7);
    a.wash(wheel, "#9a7a52", 1, 0); a.ink(wheel, 0.9);
    const figs = [];
    for (let k = 0; k < 12; k++) {
      const ang = ((k - rot) / 12) * Math.PI * 2;
      const x = cx + Math.sin(ang) * rx * 0.85, y = cy - Math.cos(ang) * ry * 0.85, depth = Math.cos(ang);
      figs.push({ k, x, y, depth });
    }
    figs.sort((p, q) => q.y - p.y);
    for (const fg of figs) {
      const front = fg.k === S.wheelIdx && fg.depth > 0.95;
      const up = front ? smooth(0, 1, S.riseT) : 0;
      const sc = 0.75 + fg.depth * 0.25;
      const hgt = (0.28 + up * 0.32) * sc;
      const body = new Path2D(); body.moveTo(fg.x - 0.09 * sc, fg.y); body.lineTo(fg.x - 0.06 * sc, fg.y + hgt); body.lineTo(fg.x + 0.06 * sc, fg.y + hgt); body.lineTo(fg.x + 0.09 * sc, fg.y); body.closePath();
      const col = ["#b5452f", "#4f7a68", "#2f4a6b", "#b88a3a"][fg.k % 4];
      ctx.globalAlpha = 0.55 + fg.depth * 0.45; a.wash(body, col, 1, 0); a.ink(body, 0.6); ctx.globalAlpha = 1;
      const head = new Path2D(); head.arc(fg.x, fg.y + hgt + 0.06 * sc, 0.065 * sc, 0, 7);
      a.wash(head, "#e3c9a0", 1, 0); a.ink(head, 0.6);
      // 동물 귀
      const ear = new Path2D(); ear.moveTo(fg.x - 0.05 * sc, fg.y + hgt + 0.1 * sc); ear.lineTo(fg.x - 0.07 * sc, fg.y + hgt + 0.16 * sc); ear.moveTo(fg.x + 0.05 * sc, fg.y + hgt + 0.1 * sc); ear.lineTo(fg.x + 0.07 * sc, fg.y + hgt + 0.16 * sc); a.ink(ear, 0.8);
      if (fg.depth > 0.2) a.text(SIH[fg.k], fg.x, fg.y - 0.07, { wsize: 0.075, font: "Nanum Myeongjo", weight: 800, min: 7, max: 30, col: "#f3e6c4", alpha: fg.depth });
      if (front && up > 0.1) {
        const py = fg.y + hgt + 0.2;
        const plaque = inkPoly(rect(fg.x + 0.08, py - 0.02, 0.22, 0.3), { amp: 0.002, step: 0.03, seed: 170 });
        a.wash(plaque, "#f4e9cc", 1, 0); a.ink(plaque, 0.7);
        a.text(SIH[fg.k], fg.x + 0.19, py + 0.17, { wsize: 0.12, font: "Nanum Myeongjo", weight: 800, min: 7, max: 46, col: "#a8442f" });
        a.text("時", fg.x + 0.19, py + 0.04, { wsize: 0.08, font: "Nanum Myeongjo", weight: 800, min: 6, max: 30, col: "#2a231c" });
      }
    }
    // 위층: 종, 북, 징과 인형
    const y2 = CAB.t2;
    const beam = new Path2D(); beam.rect(CAB.x0, CAB.top - 0.12, CAB.x1 - CAB.x0, 0.1); a.wash(beam, WOOD, 1, 0);
    // 종
    const sb = S.strike.bell, bx = FIG.bell - 0.5;
    const swing = Math.sin(sheet.time * 30) * 0.02 * sb;
    const bell = new Path2D(); bell.moveTo(bx - 0.2 + swing, y2 + 0.95); bell.quadraticCurveTo(bx - 0.24 + swing, y2 + 1.42, bx + swing, y2 + 1.5); bell.quadraticCurveTo(bx + 0.24 + swing, y2 + 1.42, bx + 0.2 + swing, y2 + 0.95); bell.closePath();
    const rope = new Path2D(); rope.moveTo(bx, CAB.top - 0.12); rope.lineTo(bx + swing, y2 + 1.5); a.ink(rope, 1.2, "#3a2f25");
    a.wash(bell, BRONZE, 1, 0); a.wash(bell, PATINA, 0.25, 0); a.ink(bell, 0.9);
    // 북
    const dx = FIG.drum - 0.55;
    const stand = new Path2D(); stand.moveTo(dx - 0.25, y2); stand.lineTo(dx, y2 + 0.7); stand.lineTo(dx + 0.25, y2); a.ink(stand, 1.6, WOOD);
    const drum = new Path2D(); drum.ellipse(dx, y2 + 0.95, 0.24 + S.strike.drum * 0.015, 0.3, 0, 0, 7);
    a.wash(drum, RED, 1, 0); a.ink(drum, 0.9);
    const dface = new Path2D(); dface.ellipse(dx + 0.12, y2 + 0.95, 0.1, 0.29, 0, 0, 7); a.wash(dface, "#e9d6b0", 1, 0); a.ink(dface, 0.7);
    // 징
    const gx = FIG.gong - 0.5;
    const grope = new Path2D(); grope.moveTo(gx, CAB.top - 0.12); grope.lineTo(gx, y2 + 1.25); a.ink(grope, 1.1, "#3a2f25");
    const gong = new Path2D(); gong.arc(gx, y2 + 0.98, 0.26 + S.strike.gong * 0.012, 0, 7);
    a.wash(gong, "#b89a4e", 1, 0); a.ink(gong, 0.9);
    const gin = new Path2D(); gin.arc(gx, y2 + 0.98, 0.17, 0, 7); a.ink(gin, 0.6, "#5f5233", 0.8);
    // 소리 물결
    for (const [k, x, y] of [["bell", bx, y2 + 1.2], ["drum", dx, y2 + 0.95], ["gong", gx, y2 + 0.98]]) {
      const s = S.strike[k]; if (s <= 0.05) continue;
      for (let i = 0; i < 3; i++) { const r = 0.35 + (1 - s) * 0.5 + i * 0.12; const w = new Path2D(); w.arc(x, y, r, -0.6, 0.6); w.moveTo(x - r * Math.cos(0.6), y + r * Math.sin(0.6)); w.arc(x, y, r, Math.PI - 0.6, Math.PI + 0.6); a.ink(w, 1.1, "#f3dca0", s * (1 - i * 0.25)); }
    }
    // 인형 (나무 인형 셋)
    const dolls = [["bell", FIG.bell, "#b5452f"], ["drum", FIG.drum, "#2f4a6b"], ["gong", FIG.gong, "#4f7a68"]];
    for (const [k, x, col] of dolls) {
      const s = S.strike[k];
      drawPerson(api, { x: x - 0.05, y: y2, h: 1.0, facing: -1, pose: "strike", phase: s > 0 ? 0.25 * s : 0.75, outfit: { robe: col, pants: "#e8e1d3", hat: "gat", long: true, skin: "#e7cfa8" } });
    }
    // 틀과 지붕
    for (const p of cabFrame) { a.wash(p, "#6b4a30", 1, 0); a.ink(p, 0.8); }
    a.wash(cabTop, GREEN, 1, 0); a.bloom(cabTop, 0.4); a.ink(cabTop, 0.9);
    const dots = new Path2D(); for (let x = CAB.x0; x < CAB.x1; x += 0.35) { dots.moveTo(x + 0.06, CAB.top + 0.2); dots.arc(x, CAB.top + 0.2, 0.06, 0, 7); } a.wash(dots, RED, 0.9, 0);
    // 잘라 낸 앞판 (왼쪽 끝 단면만 남김)
    const cut = inkPoly([[CAB.x0 - 0.15, FL], [CAB.x0 + 0.05, FL], [CAB.x0 + 0.05, CAB.top], [CAB.x0 - 0.15, CAB.top]], { amp: 0.003, step: 0.08, seed: 175 });
    a.wash(cut, "#cdb58f", 1, 0); a.hatch(cut, { gap: 5, alpha: 0.55 }); a.ink(cut, 0.9);
    // 철환방출기구
    const rel = inkPoly(rect(REL.x0, REL.y0, REL.x1 - REL.x0, REL.y1 - REL.y0), { amp: 0.003, step: 0.06, seed: 180 });
    a.wash(rel, "#7b5a3c", 1, 0); a.bloom(rel, 0.4); a.ink(rel, 0.9);
    const hopper = new Path2D(); hopper.moveTo(REL.x0 + 0.1, REL.y1); hopper.lineTo(REL.x0 - 0.15, 2.75); hopper.moveTo(REL.x1 - 0.1, REL.y1); hopper.lineTo(REL.x1 - 0.35, 2.75); a.ink(hopper, 1.6, WOOD_LT); a.ink(hopper, 0.5, INK, 0.7);
    const bigs = []; for (let k = 0; k < 7; k++) bigs.push([mix(REL.x0 + 0.27, REL.x0 + 0.02, k / 7) + 0.05, REL.y1 + 0.09 + k * 0.16]);
    a.dots(bigs, Math.max(2, 0.055 * api.cam.s), "#4a4c50", 1);
    a.dots(bigs.map(([x, y]) => [x - 0.02, y + 0.02]), Math.max(0.8, 0.018 * api.cam.s), "#c8ccd0", 0.9);
    // 홈통
    for (const tr of [trough1, trough2]) { a.wash(tr, WOOD_LT, 1, 0); a.ink(tr, 0.8); }
    // 받침 다리
    const legs = new Path2D(); for (const x of [-1.2, -0.4, 0.4]) { legs.moveTo(x, FL); legs.lineTo(x, trackY(TRK1, x) - 0.06); } for (const x of [2.2, 3.5, 4.8, 6.0]) { legs.moveTo(x, FL); legs.lineTo(x, trackY(TRK2, x) - 0.06); }
    a.ink(legs, 1.2, WOOD, 0.9);
  }

  function drawBalls(a) {
    for (const e of S.events) {
      const bp = ballPos(e);
      const rS = Math.max(2.2, 0.03 * api.cam.s), rB = Math.max(3, 0.055 * api.cam.s);
      if (bp.small) { a.dots([bp.small], rS * 1.25, "#2a231c", 1); a.dots([bp.small], rS, "#e6e1d6", 1); if (e.demo) glowAt(a, bp.small); }
      if (bp.big) { a.dots([bp.big], rB * 1.15, "#1e1a16", 1); a.dots([bp.big], rB, "#5b5e63", 1); a.dots([[bp.big[0] - 0.015, bp.big[1] + 0.015]], rB * 0.35, "#d8dde2", 0.9); if (e.demo) glowAt(a, bp.big); }
    }
  }
  function glowAt(a, [x, y]) {
    const r = a.px(26);
    const p = new Path2D(); p.arc(x, y, r, 0, 7);
    ctx.save(); ctx.setLineDash([a.px(4), a.px(4)]); a.ink(p, 1.3, "#b5452f", 0.9); ctx.restore();
  }

  // 유물 전시실
  function drawGallery(a) {
    const n = nightness();
    const wall = toPath([[-12, 0], [12, 0], [12, 7.5], [-12, 7.5]], true);
    const wg = ctx.createLinearGradient(0, 0, 0, 7.5); wg.addColorStop(0, "#d8cdb6"); wg.addColorStop(1, "#bfb39b");
    a.wash(wall, wg, 1, 0); a.bloom(wall, 0.5); a.ink(wall, 1.1);
    const floor = inkPoly(rect(-12, 0, 24, FL), { amp: 0.006, step: 0.2, seed: 190 }); a.wash(floor, "#8f7a5e", 1, 0); a.ink(floor, 0.9);
    // 조명 콘
    ctx.save(); ctx.globalCompositeOperation = "screen";
    for (const x of [-4.5, 0, 4.5]) { const c = new Path2D(); c.moveTo(x - 0.2, 7.4); c.lineTo(x - 2.4, FL); c.lineTo(x + 2.4, FL); c.lineTo(x + 0.2, 7.4); c.closePath(); const g = ctx.createLinearGradient(0, 7.4, 0, FL); g.addColorStop(0, "rgba(255,236,190,.35)"); g.addColorStop(1, "rgba(255,236,190,.05)"); ctx.fillStyle = g; ctx.fill(c); }
    ctx.restore();
    // 진열대
    const plat = inkPoly(rect(-7.8, FL, 13.8, 0.45), { amp: 0.005, step: 0.15, seed: 191 }); a.wash(plat, "#3d3a36", 1, 0); a.ink(plat, 0.9);
    const P0 = FL + 0.45;
    // 배치
    let big, s1, s2;
    if (S.relicLayout === "right") {
      big = { cx: -6.3, y: P0 + 2.1, w: 0.935, h: 0.70, kind: "bowl" }; s1 = { cx: -5.0, y: P0 + 1.35, w: 0.465, h: 0.405, kind: "jar" }; s2 = { cx: -3.95, y: P0 + 0.65, w: 0.465, h: 0.405, kind: "jar" };
      for (const [x0, x1, top] of [[-6.95, -5.6, P0 + 2.1], [-5.6, -4.45, P0 + 1.35], [-4.45, -3.45, P0 + 0.65]]) { const st = inkPoly(rect(x0, P0, x1 - x0, top - P0), { amp: 0.004, step: 0.1, seed: 192 + x0 }); a.wash(st, "#cfc2a6", 1, 0); a.ink(st, 0.9); }
    } else {
      big = { cx: -5.6, y: P0 + 1.55, w: 0.935, h: 0.70, kind: "bowl" }; s1 = { cx: -4.6, y: P0 + 0.75, w: 0.465, h: 0.405, kind: "jar" }; s2 = { cx: -3.85, y: P0 + 0.75, w: 0.465, h: 0.405, kind: "jar" };
      for (const [x0, x1, top] of [[-6.2, -5.0, P0 + 1.55], [-5.0, -3.4, P0 + 0.75]]) { const st = inkPoly(rect(x0, P0, x1 - x0, top - P0), { amp: 0.004, step: 0.1, seed: 196 + x0 }); a.wash(st, "#cfc2a6", 1, 0); a.ink(st, 0.9); }
    }
    for (const v of [big, s1, s2]) { const vv = { ...v, pts: vesselPts(v), path: inkPoly(vesselPts(v), { amp: 0.003, step: 0.05, seed: 200 + v.cx }) }; vesselWash(a, vv, null); }
    for (const cx of [-2.4, -1.4]) {
      const c = { cx, w: 0.37, h: 1.96 };
      const path = inkPoly(rect(cx - 0.185, P0, 0.37, 1.96), { amp: 0.003, step: 0.06, seed: 210 + cx });
      const g = ctx.createLinearGradient(cx - 0.2, 0, cx + 0.2, 0); g.addColorStop(0, BRONZE_LT); g.addColorStop(0.4, BRONZE); g.addColorStop(1, "#5a4e30");
      a.wash(path, g, 1, 0); a.wash(path, PATINA, 0.3, 0); a.bloom(path, 0.5);
      const dr = new Path2D(); dr.moveTo(cx - 0.1, P0 + 0.2); for (let k = 0; k < 8; k++) dr.bezierCurveTo(cx + 0.14, P0 + 0.3 + k * 0.22, cx - 0.14, P0 + 0.38 + k * 0.22, cx + (k % 2 ? -0.1 : 0.1), P0 + 0.42 + k * 0.22);
      a.ink(dr, 1.0, "#4a3e25", 0.7); a.ink(path, 1.1);
    }
    // 유리 진열장
    const glass = inkPoly(rect(-7.95, P0, 14.1, 3.5), { amp: 0.004, step: 0.2, seed: 220 });
    a.wash(glass, "#cfe0e4", 0.12, 0); a.ink(glass, 0.8, "#6b7f86", 0.8);
    const shine = new Path2D(); for (const x of [-6, -1, 3.5]) { shine.moveTo(x, P0 + 3.3); shine.lineTo(x + 0.9, P0 + 1.2); } a.ink(shine, 1, "#ffffff", 0.45);
    // 안내판
    const board = inkPoly(rect(7.0, 1.6, 2.8, 2.2), { amp: 0.004, step: 0.1, seed: 221 }); a.wash(board, "#f3ead6", 1, 0); a.ink(board, 0.8);
    a.text("창경궁 자격루", 8.4, 3.45, { wsize: 0.2, weight: 800, min: 8, max: 34 });
    a.text("1536년(중종 31) · 국보", 8.4, 3.1, { wsize: 0.14, min: 7, max: 24 });
    a.text("파수호 3 · 수수호 2", 8.4, 2.8, { wsize: 0.14, min: 7, max: 24 });
    const lines = new Path2D(); for (let y = 2.5; y > 1.8; y -= 0.15) { lines.moveTo(7.3, y); lines.lineTo(9.5, y); } a.ink(lines, 0.6, INK, 0.35);
    S._relic = { big, s1, s2, P0 };
  }

  // 3) 사람
  sheet.layer((a) => {
    const n = nightness();
    for (const p of sheet.people) {
      if (!p.visible) continue;
      p.lantern = n > 0.5 && (p === guard || p === carrier);
      drawPerson(a, p);
      if (p.spear) { const x = p.x + p.facing * 0.32; const sp = new Path2D(); sp.moveTo(x, p.y + 0.2); sp.lineTo(x, p.y + 2.3); a.ink(sp, 1.4, WOOD); const tip = new Path2D(); tip.moveTo(x - 0.05, p.y + 2.3); tip.lineTo(x, p.y + 2.5); tip.lineTo(x + 0.05, p.y + 2.3); tip.closePath(); a.wash(tip, "#9aa0a6", 1, 0); a.ink(tip, 0.6); }
      if (p.phone && n < 2) { ctx.fillStyle = "#2a2f36"; ctx.fillRect(p.x + p.facing * 0.38 - 0.04, p.y + 1.22, 0.08, 0.13); }
    }
    // 신호 물결 (광화문, 종루)
    for (const r of S.relay) {
      if (r.t < 0.8) continue;
      const k = (r.t - 0.8) / 2.4, s = 0.62;
      const y = r.x === GATE ? 4.2 * s : 3.0 * s;
      for (let i = 0; i < 3; i++) { const rad = 0.6 + k * 3 + i * 0.5; const w = new Path2D(); w.arc(r.x, y, rad, -0.7, 0.7); w.moveTo(r.x - rad * Math.cos(0.7), y + rad * Math.sin(0.7)); w.arc(r.x, y, rad, Math.PI - 0.7, Math.PI + 0.7); a.ink(w, 1.2, "#b5452f", (1 - k) * (1 - i * 0.25)); }
    }
    // 보루각 → 광화문 신호선
    if (S.mode === "sejong" && S.relay.length) {
      const p = new Path2D(); p.moveTo(9, 5.0); p.bezierCurveTo(14, 8.5, 20, 7.5, GATE - 1, 3.4);
      ctx.save(); ctx.setLineDash([a.px(6), a.px(6)]); ctx.lineDashOffset = -sheet.time * 40; a.ink(p, 1, "#b5452f", 0.6); ctx.restore();
    }
  });

  // 4) 밤 색조
  sheet.layer((a) => {
    const n = nightness(); if (n <= 0.01) return;
    ctx.save(); ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = `rgba(24,32,62,${0.62 * n})`; ctx.fillRect(0, 0, a.W, a.H); ctx.restore();
  }, { screen: true });
  // 5) 하늘
  sheet.layer((a) => {
    const n = nightness();
    ctx.save(); ctx.globalCompositeOperation = "destination-over";
    if (n > 0.05) { ctx.fillStyle = `rgba(250,244,220,${n})`; ctx.beginPath(); for (const [x, y, m] of stars) { const r = a.px(0.6 + m * 1.6); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); } ctx.fill(); ctx.beginPath(); ctx.arc(-12, 12.5, 0.7, 0, 7); ctx.fill(); }
    const h = hour(); if (n < 0.95) { const t = (h - 6) / 12; const sx = mix(-16, 40, t), sy = 6 + Math.sin(Math.PI * t) * 7.5; ctx.fillStyle = `rgba(232,128,70,${0.85 * (1 - n)})`; ctx.beginPath(); ctx.arc(sx, sy, 0.6, 0, 7); ctx.fill(); }
    ctx.restore();
    a.screen((c) => {
      c.globalCompositeOperation = "destination-over";
      const [, hy] = a.w2s(0, 0), [, ty] = a.w2s(0, 14);
      const g = c.createLinearGradient(0, ty, 0, hy);
      g.addColorStop(0, mixc("#cdd8d6", "#141c38", n)); g.addColorStop(0.6, mixc("#e3e2d2", "#232c50", n)); g.addColorStop(1, mixc("#efe5cf", "#323b5e", n));
      c.fillStyle = g; c.fillRect(0, 0, a.W, a.H);
    });
  });
  // 6) 등불
  sheet.layer((a) => {
    const n = nightness(); if (n < 0.2 || S.mode !== "sejong") return;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const lamps = [[-1.0, 3.6], [6.9, 3.2], ...sheet.people.filter((p) => p.visible && p.lantern).map((p) => [p.x + p.facing * 0.3, p.y + 0.9])];
    for (const [x, y] of lamps) { const g = ctx.createRadialGradient(x, y, 0, x, y, 2.6); g.addColorStop(0, `rgba(255,190,90,${0.42 * n})`); g.addColorStop(1, "rgba(255,190,90,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill(); }
    ctx.restore();
    // 등잔
    for (const [x, y] of [[-1.0, 3.6], [6.9, 3.2]]) { const l = new Path2D(); l.rect(x - 0.1, y - 0.14, 0.2, 0.26); a.wash(l, "#f3c56b", 1, 0); a.ink(l, 0.7); }
  });

  // 7) 이름표와 치수
  const labelsOn = () => !root.querySelector(".pins").classList.contains("off");
  function leader(a, x, y, tx, ty, txt, col = INK, size = 20) {
    const p = new Path2D(); p.moveTo(x, y); p.lineTo(tx, ty); a.ink(p, 0.8, INK, 0.8); a.dots([[x, y]], 2.2, INK, 0.95);
    const [sx, sy] = a.w2s(tx, ty), right = tx > x;
    a.screen((c) => {
      c.font = `400 ${size}px "Nanum Pen Script"`; c.textBaseline = "middle"; c.textAlign = right ? "left" : "right";
      const w = c.measureText(txt).width, x0 = right ? sx + 4 : sx - 4 - w - 8;
      c.fillStyle = "rgba(246,239,223,.92)"; c.strokeStyle = "rgba(42,35,28,.55)"; c.lineWidth = 1;
      c.beginPath(); c.rect(x0, sy - size * 0.55, w + 8, size * 1.1); c.fill(); c.stroke();
      c.fillStyle = INK; c.fillText(txt, right ? sx + 8 : sx - 8, sy + 1);
    });
  }
  function dimV(a, x, y0, y1, label, side = -1) {
    const p = new Path2D(); const t = a.px(5);
    p.moveTo(x, y0); p.lineTo(x, y1); p.moveTo(x - t, y0 + t); p.lineTo(x, y0); p.lineTo(x + t, y0 + t); p.moveTo(x - t, y1 - t); p.lineTo(x, y1); p.lineTo(x + t, y1 - t);
    p.moveTo(x - a.px(8), y0); p.lineTo(x + a.px(8), y0); p.moveTo(x - a.px(8), y1); p.lineTo(x + a.px(8), y1);
    a.ink(p, 0.8, "#7a3424", 0.9);
    a.text(label, x + side * a.px(8), (y0 + y1) / 2, { size: 13, col: "#7a3424", rot: -Math.PI / 2, base: side < 0 ? "bottom" : "top" });
  }
  function dimH(a, x0, x1, y, label) {
    const p = new Path2D(); const t = a.px(5);
    p.moveTo(x0, y); p.lineTo(x1, y); p.moveTo(x0 + t, y + t); p.lineTo(x0, y); p.lineTo(x0 + t, y - t); p.moveTo(x1 - t, y + t); p.lineTo(x1, y); p.lineTo(x1 - t, y - t);
    a.ink(p, 0.8, "#7a3424", 0.9); a.text(label, (x0 + x1) / 2, y - a.px(9), { size: 12.5, col: "#7a3424" });
  }
  sheet.layer((a) => {
    if (!labelsOn()) return;
    const s = api.cam.s, n = nightness();
    const lc = n > 0.6 ? "#f1e6cc" : INK;
    if (S.mode === "sejong") {
      if (s > 45 && !S.slow) {
        leader(a, -6.3, 4.55, -7.6, 5.15, "대파수호 (물을 모아 둠)");
        leader(a, -5.25, 3.7, -4.6, 4.75, "중파수호");
        leader(a, -4.0, 3.0, -3.2, 4.3, "소파수호 (넘치는 물은 버려요)");
        leader(a, -2.5, 1.4, -4.4, 1.6, "수수호 (물이 차오름)");
        leader(a, -2.5, (S._rodTop || 3) - 0.25, -0.75, 3.55, "잣대 (살대)");
        leader(a, -2.05, 4.45, -0.75, 4.95, "방목 · 작은 구슬 12개 + 25개");
        leader(a, 1.05, 1.3, 0.4, 2.35, "철환방출기구");
        leader(a, 3.2, 0.82, 2.4, 1.55, "큰 쇠구슬 길과 지렛대");
        leader(a, 5.4, CAB.t1 + 0.35, 7.0, 2.75, "12신 평륜 · 시패");
        leader(a, FIG.gong, CAB.t2 + 0.9, 7.0, 4.15, "시는 종 · 경은 북 · 점은 징");
      }
      if (s > 70 && n < 0.6) {
        dimV(a, -2.95, FL, FL + SS.h, "수수호 높이 196cm");
        dimH(a, V.big.cx - V.big.w / 2, V.big.cx + V.big.w / 2, V.big.y + V.big.h + 0.12, "지름 약 94cm");
      }
      if (s > 22 && s <= 45) a.text("보루각 · 경복궁 경회루 남쪽 (지금의 수정전 자리쯤)", 0, 10.4, { size: 20, font: "Nanum Pen Script", weight: 400, col: lc });
      if (s < 40) { a.text("보루각의 종·북 소리를 신호로 광화문과 종루에서 다시 쳐서 도성에 알렸어요", 21, 9.2, { size: 19, font: "Nanum Pen Script", weight: 400, col: lc }); }
    } else if (S._relic) {
      const { big, s1, s2, P0 } = S._relic;
      leader(a, big.cx, big.y + 0.4, big.cx - 1.2, big.y + 1.6, "큰 파수호 · 청동 · 지름 약 94cm, 높이 약 71cm");
      leader(a, s1.cx, s1.y + 0.2, s1.cx - 0.2, big.y + 2.4, "작은 파수호 둘 · 지름 46.5cm, 높이 40.5cm");
      leader(a, -1.9, P0 + 1.6, 1.2, P0 + 3.9, "수수호 둘 · 청동 · 높이 196cm, 용 무늬");
      dimV(a, -0.9, P0, P0 + 1.96, "196cm", 1);
      a.text(S.relicLayout === "right" ? "대·중·소를 1열 3단으로: 2007년 복원 연구에서 바로잡은 원래 배치" : "작은 항아리 둘을 나란히 놓은 2단: 1911~1912년 이전 때 생긴 잘못", -2.5, 6.7, { size: 21, font: "Nanum Pen Script", weight: 400, col: S.relicLayout === "right" ? "#2f4a6b" : "#b5452f" });
    }
  });

  // ---------- 핀 ----------
  const P = (n, x, y, title, text, fig, opt = {}) => sheet.pin({ n, x, y, title, text, fig, zoom: opt.zoom, when: opt.when || (() => S.mode === "sejong") });
  P(1, -6.5, 4.35, "파수호: 물을 내려보내는 항아리", "세종 때 자격루에는 물을 보내는 파수호가 4개 있었어요. 2007년 복원품은 대·중·소 3개를 계단처럼 한 줄로 놓았어요. 위에서 아래로 물이 단계를 거치며 흐를수록 흐름이 고르게 돼요.", "세종 때 4개 · 복원품 3개", { zoom: 3 });
  P(2, -3.95, 3.2, "소파수호와 넘침관", "맨 아래 파수호는 물높이가 늘 같아야 수수호로 같은 양의 물을 흘려보낼 수 있어요. 그래서 일정한 높이를 넘는 물은 밖으로 빼냈어요. 그림의 작은 관과 물받이가 그 역할이에요.", "물높이 일정 = 흐름 일정", { zoom: 2.2 });
  P(3, -2.5, 1.0, "수수호: 시간을 재는 물통", "물을 받는 원통형 청동 물통이에요. 남아 있는 것은 높이 196cm, 바깥지름 37cm예요. 물이 고르게 차오르면 그 안에 띄운 부전과 잣대가 일정한 속도로 떠올라요. 수수호는 2개를 번갈아 썼어요.", "높이 196cm", { zoom: 2.6 });
  P(4, -2.36, 2.8, "잣대 (살대)", "부전에 꽂은 눈금 막대예요. 세종 때 기록에는 살대가 12개 있었어요. 밤낮의 길이가 계절마다 달라서 때에 맞는 살대로 바꿔 끼웠다고 봐요. 관원은 이 눈금을 읽어 기계가 맞는지 확인했어요.", "살대 12개", { zoom: 2 });
  P(5, -2.05, 4.55, "방목과 동판: 물높이를 신호로", "잣대가 떠올라 정해진 높이에 닿으면 방목 속 동판이 밀려 탄알만 한 작은 구슬이 하나 떨어져요. 12시용 12개, 경점용 25개가 들어 있었어요. 연속해서 변하는 물높이를 '구슬 하나'라는 낱개 신호로 바꾼 셈이라, 아날로그를 디지털로 바꾼 장치라고도 불러요.", "12개 + 25개", { zoom: 2 });
  P(6, 1.08, 1.45, "철환방출기구: 힘 키우기", "작은 구슬의 힘으로는 인형이 종을 칠 수 없어요. 그래서 작은 구슬이 걸쇠를 건드리면 미리 쌓아 둔 달걀만 한 큰 쇠구슬이 풀려나 굴러가게 했어요. 작은 신호로 큰 힘을 풀어 주는 에너지 증폭 장치예요.", "탄알만 한 구슬 → 달걀만 한 쇠구슬", { zoom: 2.2 });
  P(7, 4.15, CAB.t1 + 0.12, "12신과 시패", "가운데층 평륜 둘레에 12신(띠 동물)이 있어 시마다 한 칸씩 돌고, 그 시의 신이 시패를 들고 나타나 몇 시인지 눈으로도 알려 줬어요. 그림의 모양은 복원안을 참고한 상상 그림이에요.", "子 丑 寅 卯 … 亥", { zoom: 2.6 });
  P(8, FIG.drum, CAB.t2 + 1.55, "종 · 북 · 징을 치는 나무 인형", "위층에 나무 인형 셋이 서서 시에는 종, 경에는 북, 점에는 징을 쳤어요. 세종실록에는 시각을 잘못 알리면 무거운 벌을 받는 것을 염려해 인형이 대신 시각을 알리게 했다는 기록이 있어요.", "시 = 종, 경 = 북, 점 = 징", { zoom: 2.8 });
  P(9, 0, 8.0, "보루각", "1434년 경복궁 경회루 남쪽, 지금의 수정전 자리쯤에 지은 전각이에요. 자격루를 들여 나라의 표준시계로 썼어요. 건물 크기와 모양은 남아 있지 않아 그림은 추정이에요.", "1434년 · 추정 그림", { zoom: 9 });
  P(10, GATE, 4.4, "광화문과 종루로 신호 전달", "보루각에서 인형이 종과 북을 치면 그 소리를 신호로 광화문과 종루에서 다시 북과 종을 쳐서 도성 사람들에게 시각을 알렸어요. 이 신호에 맞춰 궁궐 문과 도성 문이 열리고 닫혔어요.", "보루각 → 광화문 · 종루", { zoom: 7 });
  P(11, -13.55, 1.3, "물 대기", "물시계는 물이 모자라면 멈춰요. 큰 파수호에 물을 채우고 수수호의 물을 비우는 일은 사람이 했어요. 그림의 우물과 사람은 상상 장면이에요.", "", { zoom: 5 });

  // ---------- 장면 바꾸기 ----------
  function demo() {
    if (S.mode !== "sejong") { S.mode = "sejong"; applyMode(); }
    S.events = S.events.filter((e) => !e.demo);
    S.slow = true; if (sheet.speed === 0) sheet.setSpeed(1);
    S.events.push({ kind: "bell", count: 1, label: "천천히 보기", t: 0, trig: FIG.bell, smallY: (S._rodTop || 3) , rack: "si", struck: 0, demo: true });
    demoTarget.x = -2.05; demoTarget.y = (S._rodTop || 3) - 0.3; demoTarget.visible = false;
    sheet.follow(demoTarget, 2.6);
  }
  sheet.setActions([
    { label: "작동 원리 천천히 보기", sub: "구슬 하나를 따라가며 다섯 단계로", run: demo },
    { label: "곧 오시 정각 (낮 12시)", sub: "종이 울리고 午 시패가 올라와요", run: () => { setMode("sejong"); setHour(11.88); sheet.flyTo({ x: 2.5, y: 3.4, h: 6 }, 900); } },
    { label: "곧 인정 (밤 10시경)", sub: "종 28번, 도성 문이 닫혀요", run: () => { setMode("sejong"); setHour(21.9); sheet.flyTo({ x: 9, y: 4.5, h: 16 }, 900); } },
    { label: "곧 파루 (새벽 4시경)", sub: "종 33번, 통행금지가 풀려요", run: () => { setMode("sejong"); setHour(3.9); sheet.flyTo({ x: 9, y: 4.5, h: 16 }, 900); } },
    { label: "밤의 경점 듣기", sub: "경마다 북, 점마다 징", run: () => { setMode("sejong"); setHour(20.95); sheet.setSpeed(4); sheet.flyTo({ x: 4.2, y: 3.6, h: 5.5 }, 900); } },
    { label: "남은 유물 보기 (1536년)", sub: "물통 5점만 남았어요", run: () => { setMode("relic"); S.relicLayout = "right"; setHour(14); sheet.flyTo({ x: -2, y: 3.2, h: 8.5 }, 900); sheet.showNote({ no: "장면", title: "남은 유물: 창경궁 자격루 (1536)", text: "세종 때 자격루는 남아 있지 않아요. 1536년(중종 31)에 다시 만든 것 가운데 청동 큰 파수호 1개, 작은 파수호 2개, 청동 수수호 2개만 전해져요. 국보로 지정되어 있어요." }); } },
    { label: "유물: 잘못된 2단 배치와 비교", sub: "1911~1912년 이전 때 생긴 오류", run: () => { setMode("relic"); S.relicLayout = S.relicLayout === "right" ? "wrong" : "right"; sheet.flyTo({ x: -4.5, y: 2.6, h: 5.5 }, 900); } },
    { label: "세종 때 보루각으로", sub: "움직이는 복원 단면", run: () => setMode("sejong") },
  ]);
  function setMode(m) { if (S.mode !== m) { S.mode = m; applyMode(); S.events = []; } }

  sheet.setTour([
    { title: "스스로 치는 물시계", text: "자격루(自擊漏)는 '스스로 치는 물시계'라는 뜻이에요. 1434년 세종의 명으로 장영실 등이 만들어 경복궁 보루각에 두고 나라의 표준시계로 썼어요. 왼쪽은 시간을 재는 물시계, 오른쪽은 시각을 알리는 장치예요.", view: { x: -0.4, y: 4.4, h: 10.5 }, enter: () => { setMode("sejong"); sheet.setSpeed(1); } },
    { title: "물이 계단을 내려와요", text: "큰 파수호의 물이 용머리 관을 지나 중·소 파수호를 차례로 거쳐요. 맨 아래 소파수호는 넘치는 물을 버려 물높이를 일정하게 지켜요. 그래야 수수호로 늘 같은 양이 흘러들어요.", view: { x: -5.2, y: 3.4, h: 4.2 } },
    { title: "떠오르는 잣대", text: "수수호에 물이 차면 부전과 잣대가 천천히 떠올라요. 높이 196cm 물통 속 물높이가 곧 시간이에요. 수수호는 2개라 번갈아 쓰고, 계절에 맞는 살대로 바꿔 끼웠다고 봐요.", view: { x: -2.4, y: 2.8, h: 4 } },
    { title: "물높이를 구슬 하나로", text: "잣대가 정해진 높이에 닿으면 방목 속 동판이 밀려 작은 구슬 하나가 떨어져요. 연속된 물높이를 낱개 신호로 바꾸는 이 부분 때문에 자격루를 아날로그를 디지털로 바꾼 장치라고도 해요.", view: { x: -1.6, y: 3.0, h: 3.6 } },
    { title: "작은 힘으로 큰 힘을", text: "작은 구슬은 너무 가벼워 인형을 움직일 수 없어요. 대신 걸쇠를 건드려 달걀만 한 큰 쇠구슬을 풀어 줘요. 큰 구슬이 굴러가 지렛대를 누르면 막대가 위층 인형을 움직여요.", view: { x: 1.8, y: 1.4, h: 3.4 } },
    { title: "종, 북, 징 그리고 12신", text: "시가 되면 종, 밤의 경에는 북, 점에는 징이 울려요. 가운데층의 12신이 돌아 그 시의 신이 시패를 들고 올라와요. 장면 바꾸기에서 '작동 원리 천천히 보기'를 눌러 보세요.", view: { x: 4.2, y: 3.4, h: 4.6 } },
    { title: "도성 전체의 시계", text: "보루각의 소리를 신호로 광화문과 종루에서 북과 종을 다시 쳤어요. 밤 10시경 인정에는 종을 28번 쳐서 도성 문을 닫고, 새벽 4시경 파루에는 33번 쳐서 문을 열었어요.", view: { x: 16, y: 5, h: 15 } },
    { title: "남은 것은 물통 다섯", text: "세종 때 자격루는 남아 있지 않아요. 1536년에 다시 만든 것의 파수호 3개와 수수호 2개만 전해져요. 2007년에는 기록을 연구해 시보장치까지 움직이는 자격루를 복원했어요.", view: { x: -2, y: 3.2, h: 8.5 }, enter: () => { setMode("relic"); S.relicLayout = "right"; } },
  ]);

  const fontsReady = Promise.race([
    Promise.all(["21px 'Nanum Pen Script'", "700 13px 'Gowun Batang'", "800 16px 'Nanum Myeongjo'"].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  fontsReady.then(() => sheet.start());
  window.__jg = { S, sheet, setHour, hour, demo, setMode };
})();
