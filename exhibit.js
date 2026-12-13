// 공통 전시 초기화: 각 전시의 *-data.js 가 window.EX 를 정의
(function () {
  "use strict";
  const E = window.EX; if (!E) return;
  const viewer = PV.create(document.getElementById("viewer"), {
    label: E.label, credit: E.credit || "그림: 생성형 AI로 그린 뒤 사료와 대조해 고침", plates: E.plates, tour: E.tour,
  });
  window.__viewer = viewer;
  const list = document.getElementById("platelist");
  if (list) E.plates.forEach((p) => {
    const li = document.createElement("li");
    const a = document.createElement("a"); a.href = "#viewer"; a.textContent = p.label;
    a.onclick = () => viewer.setPlate(p.id);
    li.appendChild(a); list.appendChild(li);
  });
  if (E.quiz && document.getElementById("quiz")) Site.quiz(document.getElementById("quiz"), E.quiz, { title: "확인 퀴즈" });
  const box = document.getElementById("morecards");
  if (box) (window.SOG_EXHIBITS || []).filter((e) => e.slug !== E.slug).forEach((e) => box.insertAdjacentHTML("beforeend", window.SOG_CARD(e)));
  if (typeof E.after === "function") E.after(viewer);
  Site.share();
})();
