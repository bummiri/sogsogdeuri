// ondol 분해도: 부품 그림과 번호 (좌표는 1344x756 그림 기준 픽셀)
window.XV = Explode({ el: "#xview", w: 1344, h: 756, parts: [
 {
  "id": "flues",
  "src": "x-ondol-flues.png",
  "x": 81,
  "y": 129,
  "w": 1180,
  "h": 568,
  "dx": 0,
  "dy": 40,
  "z": 2,
  "n": 3,
  "title": "고래와 고래둑",
  "text": "고래둑과 고래둑 사이로 난 연기 길이 고래예요. 불길이 이 길을 지나며 위의 구들장을 데워요. 고래둑은 잔돌을 흙과 이겨 쌓은 둑으로, 구들장을 받쳐요.",
  "facts": [
   "구들장 밑 연기 길",
   "돌 + 흙 둑"
  ],
  "px": 0.55,
  "py": 0.45
 },
 {
  "id": "gaejari",
  "src": "x-ondol-gaejari.png",
  "x": 657,
  "y": 225,
  "w": 604,
  "h": 472,
  "dx": 230,
  "dy": 80,
  "z": 3,
  "n": 7,
  "title": "개자리",
  "text": "고래 끝에 고래보다 깊게 판 도랑이에요. 식은 연기 속 그을음과 재가 가라앉아 모이고, 오래 쓰면 열어서 퍼냈어요.",
  "facts": [
   "고래보다 깊음",
   "그을음이 가라앉음"
  ],
  "px": 0.45,
  "py": 0.55
 },
 {
  "id": "hearth",
  "src": "x-ondol-hearth.png",
  "x": 81,
  "y": 218,
  "w": 371,
  "h": 374,
  "dx": -200,
  "dy": 60,
  "z": 3,
  "n": 1,
  "title": "아궁이와 장작불",
  "text": "부엌 바닥보다 낮게 낸 아궁이에 장작이나 솔가지, 짚을 넣어 불을 피워요. 불은 방 밖에서 피우고, 열기만 방바닥 밑으로 들어가요.",
  "facts": [
   "불은 방 밖에서",
   "취사와 난방을 함께"
  ],
  "px": 0.45,
  "py": 0.75
 },
 {
  "id": "cauldron",
  "src": "x-ondol-cauldron.png",
  "x": 145,
  "y": 254,
  "w": 142,
  "h": 114,
  "dx": -200,
  "dy": -170,
  "z": 5,
  "n": 2,
  "title": "부뚜막과 가마솥",
  "text": "아궁이 위에 흙과 돌로 만든 부뚜막에 가마솥을 걸었어요. 밥을 지을 때 생긴 열이 그대로 옆방 바닥을 데웠어요.",
  "facts": [
   "밥 짓는 불 = 방 데우는 불"
  ],
  "px": 0.5,
  "py": 0.5
 },
 {
  "id": "chimney",
  "src": "x-ondol-chimney.png",
  "x": 1090,
  "y": 116,
  "w": 143,
  "h": 312,
  "dx": 330,
  "dy": -40,
  "z": 4,
  "n": 8,
  "title": "연도와 굴뚝",
  "text": "개자리에서 굴뚝까지 땅속으로 이어진 길이 연도예요. 굴뚝은 연기를 내보내며 아궁이의 불을 빨아들이는 힘도 만들어요.",
  "facts": [
   "굴뚝이 불을 빨아들임"
  ],
  "px": 0.5,
  "py": 0.35
 },
 {
  "id": "slabs",
  "src": "x-ondol-slabs.png",
  "x": 185,
  "y": 122,
  "w": 1074,
  "h": 409,
  "dx": 0,
  "dy": -140,
  "z": 6,
  "n": 4,
  "title": "구들장",
  "text": "고래둑 위에 걸친 얇고 넓은 돌이에요. 데워진 돌이 오래 열을 품고 있어 불이 꺼진 뒤에도 방이 한동안 따뜻해요.",
  "facts": [
   "얇고 넓은 판돌",
   "열을 오래 품음"
  ],
  "px": 0.5,
  "py": 0.5
 },
 {
  "id": "mud",
  "src": "x-ondol-mud.png",
  "x": 197,
  "y": 94,
  "w": 1063,
  "h": 405,
  "dx": 0,
  "dy": -270,
  "z": 7,
  "n": 5,
  "title": "진흙 바름",
  "text": "구들장 틈을 작은 돌과 진흙으로 메우고 위를 평평하게 발라 연기가 새지 않게 해요.",
  "facts": [
   "연기가 새지 않게",
   "아랫목 흙이 가장 두꺼움"
  ],
  "px": 0.5,
  "py": 0.5
 },
 {
  "id": "jangpan",
  "src": "x-ondol-jangpan.png",
  "x": 205,
  "y": 89,
  "w": 1037,
  "h": 355,
  "dx": 0,
  "dy": -390,
  "z": 8,
  "n": 6,
  "title": "장판",
  "text": "진흙 위에 마지막으로 장판지를 바르고 콩댐 등으로 마감했어요. 물이 스미지 않고 반들반들해져요.",
  "facts": [
   "맨 위 마감"
  ],
  "px": 0.5,
  "py": 0.5
 }
], ropes: [], cover: {"src":"x-ondol-all.png","x":81,"y":89,"w":1181,"h":608} });

// 움직여 보기
XV.motion(function (s, M, first) {
  // 아궁이 불의 뜨거운 연기가 구들장 아래 고래를 지나 굴뚝으로 빠져나가요.
  if (first) {
    var NS = "http://www.w3.org/2000/svg", defs = M.el("defs", {});
    var g = document.createElementNS(NS, "radialGradient"); g.setAttribute("id", "xvfire");
    [["0", "#fff3b0", 1], ["0.45", "#ffb43a", 0.85], ["1", "#ff5a1a", 0]].forEach(function (st) { var e = document.createElementNS(NS, "stop"); e.setAttribute("offset", st[0]); e.setAttribute("stop-color", st[1]); e.setAttribute("stop-opacity", st[2]); g.appendChild(e); }); defs.appendChild(g);
    var lg = document.createElementNS(NS, "linearGradient"); lg.setAttribute("id", "xvheat"); lg.setAttribute("gradientUnits", "userSpaceOnUse"); lg.setAttribute("x1", 290); lg.setAttribute("y1", 0); lg.setAttribute("x2", 1170); lg.setAttribute("y2", 0);
    [["0", "#ff6a1a"], ["0.6", "#e0812e"], ["1", "#8d8780"]].forEach(function (st) { var e = document.createElementNS(NS, "stop"); e.setAttribute("offset", st[0]); e.setAttribute("stop-color", st[1]); lg.appendChild(e); }); defs.appendChild(lg);
    var mk = document.createElementNS(NS, "marker"); mk.setAttribute("id", "xvarrow"); mk.setAttribute("viewBox", "0 0 10 10"); mk.setAttribute("refX", 5); mk.setAttribute("refY", 5); mk.setAttribute("markerWidth", 4); mk.setAttribute("markerHeight", 4); mk.setAttribute("orient", "auto");
    var ap = document.createElementNS(NS, "path"); ap.setAttribute("d", "M0 0 L10 5 L0 10 z"); ap.setAttribute("fill", "#8d8780"); mk.appendChild(ap); defs.appendChild(mk);
    M.fire = M.el("ellipse", { cx: 288, cy: 452, rx: 46, ry: 34, fill: "url(#xvfire)" });
    var d = "M 300 440 C 360 410, 420 410, 470 430 S 600 470, 680 490 S 830 525, 930 540 S 1060 520, 1110 470 S 1170 360, 1168 250 L 1168 150";
    M.glow = M.el("path", { d: d, fill: "none", stroke: "#ffb15c", "stroke-width": 22, "stroke-linecap": "round", opacity: 0.25 });
    M.flow = M.el("path", { d: d, fill: "none", stroke: "url(#xvheat)", "stroke-width": 8, "stroke-linecap": "round", "stroke-dasharray": "26 18", "marker-end": "url(#xvarrow)" });
    M.smoke = []; for (var k = 0; k < 6; k++) M.smoke.push(M.el("circle", { fill: "#9a948c" }));
    M.steam = []; for (var q = 0; q < 4; q++) M.steam.push(M.el("circle", { fill: "#d9d6d0" }));
  }
  var f = 0.85 + 0.12 * Math.sin(s * 13) + 0.08 * Math.sin(s * 23 + 1) + 0.05 * Math.sin(s * 41);
  M.fire.setAttribute("rx", 46 * f); M.fire.setAttribute("ry", 34 * (0.9 + 0.2 * f)); M.fire.setAttribute("opacity", 0.55 + 0.35 * f);
  M.flow.setAttribute("stroke-dashoffset", -s * 90);
  M.glow.setAttribute("opacity", 0.18 + 0.08 * Math.sin(s * 3));
  M.smoke.forEach(function (c, i) { var u = (s * 0.35 + i / M.smoke.length) % 1; c.setAttribute("cx", 1170 + 30 * u + 6 * Math.sin(s * 2 + i)); c.setAttribute("cy", 125 - 150 * u); c.setAttribute("r", 8 + 26 * u); c.setAttribute("opacity", 0.5 * (1 - u)); });
  M.steam.forEach(function (c, i) { var u = (s * 0.4 + i / M.steam.length) % 1; c.setAttribute("cx", 216 + 10 * Math.sin(s * 3 + i * 2)); c.setAttribute("cy", 256 - 90 * u); c.setAttribute("r", 5 + 14 * u); c.setAttribute("opacity", 0.55 * (1 - u)); });
}, "불 때 보기", "주황색 화살표는 아궁이에서 나온 뜨거운 연기가 지나는 길이에요. 구들장 아래 고래를 지나며 돌을 데우고, 굴뚝으로 빠져나가요. 실제로는 바닥 전체 아래로 퍼져 흘러요.");
