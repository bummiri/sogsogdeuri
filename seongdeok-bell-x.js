// seongdeok-bell 분해도: 부품 그림과 번호 (좌표는 1344x756 그림 기준 픽셀)
window.XV = Explode({ el: "#xview", w: 1344, h: 756, parts: [
 {
  "id": "pit",
  "src": "x-bell-pit.png",
  "x": 455,
  "y": 577,
  "w": 434,
  "h": 165,
  "dx": 0,
  "dy": 150,
  "z": 1,
  "n": 6,
  "title": "명동(종 아래 구덩이)",
  "text": "종 바로 아래 땅을 움푹 판 자리예요. 종 안 공간과 이어져 울림통이 되고, 그 울림이 종의 중요한 음과 맞으면 소리가 커져요. 신라 때 원래 모양은 기록이 없어요.",
  "facts": [
   "공명으로 소리 증폭",
   "원래 크기는 알 수 없음",
   "추정"
  ],
  "px": 0.5,
  "py": 0.5
 },
 {
  "id": "body",
  "src": "x-bell-body.png",
  "x": 542,
  "y": 250,
  "w": 271,
  "h": 361,
  "dx": 0,
  "dy": 0,
  "z": 3,
  "n": 4,
  "title": "종 몸",
  "text": "위는 얇고 아래로 갈수록 서서히 두꺼워져요. 세게 흔들리는 아랫부분을 튼튼하게 하면서 소리가 잘 울리게 한 모양이에요. 겉에는 유곽과 연꽃 봉오리, 향로를 든 비천상, 연꽃 당좌, 1,000자가 넘는 명문이 있어요.",
  "facts": [
   "유곽 4곳, 봉오리 9개씩",
   "구리 약 85%, 주석 약 14%"
  ],
  "px": 0.5,
  "py": 0.45
 },
 {
  "id": "striker",
  "src": "x-bell-striker.png",
  "x": 412,
  "y": 152,
  "w": 183,
  "h": 416,
  "dx": -230,
  "dy": 30,
  "z": 2,
  "n": 5,
  "title": "당목",
  "text": "종 밖에 가로로 매단 큰 통나무예요. 뒤로 당겼다가 밀어 당좌를 쳐요. 서양 종처럼 종 안에 쇠 추가 들어 있지 않아요.",
  "facts": [
   "종 밖에서 치기",
   "나무로 쳐서 낮은 소리가 강함"
  ],
  "px": 0.45,
  "py": 0.88
 },
 {
  "id": "tube",
  "src": "x-bell-tube.png",
  "x": 707,
  "y": 128,
  "w": 46,
  "h": 150,
  "dx": 150,
  "dy": -170,
  "z": 4,
  "n": 3,
  "title": "음통",
  "text": "용의 목 뒤에 솟은 대나무 모양 관으로, 속이 뚫려 종 안과 밖을 이어요. 소리를 거르는 장치라는 설, 전설의 피리 만파식적을 본뜬 상징이라는 설 등이 함께 있어요.",
  "facts": [
   "길이 약 77cm",
   "구멍 지름 8.2→14.8cm",
   "논쟁 중"
  ],
  "px": 0.5,
  "py": 0.4
 },
 {
  "id": "hook",
  "src": "x-bell-hook.png",
  "x": 596,
  "y": 162,
  "w": 134,
  "h": 132,
  "dx": -70,
  "dy": -200,
  "z": 5,
  "n": 2,
  "title": "용뉴(용 모양 고리)",
  "text": "종을 거는 고리로, 용 한 마리가 고개를 숙이고 다리로 종 윗면을 딛고 있는 모양이에요. 18.9톤을 혼자 버텨서 지금 종에서 가장 약한 부분으로 꼽혀요.",
  "facts": [
   "용 한 마리",
   "가장 취약한 부위"
  ],
  "px": 0.5,
  "py": 0.5
 },
 {
  "id": "beam",
  "src": "x-bell-beam.png",
  "x": 374,
  "y": 25,
  "w": 504,
  "h": 254,
  "dx": 0,
  "dy": -330,
  "z": 6,
  "n": 1,
  "title": "종을 거는 보와 쇠막대",
  "text": "두꺼운 나무 보에 쇠막대를 걸고, 그 막대를 용뉴의 고리에 꿰어 종을 매달아요. 무게가 18.9톤이나 되어 매다는 부분이 아주 튼튼해야 해요.",
  "facts": [
   "종 무게 18.9톤"
  ],
  "px": 0.62,
  "py": 0.3
 }
], ropes: [], cover: {"src":"x-bell-all.png","x":374,"y":25,"w":515,"h":717} });

// 움직여 보기
XV.motion(function (s, M, first) {
  // 당목을 뒤로 당겼다 놓아 종을 치고, 종이 떨며 소리가 퍼져요.
  var T = 4.4, t = s % T, hit = 1.8, ease = function (k) { return k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; };
  var r = 0, d = t - hit;
  if (t < 1.4) r = 9 * ease(t / 1.4);
  else if (t < hit) { var k = (t - 1.4) / (hit - 1.4); r = 9 * (1 - k * k); }
  else if (d < 0.9) r = 2.4 * Math.sin(d / 0.9 * Math.PI);
  M.set("striker", { r: r, ox: 0.5, oy: 0 });
  var sh = d > 0 ? 2.2 * Math.sin(d * 70) * Math.exp(-d * 2.4) : 0;
  ["body", "hook", "tube"].forEach(function (id) { M.set(id, { x: sh }); });
  if (first) {
    M.rings = []; for (var i = 0; i < 3; i++) M.rings.push(M.el("circle", { cx: 598, cy: 515, r: 10, fill: "none", stroke: "#7d6a44", "stroke-width": 2.5 }));
    M.pit = []; for (var j = 0; j < 2; j++) M.pit.push(M.el("ellipse", { cx: 672, cy: 642, rx: 10, ry: 4, fill: "none", stroke: "#7d6a44", "stroke-width": 2 }));
  }
  M.rings.forEach(function (c, i) { var q = (d - i * 0.28) / 1.6, on = q > 0 && q < 1; c.setAttribute("r", 20 + Math.max(0, q) * 300); c.setAttribute("opacity", on ? (1 - q) * 0.55 : 0); });
  M.pit.forEach(function (c, i) { var q = (d - 0.3 - i * 0.4) / 1.6, on = q > 0 && q < 1; c.setAttribute("rx", 30 + Math.max(0, q) * 140); c.setAttribute("ry", 10 + Math.max(0, q) * 45); c.setAttribute("opacity", on ? (1 - q) * 0.5 : 0); });
}, "쳐 보기", "당목을 뒤로 당겼다 놓으면 연꽃 무늬 당좌를 쳐요. 퍼지는 고리는 소리를 나타내요. 종 아래 움푹한 구덩이(명동)가 울림을 오래 끌어 준다고 알려져 있어요.");
