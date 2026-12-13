// 첨성대 전시: 그림, 번호, 따라 보기, 숨은 그림, 실험, 퀴즈
(function () {
  "use strict";
  const CREDIT = "그림: 생성형 AI로 그린 뒤 사료와 대조해 고침 · 거리는 줄여 그림";
  const PLATES = window.CHEOM_PLATES; // cheomseongdae-plates.js 에서 정의
  const viewer = PV.create(document.getElementById("viewer"), {
    label: "첨성대와 서라벌",
    credit: CREDIT,
    plates: PLATES,
    tour: window.CHEOM_TOUR,
  });
  window.__viewer = viewer;

  // 장면 목록 (옆 칸)
  const list = document.getElementById("platelist");
  PLATES.forEach((p) => {
    const li = document.createElement("li");
    const a = document.createElement("a"); a.href = "#viewer"; a.textContent = p.label;
    a.onclick = () => viewer.setPlate(p.id);
    li.appendChild(a); list.appendChild(li);
  });

  // ---------- 햇빛 실험 ----------
  (function sunLab() {
    const box = document.getElementById("sunlab"); if (!box) return;
    const svg = box.querySelector("svg"), out = box.querySelector(".lab-out");
    const ALT = { winter: 31, spring: 54, summer: 78 };
    const NAME = { winter: "동지", spring: "춘분·추분", summer: "하지" };
    const xo = -1.86, t = 0.37, xi = xo + t, xr = 1.49, y0 = 4.38, y1 = 5.28;
    const X = (x) => 40 + (x + 3.4) * 105, Y = (y) => 20 + (6.4 - y) * 100;
    const P = (pts) => pts.map(([x, y], i) => `${i ? "L" : "M"}${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(" ") + " Z";
    function draw(s) {
      const alt = ALT[s], th = Math.atan(Math.tan(alt * Math.PI / 180) / Math.cos(16 * Math.PI / 180));
      const tn = Math.tan(th);
      let beam = "", patch = 0, blocked = false;
      if (t * tn >= y1 - y0) {
        blocked = true;
        beam = P([[xo, y1], [xo + (y1 - y0) / tn, y0], [xo, y0]]);
      } else {
        const xf = Math.min(xr, xo + (y1 - y0) / tn);
        patch = xf - xi;
        beam = P([[xo, y1], [xf, y0], [xi, y0], [xo, y0 + t * tn]]);
      }
      // 햇살 줄
      let rays = "";
      for (let k = -6; k <= 8; k++) {
        const bx = xo - 0.02, by = y0 + k * 0.32;
        const x2 = bx - 4, y2 = by + 4 * tn;
        rays += `<line x1="${X(bx)}" y1="${Y(by)}" x2="${X(x2)}" y2="${Y(y2)}" />`;
      }
      const sx = X(xo - 2.3), sy = Y(y0 + 2.3 * tn);
      const stone = (x0, x1, ya, yb) => `<rect x="${X(x0)}" y="${Y(yb)}" width="${X(x1) - X(x0)}" height="${Y(ya) - Y(yb)}" />`;
      let courses = "";
      for (let c = 0; c < 10; c++) { const y = 3.48 + c * 0.299; courses += `<line x1="${X(xo)}" x2="${X(xi)}" y1="${Y(y)}" y2="${Y(y)}"/><line x1="${X(xr)}" x2="${X(xr + t)}" y1="${Y(y)}" y2="${Y(y)}"/>`; }
      svg.innerHTML = `
        <defs><clipPath id="sky"><rect x="0" y="0" width="${X(xo)}" height="330"/></clipPath>
        <linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dbe8f7"/><stop offset="1" stop-color="#f4f8fd"/></linearGradient></defs>
        <rect width="640" height="330" fill="url(#sk)"/>
        <g clip-path="url(#sky)" stroke="#ffcf3a" stroke-width="2" opacity=".55">${rays}</g>
        <rect x="${X(xi)}" y="${Y(6.4)}" width="${X(xr) - X(xi)}" height="${Y(y0) - Y(6.4)}" fill="#2b2f38"/>
        <path d="${beam}" fill="#ffd400" opacity=".75"/>
        <rect x="${X(xi)}" y="${Y(y0)}" width="${X(xr) - X(xi)}" height="${Y(3.4) - Y(y0)}" fill="#b08b5b"/>
        <g fill="#c9c3b6" stroke="#6f6a60" stroke-width="1.5">${stone(xo, xi, 3.4, y0)}${stone(xo, xi, y1, 6.4)}${stone(xr, xr + t, 3.4, 6.4)}</g>
        <g stroke="#6f6a60" stroke-width="1">${courses}</g>
        ${patch > 0 ? `<line x1="${X(xi)}" x2="${X(xi + patch)}" y1="${Y(y0) - 2}" y2="${Y(y0) - 2}" stroke="#ff9d00" stroke-width="6" stroke-linecap="round"/>` : ""}
        <circle cx="${sx}" cy="${sy}" r="16" fill="#ffcf3a" stroke="#e0a800" stroke-width="2"/>
        <path d="M${X(xo) - 70},${Y(y0)} A70,70 0 0,1 ${X(xo) - 70 * Math.cos(th)},${Y(y0) - 70 * Math.sin(th)}" fill="none" stroke="#2450d8" stroke-width="2"/>
        <text x="${X(xo) - 78}" y="${Y(y0) - 14}" font-size="16" font-weight="800" fill="#2450d8" text-anchor="end">${alt}°</text>
        <line x1="${X(-3.4)}" x2="${X(xo)}" y1="${Y(y0)}" y2="${Y(y0)}" stroke="#2450d8" stroke-width="1.5" stroke-dasharray="4 4"/>
        <text x="${X(xo) + 2}" y="${Y(6.4) + 16}" font-size="13" fill="#464c57">남쪽 벽</text>
        <text x="${X(0)}" y="${Y(6.4) + 16}" font-size="13" fill="#c9ccd3" text-anchor="middle">탑 안쪽</text>
        <text x="${X(0)}" y="${Y(3.9)}" font-size="13" fill="#3d2c12" text-anchor="middle">12단까지 채운 흙</text>
        <text x="${X(xo) - 8}" y="${Y((y0 + y1) / 2) + 5}" font-size="13" fill="#464c57" text-anchor="end">창 95cm</text>`;
      out.innerHTML = blocked
        ? `${NAME[s]} 정오: 해가 높아서 빛이 벽 두께에 막혀요. 창 안쪽 바닥은 그늘이에요.<small>태양 고도 약 ${alt}° · 벽 두께는 그림용 어림값</small>`
        : `${NAME[s]} 정오: 빛이 창을 지나 안쪽 바닥을 약 ${Math.round(patch * 100)}cm 비춰요.<small>태양 고도 약 ${alt}° · 창 방향 16°를 반영한 단순 계산, 벽 두께는 그림용 어림값</small>`;
      box.querySelectorAll("[data-s]").forEach((b) => b.classList.toggle("on", b.dataset.s === s));
    }
    box.querySelectorAll("[data-s]").forEach((b) => (b.onclick = () => draw(b.dataset.s)));
    draw("spring");
  })();

  // ---------- 퀴즈 ----------
  Site.quiz(document.getElementById("quiz"), [
    { q: "첨성대 원통부는 돌을 몇 단 쌓았나요?", choices: ["12단", "27단", "29단", "365단"], answer: 1, explain: "원통부는 27단이에요. 꼭대기 정자석 2단까지 더하면 29단이 돼요." },
    { q: "첨성대 안쪽은 어디까지 흙으로 채워져 있나요?", choices: ["비어 있다", "5단까지", "창 아랫변인 12단까지", "꼭대기까지"], answer: 2, explain: "12단까지 흙과 잡석으로 채워져 있어 무게중심이 낮아요." },
    { q: "정오의 해가 가장 낮게 떠서 빛이 창 안쪽 깊이 들어오는 때는?", choices: ["하지", "춘분", "동지", "추분"], answer: 2, explain: "동지 정오의 태양 고도는 약 31°로 가장 낮아요." },
    { q: "월성 성벽을 쌓을 때 무른 땅을 다진 방법으로 맞는 것은?", choices: ["시멘트를 부었다", "나무 말뚝을 박고 나뭇잎을 층층이 깔았다", "쇠기둥을 세웠다", "돌로만 쌓았다"], answer: 1, explain: "나무 말뚝을 박는 지정 공법과 나뭇잎·풀을 까는 부엽 공법을 썼어요." },
    { q: "천마총의 나무 덧널(목곽)은 어디에 있었나요?", choices: ["땅속 깊은 굴", "무덤 꼭대기", "땅 위, 돌무지 한가운데", "무덤 밖 옆방"], answer: 2, explain: "땅 위에 덧널을 짓고 냇돌로 덮은 뒤 흙을 쌓았어요. 입구가 없어 도굴이 어려웠어요." },
    { q: "647년 김유신이 '떨어진 별이 다시 올라갔다'고 보이게 하려고 띄운 것은?", choices: ["풍선", "불을 붙인 허수아비를 실은 연", "횃불을 든 새", "등불을 단 배"], answer: 1, explain: "『삼국사기』 김유신 열전에 허수아비에 불을 붙여 연에 실어 날렸다고 적혀 있어요." },
  ], { title: "확인 퀴즈" });

  // ---------- 다른 도감 ----------
  const more = window.SOG_EXHIBITS || [];
  const box = document.getElementById("morecards");
  more.filter((e) => e.slug !== "cheomseongdae").forEach((e) => box.insertAdjacentHTML("beforeend", window.SOG_CARD(e)));
  Site.share();
})();
