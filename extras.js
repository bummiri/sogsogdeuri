// 속속들이 공통 부가 기능: 퀴즈, 학습지 인쇄, 퍼가기(임베드), 크게 보기, 임베드 모드
(function () {
  const params = new URLSearchParams(location.search);
  const isEmbed = params.get("embed") === "1";
  if (isEmbed) document.documentElement.classList.add("embed");

  function createQuiz(root, questions, { title = "확인 퀴즈" } = {}) {
    root.classList.add("quiz");
    root.innerHTML = `<div class="quiz-head"><h2>${title}</h2><span class="quiz-score"></span></div><ol class="quiz-list"></ol>
      <div class="quiz-foot"><button class="kbtn quiz-reset">다시 풀기</button></div>`;
    const list = root.querySelector(".quiz-list");
    const scoreEl = root.querySelector(".quiz-score");
    const state = questions.map(() => null);
    function render() {
      list.innerHTML = "";
      questions.forEach((item, i) => {
        const li = document.createElement("li");
        li.className = "quiz-item";
        li.innerHTML = `<p class="quiz-q">${item.q}</p><div class="quiz-choices"></div><p class="quiz-explain" hidden></p>`;
        const box = li.querySelector(".quiz-choices");
        item.choices.forEach((c, j) => {
          const b = document.createElement("button");
          b.className = "quiz-choice";
          b.innerHTML = `<span class="quiz-mark">${"①②③④⑤"[j]}</span> ${c}`;
          b.onclick = () => {
            if (state[i] !== null) return;
            state[i] = j;
            b.classList.add(j === item.answer ? "right" : "wrong");
            box.children[item.answer].classList.add("right");
            [...box.children].forEach((x) => (x.disabled = true));
            const ex = li.querySelector(".quiz-explain");
            ex.hidden = false;
            ex.innerHTML = `<b>${j === item.answer ? "맞았어요." : "아쉬워요."}</b> ${item.explain}`;
            score();
          };
          box.appendChild(b);
        });
        list.appendChild(li);
      });
      score();
    }
    function score() {
      const done = state.filter((x) => x !== null).length;
      const right = state.filter((x, i) => x === questions[i].answer).length;
      scoreEl.textContent = done ? `${right} / ${questions.length} 정답` : `${questions.length}문제`;
      if (done === questions.length && right === questions.length) scoreEl.textContent += " · 다 맞혔어요";
    }
    root.querySelector(".quiz-reset").onclick = () => { state.fill(null); render(); };
    render();
  }

  function modal(html) {
    const wrap = document.createElement("div");
    wrap.className = "modal-back";
    wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}<button class="kbtn modal-close">닫기</button></div>`;
    wrap.addEventListener("click", (e) => { if (e.target === wrap || e.target.classList.contains("modal-close")) wrap.remove(); });
    document.body.appendChild(wrap);
    return wrap;
  }

  function setupExtras({ sheet = ".sheet" } = {}) {
    const bar = document.querySelector(".topbar");
    const stage = document.querySelector(sheet);
    if (bar) {
      const add = (label, fn, cls = "hide-sm") => { const b = document.createElement("button"); b.className = "kbtn " + cls; b.textContent = label; b.onclick = fn; bar.appendChild(b); return b; };
      add("퍼가기", () => {
        const url = location.href.split("?")[0].split("#")[0] + "?embed=1";
        const code = `<iframe src="${url}" width="100%" height="640" style="border:0" loading="lazy" allow="fullscreen" title="${document.title}"></iframe>`;
        const m = modal(`<h3>블로그나 수업 자료에 넣기</h3><p>아래 코드를 블로그, 학급 홈페이지, 발표 자료에 붙여 넣으면 이 도면을 그대로 보여줄 수 있어요. 무료예요.</p><textarea readonly rows="4"></textarea><button class="kbtn on copy">코드 복사</button>`);
        m.querySelector("textarea").value = code;
        m.querySelector(".copy").onclick = async (e) => { try { await navigator.clipboard.writeText(code); e.target.textContent = "복사했어요"; } catch { m.querySelector("textarea").select(); } };
      });
      add("학습지 인쇄", () => {
        const cv = stage && stage.querySelector("canvas");
        let img = document.querySelector(".print-shot");
        if (!img) { img = document.createElement("img"); img.className = "print-shot print-only"; document.querySelector(".book")?.prepend(img); }
        try { if (cv) img.src = cv.toDataURL("image/jpeg", 0.85); } catch {}
        setTimeout(() => window.print(), 150);
      });
      if (stage && stage.requestFullscreen) add("크게 보기", () => (document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen()));
    }
    if (isEmbed && stage) {
      const a = document.createElement("a");
      a.className = "embed-credit"; a.href = location.href.split("?")[0]; a.target = "_blank"; a.rel = "noopener";
      a.textContent = "속속들이에서 크게 보기";
      stage.appendChild(a);
    }
  }

  window.Sog = Object.assign(window.Sog || {}, { isEmbed, createQuiz, setupExtras });
})();
