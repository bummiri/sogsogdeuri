// geojunggi 분해도: 부품 그림과 번호 (좌표는 1344x756 그림 기준 픽셀)
window.XV = Explode({ el: "#xview", w: 1344, h: 756, parts: [
 {
  "id": "lwinch",
  "src": "gjx-lwinch.png",
  "x": 215,
  "y": 326,
  "w": 357,
  "h": 307,
  "dx": -330,
  "dy": 60,
  "z": 2,
  "n": 7,
  "title": "양쪽 감개(얼레)",
  "text": "틀 양옆에 달린, 물레처럼 돌려 줄을 감는 장치예요. 손잡이를 돌리면 굵은 축에 줄이 감기면서 힘이 한 번 더 줄어들어요.",
  "facts": [
   "좌우 2개",
   "축바퀴 원리"
  ],
  "px": 0.55,
  "py": 0.35
 },
 {
  "id": "lframe",
  "src": "gjx-lframe.png",
  "x": 345,
  "y": 35,
  "w": 250,
  "h": 609,
  "dx": -175,
  "dy": 0,
  "z": 3,
  "n": 5,
  "title": "왼쪽 다리 틀",
  "text": "나무다리 네 개가 위의 가로보를 받쳐 거중기의 뼈대를 이뤄요. 이 틀에 도르래 묶음과 감개가 모두 매달려요.",
  "facts": [
   "다리 4개",
   "높이 약 4~4.5m"
  ],
  "px": 0.5,
  "py": 0.45
 },
 {
  "id": "rframe",
  "src": "gjx-rframe.png",
  "x": 769,
  "y": 84,
  "w": 225,
  "h": 629,
  "dx": 175,
  "dy": 0,
  "z": 2,
  "n": 6,
  "title": "오른쪽 다리 틀",
  "text": "왼쪽과 똑같은 A자 다리 틀이에요. 두 틀의 다리 4개가 가로보를 받쳐요. 틀이 넓게 벌어져 있어 무거운 돌을 들어도 넘어지지 않아요.",
  "facts": [
   "다리 2개 + 버팀목"
  ],
  "px": 0.5,
  "py": 0.5
 },
 {
  "id": "top",
  "src": "gjx-top.png",
  "x": 421,
  "y": 35,
  "w": 525,
  "h": 110,
  "dx": 0,
  "dy": -120,
  "z": 3,
  "n": 1,
  "title": "가로보",
  "text": "두 다리 틀 위에 걸친 굵은 나무 들보예요. 위쪽 도르래 묶음을 이 들보에 줄로 매달아요.",
  "facts": [
   "한 방향으로만 들어 올림"
  ],
  "px": 0.5,
  "py": 0.5
 },
 {
  "id": "upper",
  "src": "gjx-upper.png",
  "x": 604,
  "y": 111,
  "w": 137,
  "h": 108,
  "dx": 0,
  "dy": -60,
  "z": 4,
  "n": 2,
  "title": "위쪽 도르래 4개",
  "text": "가로보 아래에 매달린 위쪽 묶음에 도르래 4개가 나란히 있어요. 줄의 방향을 바꿔 주는 역할을 해요.",
  "facts": [
   "도르래 4개"
  ],
  "px": 0.5,
  "py": 0.5
 },
 {
  "id": "lower",
  "src": "gjx-lower.png",
  "x": 605,
  "y": 339,
  "w": 132,
  "h": 158,
  "dx": 0,
  "dy": 15,
  "z": 4,
  "n": 3,
  "title": "아래쪽 도르래 4개",
  "text": "돌과 함께 오르내리는 움직도르래 묶음이에요. 여러 가닥의 줄이 이 묶음을 나눠 받쳐서 한 가닥이 받는 힘이 줄어들어요.",
  "facts": [
   "움직도르래 4개",
   "돌과 함께 움직임"
  ],
  "px": 0.5,
  "py": 0.45
 },
 {
  "id": "stone",
  "src": "gjx-stone.png",
  "x": 552,
  "y": 441,
  "w": 229,
  "h": 201,
  "dx": 0,
  "dy": 120,
  "z": 4,
  "n": 4,
  "title": "쇠고리와 사슬, 들리는 돌",
  "text": "아래 묶음 밑의 쇠막대와 사슬에 돌을 걸어요. 돌이 기울지 않도록 수평을 맞춰 걸고 양쪽 감개를 같은 속도로 감아야 했어요.",
  "facts": [
   "1만 2천 근 돌 기록"
  ],
  "px": 0.5,
  "py": 0.6
 },
 {
  "id": "rwinch",
  "src": "gjx-rwinch.png",
  "x": 805,
  "y": 404,
  "w": 327,
  "h": 327,
  "dx": 330,
  "dy": 60,
  "z": 3,
  "n": 8,
  "title": "오른쪽 감개와 30명",
  "text": "의궤 설명에는 1만 2천 근 돌을 30여 명이 들어 한 사람이 400근을 맡은 셈이라고 전해져요. 양쪽에 15명쯤씩 나눠 섰다고 소개돼요.",
  "facts": [
   "30여 명",
   "1인당 400근"
  ],
  "px": 0.45,
  "py": 0.35
 }
], ropes: [[["upper",0.2,0.8],["lower",0.2,0.15]],[["upper",0.4,0.8],["lower",0.4,0.15]],[["upper",0.6,0.8],["lower",0.6,0.15]],[["upper",0.8,0.8],["lower",0.8,0.15]],[["top",0.43,0.75],["upper",0.3,0.05]],[["top",0.53,0.75],["upper",0.75,0.05]],[["upper",0.08,0.6],["lwinch",0.62,0.38]],[["upper",0.95,0.6],["rwinch",0.45,0.33]],[["lower",0.5,0.95],["stone",0.5,0.1]]], cover: {"src":"x-gj-all.png","x":215,"y":35,"w":917,"h":696} });

// 움직여 보기
XV.motion(function (s, M, first) {
  // 양쪽 감개를 돌리면 줄이 감기며 아래 도르래와 돌이 올라가요.
  var T = 6.4, t = s % T, ease = function (k) { return k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; };
  var up = 0, dir = 0;
  if (t < 0.6) up = 0; else if (t < 3.2) { up = ease((t - 0.6) / 2.6); dir = 1; } else if (t < 4.2) up = 1; else if (t < 6) { up = 1 - ease((t - 4.2) / 1.8); dir = -1; } else up = 0;
  var y = -105 * up;
  M.set("lower", { y: y }); M.set("stone", { y: y });
  if (first) {
    M.arcs = [[295, 474], [906, 573]].map(function (c) {
      var g = M.el("g", {}); var a = document.createElementNS("http://www.w3.org/2000/svg", "path");
      a.setAttribute("d", "M " + (c[0] + 100) + " " + c[1] + " A 100 100 0 0 1 " + (c[0] - 100) + " " + c[1]);
      a.setAttribute("fill", "none"); a.setAttribute("stroke", "#c8501e"); a.setAttribute("stroke-width", 5); a.setAttribute("stroke-linecap", "round"); a.setAttribute("stroke-dasharray", "18 16");
      var h = document.createElementNS("http://www.w3.org/2000/svg", "path");
      h.setAttribute("d", "M " + (c[0] - 112) + " " + (c[1] - 14) + " L " + (c[0] - 100) + " " + (c[1] + 8) + " L " + (c[0] - 86) + " " + (c[1] - 12)); h.setAttribute("fill", "none"); h.setAttribute("stroke", "#c8501e"); h.setAttribute("stroke-width", 5); h.setAttribute("stroke-linecap", "round"); h.setAttribute("stroke-linejoin", "round");
      g.appendChild(a); g.appendChild(h); return { g: g, c: c, rot: 0 };
    });
  }
  M.arcs.forEach(function (o) { o.rot = (o.rot + dir * 3) % 360; o.g.setAttribute("transform", "rotate(" + o.rot + " " + o.c[0] + " " + o.c[1] + ")"); o.g.setAttribute("opacity", dir ? 0.85 : 0); });
}, "들어 올리기", "양쪽 감개를 돌리면(빨간 화살표) 줄이 감기면서 아래 도르래와 돌이 함께 올라가요. 도르래 여러 개에 줄을 나눠 걸어서 작은 힘으로 무거운 돌을 들 수 있어요.");
