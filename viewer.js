// 속속들이 그림 보기 엔진: 큰 그림 위를 끌고 확대하며 번호를 눌러 읽는다.
// 좌표는 그림 크기에 대한 비율(0~1)로 적는다.
// 2배 크기(AI 업스케일) 그림이 있는 장면 그림 목록
window.PV_HI = new Set(["cheom-city.jpg","cheom-city-night.jpg","cheom-city-today.jpg","cheom-tower.jpg","cheom-tomb.jpg","cheom-wall.jpg","geobukseon-battle.jpg","geobukseon-section.jpg","geobukseon-dock.jpg","geojunggi-site.jpg","bell-cast.jpg","bell-section.jpg","cheom-thumb.jpg","geojunggi-machine.jpg","geojunggi-today.jpg","geojunggi-wall.jpg","jagyeongnu-hall.jpg","jagyeongnu-machine.jpg"]);
(function () {
  "use strict";
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const esc = (s) => String(s == null ? "" : s);

  function create(root, cfg) {
    const plates = cfg.plates;
    root.classList.add("pv");
    root.innerHTML = `
      <div class="pv-stage" tabindex="0" aria-label="${esc(cfg.label || "그림")} (끌어서 둘러보고 확대할 수 있어요)">
        <div class="pv-world"><img class="pv-img a" alt="" draggable="false"><img class="pv-img b" alt="" draggable="false"></div>
        <div class="pv-marks"></div>
        <div class="pv-pins"></div>
      </div>
      <div class="pv-bar pv-top">
        <div class="pv-variants" role="group" aria-label="장면 바꾸기"></div>
        <div class="pv-tools">
          <button class="pv-btn on" data-k="pins" aria-pressed="true"><i class="ic ic-pin"></i><span>번호</span></button>
          <button class="pv-btn" data-k="find"><i class="ic ic-find"></i><span>숨은 그림 찾기</span></button>
          <button class="pv-btn" data-k="tour"><i class="ic ic-play"></i><span>따라 보기</span></button>
          <button class="pv-btn icon" data-k="full" aria-label="전체 화면"><i class="ic ic-full"></i></button>
        </div>
      </div>
      <div class="pv-tabs" role="tablist"></div>
      <div class="pv-zoom"><button class="pv-btn icon" data-k="zin" aria-label="확대">+</button><button class="pv-btn icon" data-k="zout" aria-label="축소">−</button><button class="pv-btn icon" data-k="fit" aria-label="처음 화면"><i class="ic ic-fit"></i></button></div>
      <aside class="pv-card" aria-live="polite">
        <button class="pv-x" aria-label="닫기">×</button>
        <div class="pv-k"></div><h3></h3><div class="pv-body"></div><div class="pv-fig"></div>
        <div class="pv-nav"></div>
      </aside>
      <div class="pv-findbox"><div class="pv-findhead"><b>숨은 그림 찾기</b><span class="pv-findcount"></span></div><ul></ul><p>그림에서 찾아 눌러 보세요.</p></div>
      <div class="pv-hint">끌어서 둘러보고, 노란 번호를 눌러 보세요</div>
      <div class="pv-credit"></div>
      <div class="pv-loading">그림을 불러오는 중</div>`;
    const $ = (s) => root.querySelector(s);
    const stage = $(".pv-stage"), world = $(".pv-world"), pinsEl = $(".pv-pins"), marksEl = $(".pv-marks");
    const imgA = $(".pv-img.a"), imgB = $(".pv-img.b");
    const card = $(".pv-card");
    let W = 0, H = 0;
    let plate = null, variant = null, iw = 1, ih = 1;
    const cam = { x: 0.5, y: 0.5, s: 1 }; // x,y: 그림 비율 좌표(화면 가운데), s: 화면 px / 그림 px
    let anim = null;
    let pinEls = [];
    let findMode = false;
    const found = {};

    const sCover = () => Math.max(W / iw, H / ih);
    const sContain = () => Math.min(W / iw, H / ih);
    const sMin = () => Math.min(sContain(), sCover());
    const sMax = () => sCover() * (plate && plate.maxZoom || 2.8);

    function clamp() {
      cam.s = Math.max(sMin(), Math.min(sMax(), cam.s));
      const vw = W / cam.s / iw, vh = H / cam.s / ih; // 화면에 보이는 그림 비율
      cam.x = vw >= 1 ? 0.5 : Math.max(vw / 2, Math.min(1 - vw / 2, cam.x));
      cam.y = vh >= 1 ? 0.5 : Math.max(vh / 2, Math.min(1 - vh / 2, cam.y));
    }
    const toScreen = (fx, fy) => [W / 2 + (fx - cam.x) * iw * cam.s, H / 2 + (fy - cam.y) * ih * cam.s];
    const toImage = (sx, sy) => [cam.x + (sx - W / 2) / (iw * cam.s), cam.y + (sy - H / 2) / (ih * cam.s)];

    function render() {
      clamp();
      const tx = W / 2 - cam.x * iw * cam.s, ty = H / 2 - cam.y * ih * cam.s;
      world.style.width = iw + "px"; world.style.height = ih + "px";
      world.style.transform = `translate(${tx}px, ${ty}px) scale(${cam.s})`;
      for (const p of pinEls) {
        const [sx, sy] = toScreen(p.x, p.y);
        const off = sx < -30 || sy < -30 || sx > W + 30 || sy > H + 30 || (p.minZoom && cam.s < sCover() * p.minZoom);
        p.el.style.transform = `translate(${sx}px, ${sy}px)`;
        p.el.classList.toggle("off", !!off);
      }
      for (const m of marksEl.children) {
        const [sx, sy] = toScreen(+m.dataset.x, +m.dataset.y);
        m.style.transform = `translate(${sx}px, ${sy}px)`;
      }
    }
    function loop(now) {
      if (anim) {
        const k = Math.min(1, (now - anim.t0) / anim.dur), e = ease(k);
        cam.s = Math.exp(Math.log(anim.from.s) + (Math.log(anim.to.s) - Math.log(anim.from.s)) * e);
        cam.x = anim.from.x + (anim.to.x - anim.from.x) * e;
        cam.y = anim.from.y + (anim.to.y - anim.from.y) * e;
        if (k >= 1) anim = null;
        render();
      }
      requestAnimationFrame(loop);
    }
    function flyTo(x, y, z, dur = 1100) {
      // z: 처음 화면(cover) 대비 배율
      anim = { from: { ...cam }, to: { x, y, s: sCover() * z }, t0: performance.now(), dur };
    }
    function resize() {
      const r = stage.getBoundingClientRect();
      const first = !W;
      W = r.width; H = r.height;
      if (first && plate) home(0);
      render();
    }
    new ResizeObserver(resize).observe(stage);

    function home(dur = 900) {
      const v = plate.view || { x: 0.5, y: 0.5, z: 1 };
      if (!dur) { cam.x = v.x; cam.y = v.y; cam.s = sCover() * v.z; render(); }
      else flyTo(v.x, v.y, v.z, dur);
    }

    // ---------- 입력 ----------
    const ptrs = new Map();
    let moved = 0, pinch = null, hintGone = false;
    const killHint = () => { if (!hintGone) { hintGone = true; $(".pv-hint").classList.add("gone"); } };
    stage.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".pv-pin")) return;
      stage.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = null; anim = null;
      stage.classList.add("grab");
    });
    stage.addEventListener("pointermove", (e) => {
      if (!ptrs.has(e.pointerId)) return;
      const prev = ptrs.get(e.pointerId);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 1) {
        const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 4) killHint();
        cam.x -= dx / (iw * cam.s); cam.y -= dy / (ih * cam.s);
      } else if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const r = stage.getBoundingClientRect();
        const mx = (a[0] + b[0]) / 2 - r.left, my = (a[1] + b[1]) / 2 - r.top;
        if (pinch) zoomAt(mx, my, d / pinch);
        pinch = d; moved += 10; killHint();
      }
      render();
    });
    const up = (e) => {
      const click = ptrs.size === 1 && moved < 6;
      ptrs.delete(e.pointerId); pinch = null;
      if (!ptrs.size) stage.classList.remove("grab");
      if (click) onClick(e);
    };
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", (e) => { ptrs.delete(e.pointerId); pinch = null; stage.classList.remove("grab"); });
    stage.addEventListener("wheel", (e) => {
      e.preventDefault(); killHint(); anim = null;
      const r = stage.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0016));
      render();
    }, { passive: false });
    stage.addEventListener("dblclick", (e) => {
      const r = stage.getBoundingClientRect();
      const [fx, fy] = toImage(e.clientX - r.left, e.clientY - r.top);
      flyTo(fx, fy, Math.min(cam.s * 1.8, sMax()) / sCover(), 500);
    });
    stage.addEventListener("keydown", (e) => {
      const step = 60 / (iw * cam.s);
      if (e.key === "ArrowLeft") cam.x -= step; else if (e.key === "ArrowRight") cam.x += step;
      else if (e.key === "ArrowUp") cam.y -= step * iw / ih; else if (e.key === "ArrowDown") cam.y += step * iw / ih;
      else if (e.key === "+" || e.key === "=") zoomAt(W / 2, H / 2, 1.25); else if (e.key === "-") zoomAt(W / 2, H / 2, 0.8);
      else return;
      e.preventDefault(); render();
    });
    function zoomAt(sx, sy, k) {
      const [fx, fy] = toImage(sx, sy);
      cam.s *= k; clamp();
      const [nx, ny] = toImage(sx, sy);
      cam.x += fx - nx; cam.y += fy - ny;
    }
    const btn = (k) => root.querySelector(`[data-k="${k}"]`);
    btn("zin").onclick = () => flyTo(cam.x, cam.y, Math.min(cam.s * 1.6, sMax()) / sCover(), 350);
    btn("zout").onclick = () => flyTo(cam.x, cam.y, Math.max(cam.s / 1.6, sMin()) / sCover(), 350);
    btn("fit").onclick = () => home();
    btn("full").onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else (root.requestFullscreen ? root.requestFullscreen() : Promise.reject()).catch(() => root.classList.toggle("pv-max"));
    };
    btn("pins").onclick = () => {
      const on = !root.classList.toggle("pins-off");
      btn("pins").classList.toggle("on", on); btn("pins").setAttribute("aria-pressed", on);
    };

    // ---------- 카드 ----------
    function showCard({ k = "", title = "", body = "", fig = "", nav = "" }) {
      $(".pv-k").textContent = k;
      card.querySelector("h3").textContent = title;
      $(".pv-body").innerHTML = body;
      $(".pv-fig").innerHTML = fig;
      $(".pv-nav").innerHTML = "";
      if (nav) $(".pv-nav").append(...nav);
      card.classList.add("show");
      killHint();
    }
    function closeCard() { card.classList.remove("show"); pinEls.forEach((p) => p.el.classList.remove("on")); if (tourI >= 0) endTour(); }
    card.querySelector(".pv-x").onclick = closeCard;
    const mkBtn = (label, fn, cls = "") => { const b = document.createElement("button"); b.className = "pv-btn " + cls; b.innerHTML = label; b.onclick = fn; return b; };

    function openPin(p) {
      pinEls.forEach((q) => q.el.classList.toggle("on", q === p));
      const nav = [];
      if (p.goto) nav.push(mkBtn(`${p.gotoLabel || "속 들여다보기"} <span aria-hidden="true">→</span>`, () => { setPlate(p.goto); }, "solid"));
      showCard({
        k: `${p.n}번${p.tag ? " · " + p.tag : ""}`,
        title: p.title,
        body: `<p>${p.text}</p>`,
        fig: (p.facts || []).map((f) => `<span>${f}</span>`).join(""),
        nav,
      });
      if (p.zoom) flyTo(p.x, p.y + (W < 700 ? 0.12 / p.zoom : 0), p.zoom, 900);
    }

    // ---------- 숨은 그림 찾기 ----------
    const act = (f) => !f.when || f.when.indexOf(variant) >= 0;
    function renderFind() {
      const list = (plate.finds || []);
      const ul = $(".pv-findbox ul"); ul.innerHTML = "";
      list.forEach((f, i) => {
        if (!act(f)) return;
        const li = document.createElement("li");
        const key = plate.id + ":" + i;
        li.className = found[key] ? "got" : "";
        li.innerHTML = `<i></i>${f.label}`;
        ul.appendChild(li);
      });
      const n = list.filter((f, i) => act(f) && found[plate.id + ":" + i]).length;
      $(".pv-findcount").textContent = `${n} / ${list.filter(act).length}`;
      marksEl.innerHTML = "";
      list.forEach((f, i) => {
        if (!act(f) || !found[plate.id + ":" + i]) return;
        const m = document.createElement("div"); m.className = "pv-mark"; m.dataset.x = f.x; m.dataset.y = f.y;
        m.innerHTML = `<span>${f.label}</span>`; marksEl.appendChild(m);
      });
      btn("find").style.display = list.some(act) ? "" : "none";
      render();
    }
    btn("find").onclick = () => {
      findMode = !findMode;
      root.classList.toggle("finding", findMode);
      btn("find").classList.toggle("on", findMode);
      if (findMode) { closeCard(); renderFind(); }
    };
    function onClick(e) {
      if (!findMode || !plate.finds) return;
      const r = stage.getBoundingClientRect();
      const [fx, fy] = toImage(e.clientX - r.left, e.clientY - r.top);
      let hit = -1, best = 1e9;
      plate.finds.forEach((f, i) => {
        if (!act(f)) return;
        const d = Math.hypot((fx - f.x) * iw, (fy - f.y) * ih);
        if (d < (f.r || 0.03) * iw && d < best) { best = d; hit = i; }
      });
      const ring = document.createElement("div");
      ring.className = "pv-ping " + (hit >= 0 ? "yes" : "no");
      ring.style.left = e.clientX - r.left + "px"; ring.style.top = e.clientY - r.top + "px";
      stage.appendChild(ring); setTimeout(() => ring.remove(), 900);
      if (hit < 0) return;
      const key = plate.id + ":" + hit;
      const f = plate.finds[hit];
      if (!found[key]) { found[key] = true; renderFind(); }
      showCard({ k: "찾았어요", title: f.label, body: `<p>${f.text || ""}</p>` });
      const all = plate.finds.every((g, i) => !act(g) || found[plate.id + ":" + i]);
      if (all) setTimeout(() => showCard({ k: "다 찾았어요", title: "모두 찾았어요!", body: `<p>${plate.finds.filter(act).length}개를 모두 찾았어요. 다른 장면에도 숨은 그림이 있어요.</p>` }), 1600);
    }

    // ---------- 따라 보기 ----------
    let tourI = -1;
    function goTour(i) {
      const T = cfg.tour; if (!T || !T.length) return;
      tourI = Math.max(0, Math.min(T.length - 1, i));
      const s = T[tourI];
      root.classList.add("touring"); btn("tour").classList.add("on");
      const go = () => {
        if (s.variant !== undefined) setVariant(s.variant);
        if (s.x != null) flyTo(s.x, s.y, s.z || 1, 1300);
      };
      if (s.plate && (!plate || s.plate !== plate.id)) { setPlate(s.plate, true); setTimeout(go, 60); } else go();
      const nav = [
        mkBtn("‹ 이전", () => goTour(tourI - 1), tourI === 0 ? "ghost dis" : "ghost"),
        Object.assign(document.createElement("span"), { className: "pv-step", textContent: `${tourI + 1} / ${T.length}` }),
        mkBtn(tourI === T.length - 1 ? "끝" : "다음 ›", () => (tourI === T.length - 1 ? endTour(true) : goTour(tourI + 1)), "solid"),
      ];
      pinEls.forEach((q) => q.el.classList.remove("on"));
      showCard({ k: "따라 보기", title: s.title, body: `<p>${s.text}</p>`, nav });
    }
    function endTour(closeIt) { tourI = -1; root.classList.remove("touring"); btn("tour").classList.remove("on"); if (closeIt) card.classList.remove("show"); }
    btn("tour").onclick = () => { if (tourI >= 0) { endTour(true); } else { if (findMode) btn("find").click(); goTour(0); } };
    window.addEventListener("keydown", (e) => {
      if (tourI < 0 || e.target.closest("input,textarea")) return;
      if (e.key === "ArrowRight") goTour(tourI + 1); else if (e.key === "ArrowLeft") goTour(tourI - 1); else if (e.key === "Escape") endTour(true);
    });

    // ---------- 장면(그림) 바꾸기 ----------
    const tabs = $(".pv-tabs");
    plates.forEach((p) => {
      const b = document.createElement("button");
      b.className = "pv-tab"; b.setAttribute("role", "tab"); b.dataset.id = p.id;
      b.innerHTML = `<img src="${p.thumb || p.src}" alt="" loading="lazy"><span>${p.label}</span>`;
      b.onclick = () => setPlate(p.id);
      tabs.appendChild(b);
    });
    if (plates.length < 2) tabs.style.display = "none";

    function setVariant(key) {
      const vs = plate.variants || [];
      const v = vs.find((x) => x.key === key) || vs[0];
      variant = v ? v.key : null;
      const src = v && v.src ? v.src : plate.src;
      // 크로스페이드
      const front = imgA.classList.contains("show") ? imgA : imgB, back = front === imgA ? imgB : imgA;
      if (front.getAttribute("src") === src || front.getAttribute("src") === src.replace(/\.jpg$/, "-2x.webp")) return;
      back.onload = () => {
        back.classList.add("show"); front.classList.remove("show");
        // 확대해도 덜 깨지게: 2배 크기 그림이 있으면 뒤에서 받아 와 바꿔 끼워요.
        const hi = window.PV_HI.has(src) ? src.replace(/\.jpg$/, "-2x.webp") : null;
        if (hi) { const pre = new Image(); pre.onload = () => { if (back.getAttribute("src") === src) { back.onload = null; back.src = hi; } }; pre.src = hi; }
      };
      back.src = src;
      if (back.complete && back.naturalWidth) back.onload();
      $(".pv-variants").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === variant));
      $(".pv-credit").textContent = (v && v.credit) || plate.credit || cfg.credit || "";
      pinEls.forEach((p) => p.el.classList.toggle("hide", !!(p.when && p.when.indexOf(variant) < 0)));
      if (findMode) renderFind(); else btn("find").style.display = (plate.finds || []).some(act) ? "" : "none";
      render();
    }

    function setPlate(id, quiet) {
      const p = plates.find((q) => q.id === id) || plates[0];
      if (plate && p.id === plate.id) return;
      plate = p; iw = p.w; ih = p.h;
      tabs.querySelectorAll(".pv-tab").forEach((b) => b.classList.toggle("on", b.dataset.id === p.id));
      // 장면 단추
      const vbox = $(".pv-variants"); vbox.innerHTML = "";
      (p.variants || []).forEach((v) => {
        const b = document.createElement("button"); b.className = "pv-seg"; b.dataset.v = v.key; b.textContent = v.label;
        b.onclick = () => setVariant(v.key); vbox.appendChild(b);
      });
      vbox.style.display = (p.variants || []).length > 1 ? "" : "none";
      // 번호
      pinsEl.innerHTML = ""; pinEls = [];
      (p.pins || []).forEach((q) => {
        const el = document.createElement("button");
        el.className = "pv-pin"; el.textContent = q.n; el.setAttribute("aria-label", `${q.n}번 ${q.title}`);
        const obj = { ...q, el };
        el.onclick = (e) => { e.stopPropagation(); if (tourI >= 0) endTour(); openPin(obj); };
        pinsEl.appendChild(el); pinEls.push(obj);
      });
      imgA.classList.remove("show"); imgB.classList.remove("show");
      imgA.removeAttribute("src"); imgB.removeAttribute("src");
      root.classList.add("loading");
      imgA.onload = () => { root.classList.remove("loading"); };
      variant = null; setVariant(p.variants && p.variants[0] ? p.variants[0].key : null);
      if (!quiet) card.classList.remove("show");
      if (findMode) renderFind(); else btn("find").style.display = (p.finds || []).some(act) ? "" : "none";
      if (W) home(0);
      cfg.onPlate && cfg.onPlate(p);
    }
    imgA.addEventListener("load", () => root.classList.remove("loading"));
    imgB.addEventListener("load", () => root.classList.remove("loading"));

    setPlate(cfg.start || plates[0].id);
    requestAnimationFrame(loop);
    return { setPlate, setVariant, flyTo, goTour, openPin: (n) => { const p = pinEls.find((q) => q.n === n); if (p) openPin(p); }, get plate() { return plate; }, cam };
  }

  window.PV = { create };
})();
