// 속속들이 공통: 퀴즈, 퍼가기, 인쇄
(function () {
  "use strict";
  function quiz(el, items, opt = {}) {
    if (!el) return;
    el.classList.add("quiz");
    el.innerHTML = `<h2>${opt.title || "확인 퀴즈"}</h2><div class="qmeta">${items.length}문제 · 고르면 바로 풀이가 나와요</div><div class="qs"></div><div class="score"></div>`;
    let right = 0, done = 0;
    items.forEach((it, qi) => {
      const q = document.createElement("div"); q.className = "q";
      q.innerHTML = `<b>${qi + 1}. ${it.q}</b><div class="opts"></div><div class="ex">${it.explain || ""}</div>`;
      const box = q.querySelector(".opts");
      it.choices.forEach((c, ci) => {
        const b = document.createElement("button"); b.type = "button"; b.textContent = c;
        b.onclick = () => {
          if (q.classList.contains("done")) return;
          q.classList.add("done"); done++;
          if (ci === it.answer) { b.classList.add("right"); right++; } else { b.classList.add("wrong"); box.children[it.answer].classList.add("right"); }
          if (done === items.length) el.querySelector(".score").textContent = `${items.length}문제 중 ${right}문제를 맞혔어요.`;
        };
        box.appendChild(b);
      });
      el.querySelector(".qs").appendChild(q);
    });
  }
  function share() {
    document.querySelectorAll("[data-act=print]").forEach((b) => (b.onclick = () => window.print()));
    document.querySelectorAll("[data-act=link]").forEach((b) => (b.onclick = async () => {
      const url = location.href.split("#")[0];
      try { if (navigator.share) await navigator.share({ title: document.title, url }); else { await navigator.clipboard.writeText(url); b.textContent = "주소를 복사했어요"; } } catch (e) {}
    }));
    document.querySelectorAll("[data-act=embed]").forEach((b) => (b.onclick = async () => {
      const url = location.href.split("#")[0].split("?")[0] + "?embed=1";
      const code = `<iframe src="${url}" width="100%" height="620" style="border:0;border-radius:12px" allowfullscreen title="${document.title}"></iframe>`;
      try { await navigator.clipboard.writeText(code); b.textContent = "퍼가기 코드를 복사했어요"; } catch (e) { prompt("아래 코드를 복사해 붙여 넣으세요", code); }
    }));
  }
  // ?embed=1 이면 그림만 보이게
  if (/[?&]embed=1/.test(location.search)) document.documentElement.classList.add("embed");
  window.Site = { quiz, share };
})();
