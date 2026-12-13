// 수원 화성 축성과 거중기: 성벽 단면 위에서 돌아가는 공사장
// 좌표: 미터. x<0 성 밖, x>0 성 안. y=0 지면.
(function () {
  const { createSheet, drawPerson, scriptedPerson, rng, noise1, wobble, toPath, rect, inkPoly, inkLine, INK } = Sog;

  // ---------- 치수 ----------
  const NC = 11, CH = 0.46, WH = NC * CH;          // 성벽 높이 약 5m (기록: 지형 따라 4~6m)
  const PARA = 1.2;                                // 여장 높이 (약 1.2m로 소개)
  const SD = 0.78;                                 // 면석 깊이 (그림용)
  const CORE = 1.05;                               // 적심(뒷채움 돌) 폭 (그림용)
  const ox = (y) => -2.6 + 0.7 * (y / WH) + 0.17 * Math.sin((Math.PI * y) / WH); // 배가 안으로 들어간 규형 면
  const yC = (k) => k * CH;
  const TOP_IN = 2.3, RAMP_END = 8.6;              // 안쪽 흙 다짐(내탁)
  const FT = { x0: -3.7, x1: 2.5, d: 1.4 };       // 기초 구덩이: 너비 20척(약 6.2m), 깊이 4척5촌(약 1.4m)

  // 거중기
  const XC = -5.3;              // 들어 올리는 중심
  const BEAM = WH + 2.1;        // 위 가로대 높이
  const POST = [XC - 1.35, XC + 1.35];
  const WIN = { x: XC - 2.45, y: 0.62, r: 0.17, arm: 0.85 }; // 녹로(물레) 드럼

  const root = document.getElementById("sheet");
  const sheet = createSheet(root, {
    world: { x0: -32, x1: 26, y0: -3.2, y1: 17 },
    home: { x: -4.6, y: 4.7, h: 12.5 },
    minH: 1.2,
    title: "화성 쌓기와 거중기",
    subject: "수원 화성 · 세계유산",
    drawing: "성벽 단면도 · 1794~1796 공사장",
    backHref: "index.html",
  });
  const { api } = sheet;
  const ctx = api.ctx;

  // ---------- 상태 ----------
  const S = {
    era: "build",    // build | done | today
    courses: 6,
    n: 8,            // 줄 가닥 수 (위 4 + 아래 4 = 8)
    hourBase: 9.5,
    showMech: false,
    lukro: false,
  };
  const STONE_KG = 600; // 그림용 가정
  const hour = () => (((S.hourBase + sheet.time / 8) % 24) + 24) % 24;
  const setHour = (h) => { S.hourBase = h - sheet.time / 8; };
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const sunAlt = () => Math.sin(((hour() - 6) / 12) * Math.PI) * 60;
  const nightness = () => 1 - smooth(-6, 6, sunAlt());
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = (h) => h[0] === "#" ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : h.match(/[\d.]+/g).slice(0, 3).map(Number);
  const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], t))).join(",")})`; };

  // ---------- 미리 만든 형태 ----------
  const R0 = rng(17);
  const courses = [];
  for (let k = 0; k < NC; k++) {
    const yb = yC(k), yt = yC(k + 1);
    const tail = SD + (R0() - 0.4) * 0.18;
    const face = inkPoly([[ox(yb), yb + 0.008], [ox(yt), yt - 0.008], [ox(yt) + tail, yt - 0.008], [ox(yb) + tail + 0.04, yb + 0.008]], { amp: 0.006, step: 0.08, seed: 40 + k });
    // 적심석 (뒷채움 돌)
    const rubble = [];
    let x = ox(yb) + tail + 0.06;
    while (x < ox(yb) + SD + CORE) {
      const w = 0.22 + R0() * 0.26, h = CH * (0.4 + R0() * 0.45), y = yb + 0.03 + R0() * (CH - h - 0.05);
      const pts = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return [x + w / 2 + Math.cos(a) * w * (0.42 + R0() * 0.12), y + h / 2 + Math.sin(a) * h * (0.42 + R0() * 0.12)]; });
      rubble.push(toPath(pts, true));
      x += w * 0.9;
    }
    courses.push({ k, yb, yt, face, rubble, tone: R0() });
  }
  // 여장 (총안 자리를 자른 단면)
  const paraX0 = ox(WH) - 0.02, paraX1 = ox(WH) + 0.72;
  const parapet = inkPoly([[paraX0, WH], [paraX0, WH + PARA], [paraX1, WH + PARA], [paraX1, WH]], { amp: 0.006, step: 0.08, seed: 81 });
  const capPara = inkPoly([[paraX0 - 0.08, WH + PARA], [paraX1 + 0.06, WH + PARA], [paraX1 + 0.02, WH + PARA + 0.12], [paraX0 - 0.04, WH + PARA + 0.12]], { amp: 0.004, step: 0.06, seed: 82 });
  const gunHole = toPath([[paraX1, WH + 0.62], [paraX1, WH + 0.38], [paraX0, WH + 0.05], [paraX0, WH + 0.25]], true); // 아래를 겨누는 근총안 (그림용)
  // 기초 구덩이 지층
  const ftLayers = [];
  { let y = -FT.d, i = 0; while (y < -0.02) { const th = i % 2 === 0 ? 0.17 : 0.09; ftLayers.push({ y0: y, y1: Math.min(-0.0, y + th), sand: i % 2 === 0 }); y += th; i++; } }
  const ftOutline = inkPoly([[FT.x0, 0], [FT.x1, 0], [FT.x1 - 0.1, -FT.d], [FT.x0 + 0.1, -FT.d]], { amp: 0.02, step: 0.2, seed: 7 });
  const ftDots = Array.from({ length: 700 }, () => [FT.x0 + 0.1 + R0() * (FT.x1 - FT.x0 - 0.2), -R0() * FT.d]);
  const soilDots = Array.from({ length: 1400 }, () => [-32 + R0() * 58, -R0() * 3.2]);

  // 배경: 팔달산과 먼 성벽
  const hill = (() => {
    const pts = [[-6, 0]];
    for (let x = -6; x <= 30; x += 0.5) { const t = (x - 12) / 14; pts.push([x, Math.max(0, (1 - t * t)) * 9.5 + noise1(x * 0.4, 3) * 0.35]); }
    pts.push([30, 0]);
    return pts;
  })();
  const hillPath = toPath(wobble(hill, { closed: true, amp: 0.04, step: 0.5, seed: 4 }), true);
  const farWall = (() => {
    const pts = [];
    for (let x = -2; x <= 26; x += 0.4) { const t = (x - 12) / 14; pts.push([x, Math.max(0, (1 - t * t)) * 9.5 * 0.93 + 0.2]); }
    return pts;
  })();
  const ridges = [
    { col: "#b7bfbd", a: 0.55, amp: 6, f: 0.05, seed: 1, lift: 2.5 },
    { col: "#a8b1ad", a: 0.5, amp: 4, f: 0.08, seed: 6, lift: 1 },
  ].map((r) => {
    const pts = [[-34, -0.2]];
    for (let x = -34; x <= 28; x += 0.6) pts.push([x, r.lift + Math.max(0, noise1(x * r.f, r.seed) * 0.6 + noise1(x * r.f * 2.3, r.seed + 4) * 0.3 + 0.5) * r.amp]);
    pts.push([28, -0.2]);
    return { ...r, path: toPath(pts, true), ridge: toPath(wobble(pts.slice(1, -1), { amp: 0.05, step: 0.6, seed: r.seed })) };
  });
  function pine(x, h, seed) {
    const r = rng(seed), lean = (r() - 0.5) * 1.2;
    const trunk = inkLine([[x, 0], [x + lean * 0.2, h * 0.35], [x + lean * 0.55, h * 0.7], [x + lean * 0.7, h * 0.92]], { amp: 0.06, step: 0.4, seed });
    const clusters = Array.from({ length: 5 + Math.floor(r() * 3) }, (_, i) => {
      const t = 0.55 + r() * 0.45, cx = x + lean * 0.7 * t + (r() - 0.5) * h * 0.55, cy = h * t + (r() - 0.3) * h * 0.08;
      const w = h * (0.16 + r() * 0.12), hh = w * 0.38, pts = [];
      for (let j = 0; j <= 18; j++) { const a = Math.PI * (j / 18); pts.push([cx - Math.cos(a) * w, cy + Math.sin(a) * hh * (1 + 0.25 * Math.sin(j * 1.7 + i))]); }
      pts.push([cx + w * 0.8, cy - hh * 0.25], [cx - w * 0.8, cy - hh * 0.25]);
      return toPath(wobble(pts, { closed: true, amp: 0.04, step: 0.15, seed: seed + i }), true);
    });
    return { trunk, clusters, x, h };
  }
  const trees = [pine(-27, 6.2, 3), pine(-19.5, 5.2, 9), pine(17.5, 5.8, 5), pine(23.5, 6.6, 11)];
  const tufts = (() => { const r = rng(91); return Array.from({ length: 200 }, () => [-32 + r() * 58, r()]).filter(([x]) => x < FT.x0 - 0.3 || x > RAMP_END + 0.3); })();
  const yardStones = Array.from({ length: 6 }, (_, i) => { const x = -17.5 + (i % 3) * 1.15, y = Math.floor(i / 3) * 0.5; return inkPoly(rect(x, y, 1.0, 0.48), { amp: 0.01, step: 0.12, seed: 500 + i }); });
  const chips = Array.from({ length: 50 }, () => [-14.2 + R0() * 1.6, R0() * 0.06]);

  // ---------- 사람 ----------
  const OF = {
    official: { robe: "#d9cfbd", pants: "#cfc4ae", hat: "gat", long: true, trim: "#7a5a3a" },
    clerk: { robe: "#c7d0d4", pants: "#e8e1d3", hat: "gat", long: true },
    worker: { robe: "#e6dcc6", pants: "#d8cdb5", hat: "band" },
    worker2: { robe: "#c9a978", pants: "#e8e1d3", hat: "band", band: "#e9e3d6" },
    mason: { robe: "#b9b2a2", pants: "#d8cdb5", hat: "band" },
    carpenter: { robe: "#d6b98a", pants: "#e8e1d3", hat: "topknot" },
    tourist: { robe: "#c55a45", pants: "#384a63", hat: "cap", capCol: "#2f3d52", shoe: "#ddd" },
    tourist2: { robe: "#f0e6c9", pants: "#6c7d62", hat: "bun", shoe: "#c9a" },
    kid: { robe: "#e7a83a", pants: "#4b6fa8", hat: "topknot" },
  };
  const manual = (o) => ({ visible: true, pose: "stand", phase: 0, facing: 1, h: 1.62, step() {}, ...o });
  // 기계에 묶인 일꾼
  const crank1 = manual({ name: "녹로를 돌리는 일꾼", role: "따라가기", outfit: OF.worker, x: WIN.x - 0.75, y: 0, facing: 1, status: "녹로(물레)의 손잡이를 돌려 줄을 감아요." });
  const crank2 = manual({ name: "녹로를 돌리는 일꾼", role: "따라가기", outfit: OF.worker2, x: WIN.x + 0.7, y: 0, facing: -1, status: "맞은편에서 함께 손잡이를 돌려요." });
  const puller = manual({ name: "유형거를 끄는 일꾼", role: "따라가기", outfit: OF.worker2, x: -20, y: 0, facing: 1, status: "돌을 실은 유형거를 끌고 와요." });
  const pusher = manual({ name: "유형거를 미는 일꾼", role: "따라가기", outfit: OF.worker, x: -22, y: 0, facing: 1, status: "뒤에서 유형거를 밀어요." });
  const lev1 = manual({ name: "비계 위 일꾼", role: "따라가기", outfit: OF.carpenter, x: XC - 0.9, y: 2, facing: 1, status: "발판 위에서 돌이 올라오기를 기다려요." });
  const lev2 = manual({ name: "비계 위 일꾼", role: "따라가기", outfit: OF.worker, x: -3.0, y: 2, facing: -1, h: 1.58, status: "돌이 놓일 자리를 고르게 다듬어요." });
  const tamp1 = manual({ name: "흙을 다지는 일꾼", role: "따라가기", outfit: OF.worker2, x: 0.8, y: 2, facing: 1, status: "공이로 흙을 한 켜씩 두드려 다져요." });
  const tamp2 = manual({ name: "흙을 다지는 일꾼", role: "따라가기", outfit: OF.worker, x: 1.8, y: 2, facing: -1, h: 1.58, status: "흙을 얇게 펴고 다지기를 되풀이해요." });
  const masons = [-14.6, -13.2].map((x, i) => manual({ name: "석수 (돌 다듬는 장인)", role: "따라가기", outfit: OF.mason, x, y: 0, facing: i ? -1 : 1, pose: "work", status: "정과 망치로 성돌의 면을 다듬어요. 의궤에는 장인들의 이름도 남아 있어요." }));
  const boss = scriptedPerson({ name: "감독관", role: "따라가기", at: [-9.4, 0], outfit: OF.official, h: 1.64,
    steps: [{ face: 1 }, { wait: 10, pose: "point", say: "공사가 제대로 되는지 살피고 기록을 맞춰 봐요." }, { to: [-7.8, 0], speed: 0.5, say: "거중기 쪽으로 다가가요." }, { wait: 8, pose: "lookup", say: "돌이 올라가는 모습을 올려다봐요." }, { to: [-9.4, 0], speed: 0.5 }] });
  const carrier = scriptedPerson({ name: "흙을 지고 나르는 일꾼", role: "따라가기", at: [14, 0], outfit: OF.worker2, h: 1.6,
    steps: [
      { to: [9.0, 0], pose: "carry", speed: 0.9, say: "지게에 흙을 지고 성벽 안쪽으로 가요." },
      { to: [TOP_IN + 0.6, 4.0], pose: "carry", speed: 0.55, say: "다져 놓은 비탈을 올라가요." },
      { wait: 2, pose: "bow", say: "흙을 부려 놓아요." },
      { to: [9.0, 0], speed: 0.9, say: "다시 흙을 가지러 내려가요." },
      { to: [14, 0], speed: 0.9 },
      { wait: 3 },
    ] });
  const payer = manual({ name: "품삯을 나눠 주는 관리", role: "따라가기", outfit: OF.clerk, x: 15.6, y: 0, facing: -1, pose: "sit", status: "일한 날과 양을 장부에서 확인하고 품삯을 내줘요." });
  const payee = scriptedPerson({ name: "품삯을 받는 일꾼", role: "따라가기", at: [12.4, 0], outfit: OF.worker, h: 1.6,
    steps: [{ to: [14.6, 0], speed: 0.6, say: "하루 일을 마치고 품삯을 받으러 가요." }, { face: 1 }, { wait: 5, pose: "bow", say: "엽전을 받아요. 화성 공사는 일한 만큼 품삯을 줬다고 기록돼요." }, { to: [11.0, 0], speed: 0.6, say: "집으로 돌아가요." }, { wait: 6 }] });
  const builders = [crank1, crank2, puller, pusher, lev1, lev2, tamp1, tamp2, ...masons, boss, carrier, payer, payee];
  // 오늘날
  const walkers = [
    scriptedPerson({ name: "성곽길을 걷는 여행객", role: "따라가기", at: [-0.6, WH], outfit: OF.tourist, h: 1.7, steps: [{ face: -1 }, { wait: 8, pose: "point", say: "여장 너머로 성 밖을 내다봐요." }, { to: [1.8, WH], speed: 0.5, say: "성곽길을 따라 걸어요. 한 바퀴는 약 5.7km예요." }, { wait: 4 }, { to: [-0.6, WH], speed: 0.5 }] }),
    scriptedPerson({ name: "여행객", role: "따라가기", at: [0.5, WH], outfit: OF.tourist2, h: 1.6, steps: [{ face: -1 }, { wait: 12, pose: "lookup", say: "총안이 아래를 향해 뚫린 걸 신기해해요." }, { wait: 6, pose: "stand" }] }),
    scriptedPerson({ name: "체험 학습 온 학생", role: "따라가기", at: [-12, 0], outfit: OF.kid, h: 1.35, steps: [{ to: [-6.5, 0], speed: 1.1, say: "성벽 아래에서 돌 크기를 손으로 재 봐요." }, { wait: 6, pose: "lookup" }, { to: [-12, 0], speed: 1.1 }, { wait: 4 }] }),
  ];
  [...builders, ...walkers].forEach((p) => sheet.addPerson(p));
  function applyEra() {
    builders.forEach((p) => (p.visible = S.era === "build"));
    walkers.forEach((p) => (p.visible = S.era === "today"));
  }
  applyEra();

  // ---------- 거중기 작동 상태 ----------
  const M = { phase: "cart", t: 0, cartX: -24, stoneX: -24, stoneY: 0.9, lowY: 1.5, drum: 0, wound: 0, lifted: 0 };
  const CART_DECK = 0.9;
  const V_ROPE = 2.4; // 녹로가 감는 줄 속도 (그림용)
  const topY = () => yC(S.courses);
  const targetX = () => ox(topY()) + 0.39;
  function resetCycle() { M.phase = "cart"; M.t = 0; M.cartX = -24; M.stoneX = -24; M.stoneY = CART_DECK; M.lifted = 0; }
  function stepMachine(dt) {
    if (S.era !== "build") return;
    if (nightness() > 0.5) return; // 밤에는 쉬어요
    M.t += dt;
    const lowRest = CART_DECK + 0.5 + 0.3;
    if (M.phase === "cart") {
      M.cartX = Math.min(XC, M.cartX + 1.5 * dt);
      M.stoneX = M.cartX; M.stoneY = CART_DECK;
      M.lowY = Math.max(lowRest, M.lowY - 1.2 * dt);
      M.wound = Math.max(0, M.wound - 2.5 * dt);
      if (M.cartX >= XC && M.lowY <= lowRest + 0.001) { M.phase = "hook"; M.t = 0; }
    } else if (M.phase === "hook") {
      if (M.t > 2.2) { M.phase = "lift"; M.t = 0; M.liftFrom = M.stoneY; }
    } else if (M.phase === "lift") {
      const v = V_ROPE / S.n;
      M.stoneY += v * dt; M.lowY = M.stoneY + 0.8;
      M.drum += (V_ROPE / WIN.r) * dt; M.wound += V_ROPE * dt;
      M.lifted = M.stoneY - M.liftFrom;
      if (M.stoneY >= topY() + 0.12) { M.stoneY = topY() + 0.12; M.phase = "set"; M.t = 0; }
    } else if (M.phase === "set") {
      if (M.t > 1.6) { M.phase = "slide"; M.t = 0; }
    } else if (M.phase === "slide") {
      M.cartX -= 1.5 * dt; // 빈 수레는 돌아가요
      M.stoneX = Math.min(targetX(), M.stoneX + 0.32 * dt);
      M.lowY = Math.min(BEAM - 1.0, M.lowY + 0.4 * dt);
      if (M.stoneX >= targetX()) { M.phase = "place"; M.t = 0; }
    } else if (M.phase === "place") {
      M.stoneY = Math.max(topY(), M.stoneY - 0.2 * dt);
      if (M.t > 1.2) {
        S.courses = S.courses >= NC - 1 ? 4 : S.courses + 1;
        if (S.courses === 4) sheet.showNote({ no: "공사", title: "다음 구간으로", text: "이 구간 성벽을 다 쌓으면 거중기를 옮겨 다음 구간을 쌓았어요. 그림에서는 같은 자리를 다시 보여 줘요." });
        resetCycle();
      }
    }
  }
  function placeWorkers(dt) {
    const ph = sheet.time;
    const lifting = M.phase === "lift";
    for (const p of [crank1, crank2]) { p.pose = lifting ? "work" : "stand"; if (lifting) p.phase += dt * 1.2; }
    crank1.status = lifting ? `녹로를 돌려 줄을 감는 중이에요. 지금까지 ${M.wound.toFixed(1)}m 감았어요.` : "다음 돌이 올 때까지 손잡이를 잡고 기다려요.";
    // 수레꾼
    const cartMoving = M.phase === "cart" ? M.cartX < XC : M.phase === "slide" || M.phase === "place";
    const fwd = M.phase === "cart" ? 1 : -1;
    puller.x = M.cartX + 2.35; pusher.x = M.cartX - 1.45;
    puller.facing = fwd; pusher.facing = fwd;
    puller.pose = cartMoving ? (fwd > 0 ? "pull" : "walk") : "stand"; pusher.pose = cartMoving ? (fwd > 0 ? "push" : "walk") : "stand";
    if (fwd < 0) { puller.pose = "walk"; pusher.pose = "walk"; puller.facing = -1; pusher.facing = -1; }
    puller.phase += dt * 0.9; pusher.phase += dt * 0.9;
    puller.visible = pusher.visible = S.era === "build" && M.cartX > -31;
    // 비계 위 일꾼
    const ty = topY();
    lev1.y = ty; lev2.y = ty;
    if (M.phase === "slide" || M.phase === "place") {
      lev1.x = M.stoneX - 0.85; lev1.pose = "push"; lev1.facing = 1; lev1.phase += dt; lev1.status = "지렛대와 굴림대로 돌을 성벽 위로 밀어 넣어요.";
    } else { lev1.x = XC - 1.0; lev1.pose = M.phase === "lift" ? "lookup" : "stand"; lev1.facing = 1; lev1.status = "발판 위에서 올라오는 돌을 지켜봐요."; }
    lev2.x = Math.max(ox(ty) + 0.25, -2.6) + 0.95; lev2.pose = "work"; lev2.phase += dt * 0.7; lev2.facing = -1;
    // 흙 다지기
    const fy = fillTop();
    tamp1.y = fy; tamp2.y = fy; tamp1.pose = tamp2.pose = "work"; tamp1.phase += dt * 1.3; tamp2.phase += dt * 1.1;
    tamp1.x = ox(fy) + SD + CORE + 0.4; tamp2.x = Math.min(TOP_IN + 0.3, tamp1.x + 1.3);
    for (const m of masons) m.phase += dt * 1.6;
    if (nightness() > 0.5) { // 밤에는 쉬어요
      for (const p of [crank1, crank2, tamp1, tamp2, lev2, ...masons]) p.pose = "sit";
      crank1.status = "밤이라 일을 멈추고 쉬어요.";
    }
  }
  const fillTop = () => (S.era === "build" ? Math.max(0, topY() - 0.15) : WH);

  // ---------- 그리기 ----------
  const COL = { stone: "#cdbf9f", stoneDk: "#a99a7c", cut: "#d8c8a6", earth: "#b99f78", earthDk: "#9c815c", wood: "#8b6a45", woodDk: "#6b5238", rope: "#b0915a" };

  // 1) 배경
  sheet.layer((a) => {
    for (const r of ridges) { a.wash(r.path, r.col, r.a, 0); a.bloom(r.path, 0.35); a.ink(r.ridge, 0.7, "#5d6763", 0.45); }
    // 팔달산과 먼 성벽
    a.wash(hillPath, "#a9b48c", 0.85, 0); a.bloom(hillPath, 0.5); a.ink(hillPath, 0.8, INK, 0.55);
    const fw = farWall.map(([x, y]) => [x, y]);
    const wallBand = toPath([...fw, ...fw.slice().reverse().map(([x, y]) => [x, y - 0.35])], true);
    a.wash(wallBand, "#d9ccb0", 0.95, 0); a.ink(toPath(fw), 0.7, INK, 0.6);
    const notches = new Path2D(); for (let i = 0; i < fw.length; i += 2) { const [x, y] = fw[i]; notches.rect(x - 0.07, y, 0.14, 0.12); }
    ctx.fillStyle = "rgba(42,35,28,.5)"; ctx.fill(notches);
    // 서장대 (팔달산 꼭대기 지휘소)
    const [sx, sy] = [12, 9.5 * 0.93 + 0.2];
    const pav = new Path2D(); pav.moveTo(sx - 1.1, sy + 0.9); pav.quadraticCurveTo(sx, sy + 0.75, sx + 1.1, sy + 0.9); pav.lineTo(sx + 0.6, sy + 1.35); pav.lineTo(sx - 0.6, sy + 1.35); pav.closePath();
    a.wash(pav, "#5c605f", 0.9, 0); a.ink(pav, 0.7, INK, 0.7);
    const posts = new Path2D(); posts.moveTo(sx - 0.6, sy); posts.lineTo(sx - 0.6, sy + 0.85); posts.moveTo(sx + 0.6, sy); posts.lineTo(sx + 0.6, sy + 0.85);
    a.ink(posts, 1.1, "#7a3a2a", 0.9);
    a.text("팔달산과 서장대", sx, sy + 2.0, { wsize: 0.42, font: "Nanum Pen Script", weight: 400, col: "#4b4235", min: 12, max: 24 });
    // 나무
    for (const t of trees) {
      a.ink(t.trunk, 3.2, "#5a4632", 0.95); a.ink(t.trunk, 1.0, INK, 0.9);
      for (const c of t.clusters) { a.wash(c, "#4f6a4a", 0.88, 0.3); a.bloom(c, 0.4); a.ink(c, 0.7, INK, 0.7); }
    }
    // 풀
    ctx.save(); ctx.strokeStyle = "#8fa86a"; ctx.lineWidth = a.lw(1.1);
    ctx.beginPath(); for (const [x, r] of tufts) { const h = 0.12 + r * 0.22; ctx.moveTo(x - 0.08, 0); ctx.lineTo(x - 0.12, h * 0.8); ctx.moveTo(x, 0); ctx.lineTo(x + 0.02, h); ctx.moveTo(x + 0.08, 0); ctx.lineTo(x + 0.14, h * 0.7); } ctx.stroke(); ctx.restore();
    // 땅 속
    const g = toPath([[-34, 0], [28, 0], [28, -3.4], [-34, -3.4]], true);
    const sg = ctx.createLinearGradient(0, 0, 0, -3.2); sg.addColorStop(0, "#c6ad84"); sg.addColorStop(1, "#a58a63");
    a.wash(g, sg, 1, 0); a.bloom(g, 0.45); a.dots(soilDots, 0.9, "#6e5a3f", 0.35);
    // 기초 구덩이: 모래·자갈과 흙을 번갈아 다짐
    for (const L of ftLayers) {
      const p = toPath([[FT.x0 + 0.1, L.y0], [FT.x1 - 0.1, L.y0], [FT.x1 - 0.1 + (L.y1 + FT.d) * 0.07, L.y1], [FT.x0 + 0.1 - (L.y1 + FT.d) * 0.07, L.y1]], true);
      a.wash(p, L.sand ? "#d9cba6" : "#a8875e", 1, 0);
    }
    a.dots(ftDots.filter(([, y]) => ftLayers.some((L) => L.sand && y > L.y0 && y < L.y1)), 1.1, "#6e5a3f", 0.55);
    a.ink(ftOutline, 1, INK, 0.8);
    // 석수 작업장
    if (S.era === "build") {
      for (const p of yardStones) { a.wash(p, COL.stone, 1, 0); a.bloom(p, 0.4); a.ink(p, 0.8); }
      const block = inkPoly(rect(-14.4, 0, 1.25, 0.6), { amp: 0.008, step: 0.12, seed: 77 });
      a.wash(block, COL.stone, 1, 0); a.ink(block, 0.9);
      a.dots(chips.map(([x, y]) => [x, y + 0.6 + Math.abs(Math.sin(sheet.time * 6 + x * 9)) * 0.12]), 1.0, "#8a7d66", 0.6);
      drawOffice(a);
    }
    // 지면 선
    a.ink(toPath(wobble([[-34, 0], [28, 0]], { amp: 0.02, step: 0.5, seed: 90 })), 1.3, INK, 0.9);
    a.text("← 성 밖", -9, -0.45, { wsize: 0.36, font: "Nanum Pen Script", weight: 400, col: "#7a3424", min: 12, max: 26 });
    a.text("성 안 →", 7, -0.45, { wsize: 0.36, font: "Nanum Pen Script", weight: 400, col: "#7a3424", min: 12, max: 26 });
  });

  function drawOffice(a) {
    // 품삯 주는 자리: 천막, 탁자, 엽전 꾸러미
    const tent = new Path2D(); tent.moveTo(14.0, 2.3); tent.lineTo(17.2, 2.3); tent.lineTo(17.6, 1.9); tent.lineTo(13.6, 1.9); tent.closePath();
    a.wash(tent, "#e9dfc9", 1, 0); a.ink(tent, 0.9);
    const poles = new Path2D(); poles.moveTo(13.8, 0); poles.lineTo(13.8, 1.95); poles.moveTo(17.4, 0); poles.lineTo(17.4, 1.95); a.ink(poles, 1.6, COL.woodDk);
    const table = inkPoly(rect(14.6, 0.32, 1.2, 0.1), { amp: 0.003, step: 0.06, seed: 301 }); a.wash(table, "#7b5a3c", 1, 0); a.ink(table, 0.7);
    const legs = new Path2D(); legs.moveTo(14.7, 0); legs.lineTo(14.7, 0.32); legs.moveTo(15.7, 0); legs.lineTo(15.7, 0.32); a.ink(legs, 1.2, COL.woodDk);
    ctx.fillStyle = "#b88a3a"; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(14.85 + i * 0.16, 0.47, 0.07, 0.05, 0, 0, 7); ctx.fill(); }
    const book = inkPoly(rect(15.3, 0.42, 0.3, 0.04), { amp: 0.002, step: 0.05, seed: 302 }); a.wash(book, "#f3ecdc", 1, 0); a.ink(book, 0.5);
    const flag = new Path2D(); flag.moveTo(17.4, 1.95); flag.lineTo(17.4, 3.4); a.ink(flag, 1, INK);
    const cloth = new Path2D(); const w = Math.sin(sheet.time * 2.5) * 0.06; cloth.moveTo(17.4, 3.4); cloth.lineTo(18.2, 3.3 + w); cloth.lineTo(18.15, 2.85 + w); cloth.lineTo(17.4, 2.9); cloth.closePath();
    a.wash(cloth, "#b5452f", 0.9, 0); a.ink(cloth, 0.7);
    a.text("품삯", 17.78, 3.12, { wsize: 0.22, col: "#fbeee2", min: 8, max: 20 });
  }

  // 2) 성벽 단면
  sheet.layer((a) => {
    const done = S.era !== "build";
    const nC = done ? NC : S.courses;
    const fy = fillTop();
    // 안쪽 흙 다짐 (내탁)
    const fillPts = [[ox(0) + SD + CORE - 0.05, 0]];
    for (let y = 0; y <= fy; y += 0.25) fillPts.push([ox(y) + SD + CORE - 0.05, y]);
    fillPts.push([ox(fy) + SD + CORE - 0.05, fy]);
    const rampX = done ? TOP_IN : Math.min(TOP_IN, ox(fy) + SD + CORE + 2.2);
    fillPts.push([rampX, fy], [rampX + (RAMP_END - TOP_IN) * (fy / WH), 0]);
    const fillPath = inkPoly(fillPts, { amp: 0.012, step: 0.2, seed: 21 });
    if (fy > 0.05) {
      a.wash(fillPath, COL.earth, 1, 0); a.bloom(fillPath, 0.55);
      ctx.save(); ctx.clip(fillPath);
      const lay = new Path2D(); for (let y = 0.22; y < fy; y += 0.22) { lay.moveTo(-3, y); lay.lineTo(RAMP_END + 1, y + 0.01); }
      a.ink(lay, 0.6, "#6e5a3f", 0.45);
      ctx.restore();
      a.ink(fillPath, 1, INK, 0.85);
      if (done) { // 위쪽 잔디
        const turf = new Path2D(); turf.moveTo(paraX1, WH); turf.lineTo(TOP_IN, WH); turf.lineTo(RAMP_END, 0);
        a.ink(turf, 3, S.era === "today" ? "#8fa86a" : "#a3ad78", 0.8);
      }
    }
    // 면석과 적심
    for (let k = 0; k < nC; k++) {
      const C = courses[k];
      for (const r of C.rubble) { a.wash(r, "#bfb293", 1, 0); a.ink(r, 0.6, INK, 0.7); }
      const col = mixc(COL.cut, S.era === "today" ? "#9f9a88" : "#c9b78f", 0.15 + C.tone * 0.3);
      a.wash(C.face, col, 1, 0); a.hatch(C.face, { gap: 6, alpha: 0.5 }); a.ink(C.face, 1.05, INK, 0.95);
    }
    // 바깥면 윤곽
    const facePts = []; for (let y = 0; y <= yC(nC) + 0.001; y += 0.1) facePts.push([ox(y), y]);
    if (facePts.length > 1) { a.ink(toPath(wobble(facePts, { amp: 0.008, step: 0.1, seed: 5 })), 1.6); }
    // 여장
    if (done) {
      a.wash(parapet, COL.cut, 1, 0); a.hatch(parapet, { gap: 6, alpha: 0.5 });
      ctx.fillStyle = "#3a3127"; ctx.fill(gunHole);
      a.ink(parapet, 1.1); a.wash(capPara, "#7f7a70", 1, 0); a.ink(capPara, 0.9);
    }
  });

  // 3) 거중기, 비계, 수레, 돌
  sheet.layer((a) => {
    if (S.era !== "build") return;
    const ty = topY();
    // 비계
    const sc = new Path2D();
    for (const x of [XC - 1.75, -3.25]) { sc.moveTo(x, 0); sc.lineTo(x + 0.02, ty + 1.6); }
    for (let y = 1.2; y < ty + 1.4; y += 1.2) { sc.moveTo(XC - 1.95, y); sc.lineTo(-3.1, y); }
    a.ink(sc, 2.2, "#8a6c48", 1); a.ink(sc, 0.6, INK, 0.6);
    const board = inkPoly(rect(XC - 1.8, ty - 0.09, ox(ty) - (XC - 1.8) + 0.05, 0.09), { amp: 0.004, step: 0.1, seed: 33 });
    a.wash(board, "#a9875a", 1, 0); a.ink(board, 0.8);
    // 거중기 틀
    const fr = new Path2D();
    for (const x of POST) { fr.moveTo(x, 0); fr.lineTo(x, BEAM + 0.2); }
    fr.moveTo(POST[0] - 0.3, BEAM); fr.lineTo(POST[1] + 0.3, BEAM);
    fr.moveTo(POST[0] - 0.25, BEAM + 0.22); fr.lineTo(POST[1] + 0.25, BEAM + 0.22);
    fr.moveTo(POST[0], BEAM - 1.1); fr.lineTo(POST[0] + 0.9, BEAM); fr.moveTo(POST[1], BEAM - 1.1); fr.lineTo(POST[1] - 0.9, BEAM);
    fr.moveTo(POST[0], 0.35); fr.lineTo(POST[1], 0.35);
    fr.moveTo(POST[0] - 0.9, 0); fr.lineTo(POST[0], 1.6); fr.moveTo(POST[1] + 0.9, 0); fr.lineTo(POST[1], 1.6);
    a.ink(fr, 4.6, COL.wood, 1); a.ink(fr, 0.8, INK, 0.85);
    drawWindlass(a);
    drawBlocks(a);
    // 유형거
    if (M.cartX > -31) drawCart(a, M.cartX, M.phase === "cart" || M.phase === "hook" || (M.phase === "lift" && false));
    // 돌
    const stone = inkPoly(rect(M.stoneX - 0.4, M.stoneY, 0.8, CH * 0.95), { amp: 0.005, step: 0.08, seed: 99 });
    a.wash(stone, COL.stone, 1, 0); a.bloom(stone, 0.4); a.ink(stone, 1.1);
    // 돌을 묶은 줄
    if (["hook", "lift", "set"].includes(M.phase)) {
      const sl = new Path2D(); sl.moveTo(M.stoneX - 0.35, M.stoneY + CH * 0.95); sl.lineTo(M.stoneX, M.lowY - 0.3); sl.lineTo(M.stoneX + 0.35, M.stoneY + CH * 0.95);
      a.ink(sl, 1.4, COL.rope, 1); a.ink(sl, 0.5, INK, 0.6);
    }
  });

  function drawWindlass(a) {
    const { x, y, r, arm } = WIN;
    const stand = new Path2D(); stand.moveTo(x - 0.45, 0); stand.lineTo(x, y); stand.lineTo(x + 0.45, 0); a.ink(stand, 3, COL.woodDk); a.ink(stand, 0.6, INK, 0.7);
    // 감긴 줄
    const wr = r + Math.min(0.09, M.wound * 0.0025);
    ctx.fillStyle = COL.rope; ctx.beginPath(); ctx.arc(x, y, wr, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.8); ctx.stroke();
    // 손잡이 (십자 막대)
    const sp = new Path2D(); for (let k = 0; k < 4; k++) { const t = M.drum + (k * Math.PI) / 2; sp.moveTo(x, y); sp.lineTo(x + Math.cos(t) * arm, y + Math.sin(t) * arm); }
    a.ink(sp, 2.6, COL.wood); a.ink(sp, 0.6, INK, 0.7);
    // 위 도르래까지 가는 줄
    const rope = new Path2D(); rope.moveTo(x, y + wr); rope.lineTo(POST[0] + 0.05, BEAM - 0.15); rope.lineTo(XC - 0.45, BEAM - 0.35);
    a.ink(rope, 1.3, COL.rope, 1); a.ink(rope, 0.4, INK, 0.5);
  }
  function blockWheels(n) { return n === 1 ? [1, 0] : n === 2 ? [1, 1] : n === 4 ? [2, 2] : [4, 4]; }
  function drawBlocks(a) {
    const [nu, nl] = blockWheels(S.n);
    const uy = BEAM - 0.45, ly = M.lowY;
    const bw = 0.24 * Math.max(nu, 1) + 0.1;
    // 줄 가닥
    const strands = new Path2D();
    const top = (i) => XC - bw / 2 + 0.05 + (i + 0.5) * ((bw - 0.1) / S.n);
    for (let i = 0; i < S.n; i++) { const xx = top(i); strands.moveTo(xx, uy - 0.12); strands.lineTo(xx, nl ? ly + 0.12 : ly + 0.05); }
    a.ink(strands, 1.2, COL.rope, 1); a.ink(strands, 0.35, INK, 0.5);
    // 위 도르래 뭉치
    const ub = inkPoly(rect(XC - bw / 2, uy - 0.16, bw, 0.32), { amp: 0.003, step: 0.05, seed: 61 });
    a.wash(ub, "#8b6a45", 1, 0); a.ink(ub, 0.9);
    const hang = new Path2D(); hang.moveTo(XC, uy + 0.16); hang.lineTo(XC, BEAM); a.ink(hang, 1.6, INK, 0.9);
    wheels(a, nu, XC, uy, bw);
    if (nl) {
      const lb = inkPoly(rect(XC - bw / 2, ly - 0.16, bw, 0.32), { amp: 0.003, step: 0.05, seed: 62 });
      a.wash(lb, "#8b6a45", 1, 0); a.ink(lb, 0.9); wheels(a, nl, XC, ly, bw);
    }
    const hook = new Path2D(); hook.moveTo(M.phase === "slide" || M.phase === "place" ? XC : M.stoneX, ly - 0.16); hook.lineTo(M.phase === "slide" || M.phase === "place" ? XC : M.stoneX, ly - 0.32); a.ink(hook, 1.6, "#3a3127");
  }
  function wheels(a, n, cx, cy, bw) {
    const sp = (bw - 0.1) / n;
    for (let i = 0; i < n; i++) {
      const x = cx - bw / 2 + 0.05 + sp * (i + 0.5);
      ctx.fillStyle = "#cdb58a"; ctx.beginPath(); ctx.arc(x, cy, Math.min(0.1, sp * 0.42), 0, 7); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.8); ctx.stroke();
      const t = M.drum * 0.3 + i; ctx.beginPath(); ctx.moveTo(x + Math.cos(t) * 0.08, cy + Math.sin(t) * 0.08); ctx.lineTo(x - Math.cos(t) * 0.08, cy - Math.sin(t) * 0.08); ctx.stroke();
    }
  }
  function drawCart(a, x) {
    // 유형거: 두 바퀴, 짐받이, 긴 끌채 (모양은 의궤 그림을 참고한 그림용)
    const rw = 0.55, spin = -x / rw;
    const bed = inkPoly([[x - 1.05, CART_DECK - 0.12], [x + 0.95, CART_DECK - 0.12], [x + 0.95, CART_DECK], [x - 1.05, CART_DECK]], { amp: 0.004, step: 0.08, seed: 71 });
    const shafts = new Path2D(); shafts.moveTo(x + 0.9, CART_DECK - 0.06); shafts.lineTo(x + 2.25, 1.0); shafts.moveTo(x - 1.0, CART_DECK - 0.06); shafts.lineTo(x - 1.45, 0.95);
    a.ink(shafts, 2.4, COL.wood); a.ink(shafts, 0.6, INK, 0.7);
    a.wash(bed, "#9a7a52", 1, 0); a.ink(bed, 0.9);
    ctx.strokeStyle = INK; ctx.lineWidth = a.lw(1.3); ctx.beginPath(); ctx.arc(x - 0.05, rw, rw, 0, 7); ctx.stroke();
    ctx.lineWidth = a.lw(0.8); ctx.beginPath();
    for (let k = 0; k < 4; k++) { const t = spin + (k * Math.PI) / 4; ctx.moveTo(x - 0.05 + Math.cos(t) * rw, rw + Math.sin(t) * rw); ctx.lineTo(x - 0.05 - Math.cos(t) * rw, rw - Math.sin(t) * rw); }
    ctx.stroke();
    ctx.fillStyle = "#6b5238"; ctx.beginPath(); ctx.arc(x - 0.05, rw, 0.07, 0, 7); ctx.fill();
  }

  // 4) 사람
  sheet.layer((a) => {
    const n = nightness();
    for (const p of sheet.people) {
      if (!p.visible) continue;
      p.lantern = n > 0.5 && (p === boss || p === payer);
      drawPerson(a, p);
      if (p === carrier && (p.pose === "carry" || p.pose === "walk")) drawJige(a, p, p.pose === "carry");
      if ((p === tamp1 || p === tamp2) && p.pose === "work") drawRammer(a, p);
      if (masons.includes(p)) drawChisel(a, p);
    }
  });
  function drawJige(a, p, loaded) {
    const f = p.facing, x = p.x - f * 0.2, y = p.y;
    const j = new Path2D(); j.moveTo(x - f * 0.05, y + 0.3); j.lineTo(x - f * 0.12, y + 1.55); j.moveTo(x - f * 0.22, y + 0.3); j.lineTo(x - f * 0.3, y + 1.45);
    a.ink(j, 2, COL.woodDk);
    if (!loaded) return;
    const load = new Path2D(); load.ellipse(x - f * 0.28, y + 1.15, 0.26, 0.22, 0, 0, 7);
    a.wash(load, COL.earthDk, 1, 0); a.ink(load, 0.7);
  }
  function drawRammer(a, p) {
    const up = Math.max(0, Math.sin(p.phase * Math.PI * 2)) * 0.35;
    const x = p.x + p.facing * 0.35;
    const pole = new Path2D(); pole.moveTo(x, p.y + up + 0.08); pole.lineTo(x, p.y + up + 1.35);
    a.ink(pole, 2.2, COL.woodDk);
    const head = inkPoly(rect(x - 0.1, p.y + up, 0.2, 0.16), { amp: 0.002, step: 0.05, seed: 5 });
    a.wash(head, "#7b5a3c", 1, 0); a.ink(head, 0.6);
  }
  function drawChisel(a, p) {
    const hit = Math.max(0, Math.sin(p.phase * Math.PI * 2));
    const x = p.x + p.facing * 0.42, y = p.y + 0.72 + hit * 0.25;
    const ham = new Path2D(); ham.moveTo(p.x + p.facing * 0.2, p.y + 0.95); ham.lineTo(x, y);
    a.ink(ham, 1.4, COL.woodDk);
    ctx.fillStyle = "#4b4a46"; ctx.fillRect(x - 0.06, y - 0.03, 0.12, 0.08);
  }

  // 5) 밤 색조, 하늘
  sheet.layer((a) => {
    const n = nightness(); if (n <= 0.01) return;
    ctx.save(); ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = `rgba(24,32,62,${0.66 * n})`; ctx.fillRect(0, 0, a.W, a.H); ctx.restore();
  }, { screen: true });
  const SR = rng(7);
  const stars = Array.from({ length: 160 }, () => [-34 + SR() * 62, 4 + SR() * 14, SR()]);
  const clouds = Array.from({ length: 5 }, (_, i) => { const r = rng(300 + i); return { x: -30 + i * 13 + r() * 5, y: 12 + r() * 4, v: 0.12 + r() * 0.1, blobs: Array.from({ length: 6 }, (_, k) => [(k - 2.5) * (0.8 + r() * 0.4), r() * 0.5, 0.8 + r() * 0.6]) }; });
  sheet.layer((a) => {
    const n = nightness();
    ctx.save(); ctx.globalCompositeOperation = "destination-over";
    if (n > 0.05) { ctx.fillStyle = `rgba(250,244,220,${n})`; ctx.beginPath(); for (const [x, y, m] of stars) { const rr = a.px(0.6 + m * 1.6); ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, 7); } ctx.fill(); }
    for (const c of clouds) {
      const cx = ((c.x + sheet.time * c.v + 34) % 62) - 34;
      ctx.fillStyle = mixc("#fbf6ea", "#3a4468", n); ctx.globalAlpha = 0.75 - n * 0.5;
      ctx.beginPath(); for (const [dx, dy, r] of c.blobs) { ctx.moveTo(cx + dx + r, c.y + dy); ctx.arc(cx + dx, c.y + dy, r, 0, 7); } ctx.fill();
      ctx.fillStyle = mixc("#d9cfbd", "#2a3152", n); ctx.globalAlpha = 0.5 - n * 0.35;
      ctx.beginPath(); for (const [dx, dy, r] of c.blobs) { ctx.moveTo(cx + dx + r, c.y + dy - 0.22); ctx.arc(cx + dx, c.y + dy - 0.22, r, 0, 7); } ctx.fill();
      ctx.globalAlpha = 1;
    }
    const alt = sunAlt();
    if (alt > -3) {
      const t = (hour() - 6) / 12, sx = -28 + t * 52, sy = 6 + Math.sin(t * Math.PI) * 9;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 3.5); g.addColorStop(0, `rgba(248,206,120,${0.55 * (1 - n)})`); g.addColorStop(1, "rgba(248,206,120,0)");
      ctx.fillStyle = `rgba(232,128,70,${0.9 * (1 - n)})`; ctx.beginPath(); ctx.arc(sx, sy, 0.75, 0, 7); ctx.fill();
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 3.5, 0, 7); ctx.fill();
    } else { ctx.fillStyle = `rgba(246,236,206,${n})`; ctx.beginPath(); ctx.arc(-18, 14, 0.7, 0, 7); ctx.fill(); }
    ctx.restore();
    a.screen((c) => {
      c.globalCompositeOperation = "destination-over";
      const [, hy] = a.w2s(0, 0), [, ty] = a.w2s(0, 18);
      const g = c.createLinearGradient(0, ty, 0, hy);
      g.addColorStop(0, mixc("#cdd8d6", "#141c38", n)); g.addColorStop(0.6, mixc("#e3e2d2", "#232c50", n)); g.addColorStop(1, mixc("#efe5cf", "#323b5e", n));
      c.fillStyle = g; c.fillRect(0, 0, a.W, a.H);
    });
  });
  // 6) 등불
  sheet.layer((a) => {
    const n = nightness(); if (n < 0.2) return;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (const p of sheet.people) {
      if (!p.visible || !p.lantern) continue;
      const x = p.x + p.facing * 0.3, y = p.y + 0.9;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 2.2); g.addColorStop(0, `rgba(255,190,90,${0.45 * n})`); g.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
    }
    if (S.era === "build") { // 화톳불
      const fx = -11.5, fy = 0.2, fl = 0.8 + Math.sin(sheet.time * 9) * 0.08;
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 3.2 * fl); g.addColorStop(0, `rgba(255,170,70,${0.5 * n})`); g.addColorStop(1, "rgba(255,170,70,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(255,200,110,${0.9 * n})`; ctx.beginPath(); ctx.moveTo(fx - 0.25, 0.05); ctx.quadraticCurveTo(fx, 0.75 * fl, fx + 0.25, 0.05); ctx.fill();
    }
    ctx.restore();
  });

  // 7) 이름표, 치수, 원리 표시
  const labelsOn = () => !root.querySelector(".pins").classList.contains("off");
  function dimV(a, x, y0, y1, label, side = -1, col = "#7a3424") {
    const p = new Path2D(), t = a.px(5);
    p.moveTo(x, y0); p.lineTo(x, y1);
    p.moveTo(x - t, y0 + t); p.lineTo(x, y0); p.lineTo(x + t, y0 + t); p.moveTo(x - t, y1 - t); p.lineTo(x, y1); p.lineTo(x + t, y1 - t);
    p.moveTo(x - a.px(8), y0); p.lineTo(x + a.px(8), y0); p.moveTo(x - a.px(8), y1); p.lineTo(x + a.px(8), y1);
    a.ink(p, 0.8, col, 0.9);
    a.text(label, x + side * a.px(8), (y0 + y1) / 2, { size: 13, col, rot: -Math.PI / 2, base: side < 0 ? "bottom" : "top" });
  }
  function dimH(a, x0, x1, y, label) {
    const p = new Path2D(), t = a.px(5);
    p.moveTo(x0, y); p.lineTo(x1, y); p.moveTo(x0 + t, y + t); p.lineTo(x0, y); p.lineTo(x0 + t, y - t); p.moveTo(x1 - t, y + t); p.lineTo(x1, y); p.lineTo(x1 - t, y - t);
    a.ink(p, 0.8, "#7a3424", 0.9);
    a.text(label, (x0 + x1) / 2, y - a.px(10), { size: 12.5, col: "#7a3424" });
  }
  function leader(a, x, y, tx, ty, txt, col = INK) {
    const p = new Path2D(); p.moveTo(x, y); p.lineTo(tx, ty); a.ink(p, 0.7, col, 0.75); a.dots([[x, y]], 2, col, 0.9);
    a.text(txt, tx + (tx > x ? a.px(5) : -a.px(5)), ty, { size: 21, font: "Nanum Pen Script", weight: 400, align: tx > x ? "left" : "right", col });
  }
  function arrow(a, x0, y0, x1, y1, col, w = 1.6) {
    const p = new Path2D(); p.moveTo(x0, y0); p.lineTo(x1, y1);
    const ang = Math.atan2(y1 - y0, x1 - x0), h = a.px(9);
    p.moveTo(x1 - Math.cos(ang - 0.45) * h, y1 - Math.sin(ang - 0.45) * h); p.lineTo(x1, y1); p.lineTo(x1 - Math.cos(ang + 0.45) * h, y1 - Math.sin(ang + 0.45) * h);
    a.ink(p, w, col, 1);
  }
  sheet.layer((a) => {
    const n = nightness(), on = labelsOn(), s = api.cam.s;
    const inkc = n > 0.6 ? "#f1e6cc" : INK;
    if (on && s > 30) {
      if (n < 0.5) {
        dimV(a, 4.0, 0, WH, S.era === "build" ? "다 쌓으면 약 5m (지형 따라 4~6m)" : "성벽 높이 약 5m (지형 따라 4~6m)", 1);
        if (S.era !== "build") dimV(a, paraX1 + 0.35, WH, WH + PARA, "여장 약 1.2m", 1);
        dimH(a, FT.x0, FT.x1, -FT.d - 0.35, "기초 너비 20척 (약 6.2m)");
        dimV(a, FT.x1 + 0.35, -FT.d, 0, "깊이 4척5촌 (약 1.4m)", 1);
      }
      if (s > 40) {
        const y5 = Math.min(fillTop(), 3);
        leader(a, ox(1.2) + 0.3, 1.2, -7.6 + (S.era === "build" ? -2.2 : 0), 4.2, "면석 (바깥 얼굴돌)", inkc);
        if (fillTop() > 1.2) leader(a, ox(0.7) + SD + 0.5, 0.7, 6.2, 1.5, "적심 (뒷채움 돌)", inkc);
        if (y5 > 1.2) leader(a, 3.0, Math.min(1.2, y5 - 0.3), 6.4, 3.6, "흙을 켜켜이 다진 내탁", inkc);
        leader(a, FT.x0 + 0.6, -0.5, -8.0, -1.4, "모래·자갈과 흙을 번갈아 다진 기초", "#3b2f22");
        if (S.era === "build") {
          leader(a, XC, BEAM - 0.45, XC - 3.2, BEAM + 1.2, `위 도르래 뭉치 (${blockWheels(S.n)[0]}개)`, inkc);
          if (blockWheels(S.n)[1]) leader(a, XC + 0.2, M.lowY, XC + 2.4, BEAM + 1.0, `아래 도르래 뭉치 (${blockWheels(S.n)[1]}개)`, inkc);
          leader(a, WIN.x, WIN.y + 0.2, WIN.x - 2.0, 2.6, "녹로 (줄 감는 물레)", inkc);
          if (M.cartX > -30) leader(a, M.cartX - 0.5, 0.6, M.cartX - 2.4, 2.0, "유형거 (돌 나르는 수레)", inkc);
        } else {
          leader(a, (paraX0 + paraX1) / 2, WH + 0.35, -6.0, WH + 1.6, "여장과 총안 (아래를 겨눔)", inkc);
          leader(a, ox(2.5) - 0.02, 2.5, -6.4, 3.2, "배가 안으로 휜 규형 쌓기", inkc);
        }
      }
    }
    // 도르래 원리 보기
    if (S.era === "build" && (S.showMech || (on && s > 110))) {
      const ly = M.lowY;
      for (let i = 0; i < S.n; i++) { const bw = 0.24 * Math.max(blockWheels(S.n)[0], 1) + 0.1, xx = XC - bw / 2 + 0.05 + (i + 0.5) * ((bw - 0.1) / S.n); arrow(a, xx, ly + 0.3, xx, ly + 0.62, "#2f4a6b", 1.2); }
      arrow(a, M.stoneX + 0.62, M.stoneY + CH * 0.5, M.stoneX + 0.62, M.stoneY - 0.4, "#b5452f", 2);
      a.text(`돌 무게 ${STONE_KG}kg`, M.stoneX + 0.75, M.stoneY - 0.2, { size: 19, font: "Nanum Pen Script", weight: 400, col: "#b5452f", align: "left" });
      a.text(`줄 ${S.n}가닥이 나눠 받쳐요 → 한 가닥에 ${Math.round(STONE_KG / S.n)}kg힘`, XC + 0.5, ly + 0.85, { size: 19, font: "Nanum Pen Script", weight: 400, col: "#2f4a6b", align: "left" });
      const hand = STONE_KG / S.n / (WIN.arm / WIN.r);
      a.text(`손잡이에는 약 ${Math.round(hand)}kg힘 (마찰 무시)`, WIN.x - 0.3, WIN.y + 1.25, { size: 19, font: "Nanum Pen Script", weight: 400, col: "#2f4a6b", align: "right" });
      // 들린 높이 자
      if (M.lifted > 0.05) {
        const rx = XC - 1.05;
        dimV(a, rx, M.liftFrom ?? CART_DECK, M.stoneY, `${M.lifted.toFixed(1)}m 올라감`, -1, "#b5452f");
      }
    }
  });

  // ---------- 원리 표시판 ----------
  const panel = document.createElement("div");
  panel.className = "ov mechpanel";
  panel.style.cssText = "left:50%;top:106px;transform:translateX(-50%);background:var(--paper-3);border:1.5px solid var(--ink);border-radius:3px;padding:4px 14px 5px;font:19px var(--pen);white-space:nowrap;box-shadow:1.5px 1.5px 0 rgba(42,35,28,.25)";
  root.appendChild(panel);
  let lastPanel = "";
  function panelText() {
    if (S.era !== "build") return S.era === "done" ? "1796년 완공 · 착공에서 약 2년 9개월" : "오늘날 · 성곽길 한 바퀴 약 5.7km";
    const ph = { cart: "유형거로 돌을 나르는 중", hook: "돌에 줄을 거는 중", lift: "녹로를 돌려 들어 올리는 중", set: "발판 높이에 내려놓는 중", slide: "성벽 위로 밀어 넣는 중", place: "제자리에 앉히는 중" }[M.phase];
    if (nightness() > 0.5) return "밤 · 일을 멈추고 쉬어요";
    return `${ph} · 줄 ${S.n}가닥 · 감은 줄 ${M.wound.toFixed(1)}m : 들린 높이 ${M.lifted.toFixed(1)}m`;
  }

  // ---------- 시계 ----------
  const clock = document.createElement("div");
  clock.className = "ov clockpill"; root.appendChild(clock);
  let lastClock = "";
  function clockText() {
    const h = hour(), hh = Math.floor(h), mm = Math.floor(((h - hh) * 60) / 10) * 10;
    const ampm = hh < 12 ? "오전" : "오후", h12 = hh % 12 === 0 ? 12 : hh % 12;
    const era = S.era === "build" ? `1795년 공사 중 · ${S.courses}단째` : S.era === "done" ? "1796년 완공" : "오늘날";
    return `${era} · ${ampm} ${h12}시 ${String(mm).padStart(2, "0")}분`;
  }

  sheet.onTick((dt) => {
    stepMachine(dt);
    placeWorkers(dt);
    for (const p of [boss, carrier, payee, ...walkers]) if (p.visible) p.step(dt);
    if (S.era === "build") {
      carrier.steps[1].to = [Math.min(TOP_IN, ox(fillTop()) + SD + CORE + 2.0), fillTop()];
      if (carrier.y > fillTop() + 0.01 && carrier.x < 9) carrier.y = Math.min(carrier.y, fillTop());
    }
    const t1 = clockText(); if (t1 !== lastClock) { clock.textContent = t1; lastClock = t1; }
    const t2 = panelText(); if (t2 !== lastPanel) { panel.textContent = t2; lastPanel = t2; }
    panel.style.display = root.clientWidth < 760 ? "none" : "";
  });

  // ---------- 핀 ----------
  const P = (n, x, y, title, text, fig, opt = {}) => sheet.pin({ n, x, y, title, text, fig, zoom: opt.zoom, when: opt.when });
  const building = () => S.era === "build";
  P(1, XC, BEAM + 0.25, "거중기", "도르래를 여러 개 묶어 무거운 돌을 적은 힘으로 들어 올리는 기계예요. 정조가 들여온 『고금도서집성』 속 『기기도설』을 참고해 정약용이 설계했어요. 『화성성역의궤』에 조립된 모습과 부품을 나눈 그림이 함께 실려 있어요.", "위 4개 + 아래 4개 도르래", { zoom: 6, when: building });
  P(2, XC + 0.35, BEAM - 0.45, "도르래 뭉치", "위에 네 개, 아래에 네 개의 도르래를 달고 아래 뭉치에 돌을 매달았어요. 줄이 여러 가닥으로 돌을 나눠 받치기 때문에, 이상적으로는 가닥 수만큼 힘이 줄어들고 그만큼 줄을 길게 감아야 해요.", "힘은 줄고, 감는 줄은 길어져요", { zoom: 3, when: building });
  P(3, WIN.x, WIN.y + 0.35, "녹로 (물레)", "줄을 감는 장치예요. 손잡이가 굴대보다 훨씬 길어서 지렛대처럼 힘을 한 번 더 키워 줘요. 정약용은 손잡이와 기둥의 비율을 조절하면 40근의 힘으로 2만 5천 근을 들 수 있다고 썼어요.", "기록 속 주장: 40근 → 2만 5천 근", { zoom: 3, when: building });
  P(4, -13.6, 1.0, "석수의 작업장", "성돌은 가까운 산에서 떠 와서 현장에서 면을 다듬었어요. 『화성성역의궤』에는 공사에 참여한 장인들의 이름과 맡은 일, 받은 품삯까지 기록되어 있어요.", "", { zoom: 4, when: building });
  P(5, -20, 1.2, "유형거", "정약용이 고안한 수레로, 돌을 싣고 부리기 쉽고 비탈도 잘 오르게 만들었다고 해요. 화성 공사에 11대를 만들어 썼다는 소개가 있어요. 그림의 모양은 의궤 그림을 참고해 단순하게 그렸어요.", "", { zoom: 5, when: () => building() && M.cartX > -26 });
  P(6, ox(1.5) + 0.35, 1.5, "면석과 규형 쌓기", "바깥 얼굴돌은 큰 돌을 다듬어 쌓았어요. 화성 성벽은 위로 올라갈수록 가운데 배 부분이 안으로 살짝 들어가게 쌓는 방식을 기본으로 해서 무너짐에 강하게 했어요.", "배가 안으로 들어간 곡선", { zoom: 4 });
  P(7, ox(1.0) + SD + 0.5, 0.8, "적심과 내탁", "얼굴돌 뒤는 막돌로 채우고(적심), 그 안쪽은 흙을 얇게 펴서 다지기를 되풀이해 두툼한 흙둑(내탁)을 만들었어요. 성벽 위 길은 이 흙둑 위에 나요.", "", { zoom: 4, when: () => fillTop() > 0.6 });
  P(8, 0.3, -0.8, "기초", "성벽 아래는 깊이 4척 5촌, 너비 20척으로 파고 바닥을 다진 뒤, 물을 조금씩 뿌리며 모래와 자갈을 5~6촌 두께로 깔고 흙을 3촌 두께로 덮어 두들기기를 되풀이했다고 소개돼요. 척을 미터로 바꾼 값은 어림값이에요.", "1척 ≈ 31cm로 어림", { zoom: 4 });
  P(9, 15.2, 1.0, "품삯 주는 곳", "화성 공사에서는 백성을 강제로 부리기보다 일한 만큼 품삯을 주는 방식을 썼다고 알려져 있어요. 정약용도 일한 양에 따라 노임을 주면 감독이 쉽고 능률이 오른다고 제안했어요.", "일한 만큼 받는 품삯", { zoom: 5, when: building });
  P(10, (paraX0 + paraX1) / 2, WH + PARA + 0.2, "여장과 총안", "성벽 위에 사람 키 정도로 쌓은 낮은 담이 여장이에요. 여장에는 멀리 쏘는 총안과 성벽 바로 아래를 겨누는 총안을 함께 뚫었어요.", "여장 높이 약 1.2m로 소개", { zoom: 3, when: () => !building() });

  // ---------- 장면 바꾸기 ----------
  const note = (title, text) => sheet.showNote({ no: "장면", title, text });
  function setEra(e) { S.era = e; applyEra(); if (e === "build") resetCycle(); }
  sheet.setActions([
    { label: "거중기 작동 보기", sub: "녹로를 돌려 돌을 들어 올려요", run: () => { setEra("build"); setHour(10); sheet.setSpeed(1); if (M.phase !== "lift") { M.phase = "cart"; M.cartX = XC - 0.01; } sheet.flyTo({ x: XC + 0.5, y: 4.2, h: 9 }, 1100); } },
    { label: "도르래 원리 보기", sub: "줄 가닥 수와 힘, 감는 줄 길이", run: () => { setEra("build"); S.showMech = !S.showMech; setHour(11); sheet.flyTo({ x: XC - 0.6, y: 4.2, h: 7.5 }, 1100); note("도르래 원리", `줄 ${S.n}가닥이 돌을 나눠 받쳐서, 마찰을 무시하면 한 가닥에는 돌 무게의 1/${S.n}만 걸려요. 대신 돌을 1m 올리려면 줄을 ${S.n}m 감아야 해요. 힘을 아끼는 만큼 거리를 더 쓰는 거예요. 돌 무게 ${STONE_KG}kg은 그림용 가정이에요.`); } },
    { label: "도르래 개수 바꾸기", sub: "1 → 2 → 4 → 8가닥", run: () => { setEra("build"); S.n = S.n === 8 ? 1 : S.n * 2; S.showMech = true; resetCycle(); M.cartX = XC - 0.01; note(`줄 ${S.n}가닥`, S.n === 1 ? "도르래 하나에 줄을 걸기만 하면 방향만 바뀌고 힘은 줄지 않아요. 돌 무게만큼 당겨야 해요." : S.n === 8 ? "『화성성역의궤』의 거중기처럼 위아래 4개씩, 8가닥이에요. 가장 천천히 올라가지만 가장 가볍게 들 수 있어요." : `위아래 도르래로 줄이 ${S.n}가닥이 되면 힘은 약 1/${S.n}, 감는 줄은 ${S.n}배가 돼요.`); } },
    { label: "다산의 계산 읽기", sub: "40근으로 2만 5천 근?", run: () => note("기록 속 숫자", "정약용은 「기중도설」에서 활차 1구면 100근을 50근으로, 2구면 25근으로 들 수 있고, 상하 8륜이면 25배, 녹로를 더하면 40근의 힘으로 2만 5천 근을 들 수 있다고 썼어요. 오늘날 이상적인 도르래 계산(줄 가닥 수만큼)과 그대로 맞지는 않아서, 기록의 계산 방식과 실제 효율은 따로 따져 볼 거리예요. 그는 이번 성돌은 그리 크지 않으니 \"닭 잡는 데 소 잡는 칼을 쓸 필요는 없다\"고도 했어요.") },
    { label: "공사 시작 (1794년 1월)", sub: "기초 위에 첫 단을 놓을 때", run: () => { setEra("build"); S.courses = 1; resetCycle(); setHour(9); sheet.flyTo({ x: -3.2, y: 3.6, h: 11 }, 900); } },
    { label: "공사 한창 (1795년)", sub: "성벽이 반쯤 올라왔을 때", run: () => { setEra("build"); S.courses = 6; resetCycle(); setHour(10); } },
    { label: "완공 (1796년)", sub: "여장까지 올리고 거중기를 걷은 모습", run: () => { setEra("done"); setHour(15); note("완공 (1796년)", "1794년 1월에 시작해 1796년 9월에 마쳤어요. 약 2년 9개월로, 10년을 내다봤던 계획보다 크게 앞당겼다고 소개돼요. 성 둘레는 약 5.74km예요."); } },
    { label: "오늘날", sub: "성곽길을 걷는 사람들", run: () => { setEra("today"); setHour(16); note("오늘날", "일제강점기와 한국전쟁으로 많이 부서졌지만, 『화성성역의궤』를 바탕으로 1975~1979년에 대부분 복원했어요. 1997년 유네스코 세계유산이 되었어요."); } },
    { label: "낮 ↔ 밤", sub: "밤에는 일을 멈추고 쉬어요", run: () => setHour(nightness() > 0.5 ? 9.5 : 21) },
    { label: "녹로 일꾼 따라가기", sub: "카메라가 따라가요", run: () => { setEra("build"); sheet.follow(crank1, 5); } },
  ]);

  // ---------- 둘러보기 ----------
  sheet.setTour([
    { title: "1795년, 화성 공사장", text: "정조가 아버지 사도세자의 무덤을 옮기고 새로 세운 도시 화성. 그 둘레에 돌로 성을 쌓는 공사가 한창이에요. 왼쪽이 성 밖, 오른쪽이 성 안이고, 성벽은 잘라서 속을 보여 줘요.", view: { x: -3.2, y: 4.1, h: 11.5 }, enter: () => { setEra("build"); setHour(10); sheet.setSpeed(1); } },
    { title: "땅속 기초부터", text: "깊이 4척 5촌, 너비 20척으로 파고 모래·자갈과 흙을 번갈아 깔며 두들겨 다졌다고 해요. 무거운 성벽이 가라앉지 않게 하는 밑바탕이에요.", view: { x: -0.6, y: -0.6, h: 4.5 } },
    { title: "얼굴돌, 뒷채움, 흙둑", text: "바깥은 다듬은 큰 돌(면석), 그 뒤는 막돌(적심), 안쪽은 흙을 켜켜이 다진 흙둑(내탁)이에요. 돌 성벽처럼 보여도 속은 대부분 흙이에요.", view: { x: -0.8, y: 2.0, h: 5.5 } },
    { title: "돌을 나르는 유형거", text: "돌을 실은 수레가 거중기 아래로 와요. 정약용이 싣고 부리기 쉽게 고안한 수레예요.", view: { x: -12, y: 2, h: 7 }, tag: "일꾼을 누르면 따라가요" },
    { title: "거중기와 녹로", text: "위아래 도르래 뭉치를 줄로 여러 번 엮고, 그 줄을 녹로(물레)로 감아요. 줄이 8가닥으로 돌을 나눠 받치니 힘이 훨씬 덜 들어요.", view: { x: XC - 0.5, y: 3.8, h: 7.5 }, enter: () => { S.showMech = true; } },
    { title: "힘과 거리의 맞바꿈", text: "힘이 1/8로 줄어드는 대신 줄은 8배 길게 감아야 해요. 위의 표시판에서 감은 줄과 들린 높이를 비교해 보세요.", view: { x: XC, y: 4.5, h: 6.5 } },
    { title: "발판 위에서 제자리로", text: "들어 올린 돌을 발판 높이에 내려놓고, 일꾼들이 지렛대와 굴림대로 성벽 위 제자리까지 밀어 넣어요. (그림에서는 이 과정을 단순하게 보여 줘요.)", view: { x: -3.8, y: 4.4, h: 5.5 }, enter: () => { S.showMech = false; } },
    { title: "일한 만큼 받는 품삯", text: "화성 공사는 일한 만큼 품삯을 주는 방식으로 사람들을 모았다고 알려져 있어요. 의궤에는 장인 이름과 품삯까지 꼼꼼히 남았어요.", view: { x: 14.5, y: 1.6, h: 5.5 } },
    { title: "1796년, 완공", text: "여장을 올리고 거중기를 걷어 내면 완성. 약 2년 9개월 걸렸어요. 여장에는 멀리 쏘는 총안과 바로 아래를 겨누는 총안이 있어요.", view: { x: -1.5, y: 4.0, h: 10 }, enter: () => setEra("done") },
    { title: "기록이 살린 성", text: "전쟁으로 부서진 화성을 1975~1979년에 되살릴 수 있었던 건 『화성성역의궤』 덕분이에요. 1997년 유네스코 세계유산이 되었어요.", view: { x: 0, y: 5, h: 14 }, enter: () => { setEra("today"); setHour(16); } },
  ]);

  const fontsReady = Promise.race([
    Promise.all(["21px 'Nanum Pen Script'", "700 13px 'Gowun Batang'", "800 16px 'Nanum Myeongjo'"].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  fontsReady.then(() => sheet.start());
  window.__gjg = { S, M, sheet, setHour, resetCycle };
})();
