// 도감 목록 (첫 화면과 각 전시 아래 '다른 도감'에 함께 씀)
window.SOG_EXHIBITS = [
  { slug: "cheomseongdae", no: 1, title: "첨성대", era: "신라 · 7세기", desc: "별 보는 돌탑과 서라벌 한복판. 월성 성벽과 천마총 속까지.", img: "cheom-thumb.jpg", ready: true },
  { slug: "seokguram", no: 2, title: "석굴암", era: "통일신라 · 8세기", desc: "돌로 지은 인공 동굴. 1913년 콘크리트는 왜 문제였을까?", tint: "#3d4a5c" },
  { slug: "jagyeongnu", no: 3, title: "자격루", era: "조선 · 1434년", desc: "물이 차오르면 인형이 종을 치는 스스로 치는 물시계.", tint: "#4b5d4a" },
  { slug: "janggyeong-panjeon", no: 4, title: "해인사 장경판전", era: "조선 · 15세기", desc: "8만 장 넘는 목판을 바람으로 지켜 온 창고.", tint: "#5b4a3a" },
  { slug: "seongdeok-bell", no: 5, title: "성덕대왕신종", era: "통일신라 · 771년", desc: "끊어질 듯 이어지는 맥놀이의 비밀.", tint: "#4e4a3c" },
  { slug: "seokbinggo", no: 6, title: "경주 석빙고", era: "조선 · 18세기", desc: "전기 없이 여름까지 얼음을 지킨 돌 냉장고.", tint: "#3c5260" },
  { slug: "geobukseon", no: 7, title: "거북선", era: "조선 · 16세기", desc: "노 젓는 사람과 포수가 함께 탄 배의 속.", tint: "#3a4658" },
  { slug: "geojunggi", no: 8, title: "거중기와 화성", era: "조선 · 1794년", desc: "도르래로 돌을 들어 성을 쌓은 방법.", tint: "#55493a" },
  { slug: "ondol", no: 9, title: "온돌", era: "삼국 ~ 오늘", desc: "아궁이 불이 방바닥 밑을 지나 굴뚝까지 가는 길.", tint: "#5a3f35" },
];
window.SOG_CARD = function (e) {
  const pic = e.ready
    ? `<div class="pic" style="background-image:url('${e.img}')"><span class="badge">도감 ${e.no}</span></div>`
    : `<div class="pic ph" style="--t:${e.tint}"><span class="badge soon">준비 중</span><b>${e.title}</b></div>`;
  const inner = `${pic}<div class="tx"><small>${e.era}</small><h3>${e.title}</h3><p>${e.desc}</p></div>`;
  return e.ready ? `<a class="card" href="${e.slug}.html">${inner}</a>` : `<div class="card soon" aria-disabled="true">${inner}</div>`;
};
