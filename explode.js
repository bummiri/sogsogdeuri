// 움직이는 분해도: 부품 그림(투명 PNG)을 겹쳐 놓고, 슬라이더로 조립했다 떼었다 해요.
// cfg = { el, w, h, parts:[{id,src,x,y,w,h,dx,dy,n,title,text,facts,px,py}], ropes:[[[id,fx,fy],[id,fx,fy]],...], start }
window.Explode = function (cfg) {
  const root = typeof cfg.el === "string" ? document.querySelector(cfg.el) : cfg.el;
  const W = cfg.w, H = cfg.h;
  // 분해했을 때 차지하는 범위를 구해 화면에 맞춰요.
  let minX = 0, minY = 0, maxX = W, maxY = H;
  cfg.parts.forEach((p) => {
    minX = Math.min(minX, p.x + p.dx); minY = Math.min(minY, p.y + p.dy);
    maxX = Math.max(maxX, p.x + p.w + p.dx); maxY = Math.max(maxY, p.y + p.h + p.dy);
  });
  const pad = 30; minX -= pad; minY -= pad; maxX += pad; maxY += pad;
  const VW = maxX - minX, VH = maxY - minY;
  root.classList.add("xv");
  root.innerHTML = `
    <div class="xv-stage" style="aspect-ratio:${VW}/${VH}">
      <div class="xv-inner"></div>
      <svg class="xv-ropes" viewBox="${minX} ${minY} ${VW} ${VH}" preserveAspectRatio="none"></svg>
      <div class="xv-pins"></div>
      <div class="xv-card" hidden><button class="xv-x" aria-label="닫기">×</button><b></b><div class="xv-facts"></div><p></p></div>
    </div>
    <div class="xv-bar">
      <button class="xv-play" type="button">분해하기</button>
      <span class="xv-l">조립</span>
      <input class="xv-range" type="range" min="0" max="100" value="${Math.round((cfg.start ?? 0) * 100)}" aria-label="조립과 분해 정도">
      <span class="xv-l">분해</span>
    </div>`;
  const inner = root.querySelector(".xv-inner"), svg = root.querySelector(".xv-ropes"), pinsBox = root.querySelector(".xv-pins");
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
      b.onclick = (e) => { e.stopPropagation(); show(p); inner.querySelectorAll(".xv-part").forEach((x) => x.classList.toggle("dim", x !== im)); };
      b.onmouseenter = () => im.classList.add("hl");
      b.onmouseleave = () => im.classList.remove("hl");
      pinsBox.appendChild(b); els[p.id].pin = b;
    }
  });
  const ropeEls = (cfg.ropes || []).map(() => {
    const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
    l.setAttribute("stroke", "#a8875a"); l.setAttribute("stroke-width", "2.4"); l.setAttribute("stroke-linecap", "round");
    svg.appendChild(l); return l;
  });
  const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  let T = 0;
  function set(t) {
    T = t; const e = ease(t);
    Object.values(els).forEach(({ p, im, pin }) => {
      im.style.transform = `translate(${p.dx * e / p.w * 100}%, ${p.dy * e / p.h * 100}%)`;
      if (pin) {
        pin.style.left = pct(p.x + p.w * (p.px ?? 0.5) + p.dx * e - minX, VW);
        pin.style.top = pct(p.y + p.h * (p.py ?? 0.5) + p.dy * e - minY, VH);
      }
    });
    root.style.setProperty("--pinop", Math.max(0, (e - 0.35) / 0.65));
    (cfg.ropes || []).forEach((r, i) => {
      const a = els[r[0][0]].p, b = els[r[1][0]].p;
      ropeEls[i].setAttribute("x1", a.x + a.w * r[0][1] + a.dx * e); ropeEls[i].setAttribute("y1", a.y + a.h * r[0][2] + a.dy * e);
      ropeEls[i].setAttribute("x2", b.x + b.w * r[1][1] + b.dx * e); ropeEls[i].setAttribute("y2", b.y + b.h * r[1][2] + b.dy * e);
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
  range.oninput = () => set(range.value / 100);
  let anim = null;
  function animateTo(to) {
    cancelAnimationFrame(anim); const from = T, t0 = performance.now(), dur = 1400;
    const step = (now) => { const k = Math.min(1, (now - t0) / dur); set(from + (to - from) * k); if (k < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  }
  play.onclick = () => animateTo(T > 0.5 ? 0 : 1);
  set(cfg.start ?? 0);
  // 화면에 들어오면 한 번 저절로 벌어져요.
  if ("IntersectionObserver" in window && cfg.autoplay !== false) {
    const io = new IntersectionObserver((ents) => { if (ents[0].isIntersecting) { io.disconnect(); setTimeout(() => animateTo(1), 500); } }, { threshold: 0.5 });
    io.observe(root);
  }
  return { set, animateTo };
};
