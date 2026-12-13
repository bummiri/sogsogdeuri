// 온돌: 겨울 초가 한 칸을 잘라 본 단면도. 아궁이 불길이 고래를 지나 굴뚝으로.
// 좌표: 미터. y=0 마당 땅. 왼쪽 부엌, 가운데 방, 오른쪽 굴뚝.
(function () {
  const { createSheet, drawPerson, scriptedPerson, rng, noise1, wobble, toPath, rect, inkPoly, inkLine, INK } = Sog;

  // ---------- 치수 (그림용 예시, 실제 집마다 다름) ----------
  const FLOOR = 0.72;            // 방바닥 (장판 윗면)
  const GJ_TOP = 0.5;            // 구들장 아랫면 = 고래 천장
  const GJ = [0.5, 0.6];         // 구들장
  const MUD = [0.6, 0.7];        // 진흙 바름
  const ROOM = [0.15, 3.65];     // 방 안쪽 (벽 안쪽면)
  const GORAE = [0.5, 3.3];      // 고래가 지나는 구간
  const GAE = [3.3, 3.65];       // 개자리
  const KIT = [-2.8, -0.15];     // 부엌
  const KF = -0.45;              // 부엌 바닥
  const BU = [-1.45, -0.15];     // 부뚜막
  const BU_TOP = 0.4;
  const CHIM = [4.85, 5.3];      // 굴뚝
  const CHIM_TOP = 2.5;
  const CEIL = 2.6;
  const goraeBottom = (x) => 0.06 + ((x - GORAE[0]) / (GORAE[1] - GORAE[0])) * 0.14; // 굴뚝 쪽으로 높아짐

  const root = document.getElementById("sheet");
  const sheet = createSheet(root, {
    world: { x0: -9.5, x1: 10.5, y0: -2.9, y1: 6.8 },
    home: { x: 0.9, y: 1.55, h: 6.4 },
    minH: 0.7,
    title: "온돌 잘라 보기",
    subject: "온돌 (구들) · 국가무형유산 온돌문화",
    drawing: "단면도 · 부엌에서 굴뚝까지 고래를 따라",
    backHref: "index.html",
  });
  const { api } = sheet;
  const ctx = api.ctx;

  // ---------- 상태 ----------
  const S = {
    mode: "trad",      // trad | modern
    gorae: "line",     // line | fan | heuteun | loop
    fuel: 30, fire: 0.6, boiler: 1,
    hourBase: 17.2,
    flowView: false,
    plan: true,
  };
  const NSEG = 24;
  const T = Array.from({ length: NSEG }, (_, i) => 0.55 * (1 - 0.5 * i / NSEG)); // 바닥 온기 0..1
  const hour = () => (((S.hourBase + sheet.time / 10) % 24) + 24) % 24;
  const setHour = (h) => { S.hourBase = h - sheet.time / 10; };
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const nightness = () => { const h = hour(); return h > 12 ? smooth(16.6, 18.4, h) : 1 - smooth(6.2, 7.8, h); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = (h) => h[0] === "#" ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : h.match(/[\d.]+/g).slice(0, 3).map(Number);
  const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], t))).join(",")})`; };
  const segX = (i) => ROOM[0] + ((i + 0.5) / NSEG) * (ROOM[1] - ROOM[0]);
  const heatAt = (x) => { const i = Math.max(0, Math.min(NSEG - 1, Math.floor(((x - ROOM[0]) / (ROOM[1] - ROOM[0])) * NSEG))); return T[i]; };
  const feel = (t) => (t > 0.72 ? "뜨끈뜨끈" : t > 0.5 ? "따뜻해요" : t > 0.28 ? "미지근해요" : "서늘해요");

  const R0 = rng(41);

  // ---------- 형태 미리 만들기 ----------
  const P = {};
  // 땅
  P.ground = toPath([[-10, 0], [KIT[0] - 0.15, 0], [KIT[0] - 0.15, KF], [KIT[1] + 0.02, KF], [KIT[1] + 0.02, -0.1], [11, -0.1], [11, 0], [11, -3.2], [-10, -3.2]], true);
  P.groundLine = inkLine([[-10, 0], [KIT[0] - 0.15, 0]], { seed: 2 });
  P.groundLine2 = inkLine([[ROOM[1] + 0.3, 0], [10.6, 0]], { seed: 3 });
  P.soilDots = Array.from({ length: 900 }, () => [-10 + R0() * 21, -0.08 - R0() * 3]);
  // 부엌 바닥
  P.kfloor = inkLine([[KIT[0] - 0.15, KF], [BU[0], KF]], { seed: 4 });
  // 고막이 (방 아래 기초벽)
  P.gomagi = [
    inkPoly([[-0.15, -0.35], [0.15, -0.35], [0.15, 0.04], [-0.15, 0.04]], { amp: 0.006, step: 0.06, seed: 5 }), // 불목 아래
    inkPoly([[-0.15, 0.32], [0.15, 0.32], [0.15, FLOOR], [-0.15, FLOOR]], { amp: 0.006, step: 0.06, seed: 6 }), // 불목 위 (불목돌)
    inkPoly([[ROOM[1], -0.45], [ROOM[1] + 0.3, -0.45], [ROOM[1] + 0.3, -0.12], [ROOM[1], -0.12]], { amp: 0.006, step: 0.06, seed: 7 }),
    inkPoly([[ROOM[1], 0.16], [ROOM[1] + 0.3, 0.16], [ROOM[1] + 0.3, FLOOR], [ROOM[1], FLOOR]], { amp: 0.006, step: 0.06, seed: 8 }),
  ];
  // 고래 공간 (불길 통로) + 개자리
  const gpts = [[0.15, 0.04], [0.15, GJ_TOP], [GAE[1], GJ_TOP], [GAE[1], -0.32], [GAE[0], -0.32], [GAE[0], goraeBottom(GORAE[1])]];
  for (let x = GORAE[1]; x >= GORAE[0]; x -= 0.2) gpts.push([x, goraeBottom(x)]);
  gpts.push([0.5, 0.3], [0.32, 0.3], [0.16, 0.04]); // 부넘기 (세모꼴 흙 둔덕)
  P.gorae = inkPoly(gpts, { amp: 0.006, step: 0.06, seed: 9 });
  P.bunuemgi = inkPoly([[0.15, 0.04], [0.32, 0.3], [0.5, 0.3], [0.62, goraeBottom(0.62)], [0.15, goraeBottom(0.15) - 0.02]], { amp: 0.005, step: 0.05, seed: 10 });
  // 고래 바닥 아래 흙 (단면)
  const bpts = [[0.15, -0.35], [GAE[0], -0.35]];
  for (let x = GAE[0]; x >= 0.15; x -= 0.2) bpts.push([x, goraeBottom(Math.max(x, GORAE[0])) - 0.002]);
  P.goraeBed = inkPoly(bpts, { amp: 0.005, step: 0.08, seed: 11 });
  // 먼 쪽 고래둑 (단면 너머로 보이는 둑) : 흙과 돌 쌓기 무늬
  P.dukStones = [];
  for (let x = 0.65; x < GORAE[1] - 0.1; x += 0.24 + R0() * 0.1) {
    const y0 = goraeBottom(x), y1 = GJ_TOP;
    for (let y = y0; y < y1 - 0.06; y += 0.1 + R0() * 0.05) {
      const w = 0.16 + R0() * 0.08, h = 0.07 + R0() * 0.03;
      P.dukStones.push(inkPoly(rect(x + (R0() - 0.5) * 0.05, y + 0.01, w, Math.min(h, y1 - y - 0.015)), { amp: 0.004, step: 0.04, seed: Math.floor(x * 100 + y * 1000) }));
    }
  }
  // 허튼고래용 굇돌
  P.goit = [];
  for (let x = 0.8; x < GORAE[1] - 0.15; x += 0.42) P.goit.push(inkPoly(rect(x + (R0() - 0.5) * 0.1, goraeBottom(x), 0.16, GJ_TOP - goraeBottom(x)), { amp: 0.006, step: 0.05, seed: Math.floor(x * 77) }));
  // 구들장 (넓고 얇은 돌들)
  P.gudeul = [];
  { let x = 0.15; let k = 0; while (x < GAE[1]) { const w = Math.min(GAE[1] - x, 0.45 + R0() * 0.35); const th = 0.08 + R0() * 0.03; P.gudeul.push({ x0: x, x1: x + w, path: inkPoly([[x + 0.01, GJ[0] + 0.005], [x + w - 0.01, GJ[0] + 0.005], [x + w - 0.01, GJ[0] + th], [x + 0.01, GJ[0] + th + 0.005]], { amp: 0.005, step: 0.05, seed: 300 + k }) }); x += w; k++; } }
  P.mud = inkPoly([[0.15, MUD[0] - 0.02], [ROOM[1], MUD[0] - 0.02], [ROOM[1], MUD[1]], [0.15, MUD[1]]], { amp: 0.004, step: 0.08, seed: 12 });
  P.jangpan = inkPoly([[0.15, MUD[1]], [ROOM[1], MUD[1]], [ROOM[1], FLOOR], [0.15, FLOOR]], { amp: 0.002, step: 0.1, seed: 13 });
  P.mudDots = Array.from({ length: 260 }, () => [0.15 + R0() * (ROOM[1] - 0.15), MUD[0] - 0.01 + R0() * 0.09]);
  // 연도 + 굴뚝
  P.yeondo = inkPoly([[ROOM[1], -0.12], [CHIM[0], -0.12], [CHIM[0], 0.16], [ROOM[1], 0.16]], { amp: 0.005, step: 0.06, seed: 14 });
  P.yeondoWallTop = inkPoly([[ROOM[1] + 0.3, 0.16], [CHIM[0], 0.16], [CHIM[0], 0.3], [ROOM[1] + 0.3, 0.3]], { amp: 0.005, step: 0.06, seed: 15 });
  P.chimney = inkPoly([[CHIM[0] - 0.12, -0.25], [CHIM[1] + 0.12, -0.25], [CHIM[1] + 0.04, CHIM_TOP], [CHIM[0] - 0.04, CHIM_TOP]], { amp: 0.01, step: 0.08, seed: 16 });
  P.chimFlue = inkPoly([[CHIM[0], -0.12], [CHIM[1], -0.12], [CHIM[1] - 0.04, CHIM_TOP], [CHIM[0] + 0.04, CHIM_TOP]], { amp: 0.004, step: 0.06, seed: 17 });
  P.chimStones = (() => { const p = new Path2D(); for (let y = -0.2; y < CHIM_TOP - 0.1; y += 0.16) { p.moveTo(CHIM[0] - 0.1, y); p.lineTo(CHIM[0], y + 0.01); p.moveTo(CHIM[1], y + 0.01); p.lineTo(CHIM[1] + 0.1, y); } return p; })();
  P.chimGae = inkPoly([[CHIM[0], -0.12], [CHIM[1], -0.12], [CHIM[1], -0.42], [CHIM[0], -0.42]], { amp: 0.004, step: 0.05, seed: 18 });
  // 부뚜막
  P.budu = inkPoly([[BU[0], KF], [BU[1], KF], [BU[1], BU_TOP], [BU[0] + 0.05, BU_TOP], [BU[0], BU_TOP - 0.05]], { amp: 0.008, step: 0.06, seed: 19 });
  P.fireCh = inkPoly([[BU[0] + 0.1, KF + 0.02], [BU[1], KF + 0.02], [BU[1], 0.12], [BU[0] + 0.25, 0.14], [BU[0] + 0.1, 0.0]], { amp: 0.006, step: 0.05, seed: 20 });
  P.agungi = inkPoly([[BU[0] - 0.01, KF], [BU[0] + 0.12, KF], [BU[0] + 0.12, -0.05], [BU[0] - 0.01, -0.05]], { amp: 0.004, step: 0.04, seed: 21 });
  P.imat = inkPoly(rect(BU[0] - 0.04, -0.06, 0.24, 0.1), { amp: 0.004, step: 0.04, seed: 22 });
  P.bulmok = inkPoly([[BU[1], 0.04], [0.16, 0.04], [0.16, 0.32], [BU[1], 0.12]], { amp: 0.004, step: 0.04, seed: 23 });
  // 가마솥
  P.pot = (() => { const cx = -0.8, p = new Path2D(); p.moveTo(cx - 0.42, BU_TOP + 0.02); p.bezierCurveTo(cx - 0.42, 0.02, cx + 0.42, 0.02, cx + 0.42, BU_TOP + 0.02); p.closePath(); return p; })();
  P.potLid = (() => { const cx = -0.8, p = new Path2D(); p.moveTo(cx - 0.46, BU_TOP + 0.04); p.quadraticCurveTo(cx, BU_TOP + 0.28, cx + 0.46, BU_TOP + 0.04); p.closePath(); return p; })();
  P.potRim = inkPoly(rect(-1.32, BU_TOP - 0.01, 1.04, 0.05), { amp: 0.003, step: 0.05, seed: 24 });
  // 벽과 기둥, 천장, 지붕
  P.wallBack = inkPoly([[ROOM[0], FLOOR], [ROOM[1], FLOOR], [ROOM[1], CEIL], [ROOM[0], CEIL]], { amp: 0.004, step: 0.1, seed: 25 });
  P.kitBack = inkPoly([[KIT[0], KF], [KIT[1], KF], [KIT[1], 2.9], [KIT[0], 2.9]], { amp: 0.004, step: 0.1, seed: 26 });
  P.posts = [[-0.15, 0.15], [ROOM[1], ROOM[1] + 0.3], [KIT[0] - 0.15, KIT[0] + 0.1]].map(([a, b], i) => inkPoly([[a, i === 2 ? KF : FLOOR], [b, i === 2 ? KF : FLOOR], [b, 2.95], [a, 2.95]], { amp: 0.005, step: 0.1, seed: 30 + i }));
  P.ceiling = inkPoly(rect(ROOM[0], CEIL, ROOM[1] - ROOM[0], 0.12), { amp: 0.005, step: 0.1, seed: 33 });
  P.beam = inkPoly(rect(KIT[0] - 0.4, 2.9, ROOM[1] - KIT[0] + 1.0, 0.18), { amp: 0.008, step: 0.15, seed: 34 });
  P.roof = (() => {
    const pts = [];
    const L = KIT[0] - 0.95, Rr = ROOM[1] + 1.15;
    for (let j = 0; j <= 30; j++) { const t = j / 30; pts.push([L + t * (Rr - L), 2.75 + Math.pow(Math.sin(Math.PI * t), 0.6) * 1.75]); }
    pts.push([Rr, 2.55], [L, 2.55]);
    return toPath(wobble(pts, { closed: true, amp: 0.025, step: 0.15, seed: 35 }), true);
  })();
  P.roofRopes = (() => { const p = new Path2D(); const L = KIT[0] - 0.8, Rr = ROOM[1] + 1.0; for (let k = 1; k < 5; k++) { const t = k / 5; p.moveTo(L, 2.7 + t * 1.1); p.quadraticCurveTo((L + Rr) / 2, 2.7 + t * 1.4 + 0.55, Rr, 2.7 + t * 1.1); } for (let k = 0; k <= 14; k++) { const x = L + (k / 14) * (Rr - L); const top = 2.75 + Math.pow(Math.sin(Math.PI * (k / 14) * 0.92 + 0.04), 0.6) * 1.72; p.moveTo(x, 2.62); p.lineTo(x + (x - 0.6) * 0.03, top - 0.05); } return p; })();
  P.snowRoof = (() => { const pts = []; const L = KIT[0] - 0.95, Rr = ROOM[1] + 1.15; for (let j = 2; j <= 28; j++) { const t = j / 30; pts.push([L + t * (Rr - L), 2.75 + Math.pow(Math.sin(Math.PI * t), 0.6) * 1.75 - 0.02]); } for (let j = 28; j >= 2; j--) { const t = j / 30; pts.push([L + t * (Rr - L), 2.75 + Math.pow(Math.sin(Math.PI * t), 0.6) * 1.75 + 0.1 + 0.04 * Math.sin(j * 1.7)]); } return toPath(pts, true); })();
  // 창 (뒷벽 창호)
  P.window = inkPoly(rect(1.9, 1.25, 0.9, 0.95), { amp: 0.004, step: 0.08, seed: 36 });
  P.windowGrid = (() => { const p = new Path2D(); for (let k = 1; k < 5; k++) { p.moveTo(1.9 + k * 0.18, 1.25); p.lineTo(1.9 + k * 0.18, 2.2); } for (let k = 1; k < 6; k++) { p.moveTo(1.9, 1.25 + k * 0.158); p.lineTo(2.8, 1.25 + k * 0.158); } return p; })();
  P.door = inkPoly(rect(KIT[0] + 0.1, KF, 0.75, 1.95), { amp: 0.004, step: 0.08, seed: 37 });
  // 소품
  P.ibul = inkPoly([[0.3, FLOOR], [1.55, FLOOR], [1.6, FLOOR + 0.1], [1.4, FLOOR + 0.14], [0.35, FLOOR + 0.12]], { amp: 0.01, step: 0.08, seed: 38 });
  P.bowl = (() => { const p = new Path2D(); p.ellipse(1.2, FLOOR + 0.14, 0.09, 0.05, 0, 0, Math.PI, false); p.closePath(); return p; })();
  P.jarikki = inkPoly([[3.2, FLOOR], [3.36, FLOOR], [3.38, FLOOR + 0.12], [3.18, FLOOR + 0.12]], { amp: 0.003, step: 0.03, seed: 39 });
  P.lampStand = inkLine([[2.95, FLOOR], [2.95, FLOOR + 0.62]], { seed: 40 });
  P.lampBase = inkPoly(rect(2.85, FLOOR, 0.2, 0.04), { amp: 0.002, step: 0.03, seed: 41 });
  P.hwaetdae = inkLine([[0.5, 2.05], [1.7, 2.05]], { seed: 42 });
  P.cloth = inkPoly([[0.65, 2.05], [1.15, 2.05], [1.2, 1.4], [1.05, 1.35], [0.6, 1.42]], { amp: 0.01, step: 0.06, seed: 43 });
  P.waterJar = (() => { const p = new Path2D(); const cx = -2.35; p.moveTo(cx - 0.18, KF); p.bezierCurveTo(cx - 0.4, KF + 0.35, cx - 0.3, KF + 0.7, cx - 0.15, KF + 0.72); p.lineTo(cx + 0.15, KF + 0.72); p.bezierCurveTo(cx + 0.3, KF + 0.7, cx + 0.4, KF + 0.35, cx + 0.18, KF); p.closePath(); return p; })();
  P.shelf = inkPoly(rect(-2.7, 1.5, 1.2, 0.05), { amp: 0.003, step: 0.06, seed: 44 });
  P.woodpileK = Array.from({ length: 9 }, (_, i) => ({ x: -2.05 + (i % 3) * 0.13 + (Math.floor(i / 3) % 2) * 0.06, y: KF + 0.06 + Math.floor(i / 3) * 0.11 }));
  P.woodpileOut = Array.from({ length: 30 }, (_, i) => ({ x: -6.6 + (i % 6) * 0.24 + (Math.floor(i / 6) % 2) * 0.12, y: 0.12 + Math.floor(i / 6) * 0.2 }));
  // 장독대
  P.jars = [[6.4, 0.55], [7.0, 0.7], [7.55, 0.5], [6.75, 0.4]].map(([x, h], i) => {
    const w = h * 0.55, p = new Path2D();
    p.moveTo(x - w * 0.5, 0.25); p.bezierCurveTo(x - w * 1.05, 0.25 + h * 0.5, x - w * 0.75, 0.25 + h, x - w * 0.35, 0.25 + h); p.lineTo(x + w * 0.35, 0.25 + h); p.bezierCurveTo(x + w * 0.75, 0.25 + h, x + w * 1.05, 0.25 + h * 0.5, x + w * 0.5, 0.25); p.closePath();
    return { x, h, w, p, lid: inkPoly([[x - w * 0.45, 0.25 + h], [x + w * 0.45, 0.25 + h], [x + w * 0.3, 0.25 + h + 0.08], [x - w * 0.3, 0.25 + h + 0.08]], { amp: 0.004, step: 0.04, seed: 50 + i }) };
  });
  P.jangdokdae = inkPoly(rect(6.0, 0, 2.0, 0.25), { amp: 0.008, step: 0.1, seed: 55 });
  // 감나무
  P.persimmon = (() => {
    const r = rng(9), br = new Path2D(), tips = [];
    const grow = (x, y, a, L, d) => { const x2 = x + Math.sin(a) * L, y2 = y + Math.cos(a) * L; br.moveTo(x, y); br.quadraticCurveTo(x + Math.sin(a + 0.2) * L * 0.5, y + Math.cos(a + 0.2) * L * 0.5, x2, y2); if (d > 0) { grow(x2, y2, a - 0.45 - r() * 0.3, L * 0.72, d - 1); grow(x2, y2, a + 0.4 + r() * 0.3, L * 0.7, d - 1); } else tips.push([x2, y2]); };
    grow(-7.6, 0, 0.05, 1.8, 4);
    return { br, trunk: inkPoly([[-7.75, 0], [-7.45, 0], [-7.5, 1.8], [-7.68, 1.8]], { amp: 0.02, step: 0.2, seed: 56 }), fruit: tips.filter((_, i) => i % 4 === 1).slice(0, 4) };
  })();
  // 눈송이
  const flakes = Array.from({ length: 160 }, () => ({ x: -9.5 + R0() * 20, y: R0() * 7, s: 0.15 + R0() * 0.25, ph: R0() * 6 }));
  // 먼 산
  P.hills = [0, 1].map((k) => { const pts = [[-10.5, 0]]; for (let x = -10.5; x <= 11; x += 0.3) pts.push([x, 1.2 + k * -0.6 + (noise1(x * 0.18, 7 + k) * 0.5 + 0.6) * (2.6 - k)]); pts.push([11, 0]); return toPath(pts, true); });

  // 현대식 바닥층
  const MOD = { fin: [0.7, FLOOR], mort: [0.62, 0.7], foam: [0.56, 0.62], cush: [0.53, 0.56], slab: [0.3, 0.53] };
  P.mod = Object.fromEntries(Object.entries(MOD).map(([k, [a, b]], i) => [k, inkPoly(rect(-0.15, a, ROOM[1] + 0.45, b - a), { amp: 0.003, step: 0.1, seed: 600 + i })]));
  P.pipes = Array.from({ length: 16 }, (_, i) => ({ x: 0.3 + i * 0.21, ret: i % 2 === 1 }));
  P.downRoom = inkPoly(rect(-2.8, -2.4, 7.1, 2.7), { amp: 0.004, step: 0.15, seed: 610 });

  // ---------- 고래 종류 ----------
  const GORAE_NAME = { line: "줄고래 (나란히고래)", fan: "부채고래 (선자고래)", heuteun: "허튼고래", loop: "되돈고래" };
  const GORAE_TEXT = {
    line: "아궁이에서 개자리까지 고래가 나란히 곧게 놓인 가장 흔한 방식이에요.",
    fan: "고래가 부챗살처럼 퍼져 나가요. 아궁이 쪽 열기를 방 전체로 나눠 보내요.",
    heuteun: "골을 켜지 않고 굇돌을 흩어 놓아 불길이 이리저리 통하게 한 고래예요.",
    loop: "아궁이와 굴뚝이 같은 쪽에 있어서, 들어간 불길이 한 바퀴 돌아 나오게 놓은 고래예요.",
  };

  // ---------- 사람들 ----------
  const OUT = {
    grandma: { robe: "#e9e2d2", pants: "#5c5a6e", hat: "bun", long: true },
    mother: { robe: "#d9c3a0", pants: "#7a4a3e", hat: "band", band: "#f2eee4", long: true },
    father: { robe: "#c8c0ad", pants: "#d9d2c0", hat: "topknot" },
    kid1: { robe: "#c94f3d", pants: "#e8dcc4", hat: "topknot" },
    kid2: { robe: "#e2b347", pants: "#3f6a8a", hat: "bun" },
    // 오늘날
    mGrandma: { robe: "#a8b9c9", pants: "#5d5a52", hat: "bun", shoe: "#ccc" },
    mParent: { robe: "#4f7a68", pants: "#3c3c44", hat: "bun", shoe: "#ddd" },
    mKid: { robe: "#e7a83a", pants: "#4b6fa8", hat: "topknot", shoe: "#ddd" },
    neighbor: { robe: "#c9a3a0", pants: "#555", hat: "cap", capCol: "#555", shoe: "#ccc" },
  };
  const grandma = scriptedPerson({ name: "할머니", role: "따라가기", at: [0.95, FLOOR], outfit: OUT.grandma, h: 1.5, facing: 1, floorSit: true,
    steps: [{ face: 1 }, { wait: 12, pose: "sit", say: "아랫목 이불 속에 발을 넣고 앉아 계세요. 아궁이에 가까운 아랫목이 가장 따뜻해요." }, { wait: 8, pose: "sit", say: "이불 밑에 묻어 둔 밥그릇이 식지 않았나 살피세요. (옛 겨울 풍경)" }] });
  const kidA = scriptedPerson({ name: "큰아이", role: "따라가기", at: [2.35, FLOOR], outfit: OUT.kid1, h: 1.25, facing: -1, floorSit: true,
    steps: [{ face: -1 }, { wait: 14, pose: "sit", say: "공기놀이를 하는 중이에요." }] });
  const kidB = scriptedPerson({ name: "작은아이", role: "따라가기", at: [3.05, FLOOR], outfit: OUT.kid2, h: 1.05, facing: -1,
    steps: [
      { wait: 4, pose: "stand", say: "윗목은 좀 서늘해요." },
      { to: [1.75, FLOOR], speed: 0.6, say: "따뜻한 아랫목 쪽으로 슬금슬금 옮겨 가요." },
      { face: -1 }, { wait: 10, pose: "stand", say: "발바닥이 따끈해서 좋아요. 머리는 시원하고 발은 따뜻한 두한족열이에요." },
      { to: [3.05, FLOOR], speed: 0.6, say: "자리끼(머리맡 물그릇)를 가지러 윗목으로 가요." },
      { wait: 4, pose: "lookup", say: "\"윗목 자리끼가 얼었네!\" 하던 옛말이 있을 만큼 윗목은 추웠대요." },
    ] });
  const mother = scriptedPerson({ name: "어머니", role: "따라가기", at: [-1.9, KF], outfit: OUT.mother, h: 1.55, facing: 1,
    steps: [
      { face: 1 },
      { wait: 7, pose: "work", rate: 0.9, say: "아궁이에 장작을 밀어 넣어요. 이 불 하나로 밥도 짓고 방도 데워요." },
      { run: () => addFuel(22) },
      { wait: 5, pose: "kneel", say: "부지깽이로 불을 고르며 불길이 고래로 잘 넘어가는지 봐요." },
      { to: [-2.3, KF], speed: 0.5, say: "물독에서 물을 떠요." },
      { wait: 3, pose: "bow" },
      { to: [-1.9, KF], speed: 0.5, say: "다시 아궁이 앞으로 와요." },
    ] });
  const father = scriptedPerson({ name: "아버지", role: "따라가기", at: [-6.2, 0], outfit: OUT.father, h: 1.65,
    steps: [
      { wait: 2, pose: "bow", say: "마당 장작더미에서 장작을 한 아름 들어요." },
      { run: (p) => (p.carryItem = "#8a6440") },
      { to: [-3.05, 0], pose: "carry", speed: 0.7, say: "부엌으로 장작을 날라요." },
      { to: [-2.6, KF], pose: "carry", speed: 0.5, say: "부엌은 마당보다 낮아요. 아궁이가 방바닥보다 낮아야 불길이 방 밑으로 잘 들어가요." },
      { to: [-2.0, KF], pose: "carry", speed: 0.5 },
      { run: (p) => { p.carryItem = null; S.pile = Math.min(12, (S.pile || 9) + 3); } },
      { wait: 2, pose: "bow", say: "아궁이 옆에 장작을 내려놓아요." },
      { to: [-3.05, 0], speed: 0.6 },
      { to: [-6.2, 0], speed: 0.8, say: "다시 마당으로 나가요." },
      { wait: 6, pose: "work", rate: 0.7, say: "도끼로 장작을 패요." },
    ] });
  const cat = scriptedPerson({ name: "고양이", role: "따라가기", at: [1.5, FLOOR + 0.12], h: 0.32, cat: true, steps: [{ wait: 1, pose: "stand" }] });
  cat.step = function (dt) { // 언제나 가장 따뜻한 곳으로
    let best = 0; for (let i = 0; i < NSEG; i++) if (T[i] > T[best] + 0.02) best = i;
    const tx = Math.max(0.5, Math.min(3.3, segX(best) + 0.25));
    const onBlanket = tx < 1.55 ? 0.12 : 0;
    const dx = tx - this.x;
    if (Math.abs(dx) > 0.15) { this.moving = true; this.facing = dx > 0 ? 1 : -1; this.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 0.35); this.status = "더 따뜻한 자리를 찾아 옮겨 가는 중이에요."; }
    else { this.moving = false; this.status = "고양이는 방에서 가장 따뜻한 곳을 귀신같이 알아요. 지금 여기가 제일 따뜻해요."; }
    this.y = FLOOR + (this.x < 1.6 ? 0.12 : 0);
  };
  // 오늘날
  const mGrand = scriptedPerson({ name: "할머니", role: "따라가기", at: [0.9, FLOOR], outfit: OUT.mGrandma, h: 1.5, facing: 1, floorSit: true,
    steps: [{ face: 1 }, { wait: 12, pose: "sit", say: "아파트에서도 바닥에 앉아 지내는 습관은 그대로예요." }] });
  const mKid = scriptedPerson({ name: "아이", role: "따라가기", at: [2.2, FLOOR], outfit: OUT.mKid, h: 1.2, facing: -1, floorSit: true,
    steps: [{ face: -1 }, { wait: 10, pose: "sit", say: "따뜻한 바닥에 앉아 숙제를 해요." }] });
  const mParent = scriptedPerson({ name: "보호자", role: "따라가기", at: [-1.9, FLOOR], outfit: OUT.mParent, h: 1.65, facing: -1,
    steps: [
      { face: -1 }, { wait: 6, pose: "point", say: "온도조절기로 보일러를 켜요. 데운 물이 바닥 속 관을 돌아요." },
      { to: [-0.6, FLOOR], speed: 0.5 }, { face: 1 }, { wait: 6, pose: "stand", say: "현관에서 신발을 벗고 들어오는 것도 온돌 문화의 하나예요." },
      { to: [-1.9, FLOOR], speed: 0.5 },
    ] });
  const neighbor = scriptedPerson({ name: "아래층 이웃", role: "따라가기", at: [1.6, -2.4], outfit: OUT.neighbor, h: 1.6, facing: 1,
    steps: [{ face: 1 }, { wait: 10, pose: "stand", say: "아래층 집이에요. 바닥 슬래브와 완충재가 위층 소리를 줄여 줘요." }, { to: [2.6, -2.4], speed: 0.4 }, { face: -1 }, { wait: 6, pose: "lookup", say: "천장 위가 바로 윗집 바닥이에요." }, { to: [1.6, -2.4], speed: 0.4 }] });
  const tradPeople = [grandma, kidA, kidB, mother, father];
  const modPeople = [mGrand, mKid, mParent, neighbor];
  [...tradPeople, ...modPeople, cat].forEach((p) => sheet.addPerson(p));
  function applyMode() {
    tradPeople.forEach((p) => (p.visible = S.mode === "trad"));
    modPeople.forEach((p) => (p.visible = S.mode === "modern"));
    cat.visible = true;
  }
  applyMode();
  function addFuel(n) { S.fuel = Math.min(90, S.fuel + n); }

  // ---------- 불길 입자 ----------
  function flowPath() {
    if (S.mode === "modern") return null;
    return [[-0.95, -0.3], [-0.7, 0.0], [-0.3, 0.1], [0.1, 0.18], [0.36, 0.38], [0.7, 0.44], [1.6, 0.44], [2.5, 0.45], [3.2, 0.44], [3.42, 0.2], [3.5, -0.05], [3.9, 0.02], [4.5, 0.02], [5.05, 0.1], [5.08, 1.2], [5.08, CHIM_TOP], [5.2, CHIM_TOP + 0.4]];
  }
  const fp = flowPath();
  const fpLen = (() => { let L = [0]; for (let i = 1; i < fp.length; i++) L.push(L[i - 1] + Math.hypot(fp[i][0] - fp[i - 1][0], fp[i][1] - fp[i - 1][1])); return L; })();
  const along = (d) => { const tot = fpLen[fpLen.length - 1]; d = Math.max(0, Math.min(tot, d)); let i = 1; while (i < fpLen.length - 1 && fpLen[i] < d) i++; const t = (d - fpLen[i - 1]) / (fpLen[i] - fpLen[i - 1] || 1); return [fp[i - 1][0] + (fp[i][0] - fp[i - 1][0]) * t, fp[i - 1][1] + (fp[i][1] - fp[i - 1][1]) * t]; };
  const parts = Array.from({ length: 90 }, (_, i) => ({ d: (i / 90) * fpLen[fpLen.length - 1], j: R0() * 2 - 1, k: R0() }));
  const puffs = Array.from({ length: 14 }, (_, i) => ({ life: i / 14, k: R0() }));
  const soot = [];

  // ---------- 그리기 ----------
  // 1) 바깥 배경
  sheet.layer((a) => {
    const n = nightness();
    // 먼 산
    a.wash(P.hills[0], "#b9c0bf", 0.55, 0); a.bloom(P.hills[0], 0.35);
    a.wash(P.hills[1], "#a7b1ae", 0.6, 0); a.bloom(P.hills[1], 0.35);
    ctx.save(); ctx.fillStyle = "rgba(250,248,242,.7)"; ctx.fill(P.hills[1]); ctx.restore(); // 눈 덮인 산
    // 감나무
    a.ink(P.persimmon.br, 2.2, "#4a3a2a", 0.95);
    a.wash(P.persimmon.trunk, "#5a4632", 1, 0); a.ink(P.persimmon.trunk, 1);
    for (const [x, y] of P.persimmon.fruit) { ctx.fillStyle = "#e07a2e"; ctx.beginPath(); ctx.arc(x, y - 0.06, 0.09, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.7); ctx.stroke(); }
    a.text("까치밥으로 남긴 감", -7.6, 4.35, { wsize: 0.2, font: "Nanum Pen Script", weight: 400, col: "#7a3424", min: 12, max: 22 });
    // 까치
    { const bx = -7.15, by = 3.35; ctx.save(); ctx.fillStyle = "#1f1a16"; ctx.beginPath(); ctx.ellipse(bx, by, 0.16, 0.08, -0.3, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(bx + 0.15, by + 0.06, 0.055, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(bx - 0.12, by - 0.02); ctx.lineTo(bx - 0.42, by - 0.14); ctx.lineTo(bx - 0.4, by - 0.08); ctx.fill(); ctx.fillStyle = "#f4f1ea"; ctx.beginPath(); ctx.ellipse(bx + 0.02, by - 0.03, 0.08, 0.035, -0.3, 0, 7); ctx.fill(); ctx.restore(); }
    // 바깥 장작더미
    drawLogs(a, P.woodpileOut);
    ctx.save(); ctx.fillStyle = "rgba(250,248,242,.9)"; ctx.beginPath(); ctx.ellipse(-6.0, 0.15 + 5 * 0.2 + 0.08, 0.8, 0.07, 0, 0, 7); ctx.fill(); ctx.restore();
    // 장독대
    a.wash(P.jangdokdae, "#b5a688", 1, 0); a.ink(P.jangdokdae, 0.9);
    for (const j of P.jars) {
      const g = ctx.createLinearGradient(j.x - j.w, 0, j.x + j.w, 0); g.addColorStop(0, "#6b4a32"); g.addColorStop(0.35, "#8f6644"); g.addColorStop(1, "#3f2b1d");
      a.wash(j.p, g, 1, 0); a.ink(j.p, 0.9);
      a.wash(j.lid, "#5d4230", 1, 0); a.ink(j.lid, 0.7);
      ctx.fillStyle = "rgba(252,250,245,.95)"; ctx.beginPath(); ctx.ellipse(j.x, 0.25 + j.h + 0.1, j.w * 0.5, 0.06, 0, 0, 7); ctx.fill();
    }
    a.text("장독대", 7.0, 1.35, { wsize: 0.22, font: "Nanum Pen Script", weight: 400, col: INK, min: 12, max: 24 });
    // 땅
    const sg = ctx.createLinearGradient(0, 0, 0, -3);
    sg.addColorStop(0, "#c6ad84"); sg.addColorStop(1, "#9f8560");
    a.wash(P.ground, sg, 1, 0); a.bloom(P.ground, 0.45);
    a.dots(P.soilDots, 0.9, "#6e5a3f", 0.35);
    a.hatch(P.ground, { gap: 9, alpha: 0.12 });
    // 눈 쌓인 마당
    ctx.save(); ctx.fillStyle = "#f8f6ef";
    ctx.beginPath(); ctx.moveTo(-10, 0); for (let x = -10; x <= KIT[0] - 0.15; x += 0.3) ctx.lineTo(x, 0.06 + 0.03 * Math.sin(x * 3)); ctx.lineTo(KIT[0] - 0.15, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ROOM[1] + 0.3, 0); for (let x = ROOM[1] + 0.3; x <= 10.6; x += 0.3) ctx.lineTo(x, 0.06 + 0.03 * Math.sin(x * 2.3)); ctx.lineTo(10.6, 0); ctx.fill();
    ctx.restore();
    a.ink(P.groundLine, 1.2); a.ink(P.groundLine2, 1.2);
  });

  function drawLogs(a, list) {
    for (const l of list) {
      ctx.fillStyle = "#b08a5c"; ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.7);
      ctx.beginPath(); ctx.arc(l.x, l.y, 0.1, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#7a5a38"; ctx.beginPath(); ctx.arc(l.x, l.y, 0.05, 0, 7); ctx.stroke();
    }
  }

  // 2) 집 (전통)
  sheet.layer((a) => {
    if (S.mode !== "trad") return;
    const n = nightness(), fire = S.fire;
    // 부엌 안쪽 벽
    a.wash(P.kitBack, "#d2bf9a", 1, 0); a.bloom(P.kitBack, 0.55);
    ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = "#3a2c1e"; ctx.fillRect(KIT[0], 1.6, KIT[1] - KIT[0], 1.3); ctx.restore(); // 그을음
    a.ink(P.kitBack, 0.7, INK, 0.6);
    // 선반과 그릇
    a.wash(P.shelf, "#8a6a48", 1, 0); a.ink(P.shelf, 0.7);
    for (const [x, c] of [[-2.55, "#efe8d8"], [-2.32, "#efe8d8"], [-2.05, "#7a5a3a"], [-1.8, "#efe8d8"]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, 1.6, 0.1, 0.08, 0, Math.PI, 0, true); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.6); ctx.stroke(); }
    // 부엌문 (열린)
    a.wash(P.door, "#e8dcc0", 0.6, 0); a.ink(P.door, 0.7, INK, 0.6);
    // 물독
    a.wash(P.waterJar, "#5d4230", 1, 0); a.ink(P.waterJar, 0.9);
    // 부엌 장작
    const pile = Math.round(S.pile || 9);
    drawLogs(a, P.woodpileK.slice(0, Math.min(9, pile)));
    // 방 뒷벽
    const wg = ctx.createLinearGradient(0, FLOOR, 0, CEIL);
    wg.addColorStop(0, "#d9c7a2"); wg.addColorStop(1, "#e6d8bb");
    a.wash(P.wallBack, wg, 1, 0); a.bloom(P.wallBack, 0.55); a.ink(P.wallBack, 0.7, INK, 0.6);
    // 창호지 창
    a.wash(P.window, n > 0.5 ? "#e9d6a8" : "#f4efe1", 1, 0); a.ink(P.windowGrid, 0.7, "#6b5238", 0.9); a.ink(P.window, 1.2, "#5a4632");
    // 횃대와 옷
    a.ink(P.hwaetdae, 2, "#6b5238"); a.wash(P.cloth, "#8aa0b0", 1, 0); a.ink(P.cloth, 0.7);
    // 천장, 들보
    a.wash(P.ceiling, "#c9b48c", 1, 0); a.ink(P.ceiling, 0.8);
    // ----- 구들 단면 -----
    // 고래 바닥 흙
    a.wash(P.goraeBed, "#b39a72", 1, 0); a.hatch(P.goraeBed, { gap: 6, alpha: 0.35 }); a.ink(P.goraeBed, 0.8);
    // 고래 공간 (불길)
    const gg = ctx.createLinearGradient(0, 0, GAE[1], 0);
    gg.addColorStop(0, mixc("#3a2f25", "#c8542a", fire * 0.9)); gg.addColorStop(0.35, mixc("#3a2f25", "#a6462a", fire * 0.6)); gg.addColorStop(1, mixc("#2e261e", "#5a3a2a", fire * 0.4));
    a.wash(P.gorae, gg, 1, 0);
    // 먼 쪽 고래둑 (또는 굇돌)
    if (S.gorae === "heuteun") { for (const g of P.goit) { a.wash(g, "#8f7d62", 1, 0); a.ink(g, 0.8); } }
    else { for (const s of P.dukStones) { a.wash(s, "#6e604c", 0.85, 0); a.ink(s, 0.5, "#1e1812", 0.6); } }
    // 개자리 그을음
    ctx.save(); ctx.clip(P.gorae); ctx.fillStyle = "#1c1712"; ctx.globalAlpha = 0.8; ctx.fillRect(GAE[0], -0.32, GAE[1] - GAE[0], 0.12); ctx.restore();
    a.ink(P.gorae, 1.0);
    // 부넘기
    a.wash(P.bunuemgi, "#b08f64", 1, 0); a.hatch(P.bunuemgi, { gap: 5, alpha: 0.4 }); a.ink(P.bunuemgi, 1);
    // 구들장 (열 받은 정도에 따라 붉게)
    for (const g of P.gudeul) {
      const t = heatAt((g.x0 + g.x1) / 2);
      a.wash(g.path, mixc("#9a9184", "#c9714a", Math.min(1, t * 0.8)), 1, 0);
      a.hatch(g.path, { gap: 5, alpha: 0.45 });
      a.ink(g.path, 0.9);
    }
    // 진흙 바름
    a.wash(P.mud, "#b98e5e", 1, 0); a.dots(P.mudDots, 0.8, "#5b4630", 0.45); a.ink(P.mud, 0.7);
    // 장판 (콩댐) : 온기 색
    a.wash(P.jangpan, "#d9b36a", 1, 0);
    ctx.save(); ctx.clip(P.jangpan);
    for (let i = 0; i < NSEG; i++) { const x0 = ROOM[0] + (i / NSEG) * (ROOM[1] - ROOM[0]); ctx.fillStyle = `rgba(196,74,36,${T[i] * 0.75})`; ctx.fillRect(x0, MUD[1] - 0.01, (ROOM[1] - ROOM[0]) / NSEG + 0.01, 0.05); }
    ctx.restore();
    a.ink(P.jangpan, 0.8);
    // 고막이, 불목
    for (const g of P.gomagi) { a.wash(g, "#a89778", 1, 0); a.hatch(g, { gap: 6, alpha: 0.5 }); a.ink(g, 1); }
    // 연도 + 굴뚝
    a.wash(P.yeondo, mixc("#2e261e", "#5a3a2a", fire * 0.3), 1, 0); a.ink(P.yeondo, 0.9);
    a.wash(P.yeondoWallTop, "#a89778", 1, 0); a.hatch(P.yeondoWallTop, { gap: 6, alpha: 0.4 }); a.ink(P.yeondoWallTop, 0.9);
    a.wash(P.chimney, "#a99878", 1, 0); a.hatch(P.chimney, { gap: 6, alpha: 0.4 }); a.bloom(P.chimney, 0.4);
    a.wash(P.chimFlue, "#2e261e", 1, 0); a.wash(P.chimGae, "#1c1712", 1, 0);
    a.ink(P.chimStones, 0.7, INK, 0.7); a.ink(P.chimney, 1.1); a.ink(P.chimGae, 0.8);
    ctx.save(); ctx.fillStyle = "#f8f6ef"; ctx.beginPath(); ctx.ellipse((CHIM[0] + CHIM[1]) / 2, CHIM_TOP + 0.02, 0.32, 0.06, 0, 0, Math.PI, true); ctx.fill(); ctx.restore();
    // 부뚜막과 아궁이
    a.wash(P.budu, "#b89d74", 1, 0); a.bloom(P.budu, 0.5); a.hatch(P.budu, { gap: 6, alpha: 0.35 });
    const fg = ctx.createRadialGradient(-0.9, -0.25, 0, -0.9, -0.25, 0.9);
    fg.addColorStop(0, mixc("#3a2f25", "#ffcf6a", fire)); fg.addColorStop(0.5, mixc("#2e261e", "#e0662e", fire)); fg.addColorStop(1, mixc("#241d16", "#7a2e1a", fire));
    a.wash(P.fireCh, fg, 1, 0); a.ink(P.fireCh, 0.9);
    a.wash(P.bulmok, mixc("#2e261e", "#d0582a", fire * 0.85), 1, 0); a.ink(P.bulmok, 0.7);
    drawFlames(a, fire);
    a.wash(P.agungi, mixc("#1c1712", "#f0a040", fire * 0.8), 1, 0); a.ink(P.agungi, 0.9);
    a.wash(P.imat, "#8c7c62", 1, 0); a.hatch(P.imat, { gap: 5, alpha: 0.5 }); a.ink(P.imat, 0.9);
    a.ink(P.budu, 1.1);
    // 가마솥
    a.wash(P.pot, "#2b2724", 1, 0); a.ink(P.pot, 1);
    a.wash(P.potRim, "#3a3530", 1, 0); a.ink(P.potRim, 0.8);
    a.wash(P.potLid, "#34302b", 1, 0); a.ink(P.potLid, 1);
    ctx.fillStyle = "#1a1714"; ctx.beginPath(); ctx.arc(-0.8, BU_TOP + 0.2, 0.04, 0, 7); ctx.fill();
    // 김
    if (fire > 0.3) { const t = sheet.time; ctx.save(); for (let k = 0; k < 6; k++) { const life = (t * 0.3 + k / 6) % 1; ctx.globalAlpha = 0.3 * (1 - life) * fire; ctx.fillStyle = "#f4f0e6"; ctx.beginPath(); ctx.arc(-0.8 + Math.sin(life * 5 + k) * 0.15, BU_TOP + 0.3 + life * 1.3, 0.08 + life * 0.25, 0, 7); ctx.fill(); } ctx.restore(); }
    // 아랫목 이불과 밥그릇, 윗목 자리끼, 등잔
    a.wash(P.ibul, "#b8453a", 1, 0); a.bloom(P.ibul, 0.4); a.ink(P.ibul, 0.8);
    ctx.save(); ctx.strokeStyle = "rgba(255,240,220,.5)"; ctx.lineWidth = a.lw(1); ctx.beginPath(); for (let x = 0.45; x < 1.5; x += 0.18) { ctx.moveTo(x, FLOOR + 0.03); ctx.lineTo(x + 0.06, FLOOR + 0.11); } ctx.stroke(); ctx.restore();
    a.wash(P.jarikki, "#efe8d8", 1, 0); a.ink(P.jarikki, 0.7);
    if (heatAt(3.3) < 0.2) { ctx.fillStyle = "rgba(200,225,240,.9)"; ctx.fillRect(3.2, FLOOR + 0.09, 0.17, 0.025); }
    a.ink(P.lampStand, 1.6, "#5a4632"); a.wash(P.lampBase, "#5a4632", 1, 0);
    ctx.fillStyle = "#efe2c0"; ctx.beginPath(); ctx.ellipse(2.95, FLOOR + 0.66, 0.06, 0.04, 0, 0, 7); ctx.fill(); ctx.stroke();
    if (n > 0.3) { ctx.fillStyle = "#ffcf6a"; ctx.beginPath(); ctx.ellipse(2.95, FLOOR + 0.74, 0.018, 0.04 + Math.sin(sheet.time * 9) * 0.005, 0, 0, 7); ctx.fill(); }
    // 기둥, 들보
    for (const p of P.posts) { a.wash(p, "#8a6a48", 1, 0); a.bloom(p, 0.4); a.ink(p, 0.9); }
    a.wash(P.beam, "#7a5c3e", 1, 0); a.ink(P.beam, 1);
    // 방바닥 위 아지랑이 (대류)
    drawHaze(a, n);
  });

  function drawFlames(a, fire) {
    if (fire < 0.05) return;
    const t = sheet.time;
    ctx.save();
    for (let k = 0; k < 9; k++) {
      const x = -1.2 + k * 0.1, ph = t * 7 + k * 1.3, h = (0.18 + 0.14 * Math.sin(ph) + 0.08 * Math.sin(ph * 2.3)) * fire;
      ctx.fillStyle = k % 2 ? "rgba(255,200,90,.9)" : "rgba(240,110,40,.85)";
      ctx.beginPath(); ctx.moveTo(x - 0.06, KF + 0.12); ctx.quadraticCurveTo(x - 0.05, KF + 0.12 + h * 0.6, x + 0.02 * Math.sin(ph), KF + 0.12 + h); ctx.quadraticCurveTo(x + 0.06, KF + 0.12 + h * 0.5, x + 0.06, KF + 0.12); ctx.fill();
    }
    // 장작
    ctx.fillStyle = "#4a3424"; for (let k = 0; k < 4; k++) { ctx.save(); ctx.translate(-1.1 + k * 0.17, KF + 0.08); ctx.rotate(0.15 * (k % 2 ? 1 : -1)); ctx.fillRect(-0.2, -0.03, 0.4, 0.06); ctx.restore(); }
    ctx.restore();
  }
  function drawHaze(a, n) {
    const t = sheet.time;
    ctx.save(); ctx.lineWidth = a.lw(1); ctx.lineCap = "round";
    for (let i = 0; i < NSEG; i += 2) {
      const x = segX(i), h = T[i];
      if (h < 0.35) continue;
      ctx.strokeStyle = `rgba(214,110,60,${(h - 0.3) * 0.55})`;
      ctx.beginPath();
      for (let y = 0; y < 0.9 * h; y += 0.05) { const xx = x + Math.sin(y * 9 - t * 2.5 + i) * 0.04; y === 0 ? ctx.moveTo(xx, FLOOR + 0.06 + y) : ctx.lineTo(xx, FLOOR + 0.06 + y); }
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2b) 현대식 집 (아파트)
  sheet.layer((a) => {
    if (S.mode !== "modern") return;
    const n = nightness();
    // 아래층
    a.wash(P.downRoom, "#ece6da", 1, 0); a.bloom(P.downRoom, 0.4); a.ink(P.downRoom, 0.8);
    ctx.fillStyle = n > 0.5 ? "#ffe8b0" : "#f3eee2"; ctx.fillRect(1.6, 0.22, 0.6, 0.06);
    a.text("아래층 집", -2.4, -0.3, { wsize: 0.2, font: "Nanum Pen Script", weight: 400, col: "#5b4a33", min: 12, max: 24, align: "left" });
    // 위층 방
    const room = inkPoly(rect(-2.8, FLOOR, 6.75, 2.0), { amp: 0.003, step: 0.15, seed: 620 });
    a.wash(room, "#f1ece2", 1, 0); a.bloom(room, 0.35); a.ink(room, 0.8);
    // 창 + 도시 밤
    const win = inkPoly(rect(1.7, 1.15, 1.6, 1.2), { amp: 0.003, step: 0.1, seed: 621 });
    a.wash(win, n > 0.5 ? "#28325a" : "#cfdde3", 1, 0);
    ctx.save(); ctx.clip(win); const r = rng(3); for (let k = 0; k < 7; k++) { const x = 1.7 + k * 0.24, h = 0.3 + r() * 0.6; ctx.fillStyle = n > 0.5 ? "#3a4570" : "#b9c6cc"; ctx.fillRect(x, 1.15, 0.2, h); if (n > 0.5) { ctx.fillStyle = "#ffd98a"; for (let y = 1.2; y < 1.15 + h - 0.05; y += 0.1) if (r() > 0.4) ctx.fillRect(x + 0.05, y, 0.04, 0.04); } } ctx.restore();
    a.ink(win, 1.2, "#6b6b6b"); a.ink(toPath([[2.5, 1.15], [2.5, 2.35]]), 1, "#6b6b6b");
    ctx.save(); ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(1.7, 1.15, 1.6, 0.05); ctx.restore();
    // 다용도실 벽과 보일러
    const wall = inkPoly(rect(-0.95, FLOOR, 0.15, 2.0), { amp: 0.003, step: 0.1, seed: 622 });
    a.wash(wall, "#d9d3c6", 1, 0); a.hatch(wall, { gap: 5, alpha: 0.4 }); a.ink(wall, 0.8);
    const boiler = inkPoly(rect(-2.6, 1.45, 0.55, 0.75), { amp: 0.003, step: 0.06, seed: 623 });
    a.wash(boiler, "#f4f4f0", 1, 0); a.ink(boiler, 1);
    ctx.fillStyle = S.boiler ? "#3aa0d8" : "#999"; ctx.fillRect(-2.45, 1.95, 0.25, 0.08);
    if (S.boiler) { ctx.fillStyle = "#e9733a"; ctx.beginPath(); ctx.arc(-2.32, 1.65, 0.05 + Math.sin(sheet.time * 8) * 0.008, 0, 7); ctx.fill(); }
    a.text("가스보일러", -2.32, 2.32, { wsize: 0.15, font: "Nanum Pen Script", weight: 400, min: 11, max: 22 });
    // 보일러 관 (공급/환수)
    const sup = toPath([[-2.45, 1.45], [-2.45, 0.9], [-1.4, 0.9], [-1.4, 0.66], [-0.15, 0.66]]);
    const ret = toPath([[-2.2, 1.45], [-2.2, 1.0], [-1.25, 1.0], [-1.25, 0.64], [-0.15, 0.64]]);
    a.ink(sup, 3.2, S.boiler ? "#c4502e" : "#888"); a.ink(ret, 3.2, S.boiler ? "#3f78a8" : "#888");
    const mani = inkPoly(rect(-1.6, 0.78, 0.5, 0.1), { amp: 0.002, step: 0.04, seed: 624 });
    a.wash(mani, "#b9a35a", 1, 0); a.ink(mani, 0.8);
    a.text("분배기", -1.35, 1.12, { wsize: 0.13, font: "Nanum Pen Script", weight: 400, min: 10, max: 20 });
    // 온도조절기
    const th = inkPoly(rect(-1.25, 1.55, 0.16, 0.22), { amp: 0.002, step: 0.03, seed: 625 });
    a.wash(th, "#fbfbf7", 1, 0); a.ink(th, 0.8); ctx.fillStyle = "#3aa0d8"; ctx.fillRect(-1.22, 1.68, 0.1, 0.05);
    // 바닥 층들
    const cols = { fin: "#c99a5e", mort: "#c7c0b0", foam: "#e3ddd0", cush: "#7a8a6a", slab: "#b8b2a4" };
    for (const k of ["slab", "cush", "foam", "mort", "fin"]) {
      a.wash(P.mod[k], cols[k], 1, 0);
      if (k === "slab") a.hatch(P.mod[k], { gap: 6, alpha: 0.5 });
      if (k === "foam") a.dots(Array.from({ length: 120 }, (_, i) => [-0.1 + ((i * 37) % 100) / 100 * 4.1, 0.565 + ((i * 53) % 100) / 100 * 0.05]), 1.2, "#9a9284", 0.5);
      if (k === "cush") a.hatch(P.mod[k], { gap: 3, angle: -45, alpha: 0.4 });
      a.ink(P.mod[k], 0.6);
    }
    // 온기 (마감재)
    ctx.save(); ctx.clip(P.mod.fin);
    for (let i = 0; i < NSEG; i++) { const x0 = ROOM[0] + (i / NSEG) * (ROOM[1] - ROOM[0]); ctx.fillStyle = `rgba(196,74,36,${T[i] * 0.7})`; ctx.fillRect(x0, 0.69, (ROOM[1] - ROOM[0]) / NSEG + 0.01, 0.04); }
    ctx.restore();
    // 배관 단면 (물이 도는 원)
    const t = sheet.time;
    for (const p of P.pipes) {
      const warm = S.boiler ? (p.ret ? 0.55 : 0.9) : 0.15;
      ctx.fillStyle = mixc("#9fb6c6", p.ret ? "#d98a60" : "#e05a30", warm);
      ctx.beginPath(); ctx.arc(p.x, 0.66, 0.022, 0, 7); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.7); ctx.stroke();
      if (S.boiler) { ctx.fillStyle = "rgba(255,255,255,.8)"; const a2 = t * 4 + p.x * 3; ctx.beginPath(); ctx.arc(p.x + Math.cos(a2) * 0.012, 0.66 + Math.sin(a2) * 0.012, 0.006, 0, 7); ctx.fill(); }
    }
    // 벽, 기둥
    const ext = inkPoly(rect(ROOM[1], -2.4, 0.3, 4.7), { amp: 0.004, step: 0.15, seed: 626 });
    a.wash(ext, "#c9c3b6", 1, 0); a.hatch(ext, { gap: 6, alpha: 0.4 }); a.ink(ext, 1);
    const ext2 = inkPoly(rect(-3.1, -2.4, 0.3, 4.7), { amp: 0.004, step: 0.15, seed: 627 });
    a.wash(ext2, "#c9c3b6", 1, 0); a.hatch(ext2, { gap: 6, alpha: 0.4 }); a.ink(ext2, 1);
    const top = inkPoly(rect(-3.1, 2.72, 7.1, 0.25), { amp: 0.004, step: 0.15, seed: 628 });
    a.wash(top, "#b8b2a4", 1, 0); a.hatch(top, { gap: 6, alpha: 0.5 }); a.ink(top, 1);
    drawHaze(a, n);
  });

  // 3) 불길과 연기 입자
  sheet.layer((a) => {
    if (S.mode !== "trad") return;
    const fire = S.fire, tot = fpLen[fpLen.length - 1];
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    for (const p of parts) {
      if (fire < 0.05) break;
      const [x, y] = along(p.d);
      const prog = p.d / tot;
      if (prog > 0.93) continue;
      const hot = Math.max(0, 1 - prog * 1.4);
      const r = (S.flowView ? 0.045 : 0.03) * (0.8 + p.k * 0.6);
      ctx.globalAlpha = (S.flowView ? 0.95 : 0.6) * fire;
      ctx.fillStyle = hot > 0.4 ? mixc("#f6c25a", "#ff7a2e", 1 - hot) : mixc("#8a8178", "#e0743a", hot * 2);
      ctx.beginPath(); ctx.arc(x + p.j * 0.03, y + Math.sin(p.d * 9 + p.k * 6) * 0.025, r, 0, 7); ctx.fill();
    }
    ctx.restore();
    // 굴뚝 연기
    ctx.save();
    for (const pf of puffs) {
      const life = pf.life, x = (CHIM[0] + CHIM[1]) / 2 + life * 1.6 + Math.sin(life * 5 + pf.k * 6) * 0.15, y = CHIM_TOP + 0.15 + life * 2.6;
      ctx.globalAlpha = 0.45 * (1 - life) * Math.max(0.15, fire); ctx.fillStyle = "#cfc9be";
      ctx.beginPath(); ctx.arc(x, y, 0.12 + life * 0.45, 0, 7); ctx.fill();
    }
    ctx.restore();
    if (S.flowView) {
      // 화살표
      const arr = (pts, col) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); const [x1, y1] = pts[pts.length - 1], [x0, y0] = pts[pts.length - 2]; const an = Math.atan2(y1 - y0, x1 - x0), L = a.px(10); p.moveTo(x1, y1); p.lineTo(x1 - L * Math.cos(an - 0.45), y1 - L * Math.sin(an - 0.45)); p.moveTo(x1, y1); p.lineTo(x1 - L * Math.cos(an + 0.45), y1 - L * Math.sin(an + 0.45)); a.ink(p, 1.6, col, 0.95); };
      arr([[-0.95, -0.25], [-0.5, 0.05], [0.05, 0.18], [0.35, 0.38]], "#b5452f");
      arr([[0.7, 0.42], [2.9, 0.42]], "#b5452f");
      arr([[3.25, 0.4], [3.45, 0.0], [4.4, 0.02]], "#7a6a5a");
      arr([[5.08, 0.3], [5.08, 2.2]], "#7a6a5a");
    }
  });

  // 4) 사람
  sheet.layer((a) => {
    const n = nightness();
    for (const p of sheet.people) {
      if (!p.visible) continue;
      if (p.cat) { drawCat(a, p); continue; }
      if (p.floorSit && p.pose === "sit") drawFloorSitter(a, p);
      else drawPerson(a, p);
      if (p === kidA && p.visible) drawGonggi(a, p);
    }
  });
  function drawFloorSitter(a, p) {
    const f = p.facing;
    ctx.save();
    ctx.beginPath(); ctx.rect(p.x - 2, p.y + p.h * 0.06, 4, 3); ctx.clip();
    drawPerson(a, { ...p, pose: "sit", y: p.y - p.h * 0.22 });
    ctx.restore();
    const o = p.outfit || {};
    const lap = new Path2D(); lap.ellipse(p.x + f * p.h * 0.12, p.y + p.h * 0.065, p.h * 0.2, p.h * 0.065, 0, 0, 7);
    ctx.fillStyle = o.long ? o.robe : o.pants || "#888"; ctx.fill(lap);
    ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.8); ctx.stroke(lap);
    if (p === grandma) { a.wash(P.ibul, "#b8453a", 0.85, 0); a.ink(P.ibul, 0.8); }
  }
  function drawGonggi(a, p) {
    const t = sheet.time, x = p.x - 0.32, y = p.y;
    ctx.save(); const cols = ["#d94f3d", "#3f78a8", "#e2b347", "#4f7a68", "#8a5fa8"];
    for (let k = 0; k < 5; k++) { const up = k === 0 ? Math.abs(Math.sin(t * 3)) * 0.25 : 0; ctx.fillStyle = cols[k]; ctx.beginPath(); ctx.arc(x + (k - 2) * 0.05, y + 0.02 + up, 0.018, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  function drawCat(a, p) {
    const x = p.x, y = p.y, f = p.facing, t = sheet.time;
    ctx.save(); ctx.fillStyle = "#e0a25a"; ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.8);
    if (p.moving) {
      const legs = new Path2D(); for (const [lx, o] of [[-0.1, 0], [-0.05, 2], [0.08, 3], [0.12, 5]]) { legs.moveTo(x + f * lx, y + 0.09); legs.lineTo(x + f * (lx + Math.sin(t * 10 + o) * 0.03), y); }
      ctx.lineWidth = a.lw(2); ctx.strokeStyle = "#c98a48"; ctx.stroke(legs); ctx.lineWidth = a.lw(0.8); ctx.strokeStyle = INK;
      ctx.beginPath(); ctx.ellipse(x, y + 0.12, 0.16, 0.06, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + f * 0.17, y + 0.17, 0.055, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - f * 0.15, y + 0.13); ctx.quadraticCurveTo(x - f * 0.26, y + 0.25, x - f * 0.22, y + 0.3); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.ellipse(x, y + 0.07, 0.15, 0.07, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + f * 0.12, y + 0.1, 0.055, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + f * 0.09, y + 0.15); ctx.lineTo(x + f * 0.1, y + 0.19); ctx.lineTo(x + f * 0.13, y + 0.155); ctx.moveTo(x + f * 0.15, y + 0.145); ctx.lineTo(x + f * 0.17, y + 0.185); ctx.lineTo(x + f * 0.18, y + 0.135); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - f * 0.14, y + 0.05); ctx.quadraticCurveTo(x - f * 0.05, y - 0.01, x + f * 0.08, y + 0.02); ctx.stroke();
      // 졸음 표시
      a.text("z", x + f * 0.2, y + 0.28 + Math.sin(t * 2) * 0.03, { size: 14, font: "Nanum Pen Script", weight: 400, col: "#5b4a33", alpha: 0.7 });
    }
    ctx.strokeStyle = "rgba(120,70,30,.6)"; ctx.lineWidth = a.lw(0.6); ctx.beginPath(); for (let k = -1; k <= 1; k++) { ctx.moveTo(x + k * 0.05, y + 0.12); ctx.lineTo(x + k * 0.05 + 0.02, y + 0.06); } ctx.stroke();
    ctx.restore();
  }

  // 5) 지붕 (전통 단면에서 지붕도 잘라 보여 줌)
  sheet.layer((a) => {
    if (S.mode !== "trad") return;
    a.wash(P.roof, "#c4a463", 1, 0); a.bloom(P.roof, 0.6);
    a.hatch(P.roof, { gap: 4, angle: -45, col: "#6b5238", alpha: 0.35 });
    a.ink(P.roofRopes, 0.7, "#6b5238", 0.7);
    ctx.save(); ctx.fillStyle = "#faf8f1"; ctx.fill(P.snowRoof); ctx.restore();
    a.ink(P.roof, 1.1);
  });

  // 6) 눈
  sheet.layer((a) => {
    const t = sheet.time;
    ctx.save(); ctx.fillStyle = "#ffffff"; ctx.globalAlpha = 0.9;
    for (const f of flakes) {
      const y = 6.8 - ((f.y * 1 + t * f.s) % 7.2);
      const x = f.x + Math.sin(t * 0.8 + f.ph) * 0.2;
      const inHouse = S.mode === "trad" ? (x > KIT[0] - 1 && x < ROOM[1] + 1.2 && y < 4.6) : (x > -3.2 && x < 4.0 && y < 3.0);
      if (inHouse || y < 0) continue;
      ctx.beginPath(); ctx.arc(x, y, a.px(1.8), 0, 7); ctx.fill();
    }
    ctx.restore();
  });

  // 7) 밤 색조
  sheet.layer((a) => {
    const n = nightness();
    if (n <= 0.01) return;
    ctx.save(); ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = `rgba(24,32,62,${0.6 * n})`; ctx.fillRect(0, 0, a.W, a.H);
    ctx.restore();
  }, { screen: true });

  // 8) 하늘
  sheet.layer((a) => {
    const n = nightness();
    ctx.save(); ctx.globalCompositeOperation = "destination-over";
    if (n > 0.1) { const r = rng(12); ctx.fillStyle = `rgba(250,244,220,${n})`; for (let k = 0; k < 80; k++) { const x = -10 + r() * 21, y = 2 + r() * 5; ctx.beginPath(); ctx.arc(x, y, a.px(0.8 + r() * 1.4), 0, 7); ctx.fill(); } }
    ctx.restore();
    a.screen((c) => {
      c.globalCompositeOperation = "destination-over";
      const [, hy] = a.w2s(0, 0), [, ty] = a.w2s(0, 6.5);
      const g = c.createLinearGradient(0, ty, 0, hy);
      g.addColorStop(0, mixc("#c9d0d0", "#141c38", n)); g.addColorStop(1, mixc("#e9e6dc", "#2d3658", n));
      c.fillStyle = g; c.fillRect(0, 0, a.W, a.H);
    });
  });

  // 9) 빛 (불, 등잔, 창)
  sheet.layer((a) => {
    const n = nightness();
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const glow = (x, y, r, col, al) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${al})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
    if (S.mode === "trad") {
      glow(BU[0] - 0.1, -0.25, 1.4, "255,150,60", 0.35 * S.fire * (0.6 + n * 0.6));
      glow(-0.6, -0.1, 0.8, "255,120,50", 0.25 * S.fire);
      if (n > 0.3) glow(2.95, FLOOR + 0.74, 1.6, "255,200,110", 0.35 * n);
    } else if (n > 0.3) {
      glow(1.9, 2.5, 2.4, "255,236,200", 0.25 * n);
    }
    ctx.restore();
  });

  // 10) 이름표, 치수, 온도 쪽지, 평면도
  const labelsOn = () => !root.querySelector(".pins").classList.contains("off");
  function leader(a, x, y, tx, ty, txt, col) {
    const p = new Path2D(); p.moveTo(x, y); p.lineTo(tx, ty);
    a.ink(p, 0.7, col || INK, 0.75); a.dots([[x, y]], 2, col || INK, 0.9);
    a.text(txt, tx + (tx > x ? a.px(5) : -a.px(5)), ty, { size: 20, font: "Nanum Pen Script", weight: 400, align: tx > x ? "left" : "right", col: col || INK });
  }
  function note(a, x, y, txt, heat) {
    a.screen((c) => {
      const [sx, sy] = a.w2s(x, y);
      c.font = `400 19px "Nanum Pen Script"`;
      const w = c.measureText(txt).width + 34;
      c.save(); c.translate(sx - w / 2, sy - 32); c.rotate(-0.02);
      c.fillStyle = "#fbf6ea"; c.strokeStyle = INK; c.lineWidth = 1.2;
      c.fillRect(0, 0, w, 26); c.strokeRect(0, 0, w, 26);
      // 작은 온도계
      c.strokeRect(8, 5, 6, 16); c.fillStyle = `rgb(${Math.round(120 + heat * 110)},${Math.round(110 - heat * 50)},${Math.round(110 - heat * 70)})`; c.fillRect(9, 5 + 16 * (1 - Math.max(0.1, heat)), 4, 16 * Math.max(0.1, heat));
      c.fillStyle = INK; c.textBaseline = "middle"; c.fillText(txt, 22, 14);
      c.restore();
    });
  }
  sheet.layer((a) => {
    const s = api.cam.s, n = nightness();
    const inkc = n > 0.6 ? "#f1e6cc" : INK;
    if (labelsOn() && s > 70) {
      if (S.mode === "trad") {
        leader(a, BU[0] + 0.06, -0.3, -3.6, -0.9, "아궁이", "#3b2f22");
        leader(a, 0.3, 0.22, -0.2, -1.2, "부넘기 (세모꼴 흙 턱)", "#3b2f22");
        leader(a, 1.9, 0.3, 1.9, -1.0, "고래 (불길이 지나는 길)", "#3b2f22");
        leader(a, 3.47, -0.25, 3.9, -1.0, "개자리 (그을음이 떨어지는 골)", "#3b2f22");
        leader(a, 4.4, 0.02, 6.2, -0.6, "연도", "#3b2f22");
        leader(a, 5.25, 1.6, 6.3, 1.9, "굴뚝", inkc);
        if (s > 110) {
          leader(a, 2.3, 0.55, 2.3, -1.5, "구들장 (넓고 얇은 돌)", "#3b2f22");
          leader(a, 2.8, 0.66, 4.5, -1.35, "진흙 바름", "#3b2f22");
          leader(a, 3.0, 0.71, 4.4, 0.95, "장판지 (콩댐)", inkc);
          leader(a, -0.8, 0.5, -1.7, 2.3, "가마솥 (밥 짓기와 난방을 함께)", inkc);
        }
      } else {
        leader(a, 3.0, 0.71, 4.6, 1.2, "마감재 (장판, 마루)", inkc);
        leader(a, 2.9, 0.66, 4.6, 0.85, "온수 배관 + 미장 모르타르", "#3b2f22");
        leader(a, 2.7, 0.59, 4.6, 0.5, "기포 콘크리트 (단열)", "#3b2f22");
        leader(a, 2.5, 0.545, 4.6, 0.15, "완충재 (소음 줄이기)", "#3b2f22");
        leader(a, 2.3, 0.4, 4.6, -0.2, "콘크리트 슬래브", "#3b2f22");
      }
    }
    // 온기 쪽지
    if (labelsOn() && s > 55) {
      note(a, 0.6, FLOOR + 1.55, `아랫목 · ${feel(heatAt(0.6))}`, heatAt(0.6));
      note(a, 3.1, FLOOR + 1.0, `윗목 · ${feel(heatAt(3.3))}`, heatAt(3.3));
    }
    // 고래 종류 평면도
    if (S.mode === "trad" && S.plan && api.W > 900) drawPlan(a);
  });

  function drawPlan(a) {
    a.screen((c) => {
      const w = 236, h = 176, x0 = a.W - w - 66, y0 = 64;
      c.save();
      c.fillStyle = "#f6efdf"; c.strokeStyle = INK; c.lineWidth = 1.5;
      c.fillRect(x0, y0, w, h); c.strokeRect(x0, y0, w, h);
      c.fillStyle = "rgba(42,35,28,.18)"; c.fillRect(x0 + 3, y0 + h, w, 3); c.fillRect(x0 + w, y0 + 3, 3, h);
      c.fillStyle = "#b5452f"; c.font = "700 10.5px 'Gowun Batang'"; c.fillText("평 면 도", x0 + 12, y0 + 18);
      c.fillStyle = INK; c.font = "400 19px 'Nanum Pen Script'"; c.fillText(GORAE_NAME[S.gorae], x0 + 66, y0 + 19);
      const rx = x0 + 34, ry = y0 + 34, rw = w - 64, rh = h - 56;
      c.fillStyle = "#e7d7b4"; c.fillRect(rx, ry, rw, rh); c.strokeRect(rx, ry, rw, rh);
      const t = sheet.time;
      const loop = S.gorae === "loop";
      // 아궁이, 굴뚝 표시
      c.fillStyle = "#c8542a"; c.fillRect(rx - 14, ry + rh / 2 - 9, 14, 18);
      c.fillStyle = "#6b5f52"; if (loop) c.fillRect(rx - 14, ry + 8, 14, 14); else c.fillRect(rx + rw, ry + rh / 2 - 7, 14, 14);
      c.fillStyle = INK; c.font = "400 14px 'Nanum Pen Script'"; c.fillText("아궁이", rx - 30, ry + rh + 16); c.fillText("굴뚝", loop ? rx - 30 : rx + rw - 8, loop ? ry - 4 : ry + rh + 16);
      c.strokeStyle = "#5a4a38"; c.lineWidth = 2;
      const paths = [];
      if (S.gorae === "line") { for (let k = 0; k < 5; k++) { const yy = ry + 12 + k * (rh - 24) / 4; paths.push([[rx + 8, ry + rh / 2], [rx + 22, yy], [rx + rw - 16, yy], [rx + rw - 6, ry + rh / 2]]); } }
      if (S.gorae === "fan") { for (let k = 0; k < 5; k++) { const yy = ry + 8 + k * (rh - 16) / 4; paths.push([[rx + 6, ry + rh / 2], [rx + rw - 16, yy], [rx + rw - 6, ry + rh / 2]]); } }
      if (S.gorae === "loop") { for (let k = 0; k < 3; k++) { const yy = ry + rh / 2 + 6 + k * 10, y2 = ry + rh / 2 - 8 - k * 12; paths.push([[rx + 6, ry + rh / 2], [rx + 20, yy], [rx + rw - 20 + k * 6, yy], [rx + rw - 12, (yy + y2) / 2], [rx + rw - 20 + k * 6, y2], [rx + 20, y2], [rx + 6, ry + 14]]); } }
      if (S.gorae === "heuteun") {
        const r = rng(4); c.fillStyle = "#8f7d62";
        for (let k = 0; k < 18; k++) c.fillRect(rx + 24 + r() * (rw - 48), ry + 8 + r() * (rh - 22), 9, 9);
        for (let k = 0; k < 4; k++) { const pts = [[rx + 6, ry + rh / 2]]; let yy = ry + rh / 2; for (let xx = rx + 24; xx < rx + rw - 10; xx += 22) { yy = Math.max(ry + 6, Math.min(ry + rh - 6, yy + (r() - 0.5) * 34)); pts.push([xx, yy]); } pts.push([rx + rw - 6, ry + rh / 2]); paths.push(pts); }
      }
      c.setLineDash([4, 3]);
      for (const p of paths) { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
      c.setLineDash([]);
      // 흐르는 점
      for (const [pi, p] of paths.entries()) {
        let L = 0; const seg = []; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); seg.push(d); L += d; }
        for (let k = 0; k < 3; k++) {
          let d = ((t * 40 + k * L / 3 + pi * 13) % L), i = 0; while (d > seg[i]) { d -= seg[i]; i++; }
          const u = d / seg[i], x = p[i][0] + (p[i + 1][0] - p[i][0]) * u, y = p[i][1] + (p[i + 1][1] - p[i][1]) * u;
          c.fillStyle = `rgba(230,110,50,${0.4 + 0.6 * S.fire})`; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
        }
      }
      if (!loop) { c.fillStyle = "rgba(30,24,18,.5)"; c.fillRect(rx + rw - 10, ry + 2, 8, rh - 4); c.fillStyle = INK; c.font = "400 13px 'Nanum Pen Script'"; c.save(); c.translate(rx + rw - 1, ry + rh / 2 + 18); c.rotate(-Math.PI / 2); c.restore(); }
      c.restore();
    });
  }

  // ---------- 시계 ----------
  const clock = document.createElement("div");
  clock.className = "ov clockpill";
  root.appendChild(clock);
  let lastClock = "";
  function clockText() {
    const h = hour(), hh = Math.floor(h), mm = Math.floor(((h - hh) * 60) / 10) * 10;
    const ap = hh < 12 ? "오전" : "오후", h12 = hh % 12 === 0 ? 12 : hh % 12;
    const st = S.mode === "trad" ? (S.fire > 0.6 ? "불이 활활" : S.fire > 0.15 ? "불이 잦아드는 중" : "불 꺼짐, 구들이 온기를 품는 중") : S.boiler ? "보일러 켜짐" : "보일러 꺼짐";
    return `${S.mode === "trad" ? "초가 · 한겨울" : "오늘날 아파트"} · ${ap} ${h12}시 ${String(mm).padStart(2, "0")}분 · ${st}`;
  }

  // ---------- 매 프레임 ----------
  sheet.onTick((dt) => {
    // 불과 열
    if (S.mode === "trad") {
      S.fuel = Math.max(0, S.fuel - dt);
      const target = S.fuel > 0 ? Math.min(1, 0.35 + S.fuel / 30) : 0;
      S.fire += (target - S.fire) * Math.min(1, dt * 0.8);
    } else S.fire += (0 - S.fire) * Math.min(1, dt);
    for (let i = 0; i < NSEG; i++) {
      const xn = i / (NSEG - 1);
      let tgt, up, down;
      if (S.mode === "trad") {
        const spread = S.gorae === "fan" ? 0.42 : S.gorae === "heuteun" ? 0.48 : S.gorae === "loop" ? 0.38 : 0.55;
        tgt = S.fire * (1 - spread * xn); up = 0.045 * (1.2 - xn * 0.6); down = 0.006; // 돌이 천천히 데워지고 천천히 식어요
      } else { tgt = S.boiler ? 0.72 * (1 - 0.12 * xn) : 0; up = 0.08; down = 0.03; }
      const r = tgt > T[i] ? up : down;
      T[i] += (tgt - T[i]) * Math.min(1, dt * r * 3);
    }
    // 입자
    const tot = fpLen[fpLen.length - 1];
    for (const p of parts) { p.d += dt * (0.55 + S.fire * 0.9) * (p.d < fpLen[4] ? 0.8 : 1.2); if (p.d > tot) p.d -= tot; }
    for (const pf of puffs) { pf.life += dt * 0.12; if (pf.life > 1) pf.life -= 1; }
    for (const p of sheet.people) if (p.visible) p.step(dt);
    const txt = clockText(); if (txt !== lastClock) { clock.textContent = txt; lastClock = txt; }
  });

  // ---------- 핀 ----------
  const trad = () => S.mode === "trad", modern = () => S.mode === "modern";
  const pin = (n, x, y, title, text, fig, zoom, when) => sheet.pin({ n, x, y, title, text, fig, zoom, when });
  pin(1, BU[0] + 0.06, -0.25, "아궁이", "불을 때는 구멍이에요. 부엌 바닥이 방바닥보다 낮게 파여 있어서, 아궁이에서 일어난 불길이 방 밑으로 자연스럽게 빨려 들어가요. 아궁이 위로 이맛돌을 걸쳐 입구를 만들어요.", "부엌 바닥은 방보다 낮아요", 1.6, trad);
  pin(2, -0.8, BU_TOP + 0.3, "부뚜막과 가마솥", "아궁이 위에 솥을 걸 수 있게 흙과 돌로 쌓은 것이 부뚜막이에요. 밥을 짓는 불이 그대로 방을 데우니, 취사와 난방을 한 번에 하는 구조예요.", "밥 짓기 + 난방", 1.8, trad);
  pin(3, 0.33, 0.2, "부넘기", "고래가 시작되는 어귀에 세모꼴로 흙을 쌓아 고래를 절반쯤 막은 턱이에요. 불길이 높이 솟아 구들장에 닿게 하고, 불티나 재는 바로 내려앉게 해서 고래가 막히지 않게 해요.", "불길은 위로, 재는 아래로", 1.2, trad);
  pin(4, 1.6, 0.28, "고래", "고래둑 사이로 불길과 연기가 지나가는 길이에요. 고래 바닥은 아궁이 쪽이 가장 낮고 굴뚝 쪽으로 갈수록 높아져서 불이 잘 들어요. 그림은 고래 한 줄을 따라 자른 모습이에요.", "아궁이 쪽 낮게, 굴뚝 쪽 높게", 1.4, trad);
  pin(5, 2.6, 0.2, "고래둑", "구들장을 받치려고 진흙, 돌, 기와 조각, 벽돌 등으로 쌓은 두둑이에요. 그림에서 고래 너머로 보이는 벽이 고래둑이에요. 허튼고래는 둑 대신 굇돌을 흩어 놓아요.", "", 1.4, trad);
  pin(6, 1.1, 0.55, "구들장", "고래둑 위에 걸쳐 놓아 방바닥을 이루는 넓고 얇은 돌이에요. 불기운으로 데워진 돌이 열을 품었다가 천천히 내놓아서, 불이 꺼진 뒤에도 한동안 바닥이 따뜻해요. 장면 바꾸기에서 불을 끄고 지켜보세요.", "불이 꺼져도 오래 따뜻", 1.1, trad);
  pin(7, 1.9, 0.7, "진흙 바름과 장판", "구들장 위에는 연기가 새지 않도록 진흙을 물에 개어 빈틈없이 바르고, 그 위에 장판지를 깔아요. 장판은 콩댐(콩을 갈아 들기름 등과 섞어 바르는 마감)으로 마무리해 반들반들하고 물이 잘 스미지 않게 했어요.", "연기 막기 + 바닥 마감", 1.0, trad);
  pin(8, 3.47, -0.12, "개자리", "고래가 끝나는 곳에 고래보다 깊게 판 골이에요. 공기가 식으면서 그을음과 재를 떨어뜨려 모으고, 불기운을 잠시 머물게 해요. 쌓인 재는 나중에 치워 내요.", "그을음 모으는 골", 1.2, trad);
  pin(9, 5.08, 1.2, "연도와 굴뚝", "고래를 지난 연기는 연도를 거쳐 굴뚝으로 나가요. 아궁이와 굴뚝은 서로 멀리 두는 것이 좋고, 연도는 될 수 있는 한 짧게 해요. 굴뚝 아래에도 그을음을 받는 굴뚝개자리를 파요.", "", 2.5, trad);
  pin(10, 0.75, FLOOR + 0.45, "아랫목", "아궁이와 가까워 가장 따뜻한 자리예요. 어른이나 손님에게 아랫목을 내어 주는 예절, 이불 밑에 밥그릇을 묻어 두던 겨울 풍경이 여기서 생겼어요.", "가장 따뜻한 자리", 1.8, trad);
  pin(11, 3.28, FLOOR + 0.3, "윗목", "굴뚝 쪽의 덜 따뜻한 자리예요. 불길이 오는 동안 열을 나눠 주기 때문에 아랫목보다 서늘해요. 고래 종류에 따라 온기가 퍼지는 모습이 달라져요.", "", 1.8, trad);
  pin(12, -2.3, 1.7, "온도조절기와 보일러", "오늘날 아파트는 보일러로 데운 물을 바닥 속 관으로 돌려 방을 데워요. 불길 대신 따뜻한 물이 지나가는 온돌이라고 할 수 있어요.", "불 대신 따뜻한 물", 2.2, modern);
  pin(13, 1.5, 0.66, "온수 배관", "모르타르 속에 묻은 관으로 따뜻한 물이 돌아요. 관을 촘촘히 깔아 방 전체가 고르게 따뜻해요. 그림의 층 두께는 이해를 돕기 위한 예시예요.", "", 1.0, modern);
  pin(14, 0.6, 0.45, "슬래브와 완충재", "아파트 바닥은 콘크리트 슬래브 위에 완충재, 단열층, 배관층, 마감재를 차례로 올려요. 완충재는 아래층으로 가는 소리를 줄여 줘요.", "", 1.2, modern);

  // ---------- 장면 바꾸기 ----------
  const showN = (title, text) => sheet.showNote({ no: "장면", title, text });
  sheet.setActions([
    { label: "불 때기", sub: "장작을 넣고 온기가 퍼지는 모습 보기", run: () => { if (S.mode !== "trad") setMode("trad"); addFuel(45); if (sheet.speed === 0) sheet.setSpeed(1); sheet.flyTo({ x: 0.6, y: 0.4, h: 3.6 }, 1100); showN("불 때기", "아궁이에 불을 넣으면 불길이 부넘기를 넘어 고래로 들어가요. 아궁이에 가까운 아랫목 구들장부터 붉게 데워지고, 윗목은 늦게 데워져요. 4× 버튼을 누르면 빨리 볼 수 있어요."); } },
    { label: "불 끄고 기다려 보기", sub: "돌이 열을 품는 축열", run: () => { if (S.mode !== "trad") setMode("trad"); S.fuel = 0; sheet.setSpeed(4); showN("불 끄고 기다려 보기", "불이 꺼져도 데워진 구들장과 진흙은 열을 품고 있다가 천천히 내놓아요. 바닥 색이 아주 느리게 옅어지는 것을 보세요. 그림 속 속도는 보기 쉽게 줄인 것이에요."); } },
    { label: "연기 길 보기", sub: "아궁이에서 굴뚝까지 화살표", run: () => { S.flowView = !S.flowView; sheet.flyTo({ x: 1.9, y: 0.9, h: 4.6 }, 1000); } },
    { label: "고래: 줄고래", sub: "나란히 곧게", run: () => setGorae("line") },
    { label: "고래: 부채고래", sub: "부챗살처럼 퍼지게", run: () => setGorae("fan") },
    { label: "고래: 허튼고래", sub: "굇돌을 흩어 놓아", run: () => setGorae("heuteun") },
    { label: "고래: 되돈고래", sub: "한 바퀴 돌아 나오게", run: () => setGorae("loop") },
    { label: "오늘날 아파트 바닥으로", sub: "보일러와 온수 배관", run: () => setMode(S.mode === "trad" ? "modern" : "trad") },
    { label: "낮 ↔ 밤", sub: "밤에는 등잔불이 켜져요", run: () => setHour(nightness() > 0.5 ? 11 : 20.5) },
    { label: "고양이 따라가기", sub: "가장 따뜻한 곳을 찾아가요", run: () => sheet.follow(cat, 2.2) },
  ]);
  function setGorae(k) { if (S.mode !== "trad") setMode("trad"); S.gorae = k; S.plan = true; showN(GORAE_NAME[k], GORAE_TEXT[k] + " 오른쪽 위 평면도에서 불길이 지나는 길을 보세요. 아래 단면은 고래 한 줄을 따라 자른 모습이라 크게 달라 보이지 않아요."); }
  function setMode(m) {
    S.mode = m; applyMode();
    if (m === "modern") { S.boiler = 1; showN("오늘날 아파트 바닥", "불길 대신 보일러로 데운 물이 바닥 속 관을 돌아요. 바닥을 데워 방 전체를 따뜻하게 하는 생각은 그대로예요. 층의 두께와 구성은 일반적인 예시이고 건물마다 달라요."); sheet.flyTo({ x: 0.6, y: 0.9, h: 5.6 }, 900); }
    else { showN("초가 온돌방", "아궁이 하나로 밥을 짓고 방을 데우는 옛 온돌방이에요."); sheet.flyTo({ x: 0.9, y: 1.55, h: 6.4 }, 900); }
  }

  // ---------- 둘러보기 ----------
  sheet.setTour([
    { title: "불 하나로 밥도 짓고 방도 데우고", text: "한겨울 초가집 한 칸을 부엌부터 굴뚝까지 잘라 봤어요. 왼쪽 부엌 아궁이에서 땐 불길이 방바닥 밑을 지나 오른쪽 굴뚝으로 빠져나가요.", view: { x: 0.9, y: 1.55, h: 6.4 }, enter: () => { setMode("trad"); setHour(17.5); sheet.setSpeed(1); } },
    { title: "아궁이와 부뚜막", text: "부엌 바닥은 방보다 낮게 파여 있어요. 아궁이 위 부뚜막에 가마솥을 걸어 밥을 지으면, 그 불길이 그대로 방 밑으로 들어가요.", view: { x: -1.0, y: 0.1, h: 2.6 }, tag: "어머니를 눌러 따라가 보세요" },
    { title: "부넘기: 불길을 위로", text: "고래 어귀의 세모꼴 흙 턱이에요. 불길을 위로 치솟게 해 구들장을 달구고, 재와 불티는 떨어뜨려 고래가 막히지 않게 해요.", view: { x: 0.25, y: 0.2, h: 1.3 } },
    { title: "고래와 구들장", text: "고래는 불길이 지나는 길, 구들장은 그 위를 덮은 넓은 돌이에요. 고래 바닥은 굴뚝 쪽으로 갈수록 조금씩 높아져 불이 잘 들어요.", view: { x: 1.9, y: 0.35, h: 1.6 } },
    { title: "개자리와 굴뚝", text: "고래 끝의 깊은 골, 개자리에서 그을음이 떨어지고 연기는 연도를 지나 굴뚝으로 나가요.", view: { x: 4.3, y: 0.6, h: 3.0 } },
    { title: "아랫목과 윗목", text: "아궁이 가까운 아랫목은 뜨끈하고 굴뚝 쪽 윗목은 서늘해요. 고양이와 아이가 어디로 가는지 보세요.", view: { x: 1.8, y: 1.3, h: 2.8 } },
    { title: "불이 꺼진 뒤에도", text: "데워진 돌과 흙은 열을 오래 품어요. 저녁에 불을 때면 밤새 따뜻한 까닭이에요.", view: { x: 1.8, y: 0.8, h: 3.2 }, enter: () => { S.fuel = 0; sheet.setSpeed(4); } },
    { title: "오늘날의 온돌", text: "아파트에서는 보일러로 데운 물이 바닥 속 관을 돌아요. 바닥에 앉고 신발을 벗는 생활 방식도 이어지고 있어요. 2018년 온돌문화는 국가무형유산으로 지정됐어요.", view: { x: 0.6, y: 0.9, h: 5.6 }, enter: () => { sheet.setSpeed(1); setMode("modern"); } },
  ]);

  // ---------- 시작 ----------
  Promise.race([
    Promise.all(["21px 'Nanum Pen Script'", "700 13px 'Gowun Batang'", "800 16px 'Nanum Myeongjo'"].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 2500)),
  ]).then(() => sheet.start());
  window.__ondol = { S, T, sheet, setHour, setMode };
})();
