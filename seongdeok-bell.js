// 성덕대왕신종: 먹선과 담채로 그린 반단면도, 소리(맥놀이)를 눈으로 보기
// 좌표: 미터, y=0 지면. 종의 중심축 x=0. 왼쪽은 단면, 오른쪽은 겉모습.
(function () {
  const { createSheet, drawPerson, scriptedPerson, rng, noise1, wobble, toPath, rect, inkPoly, inkLine, INK } = Sog;

  // ---------- 치수 (국가유산청 기준) ----------
  const PLAT = 0.45;            // 종각 기단 높이 (그림용)
  const M = PLAT + 0.78;        // 종 입 높이 (그림용)
  const HB = 3.03;              // 종신 높이 (김석현 교수팀 실측 3,030mm)
  const HT = 3.66;              // 전체 높이 3.66m
  const DANG = M + 0.856;       // 당좌 중심 높이 856mm
  const BEAM_Y = M + HT + 0.42; // 종을 거는 들보
  // 바깥 윤곽 (r, 입에서부터 높이)
  const OUT = [[1.135, 0], [1.16, 0.1], [1.168, 0.34], [1.135, 0.8], [1.07, 1.4], [0.99, 2.0], [0.91, 2.5], [0.85, 2.8], [0.76, 2.96], [0.56, 3.03], [0, 3.03]];
  const INN = [[0.905, 0], [0.92, 0.1], [0.945, 0.34], [0.975, 0.8], [0.93, 1.4], [0.87, 2.0], [0.8, 2.5], [0.74, 2.76], [0.63, 2.89], [0.44, 2.91], [0, 2.91]];
  function rAt(prof, h) { for (let i = 0; i < prof.length - 1; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; if (h >= y0 && h <= y1 && y1 > y0) return r0 + ((r1 - r0) * (h - y0)) / (y1 - y0); } return prof[prof.length - 2][0]; }
  // 부드럽게 (캣멀롬)
  function smoothProf(prof, n = 6) {
    const out = [];
    for (let i = 0; i < prof.length - 1; i++) {
      const p0 = prof[Math.max(0, i - 1)], p1 = prof[i], p2 = prof[i + 1], p3 = prof[Math.min(prof.length - 1, i + 2)];
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
      }
    }
    out.push(prof[prof.length - 1]);
    return out;
  }
  const OUTS = smoothProf(OUT.slice(0, -1)).concat([[0, 3.03]]);
  const INNS = smoothProf(INN.slice(0, -1)).concat([[0, 2.91]]);
  const RMAX = 1.168;

  const root = document.getElementById("sheet");
  const sheet = createSheet(root, {
    world: { x0: -30, x1: 30, y0: -5, y1: 18 },
    home: { x: 0.6, y: 3.8, h: 10.2 },
    minH: 0.9,
    title: "성덕대왕신종 잘라 보기",
    subject: "성덕대왕신종 · 국보",
    drawing: "반단면도 · 종각에 건 모습",
    backHref: "index.html",
    hint: "끌어서 옮기기 · 휠로 확대 · 위의 [종 치기]를 눌러 소리를 보세요",
  });
  const { api } = sheet;
  const ctx = api.ctx;

  const S = {
    era: "silla", mode: "bell", cutX: 0.12, pit: true, graph: false, legend: false,
    soundOn: true, castT0: 0,
    strike: { phase: "idle", t: 0, phi: 0, w: 0 },
    hitT: -999, hitAmp: 0, rings: [], lastRing: 0,
  };
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hex = (h) => h[0] === "#" ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : h.match(/[\d.]+/g).slice(0, 3).map(Number);
  const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`; };
  const pen = (str, x, y, o = {}) => api.text(str, x, y, { size: 20, font: "Nanum Pen Script", weight: 400, ...o });

  // ---------- 소리 모델 (김석현 교수 측정값) ----------
  const F = { f1a: 64.07, f1b: 64.42, f2a: 168.52, f2b: 168.63 };
  const BEAT1 = 1 / (F.f1b - F.f1a); // 2.86초
  const BEAT2 = 1 / (F.f2b - F.f2a); // 9.1초
  const tauScale = () => (S.pit ? 1.15 : 1);
  function env(t) {
    if (t < 0) return { a64: 0, a168: 0, total: 0 };
    const k = tauScale();
    const a168 = Math.exp(-t / (11 * k)) * (0.12 + 0.88 * Math.abs(Math.cos(Math.PI * t / BEAT2)));
    const a64 = 0.85 * Math.exp(-t / (22 * k)) * (0.25 + 0.75 * Math.abs(Math.cos(Math.PI * t / BEAT1)));
    return { a64, a168, total: Math.min(1, (a168 * 0.6 + a64 * 0.5)) };
  }
  const since = () => sheet.time - S.hitT;
  const ringing = () => S.hitAmp * env(since()).total;

  // ---------- 오디오 (누를 때만) ----------
  let AC = null, master = null;
  function playBell(amp) {
    if (!S.soundOn) return;
    try {
      if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.55; master.connect(AC.destination); }
      if (AC.state === "suspended") AC.resume();
      const now = AC.currentTime, k = tauScale();
      const parts = [[F.f1a, 0.42, 22], [F.f1b, 0.42, 22], [F.f2a, 0.36, 11], [F.f2b, 0.36, 11], [128.3, 0.05, 8], [283, 0.09, 4.5], [356, 0.07, 3.2], [471, 0.05, 2.4], [612, 0.035, 1.7], [790, 0.025, 1.2]];
      for (const [f, a, tau] of parts) {
        const o = AC.createOscillator(), g = AC.createGain();
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(a * amp, now + 0.012);
        g.gain.setTargetAtTime(0, now + 0.02, tau * k);
        o.connect(g); g.connect(master); o.start(now); o.stop(now + tau * k * 6);
      }
      // 나무 당목이 닿는 둔탁한 소리
      const len = Math.floor(AC.sampleRate * 0.08), buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const src = AC.createBufferSource(), lp = AC.createBiquadFilter(), g2 = AC.createGain();
      src.buffer = buf; lp.type = "lowpass"; lp.frequency.value = 320; g2.gain.value = 0.9 * amp;
      src.connect(lp); lp.connect(g2); g2.connect(master); src.start(now);
    } catch (e) { /* 오디오 미지원 */ }
  }

  // ---------- 형태 ----------
  const R0 = rng(17);
  const outerPts = OUTS.map(([r, y]) => [r, y + M]);
  const innerPts = INNS.map(([r, y]) => [r, y + M]);
  const bellOutline = (dr = 0) => {
    const pts = [];
    for (const [r, y] of outerPts) pts.push([-(r + dr * (y - M) / HB), y]);
    for (const [r, y] of outerPts.slice().reverse()) pts.push([r + dr * (y - M) / HB, y]);
    return pts;
  };
  const bellSil = toPath(wobble(bellOutline(), { closed: true, amp: 0.004, step: 0.08, seed: 3 }), true);
  // 단면 벽 (왼쪽, 오른쪽)
  const wallPath = (sx) => {
    const pts = [...outerPts.map(([r, y]) => [sx * r, y]), ...innerPts.slice().reverse().map(([r, y]) => [sx * r, y])];
    return inkPoly(pts, { amp: 0.003, step: 0.06, seed: sx > 0 ? 11 : 12 });
  };
  const wallL = wallPath(-1), wallR = wallPath(1);
  const hollow = toPath([...innerPts.map(([r, y]) => [-r, y]), ...innerPts.slice().reverse().map(([r, y]) => [r, y])], true);
  // 입의 꽃 모양 (8굽이) 선
  const mouthLine = (() => { const pts = []; for (let k = 0; k <= 60; k++) { const th = (k / 60) * Math.PI; const r = OUT[0][0]; pts.push([r * Math.cos(th), M + 0.035 * Math.abs(Math.sin(4 * th)) * Math.sin(th)]); } return toPath(wobble(pts, { amp: 0.003, step: 0.05, seed: 7 })); })();
  // 띠 (상대, 하대)
  function band(y0, y1, seed) {
    const top = [], bot = [];
    for (let k = 0; k <= 30; k++) { const th = (k / 30) * Math.PI; top.push([rAt(OUT, y1) * Math.cos(th), M + y1 - 0.02 * Math.sin(th)]); bot.push([rAt(OUT, y0) * Math.cos(th), M + y0 - 0.02 * Math.sin(th)]); }
    const path = toPath(wobble([...top, ...bot.reverse()], { closed: true, amp: 0.003, step: 0.06, seed }), true);
    // 덩굴 무늬
    const pat = new Path2D();
    const n = 15;
    for (let k = 0; k < n; k++) {
      const th = ((k + 0.5) / n) * Math.PI, ym = M + (y0 + y1) / 2 - 0.02 * Math.sin(th);
      const x = rAt(OUT, (y0 + y1) / 2) * Math.cos(th), w = Math.sin(th) * 0.09, h = (y1 - y0) * 0.32;
      if (w < 0.015) continue;
      pat.moveTo(x - w, ym); pat.bezierCurveTo(x - w, ym + h, x + w * 0.2, ym + h, x + w * 0.2, ym);
      pat.bezierCurveTo(x + w * 0.2, ym - h * 0.6, x - w * 0.5, ym - h * 0.6, x - w * 0.4, ym - h * 0.1);
      pat.moveTo(x + w * 0.2, ym); pat.quadraticCurveTo(x + w * 0.8, ym - h, x + w * 1.1, ym - h * 0.2);
    }
    return { path, pat };
  }
  const topBand = band(2.6, 2.8, 21), botBand = band(0.06, 0.32, 22);
  // 연곽 (9개의 연뢰)
  const yeon = (() => {
    const th0 = 0.62 * Math.PI / 2, th1 = 1.02 * Math.PI / 2; // 오른쪽 앞
    const y0 = M + 1.95, y1 = M + 2.55;
    const corner = (th, y) => [rAt(OUT, y - M) * Math.cos(th), y];
    const frame = inkPoly([corner(th0, y0), corner(th1, y0), corner(th1, y1), corner(th0, y1)], { amp: 0.003, step: 0.05, seed: 31 });
    const knobs = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const th = th0 + ((th1 - th0) * (i + 0.5)) / 3, y = y0 + ((y1 - y0) * (j + 0.5)) / 3; const [x] = corner(th, y); knobs.push([x, y, 0.055 * Math.sin(th) + 0.012]); }
    return { frame, knobs };
  })();
  // 당좌 (연꽃 무늬)
  const dangTh = 0.38; // 라디안, 오른쪽 가장자리 가까이
  const dang = { x: rAt(OUT, DANG - M) * Math.cos(dangTh), y: DANG, rx: 0.21 * Math.sin(dangTh) + 0.03, ry: 0.21 };
  // 비천상 (무릎 꿇고 향로를 든 모습, 날리는 천의)
  function drawBicheon(a, cx, cy, s, flip = 1) {
    const ink = (pts, w = 0.8, col = "#3d4a3c", al = 0.85) => a.ink(inkLine(pts, { amp: 0.002, step: 0.03, seed: Math.floor(cx * 100 + pts.length) }), w, col, al);
    const f = (x, y) => [cx + x * s * flip, cy + y * s];
    // 연꽃 방석
    const lotus = new Path2D(); for (let k = 0; k < 5; k++) { const x0 = -0.25 + k * 0.12; const [ax, ay] = f(x0, -0.32), [bx, by] = f(x0 + 0.06, -0.22), [cx2, cy2] = f(x0 + 0.12, -0.32); lotus.moveTo(ax, ay); lotus.quadraticCurveTo(bx, by + 0.06 * s, cx2, cy2); }
    a.ink(lotus, 0.8, "#3d4a3c", 0.85);
    // 몸, 무릎
    ink([f(-0.12, -0.24), f(0.02, -0.06), f(0.0, 0.18), f(-0.04, 0.3)], 1.0);
    ink([f(0.02, -0.06), f(0.2, -0.12), f(0.2, -0.25)], 0.9);
    // 팔과 향로
    ink([f(0.0, 0.16), f(0.13, 0.12), f(0.22, 0.2)], 0.8);
    const [hx, hy] = f(0.25, 0.24);
    ctx.save(); ctx.strokeStyle = "#3d4a3c"; ctx.lineWidth = a.lw(0.8); ctx.beginPath(); ctx.ellipse(hx, hy, 0.05 * s, 0.035 * s, 0, 0, 7); ctx.stroke(); ctx.restore();
    // 머리, 두광
    const [qx, qy] = f(-0.04, 0.38);
    ctx.save(); ctx.strokeStyle = "#3d4a3c"; ctx.lineWidth = a.lw(0.8);
    ctx.beginPath(); ctx.arc(qx, qy, 0.065 * s, 0, 7); ctx.stroke();
    ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(qx, qy, 0.12 * s, 0, 7); ctx.stroke(); ctx.restore();
    // 날리는 천의와 구름
    for (let k = 0; k < 3; k++) ink([f(-0.06, 0.2), f(-0.3 - k * 0.08, 0.35 + k * 0.08), f(-0.2 - k * 0.15, 0.62 + k * 0.06), f(-0.45 - k * 0.1, 0.78)], 0.7, "#3d4a3c", 0.7);
    for (let k = 0; k < 3; k++) { const [ux, uy] = f(-0.35 + k * 0.2, -0.42 - (k % 2) * 0.04); ctx.save(); ctx.strokeStyle = "#3d4a3c"; ctx.globalAlpha = 0.6; ctx.lineWidth = a.lw(0.7); ctx.beginPath(); ctx.arc(ux, uy, 0.06 * s, Math.PI, 0); ctx.arc(ux + 0.09 * s, uy, 0.04 * s, Math.PI, 0); ctx.stroke(); ctx.restore(); }
  }
  // 용뉴와 음통
  const TOP = M + HB;
  const eumtong = { x: -0.12, r0: 0.11, r1: 0.14, y0: TOP - 0.12, y1: TOP + 0.62, bore0: 0.041, bore1: 0.074 };
  const eumOuter = inkPoly([[eumtong.x - eumtong.r0, eumtong.y0], [eumtong.x + eumtong.r0, eumtong.y0], [eumtong.x + eumtong.r1, eumtong.y1], [eumtong.x - eumtong.r1, eumtong.y1]], { amp: 0.002, step: 0.04, seed: 41 });
  const eumBore = toPath([[eumtong.x - eumtong.bore0, eumtong.y0 - 0.0], [eumtong.x + eumtong.bore0, eumtong.y0], [eumtong.x + eumtong.bore1, eumtong.y1], [eumtong.x - eumtong.bore1, eumtong.y1]], true);
  const dragon = (() => {
    // 목이 둥글게 휘어 고리를 이루는 용 (단순화)
    const spine = [[0.42, TOP], [0.5, TOP + 0.22], [0.42, TOP + 0.46], [0.2, TOP + 0.6], [0.0, TOP + 0.62], [-0.02, TOP + 0.5], [0.08, TOP + 0.38]];
    const sp = wobble(spine, { amp: 0.004, step: 0.04, seed: 51 });
    const w = (i) => 0.085 - i * 0.006;
    const left = [], right = [];
    for (let i = 0; i < sp.length; i++) {
      const p = sp[i], q = sp[Math.min(sp.length - 1, i + 1)], o = sp[Math.max(0, i - 1)];
      const dx = q[0] - o[0], dy = q[1] - o[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, ww = Math.max(0.03, 0.09 - (i / sp.length) * 0.05);
      left.push([p[0] + nx * ww, p[1] + ny * ww]); right.push([p[0] - nx * ww, p[1] - ny * ww]);
    }
    const body = toPath([...left, ...right.reverse()], true);
    const head = inkPoly([[0.0, TOP + 0.36], [0.2, TOP + 0.4], [0.24, TOP + 0.3], [0.1, TOP + 0.22], [-0.04, TOP + 0.27]], { amp: 0.004, step: 0.03, seed: 52 });
    const scales = new Path2D();
    for (let i = 2; i < sp.length - 2; i += 2) { const [x, y] = sp[i]; scales.moveTo(x - 0.03, y); scales.quadraticCurveTo(x, y + 0.03, x + 0.03, y); }
    const feet = new Path2D(); feet.moveTo(0.42, TOP); feet.lineTo(0.56, TOP - 0.02); feet.moveTo(0.1, TOP + 0.24); feet.lineTo(0.16, TOP + 0.02); feet.lineTo(0.26, TOP);
    return { body, head, scales, feet };
  })();
  const hook = inkLine([[0.22, TOP + 0.48], [0.22, BEAM_Y]], { amp: 0.002, step: 0.05, seed: 61 });

  // ---------- 종각 ----------
  const POST_X = 3.5;
  const pav = (() => {
    const posts = [-POST_X, POST_X].map((x, i) => inkPoly(rect(x - 0.17, PLAT + 0.25, 0.34, BEAM_Y + 0.9 - PLAT - 0.25), { amp: 0.006, step: 0.15, seed: 70 + i }));
    const bases = [-POST_X, POST_X].map((x, i) => inkPoly([[x - 0.32, PLAT], [x + 0.32, PLAT], [x + 0.26, PLAT + 0.25], [x - 0.26, PLAT + 0.25]], { amp: 0.005, step: 0.08, seed: 74 + i }));
    const beam = inkPoly(rect(-POST_X - 0.4, BEAM_Y, POST_X * 2 + 0.8, 0.36), { amp: 0.006, step: 0.15, seed: 76 });
    const beam2 = inkPoly(rect(-POST_X - 0.5, BEAM_Y + 0.9, POST_X * 2 + 1.0, 0.32), { amp: 0.006, step: 0.15, seed: 77 });
    const bracket = new Path2D();
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const x = sx * (POST_X + 0.05 + k * 0.22), y = BEAM_Y + 1.22 + k * 0.14; bracket.rect(x - 0.18, y, 0.36, 0.13); }
    // 지붕
    const ey = BEAM_Y + 1.75, ry = BEAM_Y + 3.9;
    const roofPts = [[-6.6, ey + 0.55], [-5.2, ey + 0.12], [-3.4, ey + 0.32], [-2.4, ry - 0.3], [-2.55, ry + 0.1], [2.55, ry + 0.1], [2.4, ry - 0.3], [3.4, ey + 0.32], [5.2, ey + 0.12], [6.6, ey + 0.55], [6.3, ey + 0.2], [5.0, ey - 0.18], [-5.0, ey - 0.18], [-6.3, ey + 0.2]];
    const roof = toPath(wobble(roofPts, { closed: true, amp: 0.02, step: 0.25, seed: 78 }), true);
    const tiles = new Path2D();
    for (let x = -5.0; x <= 5.0; x += 0.24) { const t = Math.abs(x) / 5; const yb = ey - 0.1 + t * t * 0.2, yt = Math.abs(x) < 2.45 ? ry - 0.32 : ey + 0.35 + (1 - (Math.abs(x) - 2.45) / 2.6) * (ry - ey - 0.7); tiles.moveTo(x, yb); tiles.lineTo(x * 0.98, yt); }
    const ridge = inkPoly([[-2.7, ry - 0.05], [2.7, ry - 0.05], [2.9, ry + 0.42], [2.5, ry + 0.25], [-2.5, ry + 0.25], [-2.9, ry + 0.42]], { amp: 0.01, step: 0.15, seed: 79 });
    const rafters = new Path2D(); for (let x = -5.0; x <= 5.0; x += 0.3) { const t = Math.abs(x) / 5; rafters.rect(x - 0.05, ey - 0.3 + t * t * 0.2, 0.1, 0.12); }
    const plat = inkPoly([[-4.9, 0], [4.9, 0], [4.9, PLAT], [-4.9, PLAT]], { amp: 0.008, step: 0.2, seed: 80 });
    const platJ = new Path2D(); for (let x = -4.9 + 1.1; x < 4.9; x += 1.15) { platJ.moveTo(x, 0); platJ.lineTo(x + 0.02, PLAT); }
    return { posts, bases, beam, beam2, bracket, roof, tiles, ridge, rafters, plat, platJ, ey, ry };
  })();
  // 명동 (울림 구덩이)
  const pitPath = (() => { const pts = []; for (let k = 0; k <= 40; k++) { const t = k / 40, x = -1.25 + 2.5 * t; pts.push([x, PLAT - Math.sin(Math.PI * t) * 0.62]); } return toPath(wobble(pts, { amp: 0.006, step: 0.08, seed: 90 }), false); })();
  const pitFill = (() => { const p = new Path2D(); p.moveTo(-1.25, PLAT); for (let k = 0; k <= 40; k++) { const t = k / 40; p.lineTo(-1.25 + 2.5 * t, PLAT - Math.sin(Math.PI * t) * 0.62); } p.closePath(); return p; })();

  // ---------- 당목 ----------
  const LOG = { len: 2.3, r: 0.15, rope: BEAM_Y - DANG, restL: RMAX + 0.08, ropeX: [0.55, 1.75] };
  function logPos(phi) {
    const dx = LOG.rope * Math.sin(phi), dy = LOG.rope * (1 - Math.cos(phi));
    return { x0: LOG.restL + dx, x1: LOG.restL + LOG.len + dx, y: DANG + dy, dx, dy };
  }

  // ---------- 배경 ----------
  const hills = [{ amp: 5.5, f: 0.07, seed: 3, col: "#b8c0b6", lift: 1.8 }, { amp: 3.6, f: 0.11, seed: 5, col: "#a6b2a4", lift: 0.6 }].map((r) => {
    const pts = [[-32, -0.1]];
    for (let x = -32; x <= 32; x += 0.5) pts.push([x, r.lift + Math.max(0, noise1(x * r.f, r.seed) * 0.6 + noise1(x * r.f * 2.4, r.seed + 4) * 0.3 + 0.5) * r.amp]);
    pts.push([32, -0.1]);
    return { ...r, path: toPath(pts, true), ridge: toPath(wobble(pts.slice(1, -1), { amp: 0.04, step: 0.5, seed: r.seed })) };
  });
  function pine(x, h, seed) {
    const r = rng(seed), lean = (r() - 0.5) * 1.1;
    const trunk = inkLine([[x, 0], [x + lean * 0.2, h * 0.35], [x + lean * 0.55, h * 0.7], [x + lean * 0.7, h * 0.92]], { amp: 0.05, step: 0.35, seed });
    const clusters = Array.from({ length: 5 + Math.floor(r() * 3) }, (_, i) => {
      const t = 0.55 + r() * 0.45, cx = x + lean * 0.7 * t + (r() - 0.5) * h * 0.55, cy = h * t + (r() - 0.3) * h * 0.08;
      const w = h * (0.16 + r() * 0.12), hh = w * 0.38, pts = [];
      for (let j = 0; j <= 18; j++) { const a = Math.PI * (j / 18); pts.push([cx - Math.cos(a) * w, cy + Math.sin(a) * hh * (1 + 0.25 * Math.sin(j * 1.7 + i))]); }
      pts.push([cx + w * 0.8, cy - hh * 0.25], [cx - w * 0.8, cy - hh * 0.25]);
      return toPath(wobble(pts, { closed: true, amp: 0.035, step: 0.15, seed: seed + i }), true);
    });
    return { trunk, clusters, x, h };
  }
  const pines = [pine(-9.5, 6.4, 3), pine(-15.5, 7.2, 5), pine(9.8, 6.8, 7), pine(16.5, 5.8, 9), pine(-22, 6.2, 11), pine(23, 7, 13)];
  // 담장 (신라: 절 담장)
  const wallSeg = (x0, x1) => ({ body: inkPoly(rect(x0, 0, x1 - x0, 1.55), { amp: 0.01, step: 0.25, seed: Math.floor(x0 * 3) }), cap: inkPoly([[x0 - 0.25, 1.5], [x1 + 0.25, 1.5], [x1 + 0.05, 1.95], [x0 - 0.05, 1.95]], { amp: 0.01, step: 0.25, seed: Math.floor(x1 * 3) }), x0, x1 });
  const walls = [wallSeg(-29, -11.5), wallSeg(11.5, 29)];
  const stoneLantern = (x) => ({
    parts: [rect(x - 0.32, 0, 0.64, 0.2), rect(x - 0.08, 0.2, 0.16, 0.9), rect(x - 0.28, 1.1, 0.56, 0.14), rect(x - 0.22, 1.24, 0.44, 0.5)].map((r, i) => inkPoly(r, { amp: 0.004, step: 0.06, seed: 120 + i })),
    roof: inkPoly([[x - 0.45, 1.74], [x + 0.45, 1.74], [x + 0.2, 1.98], [x - 0.2, 1.98]], { amp: 0.004, step: 0.06, seed: 125 }),
    win: inkPoly(rect(x - 0.08, 1.36, 0.16, 0.26), { amp: 0.002, step: 0.04, seed: 126 }), x,
  });
  const lantern = stoneLantern(-7.2);
  const clouds = Array.from({ length: 5 }, (_, i) => { const r = rng(300 + i); return { x: -28 + i * 13 + r() * 5, y: 12 + r() * 4, v: 0.1 + r() * 0.08, blobs: Array.from({ length: 6 }, (_, k) => [(k - 2.5) * (0.8 + r() * 0.4), r() * 0.5, 0.7 + r() * 0.6]) }; });
  const grassR = rng(91);
  const tufts = Array.from({ length: 200 }, () => { const x = (grassR() * 2 - 1) * 30; return Math.abs(x) < 5.1 ? null : [x, grassR()]; }).filter(Boolean);
  const soilDots = Array.from({ length: 1000 }, () => [(R0() * 2 - 1) * 30, -R0() * 5]);

  // ---------- 사람 ----------
  const OF = {
    monk: { robe: "#8f8b80", pants: "#7b776d", hat: "monk", long: true, trim: "#9a4a32", skin: "#e5c49c" },
    monk2: { robe: "#9a968b", pants: "#86827a", hat: "monk", long: true, trim: "#9a4a32" },
    noble: { robe: "#b9a3c4", pants: "#e9e1d0", hat: "cap", capCol: "#2c2620", long: true },
    villager: { robe: "#e5d9c0", pants: "#b48a5a", hat: "topknot" },
    woman: { robe: "#e9c9b0", pants: "#6b7d9b", hat: "bun", long: true },
    worker: { robe: "#c9b07a", pants: "#7a5f3e", hat: "band", band: "#efe8da" },
    worker2: { robe: "#b89462", pants: "#5e4a33", hat: "band", band: "#e8dcc4" },
    visitor: { robe: "#3f6e8f", pants: "#2c2c2c", hat: "cap", capCol: "#c8402f", shoe: "#ddd" },
    visitor2: { robe: "#e8dcc2", pants: "#5d6e55", hat: "bun", shoe: "#bba" },
    kid: { robe: "#e7a83a", pants: "#4b6fa8", hat: "topknot" },
    res: { robe: "#f2f0ea", pants: "#3a4a5a", hat: "cap", capCol: "#4b5a6a" },
    guide: { robe: "#2f5c8a", pants: "#2b2b2b", hat: "cap", capCol: "#e9c14a" },
  };
  const pullers = [4.15, 4.85, 5.55].map((x, i) => scriptedPerson({ name: i === 0 ? "종을 치는 스님" : "당목 줄을 잡은 스님", role: "따라가기", at: [x, i === 0 ? PLAT : 0], outfit: i % 2 ? OF.monk2 : OF.monk, h: 1.62, facing: -1, puller: i,
    steps: [{ face: -1 }, { wait: 6 + i, pose: "stand", say: "당목 줄을 잡고 종 칠 때를 기다려요." }, { wait: 3, pose: "bow", say: "종 앞에서 합장하고 예를 올려요." }] }));
  pullers[1].y = 0; pullers[2].y = 0;
  const sweeper = scriptedPerson({ name: "마당을 쓰는 스님", role: "따라가기", at: [-8.5, 0], outfit: OF.monk2, h: 1.6,
    steps: [{ to: [-12, 0], speed: 0.5, pose: "work", say: "종각 앞마당을 비질하고 있어요." }, { to: [-6.5, 0], speed: 0.5, pose: "work" }, { wait: 3, pose: "lookup", say: "종을 올려다봐요." }] });
  const noble = scriptedPerson({ name: "절에 온 귀족", role: "따라가기", at: [-26, 0], outfit: OF.noble, h: 1.66,
    steps: [{ to: [-6.2, 0], speed: 0.7, say: "성덕대왕을 기리는 종을 보러 왔어요." }, { wait: 6, pose: "bow", say: "종 앞에서 고개를 숙여요." }, { wait: 4, pose: "lookup", say: "용뉴를 올려다봐요." }, { to: [-26, 0], speed: 0.7 }, { wait: 8 }] });
  const villager = scriptedPerson({ name: "마을 사람", role: "따라가기", at: [26, 0], outfit: OF.villager, h: 1.6,
    steps: [{ to: [7.5, 0], speed: 0.8, say: "종소리가 멀리까지 들려 시각을 알았대요." }, { wait: 5, pose: "lookup" }, { to: [26, 0], speed: 0.8 }, { wait: 9 }] });
  const child = scriptedPerson({ name: "아이", role: "따라가기", at: [8.8, 0], outfit: OF.kid, h: 1.1,
    steps: [{ to: [11, 0], speed: 1.6, say: "종 둘레를 뛰어다녀요." }, { wait: 2, pose: "lookup" }, { to: [7.6, 0], speed: 1.6 }, { wait: 2, pose: "point", say: "\"저 용 좀 봐!\"" }] });
  // 오늘날
  const resA = scriptedPerson({ name: "타음 조사 연구원", role: "따라가기", at: [-3.1, PLAT], outfit: OF.res, h: 1.66, facing: 1,
    steps: [{ face: 1 }, { wait: 9, pose: "kneel", say: "마이크와 진동 센서로 종소리를 기록해요. 고유 주파수가 변하면 균열을 의심할 수 있어요." }, { wait: 5, pose: "stand", say: "노트북으로 주파수를 살펴요." }] });
  const resB = scriptedPerson({ name: "종을 치는 연구원", role: "따라가기", at: [4.15, PLAT], outfit: OF.res, h: 1.7, facing: -1, puller: 0,
    steps: [{ face: -1 }, { wait: 10, pose: "stand", say: "한 번에 15회 이내로만 칠 수 있어요." }] });
  const guide = scriptedPerson({ name: "문화관광해설사", role: "따라가기", at: [-8.2, 0], outfit: OF.guide, h: 1.65, flag: true,
    steps: [{ face: 1 }, { wait: 9, pose: "point", say: "\"무게는 18.9톤, 1997년에 직접 달아 본 값이에요.\"" }, { to: [-9.5, 0], speed: 0.6 }, { face: 1 }, { wait: 7, pose: "point", say: "\"에밀레 이야기는 옛 기록에 없는 설화예요.\"" }, { to: [-8.2, 0], speed: 0.6 }] });
  const v1 = scriptedPerson({ name: "관람객", role: "따라가기", at: [-10.6, 0], outfit: OF.visitor, h: 1.72, phone: true,
    steps: [{ face: 1 }, { wait: 8, pose: "point", say: "종각을 배경으로 사진을 찍어요." }, { wait: 6, pose: "lookup", say: "비천상을 찾아보는 중이에요." }] });
  const v2 = scriptedPerson({ name: "관람객", role: "따라가기", at: [7.4, 0], outfit: OF.visitor2, h: 1.6, facing: -1,
    steps: [{ face: -1 }, { wait: 10, pose: "lookup", say: "종 입이 꽃잎처럼 굽이진 걸 발견했어요." }, { to: [9, 0], speed: 0.5 }, { face: -1 }, { wait: 6 }, { to: [7.4, 0], speed: 0.5 }] });
  const v3 = scriptedPerson({ name: "학생", role: "따라가기", at: [10.5, 0], outfit: OF.kid, h: 1.35, facing: -1,
    steps: [{ face: -1 }, { wait: 12, pose: "stand", say: "학습지에 맥놀이 주기를 적고 있어요." }, { wait: 4, pose: "point" }] });
  // 주조 장면
  const castA = scriptedPerson({ name: "풀무질하는 장인", role: "따라가기", at: [-8.6, 0], outfit: OF.worker, h: 1.62, facing: 1,
    steps: [{ face: 1 }, { wait: 20, pose: "push", rate: 1.2, say: "풀무로 바람을 불어 넣어 쇳물 온도를 1,000도 넘게 올려요." }] });
  const castB = scriptedPerson({ name: "쇳물 길을 다듬는 장인", role: "따라가기", at: [-3.4, 0.0], outfit: OF.worker2, h: 1.6, facing: 1,
    steps: [{ face: 1 }, { wait: 6, pose: "work", rate: 0.9, say: "쇳물이 흐르는 길(탕도)을 막대로 다듬어요." }, { wait: 4, pose: "stand", say: "쇳물이 고르게 들어가는지 지켜봐요." }] });
  const castC = scriptedPerson({ name: "주종 감독", role: "따라가기", at: [4.6, 0], outfit: OF.noble, h: 1.66, facing: -1,
    steps: [{ face: -1 }, { wait: 10, pose: "point", say: "거푸집 꼭대기를 가리키며 지시해요. (상상 장면)" }, { wait: 6, pose: "stand" }] });
  const castD = scriptedPerson({ name: "흙을 나르는 장인", role: "따라가기", at: [12, 0], outfit: OF.worker, h: 1.6, carryItem: "#a5825a",
    steps: [{ to: [6.4, 0], speed: 0.7, pose: "carry", say: "거푸집 둘레를 다질 흙을 날라요." }, { wait: 2, pose: "work" }, { to: [12, 0], speed: 0.8 }, { wait: 3 }] });
  const groups = { silla: [...pullers, sweeper, noble, villager, child], today: [resA, resB, guide, v1, v2, v3], cast: [castA, castB, castC, castD] };
  Object.values(groups).flat().forEach((p) => sheet.addPerson(p));
  function applyGroups() {
    const key = S.mode === "cast" ? "cast" : S.era;
    for (const [k, list] of Object.entries(groups)) list.forEach((p) => (p.visible = k === key));
  }
  applyGroups();
  const birds = Array.from({ length: 4 }, (_, i) => ({ x: -28 + i * 11, y: 11 + i, v: 2 + (i % 2) * 0.7, ph: i }));

  // ---------- 그리기: 배경 ----------
  sheet.layer((a) => {
    for (const h of hills) { a.wash(h.path, h.col, 0.6, 0); a.bloom(h.path, 0.35); a.ink(h.ridge, 0.7, "#5d6763", 0.4); }
    for (const p of pines) {
      if (!a.visible(p.x - p.h, 0, p.x + p.h, p.h * 1.3)) continue;
      a.ink(p.trunk, 3.2, "#5a4632", 0.95); a.ink(p.trunk, 1, INK, 0.9);
      for (const c of p.clusters) { a.wash(c, "#4f6a4a", 0.88, 0.3); a.bloom(c, 0.4); a.ink(c, 0.7, INK, 0.7); }
    }
    if (S.mode !== "cast" && S.era === "silla") {
      for (const w of walls) { a.wash(w.body, "#d9c7a4", 1, 0); a.bloom(w.body, 0.5); a.ink(w.body, 0.9, INK, 0.8); a.wash(w.cap, "#5c605f", 1, 0); a.ink(w.cap, 0.9); const tl = new Path2D(); for (let x = w.x0; x < w.x1; x += 0.22) { tl.moveTo(x, 1.55); tl.lineTo(x, 1.92); } a.ink(tl, 0.5, "#2b2b2b", 0.5); }
      for (const p of lantern.parts) { a.wash(p, "#cfc6b2", 1, 0); a.ink(p, 0.8); }
      a.wash(lantern.roof, "#bfb6a2", 1, 0); a.ink(lantern.roof, 0.9); a.wash(lantern.win, "#3a3027", 0.9, 0);
    }
    if (S.mode !== "cast" && S.era === "today") drawMuseum(a);
    // 풀
    ctx.save(); ctx.strokeStyle = "#9fae76"; ctx.lineWidth = a.lw(1.1);
    for (const [x, r] of tufts) { const h = 0.12 + r * 0.2; ctx.beginPath(); ctx.moveTo(x - 0.08, 0); ctx.lineTo(x - 0.12, h * 0.8); ctx.moveTo(x, 0); ctx.lineTo(x + 0.02, h); ctx.moveTo(x + 0.08, 0); ctx.lineTo(x + 0.14, h * 0.7); ctx.stroke(); }
    ctx.restore();
    // 땅 속
    const g = toPath([[-32, 0], [32, 0], [32, -6], [-32, -6]], true);
    const sg = ctx.createLinearGradient(0, 0, 0, -5); sg.addColorStop(0, "#c6ad84"); sg.addColorStop(1, "#a58a63");
    a.wash(g, sg, 1, 0); a.bloom(g, 0.45); a.dots(soilDots, 0.9, "#6e5a3f", 0.35);
    a.ink(toPath(wobble([[-32, 0], [32, 0]], { amp: 0.02, step: 0.5, seed: 90 })), 1.3, INK, 0.9);
  });
  function drawMuseum(a) {
    // 국립경주박물관: 낮은 철 난간, 안내판, 멀리 전시관 지붕
    const hall = inkPoly(rect(-28, 0, 13, 2.6), { amp: 0.01, step: 0.3, seed: 140 });
    a.wash(hall, "#e0d6c2", 0.85, 0); a.ink(hall, 0.7, INK, 0.5);
    const hroof = new Path2D(); hroof.moveTo(-29.2, 2.75); hroof.quadraticCurveTo(-27.5, 2.95, -26.6, 3.7); hroof.lineTo(-16.4, 3.7); hroof.quadraticCurveTo(-15.5, 2.95, -13.8, 2.75); hroof.quadraticCurveTo(-21.5, 2.35, -29.2, 2.75); hroof.closePath();
    a.wash(hroof, "#5c605f", 0.95, 0); a.ink(hroof, 0.8);
    const win = new Path2D(); for (let k = 0; k < 6; k++) win.rect(-27.2 + k * 2.0, 0.7, 1.2, 1.3); ctx.fillStyle = "rgba(120,110,95,.45)"; ctx.fill(win);
    a.text("국립경주박물관", -21.5, 3.15, { wsize: 0.32, col: "#4a4136", min: 9, max: 26 });
    // 난간
    const rail = new Path2D();
    for (const sx of [-1, 1]) { for (let k = 0; k < 4; k++) { const x = sx * (5.6 + k * 1.2); rail.moveTo(x, 0); rail.lineTo(x, 0.75); } rail.moveTo(sx * 5.6, 0.72); rail.lineTo(sx * 9.2, 0.72); rail.moveTo(sx * 5.6, 0.4); rail.lineTo(sx * 9.2, 0.4); }
    a.ink(rail, 1.4, "#3d3a35", 0.9);
    const board = inkPoly(rect(-13.4, 0.7, 1.6, 1.0), { amp: 0.004, step: 0.08, seed: 141 });
    a.ink(inkLine([[-13.1, 0], [-13.1, 0.7]], { seed: 142 }), 1.6, "#5b4a33"); a.ink(inkLine([[-12.1, 0], [-12.1, 0.7]], { seed: 143 }), 1.6, "#5b4a33");
    a.wash(board, "#6f4f36", 1, 0); a.ink(board, 0.8);
    a.text("성덕대왕신종", -12.6, 1.42, { wsize: 0.15, col: "#f4e8cc", min: 6, max: 30 });
    a.text("국보 · 771년", -12.6, 1.12, { wsize: 0.11, col: "#f4e8cc", min: 6, max: 22 });
  }

  // ---------- 그리기: 종각과 종 ----------
  const BR = { dk: "#56634f", md: "#7d8b70", lt: "#aeb798", cut: "#c08f52", cutDk: "#9a6c38" };
  sheet.layer((a) => {
    if (S.mode === "cast") { drawCasting(a); return; }
    const t = sheet.time;
    // 기단
    a.wash(pav.plat, "#d6ccb6", 1, 0); a.bloom(pav.plat, 0.5); a.ink(pav.platJ, 0.6, INK, 0.6); a.ink(pav.plat, 1.0);
    // 명동
    if (S.pit) {
      ctx.save(); ctx.clip(pitFill); ctx.fillStyle = "#8d7a5c"; ctx.fill(pitFill);
      const pg = ctx.createLinearGradient(0, PLAT - 0.62, 0, PLAT); pg.addColorStop(0, "rgba(40,30,20,.45)"); pg.addColorStop(1, "rgba(40,30,20,0)"); ctx.fillStyle = pg; ctx.fill(pitFill);
      a.hatch(pitFill, { gap: 7, alpha: 0.25 });
      ctx.restore();
      a.ink(pitPath, 1.1, INK, 0.9);
    } else {
      const flat = inkLine([[-1.25, PLAT], [1.25, PLAT]], { seed: 91 }); a.ink(flat, 1.0, INK, 0.7);
    }
    // 기둥, 들보
    for (const b of pav.bases) { a.wash(b, "#cfc6b2", 1, 0); a.ink(b, 0.9); }
    for (const p of pav.posts) { const g = ctx.createLinearGradient(-POST_X, 0, POST_X, 0); a.wash(p, "#8a5a3a", 1, 0); a.bloom(p, 0.55); a.ink(p, 1.0); }
    a.wash(pav.beam, "#7e5235", 1, 0); a.bloom(pav.beam, 0.5); a.ink(pav.beam, 1.0);
    a.wash(pav.beam2, "#7e5235", 1, 0); a.ink(pav.beam2, 1.0);
    // 단청 띠 (들보)
    ctx.save(); ctx.globalAlpha = 0.75; ctx.fillStyle = "#3f7a6a"; ctx.fillRect(-POST_X - 0.4, BEAM_Y + 0.12, POST_X * 2 + 0.8, 0.1); ctx.fillStyle = "#b5452f"; ctx.fillRect(-POST_X - 0.5, BEAM_Y + 1.0, POST_X * 2 + 1.0, 0.08); ctx.restore();
    a.wash(pav.bracket, "#3f7a6a", 0.85, 0); a.ink(pav.bracket, 0.7, INK, 0.8);
    a.wash(pav.rafters, "#6b4a30", 1, 0);
    a.wash(pav.roof, "#5f6462", 1, 0); a.bloom(pav.roof, 0.6); a.ink(pav.tiles, 0.6, "#2d2f2e", 0.55); a.ink(pav.roof, 1.2);
    a.wash(pav.ridge, "#4a4e4d", 1, 0); a.ink(pav.ridge, 1.0);
    // 고리와 용뉴, 음통
    a.ink(hook, 4.5, "#3c3a36", 1); a.ink(hook, 1.0, INK, 1);
    drawBell(a, t);
    drawLog(a);
  });

  function shake() { const r = ringing(); return r * 0.012 * Math.sin(sheet.time * 2 * Math.PI * 6.4); }
  function drawBell(a, t) {
    const dr = shake();
    ctx.save();
    const sway = S.hitAmp * Math.exp(-Math.max(0, since()) / 1.4) * 0.006 * Math.sin(since() * 2 * Math.PI * 0.55);
    ctx.translate(0.22, BEAM_Y); ctx.rotate(sway); ctx.translate(-0.22, -BEAM_Y);
    const sil = dr ? toPath(bellOutline(dr), true) : bellSil;
    // 겉모습 (cutX 오른쪽)
    ctx.save(); ctx.beginPath(); ctx.rect(S.cutX, M - 0.2, 10, 6); ctx.clip();
    const g = ctx.createLinearGradient(-RMAX, 0, RMAX, 0);
    g.addColorStop(0, BR.md); g.addColorStop(0.35, BR.lt); g.addColorStop(0.62, BR.md); g.addColorStop(1, BR.dk);
    a.wash(sil, g, 1, 0); a.bloom(sil, 0.65);
    // 녹 얼룩
    ctx.save(); ctx.clip(sil); const r = rng(5); ctx.fillStyle = "#7fa08a"; for (let k = 0; k < 26; k++) { ctx.globalAlpha = 0.12 + r() * 0.12; ctx.beginPath(); ctx.ellipse((r() * 2 - 1) * 1.1, M + r() * HB, 0.05 + r() * 0.12, 0.08 + r() * 0.25, 0, 0, 7); ctx.fill(); } ctx.restore();
    for (const b of [topBand, botBand]) { a.wash(b.path, "#55624f", 0.55, 0); a.ink(b.pat, 0.6, "#2e3a2c", 0.75); a.ink(b.path, 0.8, INK, 0.8); }
    a.wash(yeon.frame, "#5a6852", 0.45, 0); a.ink(yeon.frame, 0.8);
    for (const [x, y, rr] of yeon.knobs) { ctx.save(); ctx.fillStyle = "#8d9a7c"; ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.7); ctx.beginPath(); ctx.ellipse(x, y, rr, 0.055, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x, y, rr * 0.45, 0.025, 0, 0, 7); ctx.fillStyle = "#b5bd9e"; ctx.fill(); ctx.restore(); }
    // 당좌
    ctx.save(); ctx.strokeStyle = "#2e3a2c"; ctx.lineWidth = a.lw(0.8); ctx.fillStyle = "#7f8d6d";
    ctx.beginPath(); ctx.ellipse(dang.x, dang.y, dang.rx, dang.ry, 0, 0, 7); ctx.fill(); ctx.stroke();
    for (let k = 0; k < 8; k++) { const th = (k / 8) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(dang.x + Math.cos(th) * dang.rx * 0.58, dang.y + Math.sin(th) * dang.ry * 0.58, dang.rx * 0.28, dang.ry * 0.2, th, 0, 7); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(dang.x, dang.y, dang.rx * 0.3, dang.ry * 0.3, 0, 0, 7); ctx.fillStyle = "#a3ad8c"; ctx.fill(); ctx.stroke();
    ctx.restore();
    drawBicheon(a, 0.36, M + 1.3, 0.85, 1);
    // 명문 자리 (작은 글자 줄)
    ctx.save(); ctx.strokeStyle = "#2e3a2c"; ctx.globalAlpha = 0.45; ctx.lineWidth = a.lw(0.5); ctx.setLineDash([a.px(2), a.px(2)]);
    for (let k = 0; k < 7; k++) { const x = 0.85 + k * 0.035; ctx.beginPath(); ctx.moveTo(x * (1 - 0.0), M + 1.95); ctx.lineTo(x * 0.96, M + 2.45); ctx.stroke(); }
    ctx.restore();
    // 원통 음영
    ctx.save(); ctx.clip(sil); const sh = ctx.createLinearGradient(0, 0, RMAX, 0); sh.addColorStop(0, "rgba(255,255,240,0)"); sh.addColorStop(1, "rgba(20,26,18,.35)"); ctx.fillStyle = sh; ctx.fill(sil); ctx.restore();
    a.ink(mouthLine, 1.0, INK, 0.9);
    a.ink(sil, 1.4);
    ctx.restore();
    // 단면 (cutX 왼쪽)
    ctx.save(); ctx.beginPath(); ctx.rect(-10, M - 0.3, S.cutX + 10, 6); ctx.clip();
    const ig = ctx.createLinearGradient(0, M, 0, TOP); ig.addColorStop(0, "#2e3329"); ig.addColorStop(1, "#4a5243");
    ctx.fillStyle = ig; ctx.fill(hollow);
    // 안쪽 먼 벽의 둥근 결
    const rings = new Path2D(); for (let h = 0.25; h < HB - 0.2; h += 0.32) { const r = rAt(INN, h); rings.moveTo(-r, M + h); rings.quadraticCurveTo(0, M + h - 0.12, r, M + h); }
    a.ink(rings, 0.6, "#151a12", 0.4);
    for (const w of [wallL, wallR]) { a.wash(w, BR.cut, 1, 0); a.hatch(w, { gap: 5, alpha: 0.5, col: "#5a3c1c" }); a.ink(w, 1.1); }
    ctx.restore();
    // 음통과 용뉴
    ctx.save(); ctx.beginPath(); ctx.rect(eumtong.x, TOP - 0.3, 5, 2); ctx.clip();
    a.wash(eumOuter, BR.md, 1, 0); a.ink(eumOuter, 1.0);
    const rl = new Path2D(); for (let k = 1; k < 5; k++) { const y = eumtong.y0 + 0.12 + k * 0.12; rl.moveTo(eumtong.x - 0.15, y); rl.quadraticCurveTo(eumtong.x, y - 0.03, eumtong.x + 0.15, y); } a.ink(rl, 0.7, INK, 0.8);
    ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(-5, TOP - 0.3, eumtong.x + 5, 2); ctx.clip();
    a.wash(eumOuter, BR.cut, 1, 0); a.hatch(eumOuter, { gap: 5, alpha: 0.5, col: "#5a3c1c" }); ctx.fillStyle = "#e9e0c9"; ctx.fill(eumBore); a.ink(eumBore, 0.8); a.ink(eumOuter, 1.0);
    ctx.restore();
    a.wash(dragon.body, BR.md, 1, 0); a.bloom(dragon.body, 0.5); a.ink(dragon.scales, 0.6, "#2e3a2c", 0.7); a.ink(dragon.body, 1.1);
    a.wash(dragon.head, BR.lt, 1, 0); a.ink(dragon.head, 1.0); a.ink(dragon.feet, 1.2);
    a.dots([[0.15, TOP + 0.34]], 1.8, INK, 1);
    ctx.restore();
  }
  function drawLog(a) {
    const P = logPos(S.strike.phi);
    // 줄
    const ropes = new Path2D();
    for (const rx of LOG.ropeX) { const ax = LOG.restL + rx, bx = P.x0 + rx; ropes.moveTo(ax, BEAM_Y); ropes.lineTo(bx, P.y + LOG.r); }
    a.ink(ropes, 1.6, "#8a6d45", 1); a.ink(ropes, 0.5, INK, 0.7);
    const log = inkPoly([[P.x0, P.y - LOG.r], [P.x1, P.y - LOG.r], [P.x1, P.y + LOG.r], [P.x0, P.y + LOG.r]], { amp: 0.006, step: 0.1, seed: 93 });
    const g = ctx.createLinearGradient(0, P.y - LOG.r, 0, P.y + LOG.r); g.addColorStop(0, "#6b4a2e"); g.addColorStop(0.5, "#a7804f"); g.addColorStop(1, "#7a5634");
    a.wash(log, g, 1, 0); a.bloom(log, 0.5);
    const grain = new Path2D(); for (let k = -1; k <= 1; k++) { grain.moveTo(P.x0 + 0.1, P.y + k * 0.06); grain.bezierCurveTo(P.x0 + 0.8, P.y + k * 0.06 + 0.02, P.x0 + 1.5, P.y + k * 0.06 - 0.02, P.x1 - 0.1, P.y + k * 0.06); }
    a.ink(grain, 0.5, "#4a3320", 0.6); a.ink(log, 1.1);
    // 당목 끝 (나이테)
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = a.lw(0.8); ctx.fillStyle = "#c7a473"; ctx.beginPath(); ctx.ellipse(P.x0, P.y, 0.04, LOG.r, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
    // 당기는 줄 (사람 손까지)
    const lead = (S.mode === "bell" && S.era === "today") ? resB : pullers[0];
    if (lead.visible) {
      const pull = new Path2D(); pull.moveTo(P.x1, P.y); const hx = lead.x + lead.facing * 0.32 * 0 - 0.15, hy = lead.y + 1.05;
      pull.quadraticCurveTo((P.x1 + hx) / 2, Math.min(P.y, hy) - 0.25 * (S.strike.phase === "pull" ? 0.2 : 1), hx, hy);
      if (S.era === "silla") for (const p of pullers.slice(1)) pull.lineTo(p.x - 0.15, p.y + 1.0);
      a.ink(pull, 1.3, "#8a6d45", 1);
    }
  }

  // ---------- 주조 장면 ----------
  const CAST_DUR = 36;
  const castSteps = [
    [0, "1. 밀랍으로 종 모양 만들기", "흙으로 빚은 안쪽 틀(내형) 위에 밀랍을 입혀 종의 두께와 무늬를 만들어요."],
    [7, "2. 바깥 틀 씌우기", "밀랍 위에 고운 흙을 여러 겹 발라 바깥 틀(외형)을 만들고 쇠띠로 묶어요."],
    [13, "3. 밀랍 녹여 빼기", "불을 때면 밀랍이 녹아 흘러나오고, 종 모양의 빈틈만 남아요."],
    [19, "4. 쇳물 붓기", "구리와 주석을 녹인 쇳물을 탕도로 흘려 빈틈을 채워요. 명문에는 구리 12만 근이 들었다고 적혀 있어요."],
    [29, "5. 식힌 뒤 틀 깨기", "며칠 동안 천천히 식힌 뒤 흙 틀을 깨고 종을 꺼내요."],
  ];
  const CY = -4.2; // 거푸집이 놓인 구덩이 바닥
  const moldOuter = (() => { const pts = [...OUTS.map(([r, y]) => [-(r + 0.42), y + CY]), ...OUTS.slice().reverse().map(([r, y]) => [r + 0.42, y + CY])]; return inkPoly([[-1.7, CY], ...pts.filter(([, y]) => y > CY + 0.05), [1.7, CY], [1.7, CY + 3.5], [-1.7, CY + 3.5]].slice(0, 1).concat(pts), { amp: 0.01, step: 0.12, seed: 201 }); })();
  const coreP = toPath([...INNS.map(([r, y]) => [-r, y + CY]), ...INNS.slice().reverse().map(([r, y]) => [r, y + CY])], true);
  const gapP = toPath([...OUTS.map(([r, y]) => [-r, y + CY]), ...OUTS.slice().reverse().map(([r, y]) => [r, y + CY])], true);
  function drawCasting(a) {
    const ct = (sheet.time - S.castT0) % CAST_DUR;
    const step = castSteps.filter((s) => ct >= s[0]).pop();
    // 구덩이
    const pit = inkPoly([[-3.2, 0], [3.2, 0], [2.6, CY - 0.4], [-2.6, CY - 0.4]], { amp: 0.02, step: 0.25, seed: 210 });
    a.wash(pit, "#8f7656", 1, 0); a.bloom(pit, 0.5); a.dots(Array.from({ length: 200 }, (_, i) => [(rng(i)() * 2 - 1) * 2.6, CY + rng(i + 9)() * 4.2]), 0.8, "#4a3a28", 0.4); a.ink(pit, 1.0);
    // 바깥 틀
    const og = ctx.createLinearGradient(-1.6, 0, 1.6, 0); og.addColorStop(0, "#c49a6a"); og.addColorStop(1, "#a37a4e");
    ctx.save(); ctx.beginPath(); ctx.rect(-10, CY - 1, 10 + S.cutX, 10); ctx.clip();
    a.wash(moldOuter, og, 1, 0); a.hatch(moldOuter, { gap: 7, alpha: 0.35, col: "#5a3c1c" }); a.ink(moldOuter, 1.0);
    // 틈 (밀랍 → 빈틈 → 쇳물)
    let gapCol = "#efe3a8", fill = 0;
    if (ct >= 13 && ct < 19) gapCol = mixc("#efe3a8", "#2a2420", smooth(13, 17, ct));
    if (ct >= 19 && ct < 29) { gapCol = "#2a2420"; fill = smooth(19, 28, ct); }
    if (ct >= 29) { gapCol = "#2a2420"; fill = 1; }
    a.wash(gapP, gapCol, 1, 0);
    if (fill > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(-3, CY - 0.1, 6, (HB + 0.2) * fill); ctx.clip();
      const hot = ct < 29 ? 1 : 1 - smooth(29, 35, ct);
      a.wash(gapP, mixc(BR.md, "#ff9a3a", hot), 1, 0);
      if (hot > 0.2) { ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = `rgba(255,150,60,${0.35 * hot})`; ctx.fill(gapP); }
      ctx.restore();
    }
    a.wash(coreP, "#b89a6e", 1, 0); a.hatch(coreP, { gap: 9, alpha: 0.3, col: "#5a3c1c" }); a.ink(coreP, 1.0); a.ink(gapP, 0.8);
    ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(S.cutX, CY - 1, 10, 10); ctx.clip();
    a.wash(moldOuter, og, 1, 0); a.bloom(moldOuter, 0.5);
    const bands = new Path2D(); for (let k = 0; k < 5; k++) { const y = CY + 0.4 + k * 0.62; const r = rAt(OUT, y - CY) + 0.42; bands.moveTo(0, y); bands.lineTo(r, y); }
    a.ink(bands, 3, "#3c3a36", 0.9); a.ink(moldOuter, 1.0);
    ctx.restore();
    // 밀랍 빠지는 방울
    if (ct >= 13 && ct < 18) { ctx.save(); ctx.fillStyle = "#efe3a8"; for (let k = 0; k < 6; k++) { const life = ((ct * 0.8 + k / 6) % 1); ctx.beginPath(); ctx.arc(-1.05 + k * 0.42, CY - 0.05 - life * 0.3, 0.04, 0, 7); ctx.fill(); } ctx.restore(); }
    // 용해로와 탕도
    const furnace = inkPoly([[-7.6, 0], [-5.0, 0], [-5.4, 2.6], [-7.2, 2.6]], { amp: 0.02, step: 0.2, seed: 220 });
    a.wash(furnace, "#9b7a58", 1, 0); a.bloom(furnace, 0.55); a.ink(furnace, 1.1);
    const mouth = inkPoly(rect(-6.6, 0.25, 0.8, 0.55), { amp: 0.01, step: 0.1, seed: 221 });
    a.wash(mouth, "#ffb347", 1, 0);
    const trough = inkPoly([[-5.2, 1.5], [-0.2, CY + HB + 0.6 + 0.3], [-0.2, CY + HB + 0.6], [-5.2, 1.3]], { amp: 0.006, step: 0.15, seed: 222 });
    a.wash(trough, "#8b6a48", 1, 0); a.ink(trough, 0.9);
    const cup = inkPoly([[-0.5, CY + HB + 0.9], [0.5, CY + HB + 0.9], [0.18, CY + HB + 0.2], [-0.18, CY + HB + 0.2]], { amp: 0.004, step: 0.06, seed: 223 });
    a.wash(cup, "#a37a4e", 1, 0); a.ink(cup, 1.0);
    if (ct >= 19 && ct < 28.5) {
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      const flow = new Path2D(); flow.moveTo(-5.2, 1.42); flow.lineTo(-0.2, CY + HB + 0.75);
      ctx.strokeStyle = "rgba(255,140,40,.95)"; ctx.lineWidth = 0.12; ctx.stroke(flow);
      ctx.strokeStyle = "rgba(255,220,120,.8)"; ctx.lineWidth = 0.05; ctx.stroke(flow);
      ctx.restore();
    }
    // 불꽃과 연기
    const tt = sheet.time;
    ctx.save();
    for (let k = 0; k < 8; k++) { const life = (tt * 0.4 + k / 8) % 1; ctx.globalAlpha = 0.3 * (1 - life); ctx.fillStyle = "#d9d4c8"; ctx.beginPath(); ctx.arc(-6.3 + life * 1.5 + Math.sin(life * 6 + k) * 0.3, 2.8 + life * 5, 0.3 + life * 1.0, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = "lighter";
    for (let k = 0; k < 5; k++) { const f = 0.5 + 0.5 * Math.sin(tt * 9 + k * 2); ctx.globalAlpha = 0.5; ctx.fillStyle = k % 2 ? "#ff8a2a" : "#ffcf5a"; ctx.beginPath(); ctx.ellipse(-6.4 + k * 0.17, 0.5 + f * 0.1, 0.08, 0.18 + f * 0.1, 0, 0, 7); ctx.fill(); }
    ctx.restore();
    // 풀무
    const pump = 0.5 + 0.5 * Math.sin(tt * 4);
    const bell = inkPoly([[-8.45, 0.3], [-7.65, 0.3 + 0.1], [-7.65, 0.75 - 0.1], [-8.45, 0.65 + pump * 0.25]], { amp: 0.004, step: 0.06, seed: 224 });
    a.wash(bell, "#6b5238", 1, 0); a.ink(bell, 0.9);
    // 단계 글씨
    // 굴뚝
    const chim = inkPoly(rect(-6.75, 2.6, 0.7, 0.9), { amp: 0.01, step: 0.1, seed: 225 }); a.wash(chim, "#8a6a4a", 1, 0); a.ink(chim, 1.0);
    // 단계 글씨 (종이쪽지)
    const TX = -12.2, TY = 3.6;
    const card = inkPoly(rect(TX - 0.3, TY - 1.75, 6.6, 2.35), { amp: 0.02, step: 0.3, seed: 230 });
    a.wash(card, "#f6efdf", 0.92, 0); a.ink(card, 1.0, INK, 0.8);
    pen(step[1], TX, TY, { wsize: 0.42, size: 28, min: 12, max: 34, align: "left", col: "#7a3424" });
    const words = step[2].split(" "), lines = [""];
    for (const w of words) { if ((lines[lines.length - 1] + w).length > 26) lines.push(""); lines[lines.length - 1] += w + " "; }
    lines.forEach((l, i) => api.text(l.trim(), TX, TY - 0.55 - i * 0.36, { wsize: 0.2, size: 14, min: 8, max: 22, align: "left", col: INK, weight: 400 }));
    pen("밀랍 주조법으로 추정 (그림은 설명용)", TX, TY - 1.45, { wsize: 0.26, size: 18, min: 10, max: 24, align: "left", col: "#2f4a6b" });
    // 진행 막대
    const bar = new Path2D(); bar.rect(TX, TY + 0.4, 6, 0.1); a.ink(bar, 0.8);
    ctx.fillStyle = "#b5452f"; ctx.fillRect(TX, TY + 0.4, 6 * (ct / CAST_DUR), 0.1);
    ctx.fillStyle = "#e9dfc7";
  }

  // ---------- 사람 ----------
  sheet.layer((a) => {
    for (const p of sheet.people) {
      if (!p.visible) continue;
      drawPerson(a, p);
      if (p.flag) { const x = p.x + p.facing * 0.32, y = p.y + 0.95; ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = a.lw(1); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 1.25); ctx.stroke(); ctx.fillStyle = "#e9c14a"; ctx.beginPath(); ctx.moveTo(x, y + 1.25); ctx.lineTo(x + 0.42, y + 1.14 + Math.sin(sheet.time * 3) * 0.04); ctx.lineTo(x, y + 1.0); ctx.fill(); ctx.stroke(); ctx.restore(); }
    }
    // 타음 조사 마이크 (오늘날)
    if (S.mode === "bell" && S.era === "today") {
      for (const mx of [-2.2, 2.0]) { const st = new Path2D(); st.moveTo(mx, PLAT); st.lineTo(mx, PLAT + 1.5); st.lineTo(mx + (mx < 0 ? 0.4 : -0.4), PLAT + 1.75); st.moveTo(mx - 0.25, PLAT); st.lineTo(mx, PLAT + 0.25); st.lineTo(mx + 0.25, PLAT); a.ink(st, 1.1, "#3a3a3a", 1); ctx.fillStyle = "#2a2a2a"; ctx.beginPath(); ctx.ellipse(mx + (mx < 0 ? 0.45 : -0.45), PLAT + 1.77, 0.06, 0.04, 0, 0, 7); ctx.fill(); }
      const lap = inkPoly(rect(-3.55, PLAT, 0.42, 0.04), { amp: 0.002, step: 0.05, seed: 150 }); a.wash(lap, "#555", 1, 0);
      const scr = inkPoly([[-3.55, PLAT + 0.04], [-3.5, PLAT + 0.32], [-3.15, PLAT + 0.04]], { amp: 0.002, step: 0.05, seed: 151 }); a.wash(scr, "#2f4a6b", 1, 0); a.ink(scr, 0.6);
    }
    // 새
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = a.lw(1.1); ctx.globalAlpha = 0.8;
    for (const b of birds) { const w = Math.sin(sheet.time * 7 + b.ph) * 0.18; ctx.beginPath(); ctx.moveTo(b.x - 0.32, b.y + w); ctx.quadraticCurveTo(b.x - 0.12, b.y + 0.1, b.x, b.y); ctx.quadraticCurveTo(b.x + 0.12, b.y + 0.1, b.x + 0.32, b.y + w); ctx.stroke(); }
    ctx.restore();
  });

  // ---------- 하늘 ----------
  sheet.layer((a) => {
    ctx.save(); ctx.globalCompositeOperation = "destination-over";
    for (const c of clouds) {
      const cx = ((c.x + sheet.time * c.v + 32) % 64) - 32;
      ctx.fillStyle = "#fbf6ea"; ctx.globalAlpha = 0.75; ctx.beginPath(); for (const [dx, dy, r] of c.blobs) { ctx.moveTo(cx + dx + r, c.y + dy); ctx.arc(cx + dx, c.y + dy, r, 0, 7); } ctx.fill();
      ctx.fillStyle = "#d9cfbd"; ctx.globalAlpha = 0.5; ctx.beginPath(); for (const [dx, dy, r] of c.blobs) { ctx.moveTo(cx + dx + r, c.y + dy - 0.22); ctx.arc(cx + dx, c.y + dy - 0.22, r, 0, 7); } ctx.fill();
    }
    ctx.restore();
    a.screen((c) => {
      c.globalCompositeOperation = "destination-over";
      const [, hy] = a.w2s(0, 0), [, ty] = a.w2s(0, 16);
      const g = c.createLinearGradient(0, ty, 0, hy);
      const warm = S.mode === "cast" ? 0.35 : 0;
      g.addColorStop(0, mixc("#cdd8d6", "#d9b48c", warm)); g.addColorStop(0.6, mixc("#e3e2d2", "#e8c49a", warm)); g.addColorStop(1, "#efe5cf");
      c.fillStyle = g; c.fillRect(0, 0, a.W, a.H);
    });
  });

  // ---------- 소리 물결 ----------
  sheet.layer((a) => {
    if (S.mode !== "bell") return;
    const now = sheet.time;
    const cx = 0, cy = M + 1.6;
    ctx.save();
    for (const r of S.rings) {
      const age = now - r.t0, rad = 1.3 + age * 3.2;
      const al = r.amp * Math.max(0, 1 - age / 4.5);
      if (al < 0.01) continue;
      const p = new Path2D();
      for (let k = 0; k <= 72; k++) { const th = (k / 72) * Math.PI * 2; const rr = rad + noise1(th * 3 + r.seed, r.seed) * 0.06 * rad * 0.2; const x = cx + Math.cos(th) * rr, y = cy + Math.sin(th) * rr * 0.92; if (y < PLAT) { k === 0 ? p.moveTo(x, PLAT) : p.lineTo(x, PLAT); continue; } k === 0 ? p.moveTo(x, y) : p.lineTo(x, y); }
      ctx.strokeStyle = r.low ? "#2f4a6b" : "#9a3b26";
      ctx.globalAlpha = Math.min(0.25, al * 0.25); ctx.lineWidth = a.px(r.low ? 16 : 10); ctx.stroke(p);
      ctx.globalAlpha = Math.min(0.9, al); ctx.lineWidth = a.lw(r.low ? 2.6 : 1.8); ctx.stroke(p);
    }
    // 명동 안의 울림
    if (S.pit && ringing() > 0.05) {
      const e = ringing();
      for (let k = 0; k < 3; k++) { const ph = (now * 1.3 + k / 3) % 1; ctx.globalAlpha = e * (1 - ph) * 0.8; ctx.strokeStyle = "#2f4a6b"; ctx.lineWidth = a.lw(1.4); ctx.beginPath(); ctx.ellipse(0, PLAT - 0.1, 0.4 + ph * 0.8, 0.12 + ph * 0.3, 0, Math.PI, 0, true); ctx.stroke(); }
    }
    ctx.restore();
    // 음통에서 나가는 소리
    if (ringing() > 0.05) {
      const e = ringing(); ctx.save();
      for (let k = 0; k < 3; k++) { const ph = (now * 1.6 + k / 3) % 1; ctx.globalAlpha = e * (1 - ph) * 0.7; ctx.strokeStyle = "#7a3424"; ctx.lineWidth = a.lw(1.1); ctx.beginPath(); ctx.arc(eumtong.x, eumtong.y1 + 0.05, 0.12 + ph * 0.55, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
      ctx.restore();
    }
  });

  // ---------- 이름표, 치수, 전설 ----------
  const labelsOn = () => !root.querySelector(".pins").classList.contains("off");
  function dimV(a, x, y0, y1, label, side = -1) {
    const p = new Path2D(), t = a.px(5);
    p.moveTo(x, y0); p.lineTo(x, y1); p.moveTo(x - t, y0 + t); p.lineTo(x, y0); p.lineTo(x + t, y0 + t); p.moveTo(x - t, y1 - t); p.lineTo(x, y1); p.lineTo(x + t, y1 - t);
    p.moveTo(x - a.px(8), y0); p.lineTo(x + a.px(8), y0); p.moveTo(x - a.px(8), y1); p.lineTo(x + a.px(8), y1);
    a.ink(p, 0.8, "#7a3424", 0.9);
    a.text(label, x + side * a.px(8), (y0 + y1) / 2, { size: 13, col: "#7a3424", rot: -Math.PI / 2, base: side < 0 ? "bottom" : "top" });
  }
  function dimH(a, x0, x1, y, label) {
    const p = new Path2D(), t = a.px(5);
    p.moveTo(x0, y); p.lineTo(x1, y); p.moveTo(x0 + t, y + t); p.lineTo(x0, y); p.lineTo(x0 + t, y - t); p.moveTo(x1 - t, y + t); p.lineTo(x1, y); p.lineTo(x1 - t, y - t);
    a.ink(p, 0.8, "#7a3424", 0.9); a.text(label, (x0 + x1) / 2, y - a.px(10), { size: 12.5, col: "#7a3424" });
  }
  function leader(a, x, y, tx, ty, txt, col = INK) {
    const p = new Path2D(); p.moveTo(x, y); p.lineTo(tx, ty); a.ink(p, 0.7, INK, 0.75); a.dots([[x, y]], 2, INK, 0.9);
    pen(txt, tx + (tx > x ? a.px(5) : -a.px(5)), ty, { size: 21, align: tx > x ? "left" : "right", col });
  }
  sheet.layer((a) => {
    const s = api.cam.s;
    if (labelsOn() && S.mode === "bell" && s > 30) {
      dimV(a, -1.75, M, M + HT, "높이 3.66m (음통 포함)");
      dimH(a, -OUT[0][0], OUT[0][0], M - 0.55, "입지름 2.27m");
      leader(a, -0.15, TOP + 0.5, -2.2, TOP + 0.75, "음통 (우리나라 종에만 있는 대롱)");
      leader(a, 0.4, TOP + 0.45, 2.3, TOP + 0.75, "용뉴 (용 모양 고리)");
      if (S.cutX > -0.95) leader(a, -1.05, M + 0.2, -3.0, M + 0.95, "가장 두꺼운 아랫단 약 25cm");
      if (S.cutX > -0.8) leader(a, -0.86, M + 2.4, -2.4, M + 2.4, "위쪽은 약 11cm");
      if (S.pit) leader(a, 0.6, PLAT - 0.35, 2.6, PLAT - 0.9, "명동 (울림 구덩이)");
      if (s > 60) {
        leader(a, dang.x, dang.y, 2.0, DANG - 0.55, "당좌: 입에서 85.6cm 높이");
        leader(a, 0.5, M + 1.3, 1.9, M + 1.45, "비천상");
        leader(a, 0.75, M + 2.3, 1.9, M + 2.65, "연곽과 연뢰 9개");
      }
    }
    if (S.legend && S.mode === "bell") drawLegend(a);
  });
  function drawLegend(a) {
    // 말풍선 모양 이야기 칸
    const x0 = -12.6, y0 = 5.2, w = 6.8, h = 4.2;
    const box = inkPoly(rect(x0, y0, w, h), { amp: 0.03, step: 0.3, seed: 300 });
    a.wash(box, "#f6efdf", 0.95, 0); a.ink(box, 1.1, "#2f4a6b", 0.9);
    const tail = inkLine([[x0 + w, y0 + 1.0], [-2.6, M + 2.2]], { seed: 301 });
    ctx.setLineDash([a.px(4), a.px(4)]); a.ink(tail, 0.9, "#2f4a6b", 0.8); ctx.setLineDash([]);
    pen("전해지는 이야기 (설화)", x0 + 0.3, y0 + h - 0.4, { size: 26, align: "left", col: "#2f4a6b" });
    const lines = [
      "종이 자꾸 깨지자 아이를 쇳물에 넣었고,",
      "그 뒤로 종이 '에밀레' 하고 운다는 이야기예요.",
      "하지만 삼국유사 같은 옛 기록에는 없어요.",
      "1895년 선교사 앨런이 서울 종 이야기로 처음 적었고,",
      "1920~30년대에 이 종의 이야기로 굳어졌어요.",
      "1998년 성분 분석에서 뼈의 성분인 인은 나오지 않았어요.",
    ];
    lines.forEach((l, i) => api.text(l, x0 + 0.3, y0 + h - 1.05 - i * 0.48, { wsize: 0.22, size: 14, align: "left", col: INK, weight: 400, min: 8, max: 26 }));
    // 연한 먹선으로 그린 어머니와 아이 (상상)
    ctx.save(); ctx.globalAlpha = 0.35;
    drawPerson(a, { x: x0 + w - 0.9, y: y0 + 0.25, h: 1.4, facing: -1, pose: "stand", outfit: { robe: "#e9e3d6", pants: "#d8d0bf", hat: "bun", long: true } });
    ctx.restore();
  }

  // ---------- 맥놀이 그래프 (화면 좌표) ----------
  sheet.layer((a) => {
    if (!S.graph || S.mode !== "bell") return;
    const W = Math.min(470, a.W - 28), H = 168;
    const touring = root.classList.contains("touring");
    const X = a.W < 760 ? 14 : touring ? 14 : (a.W - W) / 2, Y = touring || a.W < 760 ? 112 : a.H - H - 14;
    ctx.save();
    ctx.fillStyle = "rgba(246,239,223,.96)"; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.fillRect(X, Y, W, H); ctx.strokeRect(X, Y, W, H);
    ctx.fillStyle = "#b5452f"; ctx.font = "400 22px 'Nanum Pen Script'"; ctx.textBaseline = "top"; ctx.fillText("소리의 세기 (맥놀이)", X + 12, Y + 6);
    ctx.fillStyle = "#8b7b66"; ctx.font = "400 17px 'Nanum Pen Script'"; ctx.textAlign = "right"; ctx.fillText("감쇠 속도는 그림용, 주기는 실측값", X + W - 10, Y + 9); ctx.textAlign = "left";
    const gx = X + 34, gy = Y + 40, gw = W - 50, gh = H - 66, T = 30;
    // 축
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.stroke();
    ctx.font = "11px Consolas, monospace"; ctx.fillStyle = "#57493a";
    for (let k = 0; k <= T; k += 5) { const x = gx + (k / T) * gw; ctx.beginPath(); ctx.moveTo(x, gy + gh); ctx.lineTo(x, gy + gh + 4); ctx.stroke(); ctx.fillText(`${k}초`, x - 8, gy + gh + 6); }
    const plot = (fn, col, off, scale) => {
      ctx.beginPath();
      for (let i = 0; i <= gw; i++) { const t = (i / gw) * T; const v = fn(t); const y = gy + off - v * scale; i ? ctx.lineTo(gx + i, y) : ctx.moveTo(gx + i, y); }
      ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
      // 떨림 (빠른 진동 대신 촘촘한 세로줄)
      ctx.globalAlpha = 0.28; ctx.lineWidth = 1;
      for (let i = 0; i <= gw; i += 3) { const t = (i / gw) * T; const v = fn(t) * scale; ctx.beginPath(); ctx.moveTo(gx + i, gy + off - v); ctx.lineTo(gx + i, gy + off + v * 0.0 + Math.min(v, 2)); ctx.stroke(); }
      ctx.globalAlpha = 1;
    };
    plot((t) => env(t).a168, "#b5452f", gh * 0.48, gh * 0.44);
    plot((t) => env(t).a64, "#2f4a6b", gh * 0.98, gh * 0.44);
    ctx.font = "400 17px 'Nanum Pen Script'";
    ctx.fillStyle = "#b5452f"; ctx.fillText("기본음 168Hz: 약 9.1초마다 커졌다 작아져요", gx + 6, gy - 2);
    ctx.fillStyle = "#2f4a6b"; ctx.fillText("여음 64Hz: 약 2.86초마다", gx + 6, gy + gh * 0.52);
    const el = since();
    if (el >= 0 && el <= T && S.hitAmp > 0) { const x = gx + (el / T) * gw; ctx.strokeStyle = "#2a231c"; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, gy + gh); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = INK; ctx.fillText(`${el.toFixed(1)}초`, x + 4, gy + 2); }
    ctx.restore();
  }, { screen: true });

  // ---------- 자르는 선 ----------
  sheet.layer((a) => {
    if (S.mode === "bell" || S.mode === "cast") {
      const yTop = S.mode === "cast" ? CY + HB + 1.1 : TOP + 0.9;
      const yBot = S.mode === "cast" ? CY - 0.2 : M - 0.15;
      const cut = inkLine([[S.cutX, yBot], [S.cutX, yTop]], { amp: 0.003, step: 0.1, seed: 9 });
      ctx.setLineDash([a.px(7), a.px(5)]); a.ink(cut, 1.2, "#b5452f", 0.85); ctx.setLineDash([]);
    }
  });
  const handle = document.createElement("div");
  handle.className = "cut-handle"; handle.innerHTML = "<span>⇆ 자르는 선</span>";
  root.appendChild(handle);
  let dragCut = false;
  handle.addEventListener("pointerdown", (e) => { e.stopPropagation(); dragCut = true; handle.setPointerCapture(e.pointerId); });
  handle.addEventListener("pointermove", (e) => { if (!dragCut) return; const r = root.getBoundingClientRect(); const [wx] = api.s2w(e.clientX - r.left, e.clientY - r.top); S.cutX = Math.max(-1.6, Math.min(1.6, wx)); });
  handle.addEventListener("pointerup", () => (dragCut = false));
  sheet.layer((a) => { const yTop = S.mode === "cast" ? CY + HB + 1.1 : TOP + 0.9; const [sx, sy] = a.w2s(S.cutX, yTop); handle.style.transform = `translate(${sx}px, ${sy}px)`; }, { screen: true });

  // ---------- 상단 버튼: 종 치기, 소리 ----------
  const tr = root.querySelector(".ov-tr");
  const strikeBtn = document.createElement("button");
  strikeBtn.className = "kbtn on"; strikeBtn.textContent = "◎ 종 치기";
  const muteBtn = document.createElement("button");
  muteBtn.className = "kbtn"; muteBtn.textContent = "♪ 소리 켬";
  muteBtn.onclick = () => { S.soundOn = !S.soundOn; muteBtn.textContent = S.soundOn ? "♪ 소리 켬" : "♪ 소리 끔"; if (!S.soundOn && master) master.gain.setTargetAtTime(0, AC.currentTime, 0.1); else if (master) master.gain.setTargetAtTime(0.55, AC.currentTime, 0.1); };
  tr.insertBefore(muteBtn, tr.firstChild); tr.insertBefore(strikeBtn, tr.firstChild);
  strikeBtn.onclick = () => strike();
  const clock = document.createElement("div"); clock.className = "ov clockpill"; clock.style.cssText = "left:auto;right:14px;top:62px;transform:none"; root.appendChild(clock);

  function strike() {
    if (S.mode !== "bell") { S.mode = "bell"; applyGroups(); }
    if (S.strike.phase !== "idle" && S.strike.phase !== "settle") return;
    S.strike.phase = "pull"; S.strike.t = 0; S.graph = true;
    const lead = S.era === "today" ? [resB] : pullers;
    lead.forEach((p) => (p.paused = true));
    sheet.showNote({ no: "종 치기", title: S.era === "today" ? "타음 조사 중" : "당목을 당겨요", text: S.era === "today" ? "지금은 보존을 위해 정기 타종을 하지 않고, 상태를 살피는 공개 타음 조사 때만 쳐요. 소리가 커졌다 작아졌다 하는 맥놀이를 왼쪽 그래프에서 보세요." : "줄을 당겼다 놓으면 통나무 당목이 그네처럼 날아가 연꽃 무늬 당좌를 때려요. 소리 물결이 커졌다 작아졌다 하는 것이 맥놀이예요." });
    if (S.soundOn && !AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.55; master.connect(AC.destination); } catch (e) {} }
  }
  function onHit(amp) {
    S.hitT = sheet.time; S.hitAmp = Math.min(1, amp);
    S.rings.push({ t0: sheet.time, amp: 1, seed: Math.random() * 10, low: false });
    playBell(S.hitAmp);
  }

  // ---------- 매 프레임 ----------
  sheet.onTick((dt) => {
    for (const p of sheet.people) if (p.visible && !p.paused) p.step(dt);
    for (const b of birds) { b.x += b.v * dt; if (b.x > 32) { b.x = -32; b.y = 10 + Math.random() * 4; } }
    // 당목
    const st = S.strike;
    const lead = S.era === "today" ? [resB] : pullers;
    if (st.phase === "pull") {
      st.t += dt; st.phi = 0.36 * smooth(0, 2.4, st.t);
      lead.forEach((p, i) => { p.pose = "pull"; p.phase += dt * 0.6; p.facing = -1; });
      if (st.t >= 2.6) { st.phase = "swing"; st.w = 0; lead.forEach((p) => { p.pose = "stand"; }); }
    } else if (st.phase === "swing" || st.phase === "settle") {
      const g = 9.8 / LOG.rope;
      st.w += -g * Math.sin(st.phi) * dt; st.w *= st.phase === "settle" ? Math.pow(0.55, dt) : 1;
      st.phi += st.w * dt;
      const contact = -0.065 / LOG.rope;
      if (st.phi < contact && st.w < 0) { st.phi = contact; if (st.phase === "swing") onHit(Math.min(1, Math.abs(st.w) / 1.0)); st.w = -st.w * 0.3; st.phase = "settle"; st.t = 0; }
      if (st.phase === "settle") { st.t += dt; if (st.t > 5 && Math.abs(st.phi) < 0.01) { st.phase = "idle"; st.phi = 0; st.w = 0; lead.forEach((p) => (p.paused = false)); } }
    }
    // 소리 물결 만들기
    const e = ringing();
    if (e > 0.03 && sheet.time - S.lastRing > 0.45) { S.lastRing = sheet.time; const en = env(since()); S.rings.push({ t0: sheet.time, amp: Math.min(1, S.hitAmp * en.a168), seed: Math.random() * 10, low: false }); if (en.a64 > 0.25) S.rings.push({ t0: sheet.time, amp: S.hitAmp * en.a64 * 0.7, seed: Math.random() * 10, low: true }); }
    S.rings = S.rings.filter((r) => sheet.time - r.t0 < 5);
    const txt = S.mode === "cast" ? "771년 완성 · 주조 장면 (상상 복원)" : `${S.era === "silla" ? "통일신라 · 봉덕사 (8세기)" : "오늘날 · 국립경주박물관 종각"}${S.hitAmp > 0 && since() < 40 ? ` · 친 뒤 ${Math.floor(since())}초` : ""}`;
    if (clock.textContent !== txt) clock.textContent = txt;
  });

  // ---------- 핀 ----------
  const P = (n, x, y, title, text, fig, opt = {}) => sheet.pin({ n, x, y, title, text, fig, zoom: opt.zoom, when: () => S.mode === "bell" && (!opt.when || opt.when()) });
  P(1, 0.3, TOP + 0.62, "용뉴", "종을 매다는 고리예요. 용이 고개를 숙여 천판을 물고 있는 모습으로, 18.9톤의 종을 이 고리가 버텨요.", "용 모양 고리", { zoom: 2.2 });
  P(2, -0.12, TOP + 0.75, "음통", "용뉴 뒤에 붙은 대롱으로, 세계의 종 가운데 우리나라 종에만 있어요. 길이 770mm, 안지름은 아래 82mm에서 위 148mm로 넓어지는 나팔 모양이에요. 종 안의 소리를 밖으로 내보내고 특정 소리를 걸러 주는 역할을 한다는 연구가 있어요.", "770mm · 82→148mm", { zoom: 2.2 });
  P(3, 0.62, M + 2.25, "연곽과 연뢰", "어깨 아래 네 곳에 네모난 연곽이 있고, 그 안에 연꽃 봉오리 모양 연뢰가 9개씩 솟아 있어요.", "4곳 × 9개", { zoom: 2.4, when: () => 0.62 > S.cutX });
  P(4, 0.3, M + 1.0, "비천상", "하늘을 나는 선인이 연꽃 방석에 무릎을 꿇고 향로를 받쳐 든 모습이에요. 두 쌍이 당좌 사이에 마주 보고 있어요. 구름과 천의 자락이 불꽃처럼 날려요.", "2쌍", { zoom: 2.4, when: () => 0.3 > S.cutX });
  P(5, dang.x + 0.05, dang.y + 0.3, "당좌", "당목이 때리는 자리로, 연꽃 무늬로 꾸몄어요. 종을 때렸을 때 고리에 가는 충격이 가장 적은 '타격 중심'은 입에서 846mm인데, 실제 당좌 중심은 856mm로 단 10mm 차이였다는 측정이 있어요.", "846mm vs 856mm", { zoom: 2.2, when: () => dang.x > S.cutX });
  P(6, 1.0, M + 0.08, "꽃 모양 입", "종 입 둘레가 여덟 굽이로 물결치듯 굽어 있어요. 다른 신라 종에서는 보기 드문 이 종만의 특징이에요.", "8굽이", { zoom: 2.4, when: () => 1.0 > S.cutX });
  P(7, -1.03, M + 1.0, "종의 두께", "벽 두께는 11~25cm예요. 아래로 갈수록 두꺼워지고, 맨 아래 띠 부분이 가장 두꺼워요. 두께와 무늬의 아주 작은 비대칭이 맥놀이를 만들어요.", "11~25cm", { zoom: 2.2, when: () => -1.03 < S.cutX });
  P(8, -0.6, PLAT - 0.4, "명동 (울림 구덩이)", "종 바로 아래 땅을 오목하게 판 구덩이예요. 음통과 함께 우리나라 종에만 있는 장치로, 종소리와 공명해 소리를 더 길게 끌어 준다는 실험 결과가 있어요. 장면 바꾸기에서 없애 보세요.", "", { zoom: 3, when: () => S.pit });
  P(9, LOG.restL + LOG.len * 0.6, DANG + 0.3, "당목", "줄에 매단 통나무로 종을 쳐요. 쇠망치가 아니라 나무로 쳐야 종이 상하지 않고 소리가 부드러워요.", "", { zoom: 3 });
  P(10, -POST_X + 0.9, BEAM_Y + 1.05, "종각", "종을 거는 집이에요. 이 종은 봉덕사, 영묘사, 경주읍성 남문 밖 종각을 거쳐 1915년 옛 경주박물관으로, 1975년 지금의 국립경주박물관 야외 종각으로 옮겨졌어요.", "", { zoom: 7 });
  P(11, 0.95, M + 2.6, "명문 1,000여 자", "종 몸에 1,000자가 넘는 글이 새겨져 있어요. 종을 만든 까닭과 시기, 만든 사람들, 구리 12만 근을 들였다는 내용이 담겨 있어요.", "", { zoom: 2.4, when: () => 0.95 > S.cutX });

  // ---------- 장면 바꾸기 ----------
  const note = (title, text) => sheet.showNote({ no: "장면", title, text });
  sheet.setActions([
    { label: "종 치기", sub: "당목을 당겼다 놓아요", run: strike },
    { label: "소리 보기 켜기/끄기", sub: "맥놀이 그래프", run: () => { S.graph = !S.graph; } },
    { label: "명동 있음 / 없음", sub: "울림 구덩이를 메워 보기", run: () => { S.pit = !S.pit; note(S.pit ? "명동이 있어요" : "명동을 메웠어요", "실험에서는 명동이 종소리와 공명해 소리를 더 길게 끌어 준다고 해요. 그림에서는 그 차이를 소리가 줄어드는 속도로 과장해 보여 줘요 (15%)."); } },
    { label: "주조 장면 (771년)", sub: "밀랍, 거푸집, 쇳물 붓기", run: () => { S.mode = "cast"; S.castT0 = sheet.time; applyGroups(); sheet.flyTo({ x: -3.6, y: 0, h: 11.5 }, 1200); note("종을 만드는 과정 (상상 복원)", "경덕왕이 아버지 성덕왕을 기리려 시작했지만 완성하지 못했고, 아들 혜공왕이 771년에 완성했어요. 밀랍 주조법으로 만들었다고 보는 견해가 많지만 방법은 추정이에요."); } },
    { label: "종각으로 돌아가기", sub: "", run: () => { S.mode = "bell"; applyGroups(); sheet.flyTo({ x: 0.6, y: 3.8, h: 10.2 }, 1000); } },
    { label: "에밀레 전설 보기", sub: "설화와 사실을 나눠 보기", run: () => { S.legend = !S.legend; if (S.legend) sheet.flyTo({ x: -5.5, y: 5.2, h: 11 }, 1000); } },
    { label: "통일신라 시대로", sub: "봉덕사의 스님들", run: () => { S.era = "silla"; S.mode = "bell"; applyGroups(); } },
    { label: "오늘날로", sub: "국립경주박물관과 타음 조사", run: () => { S.era = "today"; S.mode = "bell"; applyGroups(); note("오늘날", "1992년 제야 타종을 끝으로 정기 타종을 멈췄어요. 1996년, 2001~2003년, 2020~2022년에 조사 타종을 했고, 2025년 9월에는 22년 만에 시민 771명 앞에서 공개 타음 조사를 했어요."); } },
    { label: "겉모습만 / 속만 보기", sub: "자르는 선을 끝으로", run: () => { S.cutX = S.cutX > -1.5 ? -1.6 : 1.6; } },
  ]);

  // ---------- 둘러보기 ----------
  sheet.setTour([
    { title: "우리나라에서 가장 큰 종", text: "높이 3.66m, 입지름 2.27m, 무게 18.9톤. 771년 신라 혜공왕 때 완성됐어요. 왼쪽은 잘라서 속을, 오른쪽은 겉모습을 보여 줘요.", view: { x: 0.6, y: 3.8, h: 10.2 }, enter: () => { S.mode = "bell"; S.era = "silla"; S.legend = false; applyGroups(); } },
    { title: "용뉴와 음통", text: "용 모양 고리 뒤에 대롱 하나가 서 있어요. 음통은 세계의 종 가운데 우리나라 종에만 있는 장치예요. 나팔처럼 위로 갈수록 넓어져요.", view: { x: 0, y: TOP + 0.3, h: 2.4 } },
    { title: "두께가 다른 벽", text: "벽 두께는 11~25cm. 아래로 갈수록 두꺼워요. 두께와 무늬의 아주 작은 비대칭 덕분에 비슷하지만 조금 다른 두 소리가 함께 나요.", view: { x: -0.6, y: M + 1.4, h: 3.6 }, place: "왼쪽 단면" },
    { title: "비천상과 당좌", text: "향로를 든 비천상 사이에 연꽃 무늬 당좌가 있어요. 당좌 높이는 충격이 가장 적은 타격 중심과 1cm밖에 차이 나지 않아요.", view: { x: 0.7, y: M + 1.3, h: 3.2 }, place: "오른쪽 겉모습" },
    { title: "종을 쳐 보세요", text: "스님들이 당목 줄을 당겼다 놓아요. 소리 물결과 그래프를 보세요. 168Hz 소리는 약 9.1초마다, 64Hz 여음은 약 2.86초마다 커졌다 작아져요. 이것이 맥놀이예요.", view: { x: 0.8, y: 3.4, h: 9 }, enter: () => strike(), tag: "소리가 나요. 위의 [소리 켬]으로 끌 수 있어요" },
    { title: "명동: 땅이 함께 울려요", text: "종 아래 오목한 구덩이도 우리나라 종에만 있어요. 종소리와 공명해 여운을 늘려 줘요.", view: { x: 0, y: PLAT, h: 3 } },
    { title: "771년, 종을 붓던 날", text: "흙 틀 사이 빈틈에 쇳물을 부어 만들었어요. 명문에는 구리 12만 근을 들였다고 적혀 있어요.", view: { x: -3.6, y: 0, h: 11.5 }, enter: () => { S.mode = "cast"; S.castT0 = sheet.time; applyGroups(); } },
    { title: "에밀레? 사실이 아니에요", text: "아이를 넣었다는 이야기는 옛 기록에 없고, 1998년 성분 분석에서도 뼈의 성분인 인이 나오지 않았어요.", view: { x: -5.5, y: 5.2, h: 11 }, enter: () => { S.mode = "bell"; S.legend = true; applyGroups(); } },
    { title: "오늘의 신종", text: "지금은 국립경주박물관 종각에 있어요. 보존을 위해 정기 타종은 멈췄고, 상태를 살피는 타음 조사 때만 울려요.", view: { x: 0, y: 4, h: 12 }, enter: () => { S.legend = false; S.era = "today"; applyGroups(); } },
  ]);

  const fontsReady = Promise.race([Promise.all(["21px 'Nanum Pen Script'", "700 13px 'Gowun Batang'"].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]);
  fontsReady.then(() => sheet.start());
  window.__bell = { S, sheet, strike, env };
})();
