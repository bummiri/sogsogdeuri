(function () {
// 속속들이 도면 엔진: 먹선 + 담채 느낌의 절차적 단면도, 축척, 핀, 인물, 둘러보기
// 좌표계: 월드 단위는 미터, y는 위쪽이 +.

const INK = "#2a231c";
const PAPER = "#efe5cf";

// ---------- 난수 / 노이즈 ----------
function rng(seed = 1) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function hash(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return (hash(i + seed * 57.3) * (1 - u) + hash(i + 1 + seed * 57.3) * u) * 2 - 1;
}

// ---------- 손그림 선 ----------
/** 점 배열을 잘게 나누고 흔들어 손으로 그린 듯한 점 배열을 돌려준다 */
function wobble(pts, { closed = false, amp = 0.012, step = 0.1, seed = 1 } = {}) {
  const out = [];
  const n = pts.length;
  const segs = closed ? n : n - 1;
  let dist = 0;
  for (let i = 0; i < segs; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n];
    const L = Math.hypot(x1 - x0, y1 - y0);
    const k = Math.max(1, Math.ceil(L / step));
    const nx = -(y1 - y0) / (L || 1), ny = (x1 - x0) / (L || 1);
    for (let j = 0; j < k; j++) {
      const t = j / k, d = dist + L * t;
      const off = noise1(d / (step * 3.2), seed) * amp + noise1(d / (step * 0.9), seed + 9) * amp * 0.35;
      out.push([x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off]);
    }
    dist += L;
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
function toPath(pts, closed = false) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (closed) p.closePath();
  return p;
}
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
function inkPoly(pts, opt = {}) { return toPath(wobble(pts, { closed: true, ...opt }), true); }
function inkLine(pts, opt = {}) { return toPath(wobble(pts, { closed: false, ...opt }), false); }

// ---------- 텍스처 ----------
function makeCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function hatchTile(gap, angleDeg, color, width) {
  const size = 64;
  const c = makeCanvas(size, size), g = c.getContext("2d");
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = "round";
  // 45도 기준 반복 가능한 대각선
  const step = gap;
  for (let i = -size; i < size * 2; i += step) {
    g.beginPath();
    if (angleDeg >= 0) { g.moveTo(i, size); g.lineTo(i + size, 0); } else { g.moveTo(i, 0); g.lineTo(i + size, size); }
    g.stroke();
  }
  return c;
}
function washTile() {
  const S = 256, c = makeCanvas(S, S), g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, S, S);
  const r = rng(77);
  for (let i = 0; i < 70; i++) {
    const x = r() * S, y = r() * S, rad = 10 + r() * 60;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    const a = 0.05 + r() * 0.1;
    grd.addColorStop(0, `rgba(120,96,60,${a})`); grd.addColorStop(1, "rgba(120,96,60,0)");
    g.fillStyle = grd;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { g.save(); g.translate(dx, dy); g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); g.restore(); }
  }
  return c;
}

// ---------- 시트 ----------
function createSheet(root, cfg) {
  const {
    world, home, minH = 1.2, subject = "", drawing = "", hint = "끌어서 옮기기 · 휠이나 두 손가락으로 확대 · 사람을 누르면 따라가요",
    backHref = "index.html", backLabel = "도감", title = subject,
  } = cfg;
  root.classList.add("sheet");
  root.innerHTML = `
    <canvas class="draw"></canvas><div class="grain"></div><div class="vignette"></div>
    <div class="pins"></div>
    <div class="ov ov-tl"><div class="crumbbox"><a href="${backHref}">‹ ${backLabel}</a><h1>${title}</h1></div></div>
    <div class="ov ov-tr">
      <button class="kbtn on" data-k="labels">⌖ 이름표</button>
      <button class="kbtn" data-k="tour">⚑ 둘러보기</button>
      <div class="kgroup"><button class="kbtn" data-k="pause">❚❚</button><button class="kbtn on" data-k="x1">1×</button><button class="kbtn" data-k="x4">4×</button></div>
      <div class="menu" data-k="menu"><button class="kbtn" data-k="actions">✦ 장면 바꾸기</button><div class="list"></div></div>
    </div>
    <div class="ov ov-zoom"><button class="kbtn" data-k="zin">+</button><button class="kbtn" data-k="zout">−</button><button class="kbtn" data-k="fit" title="전체 보기">⛶</button></div>
    <div class="ov hint">${hint}</div>
    <div class="ov titleblock">
      <div><small>대 상</small><div class="big">${subject}</div></div>
      <div class="c2"><small>도 면</small><div class="mid tb-drawing">${drawing}</div></div>
      <div class="r2"><div class="scalebar"></div></div>
      <div class="r2 c2"><small>축 척 (96 dpi 화면 기준)</small><div class="mono tb-scale">1 : 100</div></div>
    </div>
    <div class="ov card-note"><button class="x" aria-label="닫기">×</button><div class="no"></div><h3></h3><p></p><div class="fig"></div><div class="follow-tag"></div></div>
    <div class="ov tourcard"><div class="k"></div><h3></h3><p></p><span class="tag"></span>
      <div class="nav"><button class="kbtn" data-k="tprev">‹ 이전</button><span class="sp"></span><button class="kbtn" data-k="tclose">그만 보기</button><button class="kbtn on" data-k="tnext">다음 ›</button></div></div>
    <div class="loading">먹을 가는 중...</div>`;
  const $ = (s) => root.querySelector(s);
  const canvas = $("canvas.draw");
  const ctx = canvas.getContext("2d");
  const pinsEl = $(".pins");
  let W = 0, H = 0, DPR = 1;

  const cam = { x: home.x, y: home.y, s: 1 };
  let target = null; // {x,y,s,t0,from,dur}
  let follow = null;

  function resize() {
    const r = root.getBoundingClientRect();
    W = r.width; H = r.height; DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    if (!cam.inited) { cam.s = H / home.h; cam.inited = true; }
  }
  new ResizeObserver(resize).observe(root);
  resize();

  const sMin = () => Math.min(W / (world.x1 - world.x0), H / (world.y1 - world.y0)) * 0.9;
  const sMax = () => H / minH;
  const clampCam = () => {
    cam.s = Math.max(sMin(), Math.min(sMax(), cam.s));
    const hw = W / 2 / cam.s, hh = H / 2 / cam.s;
    const cx0 = world.x0 + hw, cx1 = world.x1 - hw, cy0 = world.y0 + hh, cy1 = world.y1 - hh;
    cam.x = cx0 > cx1 ? (world.x0 + world.x1) / 2 : Math.max(cx0, Math.min(cx1, cam.x));
    cam.y = cy0 > cy1 ? (world.y0 + world.y1) / 2 : Math.max(cy0, Math.min(cy1, cam.y));
  };

  const w2s = (x, y) => [(x - cam.x) * cam.s + W / 2, H / 2 - (y - cam.y) * cam.s];
  const s2w = (sx, sy) => [(sx - W / 2) / cam.s + cam.x, cam.y - (sy - H / 2) / cam.s];

  function flyTo({ x, y, h }, dur = 1300) {
    follow = null;
    target = { from: { ...cam }, to: { x, y, s: H / h }, t0: performance.now(), dur };
  }

  // ---------- 입력 ----------
  const ptrs = new Map();
  let last = null, moved = 0, hintGone = false;
  const killHint = () => { if (!hintGone) { hintGone = true; $(".hint").classList.add("gone"); } };
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    last = null; moved = 0; canvas.classList.add("grabbing");
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!ptrs.has(e.pointerId)) { hover(e); return; }
    const prev = ptrs.get(e.pointerId);
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 1) {
      const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 4) { target = null; follow = null; killHint(); }
      cam.x -= dx / cam.s; cam.y += dy / cam.s;
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (last) zoomAt(mid[0], mid[1], d / last.d);
      last = { d };
      moved += 10;
    }
    clampCam();
  });
  const up = (e) => {
    const wasClick = ptrs.size === 1 && moved < 5;
    ptrs.delete(e.pointerId); last = null;
    if (!ptrs.size) canvas.classList.remove("grabbing");
    if (wasClick) click(e);
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", (e) => { ptrs.delete(e.pointerId); last = null; });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault(); killHint();
    const r = canvas.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });
  function zoomAt(sx, sy, k) {
    target = null;
    const [wx, wy] = s2w(sx, sy);
    cam.s *= k; clampCam();
    const [nx, ny] = s2w(sx, sy);
    cam.x += wx - nx; cam.y += wy - ny; clampCam();
  }
  const btn = (k) => root.querySelector(`[data-k="${k}"]`);
  btn("zin").onclick = () => { const s = cam.s * 1.6; target = { from: { ...cam }, to: { x: cam.x, y: cam.y, s }, t0: performance.now(), dur: 400 }; };
  btn("zout").onclick = () => { const s = cam.s / 1.6; target = { from: { ...cam }, to: { x: cam.x, y: cam.y, s }, t0: performance.now(), dur: 400 }; };
  btn("fit").onclick = () => flyTo(home, 900);

  // ---------- 시간 ----------
  let speed = 1, time = cfg.startTime || 0;
  const setSpeed = (v) => {
    speed = v;
    btn("pause").classList.toggle("on", v === 0); btn("x1").classList.toggle("on", v === 1); btn("x4").classList.toggle("on", v === 4);
  };
  btn("pause").onclick = () => setSpeed(speed === 0 ? 1 : 0);
  btn("x1").onclick = () => setSpeed(1);
  btn("x4").onclick = () => setSpeed(4);

  // ---------- 이름표 / 핀 ----------
  let labelsOn = true;
  btn("labels").onclick = () => { labelsOn = !labelsOn; btn("labels").classList.toggle("on", labelsOn); pinsEl.classList.toggle("off", !labelsOn); };
  const pins = [];
  const note = $(".card-note");
  note.querySelector(".x").onclick = () => closeNote();
  function closeNote() { note.classList.remove("show"); pins.forEach((p) => p.el.classList.remove("on")); follow = null; }
  function showNote({ no = "", title, text, fig = "", tag = "" }) {
    note.querySelector(".no").textContent = no;
    note.querySelector("h3").textContent = title;
    note.querySelector("p").innerHTML = text;
    note.querySelector(".fig").textContent = fig;
    note.querySelector(".follow-tag").textContent = tag;
    note.classList.add("show");
  }
  function pin(p) {
    const el = document.createElement("button");
    el.className = "pin"; el.textContent = p.n; el.setAttribute("aria-label", p.title);
    el.onclick = (e) => {
      e.stopPropagation(); killHint();
      pins.forEach((q) => q.el.classList.toggle("on", q === obj));
      showNote({ no: `${p.n}번`, title: p.title, text: p.text, fig: p.fig || "" });
      if (p.zoom) flyTo({ x: p.x, y: p.y, h: p.zoom }, 900);
    };
    pinsEl.appendChild(el);
    const obj = { ...p, el };
    pins.push(obj);
    return obj;
  }

  // ---------- 인물 ----------
  const people = [];
  function addPerson(p) { people.push(p); return p; }
  function personAt(sx, sy) {
    let best = null, bd = 1e9;
    for (const p of people) {
      if (!p.visible) continue;
      const [px, py] = w2s(p.x, p.y + (p.h || 1.6) / 2);
      const hh = Math.max(14, (p.h || 1.6) * cam.s * 0.6);
      const d = Math.hypot(sx - px, (sy - py) * 0.6);
      if (d < hh && d < bd) { bd = d; best = p; }
    }
    return best;
  }
  function hover(e) {
    const r = canvas.getBoundingClientRect();
    canvas.style.cursor = personAt(e.clientX - r.left, e.clientY - r.top) ? "pointer" : "";
  }
  function click(e) {
    const r = canvas.getBoundingClientRect();
    const p = personAt(e.clientX - r.left, e.clientY - r.top);
    if (p) {
      follow = p; target = null; killHint();
      if (cam.s < H / 6) target = { from: { ...cam }, to: { x: p.x, y: p.y + 1, s: H / 6 }, t0: performance.now(), dur: 900 };
      showFollow();
      return;
    }
    cfg.onClick && cfg.onClick(...s2w(e.clientX - r.left, e.clientY - r.top));
  }
  function showFollow() {
    if (!follow) return;
    showNote({ no: follow.role || "사람", title: follow.name, text: follow.status || "", fig: "", tag: "따라가는 중 · 화면을 끌면 멈춰요" });
  }

  // ---------- 장면 바꾸기 메뉴 ----------
  const menu = root.querySelector(".menu");
  btn("actions").onclick = (e) => { e.stopPropagation(); menu.classList.toggle("open"); };
  document.addEventListener("click", () => menu.classList.remove("open"));
  function setActions(list) {
    const box = menu.querySelector(".list");
    box.innerHTML = "";
    list.forEach((a) => {
      const b = document.createElement("button");
      b.innerHTML = `${a.label}${a.sub ? `<small>${a.sub}</small>` : ""}`;
      b.onclick = () => { menu.classList.remove("open"); a.run(); };
      box.appendChild(b);
    });
  }

  // ---------- 둘러보기 ----------
  const tc = $(".tourcard");
  let tour = [], ti = -1;
  function goTour(i) {
    ti = Math.max(0, Math.min(tour.length - 1, i));
    const s = tour[ti];
    root.classList.add("touring");
    tc.classList.add("show");
    tc.querySelector(".k").textContent = `둘러보기 ${ti + 1} / ${tour.length}`;
    tc.querySelector("h3").textContent = s.title;
    tc.querySelector("p").innerHTML = s.text;
    tc.querySelector(".tag").textContent = s.tag || "";
    tc.querySelector(".sp").textContent = s.place || "";
    btn("tprev").disabled = ti === 0;
    btn("tnext").textContent = ti === tour.length - 1 ? "끝 ✓" : "다음 ›";
    if (s.view) flyTo(s.view, s.dur || 1500);
    s.enter && s.enter();
    killHint();
  }
  function endTour() { tc.classList.remove("show"); root.classList.remove("touring"); btn("tour").classList.remove("on"); ti = -1; }
  btn("tour").onclick = () => { if (ti >= 0) endTour(); else { btn("tour").classList.add("on"); closeNote(); goTour(0); } };
  btn("tprev").onclick = () => goTour(ti - 1);
  btn("tnext").onclick = () => (ti === tour.length - 1 ? endTour() : goTour(ti + 1));
  btn("tclose").onclick = endTour;
  window.addEventListener("keydown", (e) => {
    if (ti < 0 || e.target.closest("input,textarea")) return;
    if (e.key === "ArrowRight") btn("tnext").click();
    if (e.key === "ArrowLeft") ti > 0 && goTour(ti - 1);
    if (e.key === "Escape") endTour();
  });

  // ---------- 그리기 도우미 ----------
  const hatchCache = new Map();
  const washPat = ctx.createPattern(washTile(), "repeat");
  const api = {
    ctx, cam, get W() { return W; }, get H() { return H; }, get t() { return time; }, w2s, s2w,
    px: (n) => n / cam.s,
    lw: (w) => (w * Math.min(2.2, Math.max(0.55, Math.pow(cam.s / 60, 0.3)))) / cam.s,
    ink(path, w = 1.1, col = INK, alpha = 1) {
      ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = api.lw(w); ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.stroke(path); ctx.globalAlpha = 1;
    },
    wash(path, col, alpha = 1, edge = 0.22) {
      ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.fill(path);
      if (edge) { ctx.globalAlpha = alpha * edge; ctx.strokeStyle = col; ctx.lineWidth = 3.2 / cam.s; ctx.stroke(path); ctx.filter = "none"; }
      ctx.globalAlpha = 1;
    },
    bloom(path, alpha = 0.6, box) {
      ctx.save(); ctx.clip(path); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = "multiply";
      washPat.setTransform(new DOMMatrix([1.4 / cam.s, 0, 0, -1.4 / cam.s, 0, 0]));
      ctx.fillStyle = washPat;
      const b = box || [cam.x - W / cam.s, cam.y - H / cam.s, (2 * W) / cam.s, (2 * H) / cam.s];
      ctx.fillRect(b[0], b[1], b[2], b[3]);
      ctx.restore();
    },
    hatch(path, { gap = 6, angle = 45, col = INK, w = 0.8, alpha = 0.55 } = {}) {
      const key = `${gap}|${angle}|${col}|${w}`;
      let pat = hatchCache.get(key);
      if (!pat) { pat = ctx.createPattern(hatchTile(gap, angle, col, w), "repeat"); hatchCache.set(key, pat); }
      pat.setTransform(new DOMMatrix([1 / cam.s, 0, 0, -1 / cam.s, 0, 0]));
      ctx.globalAlpha = alpha; ctx.fillStyle = pat; ctx.fill(path); ctx.globalAlpha = 1;
    },
    dots(list, r = 0.8, col = INK, alpha = 0.5) {
      ctx.globalAlpha = alpha; ctx.fillStyle = col;
      const rr = r / cam.s;
      ctx.beginPath();
      for (const [x, y] of list) { ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, 6.283); }
      ctx.fill(); ctx.globalAlpha = 1;
    },
    // 화면 좌표 텍스트 (세계 위치에 붙음)
    text(str, x, y, { size = 13, wsize = 0, font = "Gowun Batang", weight = 700, col = INK, alpha = 1, align = "center", spacing = 0, min = 7, max = 64, rot = 0, base = "middle" } = {}) {
      let px = wsize ? wsize * cam.s : size;
      if (px < min) return;
      px = Math.min(px, max);
      const [sx, sy] = w2s(x, y);
      ctx.save();
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.translate(sx, sy); if (rot) ctx.rotate(rot);
      ctx.globalAlpha = alpha; ctx.fillStyle = col;
      ctx.font = `${weight} ${px}px "${font}"`;
      ctx.textAlign = align; ctx.textBaseline = base;
      if (spacing) ctx.letterSpacing = `${spacing * px}px`;
      ctx.fillText(str, 0, 0);
      ctx.restore();
    },
    screen(fn) { ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); fn(ctx); ctx.restore(); },
    visible(x0, y0, x1, y1) { const hw = W / 2 / cam.s, hh = H / 2 / cam.s; return !(x1 < cam.x - hw || x0 > cam.x + hw || y1 < cam.y - hh || y0 > cam.y + hh); },
    showNote, closeNote,
  };

  // ---------- 축척 ----------
  const sbEl = $(".scalebar"), scEl = $(".tb-scale");
  let lastS = 0;
  function updateScale() {
    if (Math.abs(lastS - cam.s) / cam.s < 0.01) return;
    lastS = cam.s;
    const ratio = 96 / 0.0254 / cam.s;
    scEl.textContent = `1 : ${ratio >= 100 ? Math.round(ratio / 5) * 5 : Math.round(ratio)}`;
    const nice = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
    let L = nice[0]; for (const n of nice) if (n * cam.s <= 110) L = n;
    const px = L * cam.s, man = Math.min(34, 1.7 * cam.s);
    const unit = L < 1 ? `${Math.round(L * 100)} cm` : `${L} m`;
    sbEl.innerHTML = `<svg width="${px + 52}" height="38"><g fill="none" stroke="#2a231c" stroke-width="1.3">
      ${man > 6 ? `<g transform="translate(6 ${34 - man})"><circle cx="${man * 0.14}" cy="${man * 0.08}" r="${man * 0.08}" fill="#2a231c"/><path d="M${man * 0.14} ${man * 0.17} V${man * 0.6} M${man * 0.14} ${man * 0.6} L${man * 0.02} ${man} M${man * 0.14} ${man * 0.6} L${man * 0.27} ${man} M${man * 0.0} ${man * 0.36} L${man * 0.28} ${man * 0.36}"/></g>` : ""}
      <rect x="22" y="22" width="${px}" height="6" fill="#f6efdf"/>
      <rect x="22" y="22" width="${px / 4}" height="6" fill="#2a231c"/><rect x="${22 + px / 2}" y="22" width="${px / 4}" height="6" fill="#2a231c"/>
      </g><text x="22" y="14" font-family="Consolas,monospace" font-size="10.5" fill="#2a231c">0</text><text x="${22 + px}" y="14" text-anchor="end" font-family="Consolas,monospace" font-size="10.5" fill="#2a231c">${unit}</text></svg>`;
  }

  // ---------- 루프 ----------
  let layers = [];
  let tick = null;
  let lastT = performance.now();
  function frame(now) {
    try { frameBody(now); } catch (err) { if (!window.__sketchErr) { window.__sketchErr = String(err && err.stack || err); console.error(err); } if (ctx.reset) ctx.reset(); }
    requestAnimationFrame(frame);
  }
  function frameBody(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    time += dt * speed;
    tick && tick(dt * speed, time, dt);
    if (target) {
      const k = Math.min(1, (now - target.t0) / target.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      // 로그 보간으로 줌
      const ls = Math.log(target.from.s) + (Math.log(target.to.s) - Math.log(target.from.s)) * e;
      cam.s = Math.exp(ls);
      cam.x = target.from.x + (target.to.x - target.from.x) * e;
      cam.y = target.from.y + (target.to.y - target.from.y) * e;
      if (k >= 1) target = null;
    } else if (follow && !target) {
      cam.x += (follow.x - cam.x) * Math.min(1, dt * 3);
      cam.y += (follow.y + (follow.h || 1.6) * 0.6 - cam.y) * Math.min(1, dt * 3);
      if (Math.floor(now / 400) % 2 === 0) showFollow();
    }
    clampCam();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const L of layers) {
      if (L.screen) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); L.draw(api, time); continue; }
      ctx.setTransform(DPR * cam.s, 0, 0, -DPR * cam.s, DPR * (W / 2 - cam.x * cam.s), DPR * (H / 2 + cam.y * cam.s));
      L.draw(api, time);
    }
    // 핀 위치
    for (const p of pins) {
      const [sx, sy] = w2s(p.x, p.y);
      const hidden = (p.when && !p.when()) || sx < -20 || sy < -20 || sx > W + 20 || sy > H + 20 || (p.minS && cam.s < p.minS);
      p.el.classList.toggle("hidden", !!hidden);
      p.el.style.transform = `translate(${sx}px, ${sy}px)`;
    }
    updateScale();
  }

  const sheet = {
    api, cam, flyTo, pin, addPerson, people, setActions, showNote, closeNote,
    setTour(t) { tour = t; },
    follow(p, h = 6) { follow = p; target = { from: { ...cam }, to: { x: p.x, y: p.y + 1, s: H / h }, t0: performance.now(), dur: 900 }; killHint(); showFollow(); },
    layer(draw, opts = {}) { layers.push({ draw, ...opts }); },
    onTick(f) { tick = f; },
    setDrawing(txt) { $(".tb-drawing").textContent = txt; },
    get time() { return time; }, set time(v) { time = v; },
    get speed() { return speed; }, setSpeed,
    start() {
      $(".loading")?.remove();
      cam.s = H / home.h; cam.x = home.x; cam.y = home.y; clampCam();
      requestAnimationFrame(frame);
      setTimeout(killHint, 9000);
    },
  };
  return sheet;
}

// ---------- 인물 그리기 ----------
// p: {x,y,h,facing,pose,phase,outfit:{robe,pants,hat,skin,trim}, lantern}
function drawPerson(api, p) {
  const { ctx } = api;
  const h = p.h || 1.62, s = api.cam.s;
  const o = p.outfit || {};
  const f = p.facing || 1;
  const px = h * s;
  const skin = o.skin || "#e8c9a2";
  const robe = o.robe || "#f1ebe0", pants = o.pants || robe;
  const lw = Math.max(0.6, Math.min(1.4, px / 40)) / s;
  if (px < 9) { // 멀리서: 점과 선
    ctx.strokeStyle = robe === "#f1ebe0" ? "#6b5d4c" : robe; ctx.lineWidth = Math.max(1.4, px * 0.22) / s; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(p.x, p.y + h * 0.05); ctx.lineTo(p.x, p.y + h * 0.78); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(p.x, p.y + h * 0.9, Math.max(0.9, px * 0.08) / s, 0, 7); ctx.fill();
    return;
  }
  const ph = p.phase || 0;
  const pose = p.pose || "stand";
  const hip = [p.x, p.y + h * 0.5], neck = [p.x, p.y + h * 0.83];
  let lean = 0, legA = 0, legB = 0, armA = -0.2, armB = 0.2, foreA = 0, foreB = 0, kneeA = 0, kneeB = 0, sit = 0, headTilt = 0;
  if (pose === "walk") { const w = Math.sin(ph * Math.PI * 2); legA = w * 0.42; legB = -w * 0.42; armA = -w * 0.35; armB = w * 0.35; kneeA = Math.max(0, -w) * 0.5; kneeB = Math.max(0, w) * 0.5; }
  if (pose === "climb") { const w = Math.sin(ph * Math.PI * 2); legA = 0.15 + w * 0.25; legB = 0.15 - w * 0.25; kneeA = 0.9 + w * 0.5; kneeB = 0.9 - w * 0.5; armA = 2.6 + w * 0.3; armB = 2.6 - w * 0.3; }
  if (pose === "carry") { const w = Math.sin(ph * Math.PI * 2); legA = w * 0.3; legB = -w * 0.3; kneeA = Math.max(0, -w) * 0.5; kneeB = Math.max(0, w) * 0.5; lean = 0.18; armA = 2.4; armB = 2.2; }
  if (pose === "pull") { const w = Math.sin(ph * Math.PI * 2); lean = -0.32 + w * 0.06; legA = 0.45; legB = -0.2; kneeA = 0.3; armA = 1.4 + w * 0.15; armB = 1.5 + w * 0.15; }
  if (pose === "push") { const w = Math.sin(ph * Math.PI * 2); lean = 0.4; legA = -0.5 + w * 0.1; legB = 0.25; kneeB = 0.4; armA = 1.45; armB = 1.35; }
  if (pose === "sit") { sit = 1; legA = 1.45; legB = 1.35; kneeA = -1.45; kneeB = -1.4; armA = 0.5; armB = 0.6; }
  if (pose === "kneel") { sit = 0.55; legA = 1.2; kneeA = -2.2; legB = 0.9; kneeB = -1.9; armA = 0.4; armB = 0.6; lean = 0.15; }
  if (pose === "lookup") { headTilt = -0.35; armA = 2.5; foreA = 0.8; armB = 0.15; }
  if (pose === "point") { armA = 1.6; armB = 0.15; }
  if (pose === "bow") { lean = 0.75; armA = 0.4; armB = 0.5; }
  if (pose === "work") { const w = Math.sin(ph * Math.PI * 2); lean = 0.35 + w * 0.12; armA = 1.0 + w * 0.6; armB = 0.9 + w * 0.6; legA = -0.25; legB = 0.25; }
  if (pose === "strike") { const w = Math.max(0, Math.sin(ph * Math.PI * 2)); armA = 0.6 + w * 1.6; armB = 0.3; lean = 0.08; }

  const hipY = p.y + h * (0.5 - sit * 0.22);
  const legL = h * 0.25;
  const leg = (ang, knee) => {
    const kx = p.x + f * Math.sin(ang) * legL, ky = hipY - Math.cos(ang) * legL;
    const a2 = ang + knee;
    return [[p.x, hipY], [kx, ky], [kx + f * Math.sin(a2) * legL, ky - Math.cos(a2) * legL]];
  };
  const torsoTop = [p.x + f * Math.sin(lean) * h * 0.34, hipY + Math.cos(lean) * h * 0.34];
  const armL = h * 0.2;
  const arm = (ang, fore) => {
    const ex = torsoTop[0] + f * Math.sin(ang + lean) * armL, ey = torsoTop[1] - h * 0.02 - Math.cos(ang + lean) * armL;
    const a2 = ang + lean + fore;
    return [[torsoTop[0], torsoTop[1] - h * 0.02], [ex, ey], [ex + f * Math.sin(a2) * armL * 0.95, ey - Math.cos(a2) * armL * 0.95]];
  };
  const line = (pts, col = INK, w = lw) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
  // 다리 (바지)
  const LA = leg(legA, kneeA), LB = leg(legB, kneeB);
  const legW = h * 0.07;
  line(LB, pants, legW); line(LB, INK, lw * 0.8);
  line(LA, pants, legW); line(LA, INK, lw * 0.8);
  // 신발
  ctx.fillStyle = o.shoe || "#3a2f25";
  for (const L of [LA, LB]) { const [fx, fy] = L[2]; ctx.beginPath(); ctx.ellipse(fx + f * h * 0.03, fy + h * 0.012, h * 0.045, h * 0.02, 0, 0, 7); ctx.fill(); }
  // 몸통 (저고리/도포)
  const hem = o.long ? h * 0.2 : h * 0.03;
  const hx = p.x, hy = hipY;
  const tw = h * 0.11;
  const body = new Path2D();
  body.moveTo(torsoTop[0] - tw * 0.9, torsoTop[1]);
  body.lineTo(torsoTop[0] + tw * 0.9, torsoTop[1]);
  body.lineTo(hx + tw * (o.long ? 1.35 : 1.05) + f * Math.sin(lean) * h * 0.02, hy - hem);
  body.lineTo(hx - tw * (o.long ? 1.35 : 1.05) + f * Math.sin(lean) * h * 0.02, hy - hem);
  body.closePath();
  ctx.fillStyle = robe; ctx.fill(body);
  ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(body);
  if (o.trim) { ctx.strokeStyle = o.trim; ctx.lineWidth = h * 0.02; ctx.beginPath(); ctx.moveTo(hx - tw, hy - hem * 0.4 + h * 0.08); ctx.lineTo(hx + tw, hy - hem * 0.4 + h * 0.08); ctx.stroke(); }
  // 짐
  if (p.carryItem) { const [bx, by] = [torsoTop[0] - f * h * 0.12, torsoTop[1] - h * 0.02]; ctx.fillStyle = p.carryItem; ctx.fillRect(bx - h * 0.12, by, h * 0.24, h * 0.16); ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.strokeRect(bx - h * 0.12, by, h * 0.24, h * 0.16); }
  // 팔
  const AA = arm(armA, foreA), AB = arm(armB, foreB);
  line(AB, robe, h * 0.055); line(AB, INK, lw * 0.8);
  line(AA, robe, h * 0.055); line(AA, INK, lw * 0.8);
  ctx.fillStyle = skin;
  for (const A of [AA, AB]) { ctx.beginPath(); ctx.arc(A[2][0], A[2][1], h * 0.022, 0, 7); ctx.fill(); }
  // 등불
  if (p.lantern) {
    const [lx, ly] = AA[2];
    const g = ctx.createRadialGradient(lx, ly - h * 0.08, 0, lx, ly - h * 0.08, h * 0.9);
    g.addColorStop(0, "rgba(255,200,110,.55)"); g.addColorStop(1, "rgba(255,200,110,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly - h * 0.08, h * 0.9, 0, 7); ctx.fill();
    ctx.fillStyle = "#f3c56b"; ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.8;
    ctx.beginPath(); ctx.ellipse(lx, ly - h * 0.09, h * 0.04, h * 0.055, 0, 0, 7); ctx.fill(); ctx.stroke();
  }
  // 머리
  const hr = h * 0.068;
  const head = [torsoTop[0] + f * Math.sin(lean) * h * 0.06, torsoTop[1] + h * 0.07 + hr * 0.6];
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(head[0], head[1], hr, 0, 7); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.9; ctx.stroke();
  if (px > 40) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(head[0] + f * hr * 0.45, head[1] + hr * 0.15 + headTilt * hr * -0.3, hr * 0.09, 0, 7); ctx.fill(); }
  // 모자
  const hat = o.hat || "topknot";
  ctx.fillStyle = INK; ctx.strokeStyle = INK;
  if (hat === "gat") {
    ctx.beginPath(); ctx.ellipse(head[0], head[1] + hr * 0.75, hr * 2.0, hr * 0.22, 0, 0, 7); ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillRect(head[0] - hr * 0.62, head[1] + hr * 0.75, hr * 1.24, hr * 1.1);
  } else if (hat === "topknot") {
    ctx.beginPath(); ctx.arc(head[0], head[1] + hr * 0.35, hr * 0.98, Math.PI * 0.05, Math.PI * 0.95); ctx.fill();
    ctx.beginPath(); ctx.arc(head[0], head[1] + hr * 1.25, hr * 0.32, 0, 7); ctx.fill();
  } else if (hat === "band") {
    ctx.beginPath(); ctx.arc(head[0], head[1] + hr * 0.3, hr * 1.0, Math.PI * 0.05, Math.PI * 0.95); ctx.fill();
    ctx.fillStyle = o.band || "#f3efe6"; ctx.fillRect(head[0] - hr, head[1] + hr * 0.15, hr * 2, hr * 0.35);
  } else if (hat === "monk") {
    ctx.fillStyle = "rgba(60,50,40,.25)"; ctx.beginPath(); ctx.arc(head[0], head[1] + hr * 0.2, hr * 0.98, Math.PI * 0.1, Math.PI * 0.9); ctx.fill();
  } else if (hat === "cap") {
    ctx.fillStyle = o.capCol || "#4b4a46"; ctx.beginPath(); ctx.arc(head[0], head[1] + hr * 0.3, hr * 1.05, Math.PI * 0.0, Math.PI * 1.0); ctx.fill();
    ctx.fillRect(head[0] + (f > 0 ? 0 : -hr * 1.6), head[1] + hr * 0.25, hr * 1.6, hr * 0.22);
  } else if (hat === "helmet") {
    ctx.fillStyle = o.capCol || "#e9c14a"; ctx.beginPath(); ctx.arc(head[0], head[1] + hr * 0.35, hr * 1.12, 0, Math.PI); ctx.fill(); ctx.stroke();
  } else if (hat === "bun") {
    ctx.beginPath(); ctx.arc(head[0], head[1] + hr * 0.3, hr * 1.0, Math.PI * 0.02, Math.PI * 0.98); ctx.fill();
    ctx.beginPath(); ctx.arc(head[0] - f * hr * 0.95, head[1] - hr * 0.1, hr * 0.42, 0, 7); ctx.fill();
  }
}

// ---------- 스크립트로 움직이는 사람 ----------
// steps: {to:[x,y], pose:'walk', speed:1.1, say:'...'} | {wait:3, pose:'stand', say} | {jump:[x,y]} | {hide:true} | {show:true} | {face:1|-1}
function scriptedPerson(def) {
  const p = { visible: true, pose: "stand", phase: 0, facing: 1, h: 1.62, ...def };
  p.x = def.at[0]; p.y = def.at[1];
  let i = 0, waitLeft = 0;
  p.step = function (dt) {
    if (p.paused) return;
    const st = p.steps[i];
    if (!st) { i = 0; return; }
    if (st.say) p.status = st.say;
    if (st.hide) { p.visible = false; i++; return; }
    if (st.show) { p.visible = true; i++; return; }
    if (st.face) { p.facing = st.face; i++; return; }
    if (st.jump) { p.x = st.jump[0]; p.y = st.jump[1]; i++; return; }
    if (st.run) { st.run(p); i++; return; }
    if (st.wait != null) {
      if (waitLeft <= 0) waitLeft = st.wait;
      p.pose = st.pose || "stand"; p.phase += dt * (st.rate || 0.8);
      waitLeft -= dt;
      if (waitLeft <= 0) { waitLeft = 0; i = (i + 1) % p.steps.length; }
      return;
    }
    if (st.to) {
      const [tx, ty] = st.to;
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
      const sp = (st.speed || 1.1) * dt;
      p.pose = st.pose || "walk";
      if (Math.abs(dx) > 0.01 && p.pose !== "climb") p.facing = dx > 0 ? 1 : -1;
      p.phase += sp / (p.pose === "climb" ? 0.5 : 1.1);
      if (d <= sp) { p.x = tx; p.y = ty; i = (i + 1) % p.steps.length; }
      else { p.x += (dx / d) * sp; p.y += (dy / d) * sp; }
    }
  };
  return p;
}

window.Sog = Object.assign(window.Sog || {}, { INK, PAPER, rng, noise1, wobble, toPath, rect, inkPoly, inkLine, createSheet, drawPerson, scriptedPerson });
})();
