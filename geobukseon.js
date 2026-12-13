// 거북선: 바다 위의 세로 단면 + 허리 가로 단면. 2층설 / 3층설 전환.
// 좌표: 미터. x<0 뱃머리(용머리), x>0 고물. y=0 물높이.
(function () {
  const { createSheet, drawPerson, rng, noise1, wobble, toPath, rect, inkPoly, inkLine, INK } = Sog;
  const CHEOK = 0.3122; // 1척 (국립해양유산연구소 보고서 적용값)

  const root = document.getElementById("sheet");
  const sheet = createSheet(root, {
    world: { x0: -62, x1: 62, y0: -9, y1: 22 },
    home: { x: 0.5, y: 2.2, h: 24 },
    minH: 1.4,
    title: "거북선 잘라 보기",
    subject: "거북선 · 임진왜란 (1592)",
    drawing: "세로 단면도 · 2층 구조설",
    backHref: "index.html",
  });
  const { api } = sheet;
  const ctx = api.ctx;

  // ---------- 상태 ----------
  const S = {
    theory: "2",       // "2" | "3"
    seated: true,      // 앉아서 젓기 (2026년 보고서가 가능성에 무게) / 서서 젓기
    row: 1,            // 노 젓기 빠르기 0, 1, 2.2
    sail: false,
    cover: false,      // true면 겉을 덮어 속이 안 보임
    iron: false,
    fog: false,
    night: false,
    fireT: -99, smokeT: -99,
    travel: 0,
  };
  const SECX = 38; // 가로 단면 그림 위치

  // ---------- 선체 모양 ----------
  const GX0 = -16.8, GX1 = 16.8;
  const top = (x) => 0.95 + 0.4 * Math.pow(Math.max(0, -x - 9) / 7.8, 2) + 0.65 * Math.pow(Math.max(0, x - 9) / 7.8, 2);
  const bottom = (x) => {
    if (x < -10.1) return -1.35 + Math.pow((-10.1 - x) / 6.7, 1.6) * 1.45;
    if (x > 10.1) return -1.35 + Math.pow((x - 10.1) / 6.7, 1.8) * 0.6;
    return -1.35;
  };
  const DECK = 0.95;
  function lay() {
    return S.theory === "2"
      ? { wallTop: 2.55, ridge: 4.25, mid: null, oarY: 1.28, gunY: 1.95, gunFloor: DECK, loft: 2.62 }
      : { wallTop: 3.6, ridge: 5.3, mid: 2.55, oarY: 1.3, gunY: 3.1, gunFloor: 2.55, loft: null };
  }
  const RX0 = -15.6, RX1 = 15.0; // 덮개(개판) 앞뒤 끝
  const roofY = (x, L) => L.wallTop + (L.ridge - L.wallTop) * Math.sqrt(Math.max(0, 1 - Math.pow((x - (RX0 + RX1) / 2) / ((RX1 - RX0) / 2), 2)));
  const CX0 = -12.6, CX1 = 11.8; // 잘라 낸 창

  const R0 = rng(11);
  const hullPts = () => {
    const p = [];
    for (let x = GX0; x <= GX1 + 0.01; x += 0.4) p.push([x, top(x)]);
    for (let x = GX1; x >= GX0 - 0.01; x -= 0.4) p.push([x, bottom(x)]);
    return p;
  };
  const hullPath = inkPoly(hullPts(), { amp: 0.02, step: 0.3, seed: 3 });
  // 현판 7장 이음줄
  const strakes = new Path2D();
  for (let k = 1; k < 7; k++) {
    const pts = [];
    for (let x = GX0 + 0.05; x <= GX1 - 0.05; x += 0.4) { const b = bottom(x), t = top(x); pts.push([x, b + (t - b) * (k / 7)]); }
    const w = wobble(pts, { amp: 0.015, step: 0.4, seed: 20 + k });
    w.forEach(([x, y], i) => (i ? strakes.lineTo(x, y) : strakes.moveTo(x, y)));
  }
  const butts = new Path2D(), pegs = [];
  for (let k = 0; k < 7; k++) {
    for (let x = GX0 + 1 + R0() * 3; x < GX1 - 1; x += 3.5 + R0() * 2.5) {
      const b = bottom(x), t = top(x), y0 = b + (t - b) * (k / 7), y1 = b + (t - b) * ((k + 1) / 7);
      butts.moveTo(x, y0); butts.lineTo(x + 0.02, y1);
    }
    for (let x = GX0 + 0.6; x < GX1 - 0.4; x += 0.9) { const b = bottom(x), t = top(x); pegs.push([x + R0() * 0.2, b + (t - b) * ((k + 0.5) / 7)]); }
  }
  // 바닥판 (저판 10장) 끝면
  const keelLine = inkLine([[-10.1, -1.35], [10.1, -1.35]], { amp: 0.01, step: 0.4, seed: 5 });

  // ---------- 바다와 배경 ----------
  const isH = (m, t) => Math.max(0, (1 - t * t) * m.h * (0.75 + 0.25 * noise1(t * 5, m.seed)) + noise1(t * 14, m.seed + 3) * 0.3);
  const islands = [
    { x: -40, w: 18, h: 6.5, seed: 1, col: "#9fae9f" },
    { x: -14, w: 12, h: 4.2, seed: 2, col: "#aebaa9" },
    { x: 26, w: 22, h: 7.5, seed: 3, col: "#a3b0a2" },
    { x: 52, w: 12, h: 4.5, seed: 4, col: "#b3bead" },
  ].map((m) => {
    const pts = [[m.x - m.w, 0]];
    for (let t = -1; t <= 1.001; t += 0.05) pts.push([m.x + t * m.w, isH(m, t)]);
    pts.push([m.x + m.w, 0]);
    return { ...m, path: toPath(pts, true), ridge: toPath(wobble(pts.slice(1, -1), { amp: 0.06, step: 0.5, seed: m.seed })) };
  });
  const isPines = islands.flatMap((m, i) => { const r = rng(40 + i); return Array.from({ length: 9 }, () => { const t = r() * 1.6 - 0.8; return [m.x + t * m.w, isH(m, t) - 0.15, 0.35 + r() * 0.35]; }); });
  // 멀리 있는 배들
  const fleet = [
    { x: -48, y: 0.3, s: 0.22, kind: "pan", v: 0.35 }, { x: -30, y: 0.4, s: 0.17, kind: "pan", v: 0.3 },
    { x: 33, y: 0.6, s: 0.16, kind: "jp", v: -0.2 }, { x: 45, y: 0.5, s: 0.2, kind: "jp", v: -0.25 }, { x: 56, y: 0.7, s: 0.14, kind: "jp", v: -0.2 },
  ];

  // ---------- 사람 ----------
  const OUT = {
    rower: { robe: "#d8ccb4", pants: "#e8e1d3", hat: "band", band: "#efe7d6" },
    rower2: { robe: "#c9b896", pants: "#e8e1d3", hat: "band", band: "#d9c9a8" },
    gunner: { robe: "#7a5240", pants: "#e8e1d3", hat: "band", band: "#b5452f" },
    archer: { robe: "#5e6f8a", pants: "#e8e1d3", hat: "gat" },
    officer: { robe: "#2f4a6b", pants: "#e8e1d3", hat: "gat", long: true, trim: "#b5452f" },
    cook: { robe: "#e6dcc6", pants: "#d8ccb4", hat: "band" },
    rest: { robe: "#cbbf9f", pants: "#e8e1d3", hat: "topknot" },
  };
  const OARS = Array.from({ length: 10 }, (_, i) => -11.0 + i * 2.25); // 통제영 거북선: 좌우 각 10개 (보이는 쪽 10개)
  const people = [];
  const P = (o) => { const p = { visible: true, h: 1.6, facing: 1, phase: 0, pose: "stand", step() {}, ...o }; sheet.addPerson(p); people.push(p); return p; };

  // 격군 (노 하나에 여러 명)
  const rowers = [];
  OARS.forEach((ox, i) => {
    for (let k = 0; k < 3; k++) {
      const leader = k === 0;
      rowers.push(P({
        kind: "rower", oar: i, k, x: ox + 0.35 + k * 0.42, y: DECK, facing: -1, depth: k,
        outfit: leader ? OUT.rower2 : OUT.rower, h: 1.58,
        name: leader ? `노 조장 (${i + 1}번 노)` : `격군 (${i + 1}번 노)`, role: "따라가기",
        status: leader ? "노꾼들의 박자를 맞추는 사람이에요. 판옥선 계열 배는 노 하나에 4~5명이 붙었다고 해요." : "노를 젓는 격군이에요. 배에 탄 사람 가운데 격군이 가장 많았어요.",
      }));
    }
  });
  // 포수 (보이는 쪽 6문)
  const GUNS = [-9.9, -5.4, -0.9, 3.6, 8.1, 12.2].map((x, i) => ({ x, kind: ["천자총통", "지자총통", "현자총통", "현자총통", "황자총통", "황자총통"][i], recoil: 0 }));
  const gunners = GUNS.map((g, i) => P({
    kind: "gunner", gun: i, x: g.x + 0.75, y: DECK, facing: -1, outfit: OUT.gunner, h: 1.6,
    name: `포수 (${g.kind})`, role: "따라가기",
    status: `${g.kind}을 맡은 포수예요. 화약을 재고, 포탄이나 대장군전 같은 큰 화살을 넣고, 심지에 불을 붙여요.`,
  }));
  // 화약 나르는 군사 (사다리로 아래층과 오르내림)
  const LAD_X = 5.9;
  const carrier = P({
    kind: "carrier", x: 2.5, y: -1.15, facing: 1, outfit: OUT.rest, h: 1.55, name: "화약을 나르는 군사", role: "따라가기", carryItem: "#6b4f35",
    status: "아래층 무기고에서 화약과 철환을 위층 포수에게 날라요.",
    t: 0,
    step(dt) {
      this.t = (((this.t + Math.max(0, dt) * 0.12) % 1) + 1) % 1;
      const t = this.t, L = lay();
      const yUp = S.theory === "2" ? DECK : L.mid;
      const pts = [[2.0, -1.15], [LAD_X - 0.3, -1.15], [LAD_X - 0.3, DECK + 0.05], ...(S.theory === "3" ? [[LAD_X + 0.5, DECK + 0.05], [LAD_X + 0.5, yUp + 0.05]] : []), [8.6, yUp + 0.05]];
      const seq = [...pts, ...pts.slice(0, -1).reverse()];
      const segs = seq.length - 1, f = Math.min(t * segs, segs - 1e-6), i = Math.min(segs - 1, Math.floor(f)), u = f - i;
      const a = seq[i], b = seq[Math.min(i + 1, segs)];
      this.x = a[0] + (b[0] - a[0]) * u; this.y = a[1] + (b[1] - a[1]) * u;
      const vertical = Math.abs(b[0] - a[0]) < 0.01;
      this.pose = vertical ? "climb" : "carry";
      if (!vertical) this.facing = b[0] > a[0] ? 1 : -1;
      this.phase += dt * 1.6;
    },
  });
  // 돌격장 (군관)
  const officer = P({
    kind: "officer", x: -12.2, y: DECK, facing: -1, outfit: OUT.officer, h: 1.66, name: "귀선 돌격장", role: "따라가기",
    status: "거북선을 지휘하는 군관이에요. 사천해전(1592년 5월 29일)에는 이기남, 이언량이 귀선 돌격장으로 함께했다고 기록돼요.",
    step(dt) { this.phase += dt; this.pose = Math.sin(sheet.time * 0.5) > 0.3 ? "point" : "stand"; this.y = S.theory === "2" ? DECK : DECK; },
  });
  // 사부 (활 쏘는 군사): 2층설이면 다락(상포판), 3층설이면 위층
  const archers = [-3.2, -1.6].map((x, i) => P({
    kind: "archer", x, y: 2.2, facing: -1, outfit: OUT.archer, h: 1.6, name: "사부 (활 쏘는 군사)", role: "따라가기",
    status: "작은 구멍으로 활을 쏘는 사부예요. 배에 따라 14~20명쯤 탔다고 알려져요.",
    step(dt) { this.phase += dt; this.pose = S.theory === "2" ? "kneel" : "point"; },
  }));
  // 아래층: 쉬는 군사, 취사
  const sleepers = [[-8.6, 0], [-7.3, 0], [7.6, 0]].map(([x], i) => P({ kind: "sleeper", x, y: -1.15, facing: 1, outfit: OUT.rest, h: 1.55, name: "쉬는 군사", role: "따라가기", status: "교대로 쉬는 격군이에요. 아래층은 쉬는 곳이자 군량과 무기를 두는 곳이었다고 봐요." }));
  const cook = P({ kind: "cook", x: -4.6, y: -1.15, facing: 1, outfit: OUT.cook, h: 1.55, name: "밥 짓는 군사", role: "따라가기", status: "아래층에서 솥에 밥을 지어요. (상상 장면)", step(dt) { this.phase += dt * 0.8; this.pose = "work"; } });

  // ---------- 장면 그리기 도우미 ----------
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = (h) => h[0] === "#" ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : h.match(/[\d.]+/g).slice(0, 3).map(Number);
  const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], t))).join(",")})`; };
  const wave = (x, t, k = 0) => Math.sin(x * 0.55 + t * 1.3 + k) * 0.12 + Math.sin(x * 1.3 - t * 1.9 + k * 2) * 0.05;
  const rowPhase = () => sheet.time * 0.9 * S.row;
  const LIFT = 0.4;
  const bob = () => LIFT + Math.sin(sheet.time * 0.8) * 0.06;
  const pitch = () => Math.sin(sheet.time * 0.55 + 1) * 0.006;

  // 1) 하늘, 섬, 먼 배
  sheet.layer((a) => {
    a.screen((c) => {
      const [, hy] = a.w2s(0, 0), [, ty] = a.w2s(0, 18);
      const g = c.createLinearGradient(0, ty, 0, hy);
      g.addColorStop(0, S.night ? "#1a2340" : "#d3dcd8"); g.addColorStop(1, S.night ? "#38406a" : "#efe5cf");
      c.fillStyle = g; c.fillRect(0, 0, a.W, a.H);
    });
    if (S.night) {
      const r = rng(9); ctx.fillStyle = "rgba(250,244,220,.85)";
      for (let i = 0; i < 160; i++) { const x = -62 + r() * 124, y = 4 + r() * 18; ctx.beginPath(); ctx.arc(x, y, a.px(0.6 + r() * 1.4), 0, 7); ctx.fill(); }
      ctx.fillStyle = "#f4ead0"; ctx.beginPath(); ctx.arc(-22, 15, 1.1, 0, 7); ctx.fill();
    } else {
      // 구름
      const r = rng(21);
      for (let i = 0; i < 6; i++) {
        const cx = ((-60 + i * 22 + sheet.time * 0.15 + r() * 8) % 124 + 124) % 124 - 62, cy = 12 + r() * 6;
        ctx.fillStyle = "rgba(251,246,234,.8)"; ctx.beginPath();
        for (let k = 0; k < 6; k++) { const rr = 1 + r() * 1.1; ctx.moveTo(cx + (k - 2.5) * 1.3 + rr, cy + r() * 0.6); ctx.arc(cx + (k - 2.5) * 1.3, cy + r() * 0.6, rr, 0, 7); }
        ctx.fill();
      }
    }
    for (const m of islands) {
      a.wash(m.path, m.col, 0.9, 0); a.bloom(m.path, 0.45); a.ink(m.ridge, 0.7, "#4d5a4c", 0.55);
    }
    ctx.fillStyle = "#4f6a4a"; ctx.globalAlpha = 0.8;
    for (const [x, y, s] of isPines) { ctx.beginPath(); ctx.ellipse(x, y + s * 0.9, s * 0.8, s * 0.28, 0, 0, 7); ctx.ellipse(x + s * 0.2, y + s * 1.3, s * 0.55, s * 0.22, 0, 0, 7); ctx.fill(); ctx.fillRect(x - 0.03, y - 0.1, 0.06, s); }
    ctx.globalAlpha = 1;
    // 먼 바다
    const far = toPath([[-64, 0.9], [64, 0.9], [64, -0.2], [-64, -0.2]], true);
    a.wash(far, S.night ? "#2e3e5a" : "#9fb7b6", 1, 0);
    for (const f of fleet) drawFarShip(a, f);
  });

  function drawFarShip(a, f) {
    const x = ((f.x + sheet.time * f.v + 62) % 124 + 124) % 124 - 62, y = f.y + Math.sin(sheet.time + f.x) * 0.03, s = f.s * 14;
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 14, s / 14);
    ctx.strokeStyle = INK; ctx.lineWidth = a.px(1) * 14 / s;
    if (f.kind === "pan") {
      ctx.fillStyle = "#8a6a48"; ctx.beginPath(); ctx.moveTo(-8, 1.8); ctx.lineTo(8, 2.0); ctx.lineTo(6, 0); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#b08a5e"; ctx.fillRect(-6, 1.8, 12, 1.6); ctx.strokeRect(-6, 1.8, 12, 1.6);
      ctx.beginPath(); ctx.moveTo(-1, 3.4); ctx.lineTo(-1, 12); ctx.stroke();
      ctx.fillStyle = "#e9dcc0"; ctx.fillRect(-4, 6, 6, 5.6); ctx.strokeRect(-4, 6, 6, 5.6);
      ctx.fillStyle = "#b5452f"; ctx.fillRect(4, 3.4, 1.4, 1.2);
    } else {
      ctx.fillStyle = "#5d4a3a"; ctx.beginPath(); ctx.moveTo(-7, 1.6); ctx.lineTo(7, 1.4); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d9cdb6"; ctx.fillRect(-1.5, 3, 4, 6); ctx.strokeRect(-1.5, 3, 4, 6);
      ctx.beginPath(); ctx.moveTo(0.5, 1.6); ctx.lineTo(0.5, 10); ctx.stroke();
      ctx.fillStyle = "#2a231c"; ctx.fillRect(-6, 1.6, 1, 2.2);
    }
    ctx.restore();
  }

  // 2) 물속 (배 뒤)
  sheet.layer((a) => {
    const g = ctx.createLinearGradient(0, 0, 0, -9);
    g.addColorStop(0, S.night ? "#2b3c58" : "#8fb0b1"); g.addColorStop(1, S.night ? "#121a2c" : "#4d6f78");
    ctx.fillStyle = g; ctx.fillRect(-64, -9.5, 128, 9.6);
    const body = toPath([[-64, 0], [64, 0], [64, -9.5], [-64, -9.5]], true);
    a.bloom(body, 0.5);
    // 바닷속 빛줄기, 물고기
    if (!S.night) {
      ctx.save(); ctx.globalAlpha = 0.08; ctx.fillStyle = "#f4f0d0";
      for (let k = 0; k < 8; k++) { const x = -50 + k * 13 + Math.sin(sheet.time * 0.3 + k) * 2; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 1.6, 0); ctx.lineTo(x - 3, -9); ctx.lineTo(x - 5, -9); ctx.fill(); }
      ctx.restore();
    }
    const fr = rng(55);
    ctx.fillStyle = S.night ? "#5d7590" : "#3f5d66";
    for (let i = 0; i < 14; i++) {
      const fx = ((-60 + fr() * 120 + sheet.time * (0.5 + fr()) * (i % 2 ? 1 : -1)) % 124 + 124) % 124 - 62, fy = -3 - fr() * 5;
      const d = i % 2 ? 1 : -1;
      ctx.beginPath(); ctx.ellipse(fx, fy, 0.32, 0.1, 0, 0, 7); ctx.moveTo(fx - d * 0.3, fy); ctx.lineTo(fx - d * 0.5, fy + 0.1); ctx.lineTo(fx - d * 0.5, fy - 0.1); ctx.fill();
    }
    // 물결선 (뒤)
    const t = sheet.time;
    const w = new Path2D();
    for (let x = -64; x <= 64; x += 0.4) { const y = wave(x + S.travel, t, 2) + 0.05; x === -64 ? w.moveTo(x, y) : w.lineTo(x, y); }
    a.ink(w, 0.8, S.night ? "#a8b8d0" : "#3d5a62", 0.6);
  });

  // 3) 배
  sheet.layer((a) => {
    const L = lay();
    ctx.save();
    ctx.translate(0, bob()); ctx.rotate(pitch());
    drawMastAndSail(a, L, "back");
    drawFarSideOars(a, L);
    // 선체 바깥 (덮개를 덮었거나 잘라 낸 창 바깥)
    ctx.save();
    if (!S.cover) { ctx.beginPath(); ctx.rect(-40, -5, CX0 + 40, 20); ctx.rect(CX1, -5, 40, 20); ctx.clip(); }
    drawHullOutside(a, L);
    drawUpperOutside(a, L);
    ctx.restore();
    if (!S.cover) {
      ctx.save(); ctx.beginPath(); ctx.rect(CX0, -5, CX1 - CX0, 20); ctx.clip();
      drawInterior(a, L);
      ctx.restore();
      drawCutEdges(a, L);
    }
    drawDragon(a, L);
    drawRudder(a);
    drawFlags(a, L);
    drawNearOars(a, L);
    drawMastAndSail(a, L, "front");
    ctx.restore();
    drawTransverse(a, L);
  });

  function drawHullOutside(a) {
    const g = ctx.createLinearGradient(0, 1.2, 0, -1.4);
    g.addColorStop(0, "#9a774f"); g.addColorStop(1, "#6e5134");
    a.wash(hullPath, g, 1, 0);
    a.bloom(hullPath, 0.6);
    a.ink(strakes, 0.8, INK, 0.75);
    a.ink(butts, 0.6, INK, 0.6);
    if (api.cam.s > 45) a.dots(pegs, 1.1, "#3a2a1c", 0.6);
    a.ink(keelLine, 1.2);
    // 가룡 (뱃머리 가로 들보) 끝
    for (const y of [0.55, 0.95]) { const b = inkPoly(rect(GX0 - 0.35, y - 0.09, 0.5, 0.18), { amp: 0.005, step: 0.08, seed: y * 10 }); a.wash(b, "#7a5a3a", 1, 0); a.ink(b, 0.8); }
    a.ink(hullPath, 1.4);
  }

  function upperPaths(L) {
    const wall = []; for (let x = RX0; x <= RX1 + 0.01; x += 0.3) wall.push([x, top(x)]); for (let x = RX1; x >= RX0 - 0.01; x -= 0.3) wall.push([x, L.wallTop + (top(x) - DECK) * 0.6]);
    const roof = []; for (let x = RX0; x <= RX1 + 0.01; x += 0.3) roof.push([x, L.wallTop + (top(x) - DECK) * 0.6]); for (let x = RX1; x >= RX0 - 0.01; x -= 0.3) roof.push([x, roofY(x, L) + (top(x) - DECK) * 0.6]);
    return { wall: inkPoly(wall, { amp: 0.015, step: 0.3, seed: 41 }), roof: inkPoly(roof, { amp: 0.02, step: 0.3, seed: 42 }), roofPts: roof };
  }
  const upperCache = {};
  function drawUpperOutside(a, L) {
    const U = upperCache[S.theory] || (upperCache[S.theory] = upperPaths(L));
    // 방패판 벽 (세로 널)
    a.wash(U.wall, "#a2805a", 1, 0); a.bloom(U.wall, 0.5);
    const planks = new Path2D();
    for (let x = RX0 + 0.45; x < RX1; x += 0.45) { planks.moveTo(x, top(x) + 0.02); planks.lineTo(x, L.wallTop + (top(x) - DECK) * 0.6 - 0.02); }
    a.ink(planks, 0.55, INK, 0.5);
    // 포 구멍, 노 구멍
    const ports = new Path2D(), oarPorts = new Path2D();
    for (const g of GUNS) { const y = L.gunY + (top(g.x) - DECK) * 0.6; ports.rect(g.x - 0.2, y - 0.2, 0.4, 0.4); }
    for (const ox of OARS) { const y = L.oarY + (top(ox) - DECK) * 0.3; oarPorts.ellipse(ox, y, 0.13, 0.1, 0, 0, 7); }
    ctx.fillStyle = "#2a2018"; ctx.fill(ports); ctx.fill(oarPorts);
    a.ink(ports, 0.8); a.ink(oarPorts, 0.6);
    // 3층설이면 층 사이 띠
    if (L.mid) { const band = inkLine([[RX0, L.mid + 0.05], [RX1, L.mid + 0.2]], { seed: 43 }); a.ink(band, 1.2, "#5a4026", 0.9); }
    a.ink(U.wall, 1.1);
    // 덮개 (개판): 거북 등 무늬 + 칼송곳
    a.wash(U.roof, S.iron ? "#7d8288" : "#8a6c48", 1, 0);
    a.bloom(U.roof, 0.55);
    ctx.save(); ctx.clip(U.roof);
    const hx = new Path2D(), spikes = [];
    const R = 0.42, w = R * Math.sqrt(3);
    for (let row = 0; row < 12; row++) for (let col = -24; col < 24; col++) {
      const cx = col * w + (row % 2) * w / 2, cy = L.wallTop + row * R * 1.5;
      for (let k = 0; k <= 6; k++) { const an = Math.PI / 6 + (k * Math.PI) / 3; const px = cx + Math.cos(an) * R, py = cy + Math.sin(an) * R; k ? hx.lineTo(px, py) : hx.moveTo(px, py); }
      spikes.push([cx, cy + R]);
    }
    a.ink(hx, 0.7, S.iron ? "#3b3f44" : "#3e2a18", 0.7);
    if (S.iron) { ctx.fillStyle = "rgba(220,225,230,.18)"; ctx.fill(U.roof); }
    ctx.restore();
    // 칼송곳 (덮개 윗선을 따라, 그리고 등 위)
    const sp = new Path2D();
    for (let x = RX0 + 0.5; x < RX1 - 0.3; x += 0.55) {
      const y = roofY(x, L) + (top(x) - DECK) * 0.6;
      sp.moveTo(x - 0.07, y); sp.lineTo(x + 0.03, y + 0.32); sp.lineTo(x + 0.07, y);
    }
    ctx.fillStyle = "#c9ccd0"; ctx.fill(sp); a.ink(sp, 0.6, INK, 0.9);
    if (api.cam.s > 40) {
      const sp2 = new Path2D();
      for (const [x, y] of spikes) { const ry = roofY(x, L) + (top(x) - DECK) * 0.6; if (y > ry - 0.2 || x < RX0 || x > RX1) continue; sp2.moveTo(x - 0.04, y); sp2.lineTo(x, y + 0.16); sp2.lineTo(x + 0.04, y); }
      ctx.fillStyle = "#d4d6d8"; ctx.fill(sp2); a.ink(sp2, 0.4, INK, 0.7);
    }
    a.ink(U.roof, 1.3);
  }

  function drawInterior(a, L) {
    // 먼 쪽 선체 안벽
    const inner = toPath([...Array.from({ length: 90 }, (_, i) => { const x = GX0 + 0.3 + (i / 89) * (GX1 - GX0 - 0.6); return [x, Math.max(top(x), roofY(x, L)) ]; }), ...Array.from({ length: 90 }, (_, i) => { const x = GX1 - 0.3 - (i / 89) * (GX1 - GX0 - 0.6); return [x, bottom(x) + 0.12]; })], true);
    const g = ctx.createLinearGradient(0, -1.3, 0, L.ridge);
    g.addColorStop(0, "#3e3022"); g.addColorStop(0.5, "#5c4630"); g.addColorStop(1, "#6e5639");
    a.wash(inner, g, 1, 0); a.bloom(inner, 0.6);
    // 먼 쪽 안벽 널 줄
    const rib = new Path2D();
    for (let x = CX0 + 0.6; x < CX1; x += 1.2) { rib.moveTo(x, bottom(x) + 0.15); rib.lineTo(x, DECK); }
    for (let k = 1; k < 7; k++) { rib.moveTo(CX0, -1.35 + (DECK + 1.35) * k / 7); rib.lineTo(CX1, -1.35 + (DECK + 1.35) * k / 7); }
    a.ink(rib, 0.6, "#21180f", 0.5);
    // 먼 쪽 방패판의 포 구멍 (빛이 들어옴)
    const farPorts = new Path2D();
    for (const g2 of GUNS) farPorts.rect(g2.x - 0.18, L.gunY - 0.18, 0.36, 0.36);
    for (const ox of OARS) farPorts.ellipse(ox + 0.2, L.oarY, 0.12, 0.09, 0, 0, 7);
    ctx.fillStyle = S.night ? "rgba(60,70,110,.9)" : "rgba(235,228,200,.95)"; ctx.fill(farPorts); a.ink(farPorts, 0.6, INK, 0.6);
    // 바닥 (저판)
    const floor = inkPoly([[CX0 - 1, -1.35], [CX1 + 1, -1.35], [CX1 + 1, -1.2], [CX0 - 1, -1.2]], { amp: 0.004, step: 0.2, seed: 61 });
    a.wash(floor, "#d5c19a", 1, 0); a.hatch(floor, { gap: 6, alpha: 0.5 }); a.ink(floor, 1);
    // 아래층 물건: 쌀가마, 무기 시렁, 화약통, 솥, 물동이
    hold(a);
    // 포판 (갑판) 잘린 면
    const deck = inkPoly([[CX0 - 1, DECK - 0.12], [CX1 + 1, DECK - 0.12], [CX1 + 1, DECK], [CX0 - 1, DECK]], { amp: 0.004, step: 0.2, seed: 62 });
    a.wash(deck, "#d5c19a", 1, 0); a.hatch(deck, { gap: 6, alpha: 0.5 }); a.ink(deck, 1.1);
    // 들보 끝 (가룡)
    const beams = new Path2D(); for (let x = CX0 + 1; x < CX1; x += 2.25) beams.rect(x - 0.12, DECK - 0.36, 0.24, 0.24);
    ctx.fillStyle = "#c9b38a"; ctx.fill(beams); a.ink(beams, 0.8);
    // 3층설: 가운데 갑판
    if (L.mid) {
      const md = inkPoly([[CX0 - 1, L.mid - 0.1], [CX1 + 1, L.mid - 0.1], [CX1 + 1, L.mid], [CX0 - 1, L.mid]], { amp: 0.004, step: 0.2, seed: 63 });
      a.wash(md, "#d5c19a", 1, 0); a.hatch(md, { gap: 6, alpha: 0.5 }); a.ink(md, 1.1);
    }
    // 2층설: 다락 (상포판)
    if (L.loft) {
      const lf = inkPoly([[-5.2, L.loft - 0.08], [2.6, L.loft - 0.08], [2.6, L.loft], [-5.2, L.loft]], { amp: 0.004, step: 0.2, seed: 64 });
      a.wash(lf, "#d5c19a", 1, 0); a.hatch(lf, { gap: 6, alpha: 0.5 }); a.ink(lf, 1);
      const posts = new Path2D(); for (const x of [-5.0, -1.3, 2.4]) { posts.moveTo(x, DECK); posts.lineTo(x, L.loft - 0.08); }
      a.ink(posts, 1.8, "#6b5238"); a.ink(posts, 0.5);
    }
    // 먼 벽에 건 것들: 화살 묶음, 등
    for (let k = 0; k < 6; k++) {
      const x = CX0 + 1.6 + k * 3.9, y = L.wallTop - 0.15;
      const ar = new Path2D(); for (let j = 0; j < 7; j++) { ar.moveTo(x + j * 0.05, y - 0.55); ar.lineTo(x + j * 0.05 + 0.08, y + 0.15); }
      a.ink(ar, 0.8, "#c9b38a", 0.9);
      const tie = new Path2D(); tie.moveTo(x - 0.05, y - 0.2); tie.lineTo(x + 0.42, y - 0.18); a.ink(tie, 1.6, "#b5452f");
    }
    for (const x of [-8.2, -2.4, 3.4, 9.0]) {
      const y = roofY(x, L) - 0.25;
      const cord = new Path2D(); cord.moveTo(x, y + 0.2); cord.lineTo(x, y - 0.25); a.ink(cord, 0.6);
      const lamp = new Path2D(); lamp.ellipse(x, y - 0.42, 0.13, 0.18, 0, 0, 7);
      ctx.fillStyle = S.night ? "#ffd27a" : "#e8c27a"; ctx.fill(lamp); a.ink(lamp, 0.6);
    }
    // 사다리
    ladder(a, LAD_X - 0.3, -1.2, LAD_X - 0.3, DECK);
    if (L.mid) ladder(a, LAD_X + 0.5, DECK, LAD_X + 0.5, L.mid);
    if (L.loft) ladder(a, 2.0, DECK, 2.0, L.loft);
    // 총통
    for (const g2 of GUNS) drawGun(a, g2, L);
    // 덮개 안쪽 잘린 면 (지붕 두께)
    const shell = [];
    for (let x = CX0 - 0.5; x <= CX1 + 0.5; x += 0.3) shell.push([x, roofY(x, L)]);
    for (let x = CX1 + 0.5; x >= CX0 - 0.5; x -= 0.3) shell.push([x, roofY(x, L) - 0.16]);
    const sh = inkPoly(shell, { amp: 0.005, step: 0.2, seed: 65 });
    a.wash(sh, "#d5c19a", 1, 0); a.hatch(sh, { gap: 6, alpha: 0.55 }); a.ink(sh, 1.1);
    // 등 위 칼송곳 (단면에서도)
    const sp = new Path2D();
    for (let x = CX0; x < CX1; x += 0.55) { const y = roofY(x, L); sp.moveTo(x - 0.07, y); sp.lineTo(x + 0.03, y + 0.32); sp.lineTo(x + 0.07, y); }
    ctx.fillStyle = "#c9ccd0"; ctx.fill(sp); a.ink(sp, 0.6, INK, 0.9);
  }

  function hold(a) {
    const y0 = -1.2;
    const r = rng(81);
    // 쌀가마
    for (let i = 0; i < 7; i++) {
      const x = -11.6 + (i % 4) * 0.62 + (i > 3 ? 0.3 : 0), y = y0 + (i > 3 ? 0.42 : 0);
      const p = toPath(wobble(Array.from({ length: 12 }, (_, k) => { const an = (k / 12) * Math.PI * 2; return [x + 0.3 + Math.cos(an) * 0.3, y + 0.22 + Math.sin(an) * 0.2]; }), { closed: true, amp: 0.01, step: 0.05, seed: 90 + i }), true);
      a.wash(p, "#d8c08a", 1, 0); a.ink(p, 0.7);
    }
    // 무기 시렁 (활, 창)
    const rack = new Path2D(); rack.moveTo(-2.8, y0); rack.lineTo(-2.8, 0.7); rack.moveTo(-0.6, y0); rack.lineTo(-0.6, 0.7); rack.moveTo(-2.9, 0.1); rack.lineTo(-0.5, 0.1); rack.moveTo(-2.9, 0.55); rack.lineTo(-0.5, 0.55);
    a.ink(rack, 2, "#6b5238"); a.ink(rack, 0.5);
    const spears = new Path2D(); for (let k = 0; k < 6; k++) { const x = -2.6 + k * 0.36; spears.moveTo(x, y0 + 0.02); spears.lineTo(x + 0.1, 0.8); }
    a.ink(spears, 1, "#8a6a48"); 
    const tips = new Path2D(); for (let k = 0; k < 6; k++) { const x = -2.5 + k * 0.36; tips.moveTo(x - 0.04, 0.78); tips.lineTo(x, 0.92); tips.lineTo(x + 0.04, 0.78); }
    ctx.fillStyle = "#c9ccd0"; ctx.fill(tips); a.ink(tips, 0.5);
    for (let k = 0; k < 3; k++) { const bow = new Path2D(); bow.arc(-1.8 + k * 0.45, 0.32, 0.26, -1.1, 1.1); a.ink(bow, 1.3, "#5a3a22"); }
    // 화약통, 철환
    for (let i = 0; i < 4; i++) { const x = 2.4 + i * 0.5; const b = inkPoly(rect(x, y0, 0.4, 0.5), { amp: 0.006, step: 0.06, seed: 100 + i }); a.wash(b, "#6b4f35", 1, 0); a.ink(b, 0.8); const hoop = new Path2D(); hoop.moveTo(x, y0 + 0.15); hoop.lineTo(x + 0.4, y0 + 0.15); hoop.moveTo(x, y0 + 0.36); hoop.lineTo(x + 0.4, y0 + 0.36); a.ink(hoop, 0.6); }
    const balls = []; for (let i = 0; i < 9; i++) balls.push([4.6 + (i % 5) * 0.14 + (i > 4 ? 0.07 : 0), y0 + 0.07 + (i > 4 ? 0.12 : 0)]);
    a.dots(balls, Math.max(1.5, 0.07 * api.cam.s), "#33302c", 1);
    // 솥과 불
    const pot = new Path2D(); pot.ellipse(-4.0, y0 + 0.35, 0.36, 0.26, 0, 0, 7);
    const stove = inkPoly(rect(-4.4, y0, 0.8, 0.2), { seed: 110 }); a.wash(stove, "#9d8a70", 1, 0); a.ink(stove, 0.7);
    ctx.fillStyle = "#2d2a27"; ctx.fill(pot); a.ink(pot, 0.7);
    const fl = 0.08 + Math.abs(Math.sin(sheet.time * 9)) * 0.05; ctx.fillStyle = "rgba(240,150,60,.9)"; ctx.beginPath(); ctx.ellipse(-4.0, y0 + 0.12, 0.18, fl, 0, 0, 7); ctx.fill();
    for (let k = 0; k < 4; k++) { const life = (sheet.time * 0.4 + k / 4) % 1; ctx.fillStyle = `rgba(235,230,220,${0.35 * (1 - life)})`; ctx.beginPath(); ctx.arc(-4.0 + Math.sin(life * 7) * 0.1, y0 + 0.65 + life * 1.0, 0.12 + life * 0.25, 0, 7); ctx.fill(); }
    // 물동이
    for (let i = 0; i < 3; i++) { const j = new Path2D(); j.ellipse(-6.2 + i * 0.5, y0 + 0.28, 0.2, 0.28, 0, 0, 7); ctx.fillStyle = "#9a6a48"; ctx.fill(j); a.ink(j, 0.7); }
    // 잠자리 거적
    for (const x of [-8.9, -7.6, 7.3]) { const m = inkPoly(rect(x, y0, 1.25, 0.05), { seed: x * 3 }); a.wash(m, "#c8a865", 1, 0); a.ink(m, 0.5); }
  }

  function ladder(a, x0, y0, x1, y1) {
    const p = new Path2D(); p.moveTo(x0 - 0.18, y0); p.lineTo(x1 - 0.18, y1 + 0.3); p.moveTo(x0 + 0.18, y0); p.lineTo(x1 + 0.18, y1 + 0.3);
    for (let y = y0 + 0.25; y < y1 + 0.2; y += 0.3) { p.moveTo(x0 - 0.18, y); p.lineTo(x0 + 0.18, y); }
    a.ink(p, 2, "#9a7a52"); a.ink(p, 0.5, INK, 0.7);
  }

  function drawGun(a, g, L) {
    const y = L.gunFloor, big = g.kind === "천자총통" ? 1.3 : g.kind === "지자총통" ? 1.1 : g.kind === "현자총통" ? 0.85 : 0.6;
    const rec = g.recoil;
    const x = g.x + rec * 0.35;
    // 포가 (나무 받침)
    const cart = inkPoly([[x - 0.1, y], [x + big * 0.9, y], [x + big * 0.85, y + 0.32], [x + 0.05, y + 0.42]], { amp: 0.004, step: 0.06, seed: g.x * 7 });
    a.wash(cart, "#8a6a48", 1, 0); a.ink(cart, 0.8);
    // 포신 (앞=왼쪽, 먼 쪽 포 구멍을 향하지만 그림에선 옆으로)
    const by = L.gunY - 0.02;
    const barrel = new Path2D();
    barrel.moveTo(x - 0.15, by + 0.09 * big); barrel.lineTo(x + big, by + 0.12 * big); barrel.lineTo(x + big, by - 0.12 * big); barrel.lineTo(x - 0.15, by - 0.09 * big); barrel.closePath();
    ctx.fillStyle = "#4b4a45"; ctx.fill(barrel); a.ink(barrel, 0.9);
    const rings = new Path2D(); for (let k = 1; k < 5; k++) { const rx = x - 0.15 + (big + 0.15) * (k / 5); rings.moveTo(rx, by + 0.11 * big); rings.lineTo(rx, by - 0.11 * big); }
    a.ink(rings, 0.6, "#c9c4b8", 0.7);
    // 받침과 포신 잇는 다리
    const leg = new Path2D(); leg.moveTo(x + big * 0.3, y + 0.38); leg.lineTo(x + big * 0.35, by - 0.08); leg.moveTo(x + big * 0.7, y + 0.33); leg.lineTo(x + big * 0.7, by - 0.08);
    a.ink(leg, 1.6, "#6b5238");
    if (api.cam.s > 60) a.text(g.kind, x + big / 2, by + 0.32, { size: 13, font: "Nanum Pen Script", weight: 400, col: "#f1e6cc" });
  }

  function drawCutEdges(a, L) {
    // 들쭉날쭉한 잘린 테두리
    for (const cx of [CX0, CX1]) {
      const pts = [];
      const yTop = roofY(cx, L) + 0.1;
      for (let y = bottom(cx) - 0.05; y <= yTop; y += 0.18) pts.push([cx + (noise1(y * 3, cx) * 0.22) * (cx < 0 ? 1 : -1), y]);
      a.ink(toPath(pts), 1.6, INK, 0.95);
    }
    // 잘린 선체 아래 (바닥)
    const b = inkLine([[CX0, bottom(CX0)], [CX1, bottom(CX1)]], { seed: 71 }); a.ink(b, 1.3);
  }

  function drawDragon(a, L) {
    const x0 = RX0 + 0.1, y0 = L.wallTop - 0.4 + 0.25;
    const fire = sheet.time - S.fireT;
    const recoil = fire > 0 && fire < 0.6 ? (0.6 - fire) * 0.25 : 0;
    ctx.save(); ctx.translate(x0 + recoil, y0); ctx.scale(1.3, 1.3);
    // 목
    const neck = toPath(wobble([[0.4, -0.35], [-0.5, -0.15], [-1.15, 0.25], [-1.6, 0.55], [-1.95, 0.6], [-2.2, 0.42], [-2.25, 0.15], [-1.75, 0.05], [-1.2, -0.2], [-0.7, -0.55], [0.3, -0.75]], { closed: true, amp: 0.015, step: 0.12, seed: 77 }), true);
    a.wash(neck, "#5d7a5e", 1, 0); a.bloom(neck, 0.5);
    // 비늘
    const sc = new Path2D(); for (let k = 0; k < 9; k++) { const t = k / 9; const sx = 0.2 - t * 1.6, sy = -0.5 + t * 0.6; sc.moveTo(sx + 0.1, sy); sc.arc(sx, sy, 0.1, 0, Math.PI); }
    a.ink(sc, 0.6, "#2c3e2e", 0.7);
    a.ink(neck, 1.2);
    // 머리
    const head = toPath(wobble([[-1.6, 0.55], [-1.9, 0.95], [-2.5, 1.0], [-2.95, 0.8], [-3.05, 0.55], [-2.7, 0.45], [-2.95, 0.3], [-3.0, 0.08], [-2.55, 0.02], [-2.2, 0.15]], { closed: true, amp: 0.012, step: 0.1, seed: 78 }), true);
    a.wash(head, "#6c8a66", 1, 0); a.ink(head, 1.2);
    // 입 (포구) 과 이빨
    const mouth = new Path2D(); mouth.ellipse(-2.92, 0.4, 0.14, 0.12, 0, 0, 7);
    ctx.fillStyle = "#2a1a12"; ctx.fill(mouth); a.ink(mouth, 0.7);
    const teeth = new Path2D(); for (let k = 0; k < 4; k++) { const tx = -2.85 + k * 0.12; teeth.moveTo(tx, 0.5); teeth.lineTo(tx + 0.04, 0.42); teeth.lineTo(tx + 0.08, 0.5); }
    ctx.fillStyle = "#f3ecdc"; ctx.fill(teeth);
    // 눈, 뿔, 갈기, 수염
    ctx.fillStyle = "#e9c14a"; ctx.beginPath(); ctx.arc(-2.3, 0.78, 0.1, 0, 7); ctx.fill(); a.ink((() => { const p = new Path2D(); p.arc(-2.3, 0.78, 0.1, 0, 7); return p; })(), 0.6);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-2.32, 0.78, 0.04, 0, 7); ctx.fill();
    const horn = new Path2D(); horn.moveTo(-2.0, 0.95); horn.quadraticCurveTo(-1.7, 1.4, -1.25, 1.45); horn.moveTo(-2.2, 0.98); horn.quadraticCurveTo(-2.0, 1.35, -1.6, 1.55);
    a.ink(horn, 2.2, "#d9c9a0"); a.ink(horn, 0.5);
    const mane = new Path2D(); for (let k = 0; k < 7; k++) { const mx = -1.5 + k * 0.22, my = 0.55 - k * 0.12; mane.moveTo(mx, my); mane.quadraticCurveTo(mx + 0.2, my + 0.35, mx + 0.45, my + 0.2); }
    a.ink(mane, 1.4, "#b5452f", 0.9);
    const beard = new Path2D(); beard.moveTo(-2.7, 0.05); beard.quadraticCurveTo(-2.9, -0.25, -2.6, -0.45); beard.moveTo(-2.5, 0.05); beard.quadraticCurveTo(-2.6, -0.2, -2.35, -0.35);
    a.ink(beard, 1.2, "#b5452f", 0.9);
    ctx.restore();
    // 연기 (용머리)
    const sm = sheet.time - S.smokeT;
    if (sm > 0 && sm < 12) {
      for (let k = 0; k < 18; k++) {
        const life = (sm * 0.5 + k / 18) % 1; if (sm < k * 0.15) continue;
        const px = x0 - 2.95 - life * 6 - Math.sin(life * 5 + k) * 0.4, py = y0 + 0.4 + life * 3.2 + Math.sin(k) * 0.2, r = 0.25 + life * 1.3;
        ctx.fillStyle = `rgba(120,118,110,${0.35 * (1 - life) * Math.min(1, (12 - sm) / 2)})`; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
      }
    }
  }

  function drawRudder(a) {
    const x = GX1 - 0.2;
    const p = inkPoly([[x - 0.3, 0.9], [x + 0.1, 0.9], [x + 0.25, -1.4], [x + 1.6, -1.55], [x + 1.4, -2.3], [x - 0.35, -2.1]], { amp: 0.01, step: 0.12, seed: 88 });
    a.wash(p, "#7a5a3a", 1, 0); a.bloom(p, 0.4); a.ink(p, 1.1);
    const tiller = inkLine([[x - 0.1, 1.4], [x - 0.1, 2.0], [x - 1.4, 2.25]], { seed: 89 }); a.ink(tiller, 2.4, "#6b5238"); a.ink(tiller, 0.5);
  }

  function drawFlags(a, L) {
    const t = sheet.time;
    for (const [x, col, hgt] of [[11.2, "#b5452f", 3.2], [-9.0, "#2f4a6b", 2.4], [13.3, "#e9c14a", 2.2]]) {
      const y0 = roofY(x, L) + (top(x) - DECK) * 0.6;
      const pole = inkLine([[x, y0], [x, y0 + hgt]], { seed: x }); a.ink(pole, 1.8, "#5a4026"); 
      const f = new Path2D(); f.moveTo(x, y0 + hgt);
      for (let k = 0; k <= 8; k++) { const u = k / 8; f.lineTo(x + u * 1.4, y0 + hgt - 0.05 + Math.sin(t * 3 + u * 4) * 0.12 * u); }
      for (let k = 8; k >= 0; k--) { const u = k / 8; f.lineTo(x + u * 1.4, y0 + hgt - 0.8 + Math.sin(t * 3 + u * 4) * 0.12 * u + u * 0.1); }
      f.closePath();
      a.wash(f, col, 0.95, 0); a.ink(f, 0.8);
    }
  }

  function oarGeom(ox, L, near) {
    const ph = rowPhase() + ox * 0.0;
    const sw = Math.sin(ph * Math.PI * 2);
    const py = L.oarY + (near ? (top(ox) - DECK) * 0.3 : 0);
    const len = 7.4;
    const ang = -0.46 + sw * 0.03;
    const dx = Math.cos(ang) * len * 0.42 + sw * 0.55, dy = Math.sin(ang) * len;
    return { px: ox, py, tx: ox + dx, ty: py + dy, sw };
  }
  function drawNearOars(a, L) {
    for (const ox of OARS) {
      const o = oarGeom(ox, L, true);
      ctx.save(); if (!S.cover && ox > CX0 && ox < CX1) ctx.globalAlpha = 0.4;
      const shaft = toPath([[o.px, o.py], [o.tx, o.ty]]);
      a.ink(shaft, 3.2, "#8a6a48", 1); a.ink(shaft, 0.6, INK, 0.8);
      // 노 날 (물속에서 비틀림)
      const bw = 0.16 + Math.abs(o.sw) * 0.14;
      const blade = new Path2D();
      const ux = (o.tx - o.px), uy = (o.ty - o.py), L2 = Math.hypot(ux, uy), nx = -uy / L2, ny = ux / L2;
      const bx = o.px + ux * 0.72, by = o.py + uy * 0.72;
      blade.moveTo(bx + nx * bw * 0.4, by + ny * bw * 0.4); blade.lineTo(o.tx + nx * bw, o.ty + ny * bw); blade.lineTo(o.tx - nx * bw, o.ty - ny * bw); blade.lineTo(bx - nx * bw * 0.4, by - ny * bw * 0.4); blade.closePath();
      a.wash(blade, "#9d7b55", 1, 0); a.ink(blade, 0.7);
      // 물보라
      if (S.row > 0) {
        const wx = o.px + ux * ((-LIFT - o.py) / uy);
        ctx.fillStyle = "rgba(250,248,240,.8)";
        for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(wx + (k - 1.5) * 0.15 + o.sw * 0.1, 0.04 - LIFT + Math.abs(Math.sin(sheet.time * 6 + k + ox)) * 0.08 * S.row, 0.06, 0, 7); ctx.fill(); }
      }
      ctx.restore();
    }
  }
  function drawFarSideOars(a, L) {
    // 반대쪽 노 (배 뒤로 비침)
    for (const ox of OARS) {
      const o = oarGeom(ox + 0.25, L, false);
      const shaft = toPath([[o.px + 0.2, o.py - 0.2], [o.tx - 0.6, o.ty + 0.3]]);
      a.ink(shaft, 2.4, "#6b5238", 0.55);
    }
  }

  function drawMastAndSail(a, L, part) {
    if (!S.sail) return;
    const x = -1.0;
    if (part === "back") return;
    const mast = inkLine([[x, -1.2], [x, 15.5]], { seed: 91 });
    a.ink(mast, 4.5, "#7a5a3a"); a.ink(mast, 0.8);
    const sl = new Path2D();
    const bill = Math.sin(sheet.time * 0.9) * 0.15;
    sl.moveTo(x - 3.9, 14.8); sl.lineTo(x + 2.9, 14.9); sl.lineTo(x + 3.3 + bill, L.ridge + 1.2); sl.lineTo(x - 4.3 + bill, L.ridge + 1.1); sl.closePath();
    a.wash(sl, "#eadfc4", 0.97, 0); a.bloom(sl, 0.5);
    const bat = new Path2D(); for (let k = 1; k < 9; k++) { const t = k / 9; const y = 14.85 + (L.ridge + 1.15 - 14.85) * t; bat.moveTo(x - 3.9 - 0.4 * t + bill * t, y); bat.lineTo(x + 2.9 + 0.4 * t + bill * t, y + 0.05); }
    a.ink(bat, 1.4, "#7a5a3a", 0.9); a.ink(sl, 1.1);
    const ropes = new Path2D(); ropes.moveTo(x, 15.4); ropes.lineTo(-14.5, top(-14.5) + 1.6); ropes.moveTo(x, 15.4); ropes.lineTo(14.2, top(14.2) + 1.8);
    a.ink(ropes, 0.6, INK, 0.6);
  }

  // 가로 단면 (배 허리)
  function drawTransverse(a, L) {
    if (!a.visible(SECX - 8, -4, SECX + 8, 6)) return;
    ctx.save(); ctx.translate(SECX, bob());
    const hw = (14.5 * CHEOK) / 2; // 허리 바닥 너비 14척 5촌
    const flare = 3.5;
    const hull = [[-hw, -1.35], [hw, -1.35], [flare, DECK], [flare + 0.9, DECK], [flare + 0.9, DECK + 0.14], [-flare - 0.9, DECK + 0.14], [-flare - 0.9, DECK], [-flare, DECK]];
    const inner = [[-hw + 0.14, -1.2], [hw - 0.14, -1.2], [flare - 0.13, DECK - 0.12], [-flare + 0.13, DECK - 0.12]];
    const innerP = inkPoly(inner, { seed: 201 });
    a.wash(innerP, "#4a3826", 1, 0); a.bloom(innerP, 0.5);
    const hullP = inkPoly(hull, { seed: 202 });
    ctx.save(); ctx.fillStyle = "#d5c19a"; ctx.fill(hullP, "nonzero"); ctx.restore();
    // 잘린 판재만 빗금 (안쪽을 덮어 다시 칠함)
    a.hatch(hullP, { gap: 6, alpha: 0.5 });
    a.wash(innerP, "#4a3826", 1, 0); a.bloom(innerP, 0.5);
    a.ink(hullP, 1.2); a.ink(innerP, 0.9);
    // 위층 벽과 덮개
    const wx = flare + 0.75;
    const shell = [[-wx, DECK + 0.14], [-wx, L.wallTop], [-wx + 0.9, L.wallTop + 0.7], [-1.2, L.ridge - 0.05], [0, L.ridge + 0.12], [1.2, L.ridge - 0.05], [wx - 0.9, L.wallTop + 0.7], [wx, L.wallTop], [wx, DECK + 0.14]];
    const shellIn = [[-wx + 0.14, DECK + 0.14], [-wx + 0.14, L.wallTop - 0.05], [-wx + 1.0, L.wallTop + 0.56], [-1.15, L.ridge - 0.2], [0, L.ridge - 0.04], [1.15, L.ridge - 0.2], [wx - 1.0, L.wallTop + 0.56], [wx - 0.14, L.wallTop - 0.05], [wx - 0.14, DECK + 0.14]];
    const sP = inkPoly(shell, { seed: 203 }), sI = inkPoly(shellIn, { seed: 204 });
    ctx.fillStyle = "#d5c19a"; ctx.fill(sP); a.hatch(sP, { gap: 6, alpha: 0.5 });
    a.wash(sI, "#5c4630", 1, 0); a.bloom(sI, 0.5);
    a.ink(sP, 1.2); a.ink(sI, 0.9);
    // 칼송곳
    const sp = new Path2D(); for (let k = -6; k <= 6; k++) { const t = k / 6; const x = t * (wx - 0.4); const y = t === 0 ? L.ridge + 0.12 : L.wallTop + 0.7 + (L.ridge - L.wallTop - 0.7) * (1 - Math.abs(t)) + 0.05; sp.moveTo(x - 0.06, y); sp.lineTo(x, y + 0.28); sp.lineTo(x + 0.06, y); }
    ctx.fillStyle = "#c9ccd0"; ctx.fill(sp); a.ink(sp, 0.5);
    // 갑판들
    const deck = inkPoly(rect(-flare + 0.1, DECK - 0.12, 2 * flare - 0.2, 0.12), { seed: 205 }); a.wash(deck, "#d5c19a", 1, 0); a.hatch(deck, { gap: 6, alpha: 0.5 }); a.ink(deck, 0.9);
    if (L.mid) { const md = inkPoly(rect(-wx + 0.14, L.mid - 0.1, 2 * wx - 0.28, 0.1), { seed: 206 }); a.wash(md, "#d5c19a", 1, 0); a.hatch(md, { gap: 6, alpha: 0.5 }); a.ink(md, 0.9); }
    if (L.loft) { const lf = inkPoly(rect(-1.4, L.loft - 0.08, 2.8, 0.08), { seed: 207 }); a.wash(lf, "#d5c19a", 1, 0); a.ink(lf, 0.9); const po = new Path2D(); po.moveTo(-1.3, DECK); po.lineTo(-1.3, L.loft - 0.08); po.moveTo(1.3, DECK); po.lineTo(1.3, L.loft - 0.08); a.ink(po, 1.6, "#6b5238"); }
    // 노 (양쪽), 포 구멍
    const ph = Math.sin(rowPhase() * Math.PI * 2);
    for (const sd of [-1, 1]) {
      const px = sd * wx, py = L.oarY;
      const oar = toPath([[px - sd * 1.1, py + 0.35], [px + sd * 2.6 + ph * 0.1 * sd, -0.9]]);
      a.ink(oar, 3, "#8a6a48"); a.ink(oar, 0.5);
      const port = new Path2D(); port.rect(sd * wx - 0.08, L.gunY - 0.18, 0.16, 0.36); ctx.fillStyle = S.night ? "#2a3150" : "#efe4c8"; ctx.fill(port); a.ink(port, 0.6);
      // 격군 / 포수 / 사부
      drawPerson(a, { x: px - sd * 1.15 + ph * 0.06 * sd, y: DECK, h: 1.56, facing: sd, pose: S.seated ? "sit" : "work", phase: rowPhase(), outfit: OUT.rower });
      drawPerson(a, { x: px - sd * 1.75 + ph * 0.06 * sd, y: DECK, h: 1.56, facing: sd, pose: S.seated ? "sit" : "work", phase: rowPhase() + 0.1, outfit: OUT.rower2 });
      if (L.mid) drawPerson(a, { x: sd * (wx - 0.7), y: L.mid, h: 1.6, facing: sd, pose: "point", outfit: OUT.gunner });
      else drawPerson(a, { x: sd * (wx - 2.4), y: DECK, h: 1.6, facing: sd, pose: "point", outfit: OUT.gunner });
    }
    if (L.loft) drawPerson(a, { x: 0.3, y: L.loft, h: 1.6, facing: 1, pose: "kneel", outfit: OUT.archer });
    else drawPerson(a, { x: 0.2, y: L.mid, h: 1.6, facing: -1, pose: "point", outfit: OUT.archer });
    // 아래층
    drawPerson(a, { x: -0.6, y: -1.2, h: 1.55, facing: 1, pose: "sit", outfit: OUT.rest });
    for (let i = 0; i < 3; i++) { const p = new Path2D(); p.ellipse(0.7 + i * 0.45, -0.95, 0.22, 0.25, 0, 0, 7); ctx.fillStyle = "#d8c08a"; ctx.fill(p); a.ink(p, 0.6); }
    ctx.restore();
    // 물 (단면 앞)
    a.text("가로 단면 · 배 허리", SECX, -2.3, { wsize: 0.55, font: "Nanum Myeongjo", weight: 800, min: 10, max: 30 });
    a.text(S.theory === "2" ? "2층 구조설 (복원안)" : "3층 구조설 (복원안)", SECX, -2.95, { wsize: 0.42, font: "Nanum Pen Script", weight: 400, col: "#b5452f", min: 10, max: 26 });
  }

  // 4) 사람 (안쪽)
  sheet.layer((a) => {
    const L = lay();
    const show = !S.cover;
    ctx.save(); ctx.translate(0, bob()); ctx.rotate(pitch());
    ctx.save(); ctx.beginPath(); ctx.rect(CX0, -5, CX1 - CX0, 20); ctx.clip();
    for (const p of people) {
      p.visible = show && !(p.kind === "archer" && false);
      if (!show) continue;
      if (p.kind === "rower") {
        const o = oarGeom(OARS[p.oar], L, false);
        const ph = rowPhase();
        p.pose = S.seated ? "sit" : "work";
        p.phase = ph + p.k * 0.03;
        p.x = OARS[p.oar] + 0.45 + p.k * 0.44 + Math.sin(ph * Math.PI * 2) * 0.08;
        p.y = DECK;
        p.h = S.seated ? 1.58 : 1.58;
        // 노 손잡이 (안쪽 노대)와 앉는 널
        if (p.k === 0 && S.seated) { const bench = inkPoly(rect(OARS[p.oar] + 0.25, DECK, 1.35, 0.62), { amp: 0.004, step: 0.1, seed: p.oar * 13 }); a.wash(bench, "#7a5a3a", 1, 0); a.ink(bench, 0.7); }
        if (p.k === 0) {
          const loom = toPath([[OARS[p.oar], L.oarY], [OARS[p.oar] + 1.6 + Math.sin(ph * Math.PI * 2) * 0.12, S.seated ? DECK + 0.55 : DECK + 1.0]]);
          a.ink(loom, 3, "#8a6a48"); a.ink(loom, 0.5);
        }
        ctx.save(); ctx.globalAlpha = 1 - p.k * 0.18;
        drawPerson(a, p);
        ctx.restore();
        continue;
      }
      if (p.kind === "gunner") {
        const g = GUNS[p.gun];
        p.y = L.gunFloor; p.x = g.x + 0.95 + g.recoil * 0.3;
        const fire = sheet.time - S.fireT - p.gun * 0.35;
        p.pose = fire > -1.2 && fire < 0 ? "kneel" : fire >= 0 && fire < 1.2 ? "bow" : "work";
        p.phase += 0.016;
        if (S.theory === "2" && Math.abs(p.x - OARS.reduce((b, ox) => (Math.abs(ox + 1 - p.x) < Math.abs(b + 1 - p.x) ? ox : b), 99) - 1) < 0.1) p.x += 0.2;
      }
      if (p.kind === "archer") { p.y = L.loft || L.mid; }
      if (p.kind === "officer") { p.y = L.mid ? L.mid : DECK; }
      if (p.kind === "sleeper") {
        ctx.save(); ctx.translate(p.x, -1.13); ctx.rotate(-Math.PI / 2);
        drawPerson(a, { ...p, x: 0, y: 0, pose: "stand" });
        ctx.restore();
        // zZ
        const z = (sheet.time * 0.5 + p.x) % 1;
        a.text("z", p.x + 0.9 + z * 0.3, -0.6 + z * 0.6, { wsize: 0.25, font: "Nanum Pen Script", weight: 400, alpha: 1 - z, min: 8 });
        continue;
      }
      drawPerson(a, p);
    }
    ctx.restore();
    ctx.restore();
  });

  // 5) 앞 물결 (물에 잠긴 부분을 흐리게)
  sheet.layer((a) => {
    const t = sheet.time;
    const front = new Path2D();
    front.moveTo(-64, -9.5);
    for (let x = -64; x <= 64; x += 0.35) front.lineTo(x, wave(x + S.travel, t) - 0.02);
    front.lineTo(64, -9.5); front.closePath();
    ctx.save();
    { const clipP = new Path2D(); clipP.rect(-70, -20, 140, 50); if (!S.cover) clipP.rect(CX0, -1.3 + bob(), CX1 - CX0, 3); clipP.rect(SECX - 3.4, -1.36 + bob(), 6.8, 3); ctx.clip(clipP, "evenodd"); }
    ctx.globalAlpha = 0.42; ctx.fillStyle = S.night ? "#26385a" : "#6f9aa0"; ctx.fill(front); ctx.restore();
    const line = new Path2D();
    for (let x = -64; x <= 64; x += 0.35) { const y = wave(x + S.travel, t); x === -64 ? line.moveTo(x, y) : line.lineTo(x, y); }
    a.ink(line, 1.2, S.night ? "#c7d3e6" : "#2d4a52", 0.85);
    // 물결 무늬 (작은 갈고리)
    const curls = new Path2D();
    for (let i = 0; i < 70; i++) { const x = ((i * 3.7 + S.travel * 0.5) % 128) - 64, y = -0.5 - ((i * 7) % 11) * 0.7; curls.moveTo(x, y); curls.quadraticCurveTo(x + 0.3, y + 0.25, x + 0.6, y); }
    a.ink(curls, 0.7, S.night ? "#8ea0c0" : "#3d5a62", 0.35);
    // 뱃머리 물보라
    if (S.row > 0.5) {
      ctx.fillStyle = "rgba(250,248,240,.85)";
      for (let k = 0; k < 10; k++) { const life = (t * 1.5 + k / 10) % 1; ctx.beginPath(); ctx.arc(GX0 + 1 - life * 1.5 + Math.sin(k) * 0.2, 0.1 + Math.sin(life * Math.PI) * 0.5 * S.row * 0.6, 0.08 + 0.05 * Math.sin(k), 0, 7); ctx.fill(); }
      const wake = new Path2D(); for (let k = 0; k < 6; k++) { const x = GX1 + 1 + k * 1.6; wake.moveTo(x, 0.02); wake.quadraticCurveTo(x + 0.5, 0.18, x + 1.0, 0.02); }
      a.ink(wake, 1, "#f5f1e6", 0.9);
    }
  });

  // 6) 포 연기와 불꽃, 밤, 안개
  sheet.layer((a) => {
    const L = lay();
    const t = sheet.time - S.fireT;
    if (t > -1.5 && t < 14) {
      GUNS.forEach((g, i) => {
        const ft = t - i * 0.35;
        g.recoil = ft > 0 && ft < 0.8 ? Math.sin(Math.min(1, ft * 4) * Math.PI / 2) * (1 - ft / 0.8) : 0;
        if (ft < 0) return;
        const y = L.gunY + bob() + (top(g.x) - DECK) * 0.6;
        const inWin = !S.cover && g.x > CX0 && g.x < CX1;
        if (inWin) {
          for (let k = 0; k < 5; k++) { const life = Math.min(1, ft / 3) * (0.3 + k * 0.15); if (ft > 4) break; const px = g.x - 0.3 - life * 0.6, py = y + life * 0.7, r = 0.12 + life * 0.35; ctx.fillStyle = `rgba(232,228,218,${0.5 * Math.max(0, 1 - ft / 4)})`; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); }
        } else
        // 앞쪽 포 구멍 밖으로 나오는 연기 고리 (보는 쪽으로)
        for (let k = 0; k < 7; k++) {
          const life = Math.min(1, ft / 6) * (0.4 + k * 0.1);
          if (ft > 8 + k * 0.4) continue;
          const px = g.x - life * 2.5 - k * 0.3 + Math.sin(k * 2) * 0.3, py = y - 0.3 + life * 2.8 + k * 0.2, r = 0.3 + life * 1.1 + k * 0.08;
          ctx.fillStyle = `rgba(232,228,218,${0.55 * Math.max(0, 1 - ft / (9 + k * 0.4))})`; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
        }
        if (ft < 0.25) { ctx.save(); ctx.globalCompositeOperation = "lighter"; const gr = ctx.createRadialGradient(g.x, y, 0, g.x, y, 1.6); gr.addColorStop(0, "rgba(255,220,120,.95)"); gr.addColorStop(1, "rgba(255,140,40,0)"); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(g.x, y, 1.6, 0, 7); ctx.fill(); ctx.restore(); }
      });
      // 용머리 포
      const ft = t - 2.4;
      if (ft > 0 && ft < 0.3) { const x = RX0 - 2.8, y = L.wallTop + 0.25 + bob(); ctx.save(); ctx.globalCompositeOperation = "lighter"; const gr = ctx.createRadialGradient(x, y, 0, x, y, 1.4); gr.addColorStop(0, "rgba(255,220,120,.95)"); gr.addColorStop(1, "rgba(255,140,40,0)"); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 7); ctx.fill(); ctx.restore(); }
      if (ft > 0 && ft < 5) { const x = RX0 - 2.8 - ft * 6, y = L.wallTop + 0.25 + ft * 0.6 - ft * ft * 0.25; ctx.fillStyle = "#2d2a27"; ctx.beginPath(); ctx.arc(x, y, 0.12, 0, 7); ctx.fill(); }
    } else GUNS.forEach((g) => (g.recoil = 0));
    if (S.night) {
      a.screen((c) => { c.fillStyle = "rgba(20,28,58,.45)"; c.fillRect(0, 0, a.W, a.H); });
      // 등불
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (const x of [-7, -1, 5, 10]) { if (S.cover) break; const y = DECK + 1.3 + bob(); const gr = ctx.createRadialGradient(x, y, 0, x, y, 2.2); gr.addColorStop(0, "rgba(255,190,90,.45)"); gr.addColorStop(1, "rgba(255,190,90,0)"); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); }
      ctx.restore();
    }
    if (S.fog) {
      a.screen((c) => { const g = c.createLinearGradient(0, 0, 0, a.H); g.addColorStop(0, "rgba(240,236,226,.55)"); g.addColorStop(0.6, "rgba(240,236,226,.35)"); g.addColorStop(1, "rgba(240,236,226,.6)"); c.fillStyle = g; c.fillRect(0, 0, a.W, a.H); });
    }
  });

  // 7) 이름표, 치수
  const labelsOn = () => !root.querySelector(".pins").classList.contains("off");
  function leader(a, x, y, tx, ty, txt, col = INK) {
    y += LIFT; ty += LIFT;
    const p = new Path2D(); p.moveTo(x, y); p.lineTo(tx, ty); a.ink(p, 0.7, col, 0.75); a.dots([[x, y]], 2, col, 0.9);
    a.text(txt, tx + (tx > x ? a.px(5) : -a.px(5)), ty, { size: 21, font: "Nanum Pen Script", weight: 400, align: tx > x ? "left" : "right", col });
  }
  function dimH(a, x0, x1, y, label) {
    y += LIFT;
    const p = new Path2D(); const t = a.px(5);
    p.moveTo(x0, y); p.lineTo(x1, y); p.moveTo(x0 + t, y + t); p.lineTo(x0, y); p.lineTo(x0 + t, y - t); p.moveTo(x1 - t, y + t); p.lineTo(x1, y); p.lineTo(x1 - t, y - t);
    p.moveTo(x0, y - a.px(8)); p.lineTo(x0, y + a.px(8)); p.moveTo(x1, y - a.px(8)); p.lineTo(x1, y + a.px(8));
    a.ink(p, 0.8, "#7a3424", 0.9);
    a.text(label, (x0 + x1) / 2, y - a.px(10), { size: 13, col: "#7a3424" });
  }
  sheet.layer((a) => {
    if (!labelsOn()) return;
    const L = lay(), s = api.cam.s;
    const lc = S.night ? "#f1e6cc" : INK;
    if (s > 22 && !S.night) {
      dimH(a, -10.1, 10.1, -2.75, "바닥판(저판) 64척 8촌 ≈ 20.2m (1척 = 31.22cm로 환산)");
      dimH(a, GX0, GX1, -3.55, "맨 위 현판 113척 ≈ 35.3m");
    }
    if (s > 30) {
      leader(a, RX0 - 2.0, L.wallTop + 0.9, -17.0, L.ridge + 3.4, "용머리: 입으로 포를 쏘고 연기를 뿜었다고 해요", lc);
      leader(a, -6, roofY(-6, L) + 0.2, -8.5, L.ridge + 2.2, "덮개(개판)와 칼송곳", lc);
      leader(a, OARS[1], -0.9, -6.5, -2.0, "노 (보이는 쪽 10개, 통제영 거북선 기준)", lc);
      if (!S.cover) {
        leader(a, -10.7, -0.9, -14.5, -1.7, "아래층: 군량, 무기, 쉬는 곳", lc);
        leader(a, OARS[4] + 1, DECK + 0.9, -1, L.ridge + 1.4, S.theory === "2" ? "포판 위: 노 젓기와 포 쏘기를 함께" : "가운데층: 격군이 노를 저음", lc);
        if (L.mid) leader(a, GUNS[3].x, L.gunY, 5, L.ridge + 1.0, "위층: 포대", lc);
        if (L.loft) leader(a, -2, L.loft + 0.1, 3.5, L.ridge + 1.6, "다락(상포판): 관측, 활쏘기", lc);
      }
      leader(a, GX1 + 1.2, -1.8, 19.5, -2.4, "키 (축판 구멍에 꽂음)", lc);
    }
  });

  // ---------- 매 프레임 ----------
  sheet.onTick((dt) => {
    S.travel += dt * S.row * 1.6;
    for (const p of people) if (p.step) p.step(dt);
    for (const f of fleet) {}
  });

  // ---------- 핀 ----------
  const PIN = (n, x, y, title, text, fig, opt = {}) => sheet.pin({ n, x, y: y + LIFT, title, text, fig, zoom: opt.zoom, when: opt.when });
  PIN(1, -18.2, 2.5, "용머리", "이순신은 1592년 장계에서 앞에 용머리를 달아 그 입으로 대포를 쏘게 했다고 적었어요. 1795년 『이충무공전서』의 거북선에서는 거북머리로 바뀌어 연기를 토하게 했다고 설명돼요.", "장계: 용의 입으로 현자철환을 위로 쏨", { zoom: 6 });
  PIN(2, -4, 3.3, "덮개와 칼송곳", "배 위를 판자로 덮고 칼과 송곳을 꽂아 적이 뛰어오르지 못하게 했어요. 『선조수정실록』에는 판목을 덮고 칼과 송곳을 꽂았다고만 나오고, 철로 덮었다는 말은 없어요.", "", { zoom: 6 });
  PIN(3, -8.5, -1.0, "노와 격군", "판옥선 계열 배는 노 한 자루에 4~5명이 붙었다고 알려져요. 『이충무공전서』의 통제영 거북선은 노가 좌우 각 10개, 전라좌수영 거북선은 각 8개예요. 배에 탄 사람 가운데 노 젓는 격군이 가장 많았어요.", "통제영 거북선: 좌우 10개씩", { zoom: 6 });
  PIN(4, -9.6, 1.9, "총통", "천자, 지자, 현자, 황자총통을 실었어요. 임진왜란 때 거북선의 포 구멍은 14개였다는 설명이 있고, 1795년 그림의 거북선은 훨씬 많아져요. 그림의 총통 배치는 설명을 위한 예시예요.", "", { zoom: 4.5, when: () => !S.cover });
  PIN(5, -6.4, -0.6, "아래층", "쉬는 군사, 군량, 무기를 두는 곳이었다고 봐요. 『이충무공전서』는 군사들이 쉴 때는 포판 아래에 있고, 싸울 때는 포판 위로 올라와 총구멍마다 대포를 걸고 쏜다고 설명해요.", "", { zoom: 4.5, when: () => !S.cover });
  PIN(6, 0.5, 2.6, "몇 층이었을까", "2층설은 『이충무공전서』의 설명을 따라 포판 아래(1층)와 위(2층)로 봐요. 3층설은 1976년 남천우 교수가 처음 주장했는데, 노 젓는 사람과 포 쏘는 사람이 한 층에 있으면 너무 불편하다는 점을 들었어요. 2026년 국립해양유산연구소 보고서는 두 거북선을 다락(상포판)이 있는 2층 구조로 봤어요.", "장면 바꾸기에서 비교해 보세요", { zoom: 7, when: () => !S.cover });
  PIN(7, GX1 + 0.9, -1.8, "키", "고물 판(축판)의 여섯째 판자 가운데에 지름 1자 2치 구멍을 뚫어 키를 꽂았다고 『이충무공전서』에 적혀 있어요.", "", { zoom: 5 });
  PIN(8, 0, -1.25, "바닥판 (저판)", "밑바닥 판은 10쪽을 이어 붙였고 길이 64척 8촌, 너비는 머리 12척, 허리 14척 5촌, 꼬리 10척 6촌이에요. 바닥이 평평한 한선이라 물이 얕은 남해안에서 쓰기 좋았다고 해요.", "64척 8촌", { zoom: 7 });
  PIN(9, SECX, -0.4, "가로 단면", "배 허리를 가로로 자른 모습이에요. 바닥 너비는 14척 5촌(약 4.5m)을 따랐고, 위쪽 높이와 벽 모양은 학설을 비교하기 위한 그림이에요.", "", { zoom: 9 });

  // ---------- 장면 바꾸기 ----------
  const note = (title, text) => sheet.showNote({ no: "장면", title, text });
  const setTheory = (t) => { S.theory = t; sheet.setDrawing(`세로 단면도 · ${t === "2" ? "2층 구조설" : "3층 구조설"}`); };
  sheet.setActions([
    { label: "2층 구조설로 보기", sub: "『이충무공전서』 설명, 2026년 연구소 보고서", run: () => { setTheory("2"); note("2층 구조설", "포판 아래 1층은 쉬는 곳과 무기고, 포판 위 2층에서 노를 젓고 포를 쏴요. 가운데에 다락(상포판)을 두어 관측하거나 활을 쏜다는 해석이에요. 노꾼과 포수가 같은 층이라 비좁다는 비판도 있어요."); } },
    { label: "3층 구조설로 보기", sub: "1976년 남천우 교수가 처음 제기", run: () => { setTheory("3"); note("3층 구조설", "1층은 침실과 군량, 무기고, 2층에는 사부와 격군, 3층에는 포대를 둔다는 설명이에요. 판옥선도 여러 층인데 거북선만 2층이면 오히려 퇴보라는 주장이 바탕이에요."); } },
    { label: "앉아서 젓기 / 서서 젓기", sub: "노 젓는 자세도 연구 대상이에요", run: () => { S.seated = !S.seated; note(S.seated ? "앉아서 젓기" : "서서 젓기", S.seated ? "2026년 국립해양유산연구소 보고서는 덮개로 막힌 배 안에서는 서서 젓기 어렵다고 보고, 앉아서 저었을 가능성에 무게를 뒀어요." : "영화나 복원선에서 흔히 보는 모습이에요. 서서 저으면 힘을 싣기 좋지만, 덮개 아래 높이가 넉넉해야 해요."); } },
    { label: "노 천천히", sub: "항해할 때", run: () => { S.row = 0.6; } },
    { label: "돌격!", sub: "노를 빠르게", run: () => { S.row = 2.2; note("돌격", "거북선은 적진 한가운데로 먼저 뛰어들어 진형을 흐트러뜨리는 돌격선이었어요. 사천해전(1592년 5월 29일)에서 처음 싸움에 나섰어요."); } },
    { label: "포 쏘기", sub: "천자총통부터 차례로", run: () => { S.fireT = sheet.time; if (sheet.speed === 0) sheet.setSpeed(1); } },
    { label: "용머리 연기", sub: "적의 눈을 가리는 연기", run: () => { S.smokeT = sheet.time; note("용머리 연기", "『이충무공전서』(1795)는 거북머리 아래로 연기를 토하게 했다고 적었어요. 무엇을 태웠는지는 기록마다 다르고 확실하지 않아요."); } },
    { label: "돛 올리기 / 내리기", sub: "통제영 거북선은 돛대를 세우고 눕혔어요", run: () => { S.sail = !S.sail; note("돛", "연구소 보고서에 따르면 통제영 거북선은 돛대를 세우거나 눕히는 방식이고, 전라좌수영 거북선은 돛대 없이 노 중심이에요. 『난중일기』 1592년 2월 8일에는 거북선에 쓸 돛베 29필을 받았다는 기록이 있어요."); } },
    { label: "철갑을 씌웠다면?", sub: "근거가 확실하지 않은 가정", run: () => { S.iron = !S.iron; note("철갑선 논쟁", S.iron ? "덮개를 쇠판으로 덮었다고 가정한 그림이에요. 임진왜란 당시 조선 쪽 기록에는 덮개가 철판이었다는 말이 없고, 무게와 녹 문제로 부정적인 학자가 많아요. 다만 얇은 쇠판을 붙였을 가능성을 주장하는 사람도 있어요." : "다시 나무 덮개로 돌아왔어요."); } },
    { label: "겉 덮기 / 속 보기", sub: "잘라 낸 창을 열고 닫아요", run: () => { S.cover = !S.cover; } },
    { label: "낮 ↔ 밤", sub: "", run: () => { S.night = !S.night; } },
    { label: "안개", sub: "한산도 앞바다의 새벽처럼", run: () => { S.fog = !S.fog; } },
    { label: "가로 단면 보기", sub: "배 허리를 가로로 자른 그림", run: () => sheet.flyTo({ x: SECX, y: 1.3, h: 9 }, 1400) },
  ]);

  // ---------- 둘러보기 ----------
  sheet.setTour([
    { title: "바다 위의 거북선", text: "판옥선 위를 덮개로 덮고 칼송곳을 꽂은 돌격선이에요. 1592년 5월 29일 사천해전에서 처음 싸움에 나섰고, 한산도 해전에서도 큰 활약을 했어요. 지금 남은 실물은 없어서 모든 복원은 기록과 그림을 해석한 결과예요.", view: { x: 2, y: 1.6, h: 21 }, enter: () => { setTheory("2"); S.cover = false; S.row = 1; S.night = false; S.fog = false; } },
    { title: "용머리", text: "이순신의 장계에는 용머리 입으로 포를 쏘았다고 적혀 있어요. 200년 뒤 『이충무공전서』의 거북선은 거북머리로 연기를 토했다고 해요. 같은 이름의 배도 시대마다 달라졌어요.", view: { x: -17, y: 2.2, h: 6 }, enter: () => { S.smokeT = sheet.time; } },
    { title: "덮개와 칼송곳", text: "적군은 배에 뛰어올라 칼로 싸우는 데 익숙했어요. 덮개와 칼송곳은 그걸 막는 장치예요. 덮개가 쇠판이었는지는 확인되지 않았어요.", view: { x: -6, y: 2.8, h: 7 } },
    { title: "노 젓는 사람들", text: "배에 탄 사람 가운데 가장 많은 것이 격군이에요. 판옥선 계열 배는 노 한 자루에 4~5명이 붙었다고 알려져요. 노꾼을 눌러 따라가 보세요.", view: { x: -6, y: 0.4, h: 6.5 }, tag: "사람을 누르면 따라가요" },
    { title: "아래층", text: "쉬는 군사, 군량, 무기, 화약. 『이충무공전서』는 쉴 때는 포판 아래에 있다가 싸울 때 포판 위로 올라온다고 설명해요.", view: { x: -3, y: -0.4, h: 5.5 } },
    { title: "2층일까, 3층일까", text: "가장 뜨거운 논쟁이에요. 지금 그림은 2층 구조설이에요. 다음으로 넘기면 3층 구조설로 바뀌어요. 노꾼과 포수의 자리를 비교해 보세요.", view: { x: 0, y: 1.4, h: 9 }, enter: () => setTheory("2") },
    { title: "3층 구조설", text: "노꾼은 가운데층, 포수는 위층. 서로 방해하지 않지만 덮개가 높아져 배가 무거워져요. 2026년 연구소 보고서는 두 거북선을 2층으로 보았지만, 스스로 하나의 가능성이라고 밝혔어요.", view: { x: 0, y: 1.8, h: 9 }, enter: () => setTheory("3") },
    { title: "가로로 잘라 보면", text: "배 허리를 가로로 자른 그림이에요. 층마다 누가 어디에 있는지 한눈에 비교할 수 있어요.", view: { x: SECX, y: 1.3, h: 9 } },
    { title: "포를 쏘면", text: "천자총통부터 차례로 불을 뿜어요. 거북선은 적선 가까이 다가가 총통으로 배를 깨뜨리는 방식으로 싸웠어요.", view: { x: -4, y: 2, h: 16 }, enter: () => { setTheory("2"); S.fireT = sheet.time + 0.6; } },
  ]);

  const fontsReady = Promise.race([
    Promise.all(["21px 'Nanum Pen Script'", "700 13px 'Gowun Batang'", "800 16px 'Nanum Myeongjo'"].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  fontsReady.then(() => sheet.start());
  window.__geo = { S, sheet, setTheory };
})();
