// 움직이는 분해도: 부품 그림(투명 PNG)을 겹쳐 놓고, 슬라이더로 조립했다 떼었다 해요.
// cfg = { el, w, h, cover:{src,x,y,w}, parts:[{id,src,x,y,w,h,dx,dy,n,title,text,facts,px,py}], ropes:[[[id,fx,fy],[id,fx,fy]],...], start }
window.Explode = function (cfg) {
  const root = typeof cfg.el === "string" ? document.querySelector(cfg.el) : cfg.el;
  const W = cfg.w, H = cfg.h;
  // 분해했을 때 차지하는 범위를 구해 화면에 맞춰요.
  let minX = 0, minY = 0, maxX = W, maxY = H;
  cfg.parts.forEach((p) => {
    minX = Math.min(minX, p.x + p.dx); minY = Math.min(minY, p.y + p.dy);
    maxX = Math.max(maxX, p.x + p.w + p.dx); maxY = Math.max(maxY, p.y + p.h + p.dy);
    if (p.via) { minX = Math.min(minX, p.x + p.via[0]); minY = Math.min(minY, p.y + p.via[1]); maxX = Math.max(maxX, p.x + p.w + p.via[0]); maxY = Math.max(maxY, p.y + p.h + p.via[1]); }
  });
  let ax0 = 1e9, ay0 = 1e9, ax1 = -1e9, ay1 = -1e9;
  cfg.parts.forEach((p) => { ax0 = Math.min(ax0, p.x); ay0 = Math.min(ay0, p.y); ax1 = Math.max(ax1, p.x + p.w); ay1 = Math.max(ay1, p.y + p.h); });
  const pad = 30; minX -= pad; minY -= pad; maxX += pad; maxY += pad;
  const VW = maxX - minX, VH = maxY - minY;
  root.classList.add("xv");
  root.innerHTML = `
    <div class="xv-stage" style="aspect-ratio:${VW}/${VH};max-width:calc(80vh * ${(VW / VH).toFixed(4)})">
      <div class="xv-world">
      <div class="xv-inner"></div>
      <svg class="xv-ropes" viewBox="${minX} ${minY} ${VW} ${VH}" preserveAspectRatio="none"></svg>
      <div class="xv-pins"></div>
      </div>
      <div class="xv-card" hidden><button class="xv-x" aria-label="닫기">×</button><b></b><div class="xv-facts"></div><p></p></div>
    </div>
    <div class="xv-bar">
      <button class="xv-play" type="button">분해하기</button>
      <span class="xv-l">조립</span>
      <input class="xv-range" type="range" min="0" max="100" value="${Math.round((cfg.start ?? 0) * 100)}" aria-label="조립과 분해 정도">
      <span class="xv-l">분해</span>
    </div>`;
  const world = root.querySelector(".xv-world"), inner = root.querySelector(".xv-inner"), svg = root.querySelector(".xv-ropes"), pinsBox = root.querySelector(".xv-pins");
  const card = root.querySelector(".xv-card"), range = root.querySelector(".xv-range"), play = root.querySelector(".xv-play");
  const pct = (v, a) => (v / a * 100) + "%";
  const els = {};
  cfg.parts.forEach((p) => {
    const im = document.createElement("img");
    im.src = p.src; im.alt = p.title || ""; im.draggable = false; im.className = "xv-part";
    im.style.left = pct(p.x - minX, VW); im.style.top = pct(p.y - minY, VH);
    im.style.width = pct(p.w, VW); im.style.zIndex = p.z || 1;
    inner.appendChild(im); els[p.id] = { p, im };
    if (p.title) {
      const b = document.createElement("button");
      b.className = "xv-pin"; b.type = "button"; b.textContent = p.n; b.setAttribute("aria-label", p.n + "번 " + p.title);
      b.onclick = (e) => { e.stopPropagation(); show(p); inner.querySelectorAll(".xv-part:not(.xv-cover)").forEach((x) => x.classList.toggle("dim", x !== im)); };
      b.onmouseenter = () => im.classList.add("hl");
      b.onmouseleave = () => im.classList.remove("hl");
      pinsBox.appendChild(b); els[p.id].pin = b;
    }
  });
  let cover = null;
  if (cfg.cover) { // 조립 상태에서는 원래 한 장 그림을 보여 주고, 떼기 시작하면 사라져요.
    const c = cfg.cover; cover = document.createElement("img");
    cover.src = c.src; cover.alt = ""; cover.draggable = false; cover.className = "xv-part xv-cover";
    cover.style.left = pct(c.x - minX, VW); cover.style.top = pct(c.y - minY, VH); cover.style.width = pct(c.w, VW); cover.style.zIndex = 40;
    inner.appendChild(cover);
  }
  const ropeEls = (cfg.ropes || []).map(() => {
    const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
    l.setAttribute("stroke", "#a8875a"); l.setAttribute("stroke-width", "2.4"); l.setAttribute("stroke-linecap", "round");
    svg.appendChild(l); return l;
  });
  const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  // 위에 있는 부품부터 차례로 떼어져요(seq가 작을수록 먼저, 없으면 위로 많이 올라가는 부품이 먼저).
  const order = cfg.parts.slice().sort((a, b) => (a.seq ?? a.dy) - (b.seq ?? b.dy));
  const S = cfg.parts.length > 1 ? (cfg.stagger ?? 0.5) : 0;
  order.forEach((p, i) => { p._s = order.length > 1 ? S * i / (order.length - 1) : 0; });
  const loc = (p, t) => ease(Math.min(1, Math.max(0, (t - p._s) / (1 - S))));
  // 부품 위치: via가 있으면 먼저 via로 갔다가 끝점으로 가요(예: 위로 들어 올린 뒤 옆으로).
  const off = (p, k) => { if (!p.via) return [p.dx * k, p.dy * k]; const a = Math.min(1, k * 2), b = Math.max(0, k * 2 - 1); return [p.via[0] * a + (p.dx - p.via[0]) * b, p.via[1] * a + (p.dy - p.via[1]) * b]; };
  let T = 0, moving = false;
  const MO = {}; // 움직임 모드에서 부품별 추가 이동 {x,y,r,ox,oy}
  const mo = (id) => MO[id] || { x: 0, y: 0, r: 0 };
  function set(t) {
    T = t; const e = ease(t);
    Object.values(els).forEach(({ p, im, pin }) => {
      const k = loc(p, t), o = off(p, k);
      const m = mo(p.id);
      im.style.transformOrigin = `${(m.ox ?? 0.5) * 100}% ${(m.oy ?? 0.5) * 100}%`;
      im.style.transform = `translate(${(o[0] + m.x) / p.w * 100}%, ${(o[1] + m.y) / p.h * 100}%)` + (m.r ? ` rotate(${m.r}deg)` : "");
      if (pin) {
        pin.style.left = pct(p.x + p.w * (p.px ?? 0.5) + o[0] - minX, VW);
        pin.style.top = pct(p.y + p.h * (p.py ?? 0.5) + o[1] - minY, VH);
      }
    });
    { // 카메라: 조립 상태에서는 물건에 맞춰 확대
      const bx0 = (ax0 - pad - minX), by0 = (ay0 - pad - minY), bw = (ax1 - ax0 + 2 * pad), bh = (ay1 - ay0 + 2 * pad);
      const s0 = Math.min(VW / bw, VH / bh); const s = 1 + (s0 - 1) * (1 - e);
      const cx = (bx0 + bw / 2) * (1 - e) + (VW / 2) * e, cy = (by0 + bh / 2) * (1 - e) + (VH / 2) * e;
      world.style.transform = `translate(${(VW / 2 - cx * s) / VW * 100}%, ${(VH / 2 - cy * s) / VH * 100}%) scale(${s})`;
      root.style.setProperty("--pinscale", 1 / s);
    }
    if (cover) cover.style.opacity = moving ? 0 : Math.max(0, 1 - t / 0.06);
    root.style.setProperty("--pinop", Math.max(0, (e - 0.35) / 0.65));
    (cfg.ropes || []).forEach((r, i) => {
      const a = els[r[0][0]].p, b = els[r[1][0]].p, ka = loc(a, t), kb = loc(b, t), ma = mo(a.id), mb = mo(b.id);
      ropeEls[i].setAttribute("x1", a.x + a.w * r[0][1] + a.dx * ka + ma.x); ropeEls[i].setAttribute("y1", a.y + a.h * r[0][2] + a.dy * ka + ma.y);
      ropeEls[i].setAttribute("x2", b.x + b.w * r[1][1] + b.dx * kb + mb.x); ropeEls[i].setAttribute("y2", b.y + b.h * r[1][2] + b.dy * kb + mb.y);
      ropeEls[i].setAttribute("opacity", Math.max(0, 1 - e * 1.6));
    });
    play.textContent = t > 0.5 ? "조립하기" : "분해하기";
    range.value = Math.round(t * 100);
  }
  function show(p) {
    card.hidden = false;
    card.querySelector("b").textContent = p.n + ". " + p.title;
    card.querySelector(".xv-facts").innerHTML = (p.facts || []).map((f) => `<span>${f}</span>`).join("");
    card.querySelector("p").textContent = p.text;
  }
  card.querySelector(".xv-x").onclick = () => { card.hidden = true; inner.querySelectorAll(".xv-part").forEach((x) => x.classList.remove("dim")); };
  range.oninput = () => { stopMove(); set(range.value / 100); };
  let anim = null;
  function animateTo(to, dur = 2600, done) {
    cancelAnimationFrame(anim); const from = T, t0 = performance.now();
    const step = (now) => { const k = Math.min(1, (now - t0) / dur); set(from + (to - from) * k); if (k < 1) anim = requestAnimationFrame(step); else if (done) done(); };
    anim = requestAnimationFrame(step);
  }
  play.onclick = () => { stopMove(); animateTo(T > 0.5 ? 0 : 1); };
  set(cfg.start ?? 0);
  // 화면에 들어오면 한 번 저절로 벌어져요.
  if ("IntersectionObserver" in window && cfg.autoplay !== false) {
    const io = new IntersectionObserver((ents) => { if (ents[0].isIntersecting) { io.disconnect(); setTimeout(() => animateTo(1), 500); } }, { threshold: 0.5 });
    io.observe(root);
  }
  // 움직여 보기: 조립된 모습에서 일부 부품만 되풀이해 움직여요. fn(초, M)을 매 장면 불러요.
  let moveFn = null, moveRaf = null, moveBtn = null, fxSvg = null, capEl = null;
  function stopMove() {
    if (!moving) return; moving = false; cancelAnimationFrame(moveRaf);
    Object.keys(MO).forEach((k) => delete MO[k]); if (fxSvg) fxSvg.innerHTML = "";
    root.classList.remove("xv-moving"); if (capEl) capEl.hidden = true; if (moveBtn) moveBtn.textContent = moveBtn.dataset.label; set(T);
  }
  function startMove() {
    if (!moveFn) return; card.hidden = true;
    animateTo(0, T > 0 ? 900 : 1, () => {
      moving = true; root.classList.add("xv-moving"); if (capEl) capEl.hidden = false; moveBtn.textContent = "멈추기";
      const M = { set: (id, o) => { MO[id] = Object.assign({ x: 0, y: 0, r: 0 }, o); }, svg: fxSvg,
        el: (tag, at) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); Object.entries(at || {}).forEach(([k, v]) => e.setAttribute(k, v)); fxSvg.appendChild(e); return e; } };
      const t0 = performance.now(); let first = true;
      const loop = (now) => { if (!moving) return; moveFn((now - t0) / 1000, M, first); first = false; set(0); moveRaf = requestAnimationFrame(loop); };
      moveRaf = requestAnimationFrame(loop);
    });
  }
  function motion(fn, label, caption) {
    moveFn = fn;
    if (caption) { capEl = document.createElement("p"); capEl.className = "xv-cap"; capEl.textContent = caption; capEl.hidden = true; root.appendChild(capEl); }
    fxSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    fxSvg.setAttribute("class", "xv-fx"); fxSvg.setAttribute("viewBox", minX + " " + minY + " " + VW + " " + VH); fxSvg.setAttribute("preserveAspectRatio", "none");
    world.insertBefore(fxSvg, pinsBox);
    moveBtn = document.createElement("button"); moveBtn.type = "button"; moveBtn.className = "xv-move";
    moveBtn.dataset.label = label || "움직여 보기"; moveBtn.textContent = moveBtn.dataset.label;
    moveBtn.onclick = () => (moving ? stopMove() : startMove());
    play.after(moveBtn);
    return api;
  }
  // 늘 켜져 있는 작은 효과(예: 아궁이 불꽃). fn(초, M, 처음, 분해 정도)
  function ambient(fn) {
    const NS = "http://www.w3.org/2000/svg", sv = document.createElementNS(NS, "svg");
    sv.setAttribute("class", "xv-fx"); sv.setAttribute("viewBox", minX + " " + minY + " " + VW + " " + VH); sv.setAttribute("preserveAspectRatio", "none");
    world.insertBefore(sv, pinsBox);
    const M = { svg: sv, el: (tag, at) => { const e = document.createElementNS(NS, tag); Object.entries(at || {}).forEach(([k, v]) => e.setAttribute(k, v)); sv.appendChild(e); return e; } };
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now(); let first = true;
    const loop = (now) => { fn(reduce ? 0 : (now - t0) / 1000, M, first, T); first = false; if (!reduce) requestAnimationFrame(loop); };
    requestAnimationFrame(loop); return api;
  }
  const api = { set, animateTo, motion, ambient };
  return api;
};
