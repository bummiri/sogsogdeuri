// 도감 목록 (첫 화면과 각 전시 아래 '다른 도감'에 함께 씀)
window.SOG_EXHIBITS = [
  { slug: "cheomseongdae", no: 1, title: "첨성대", era: "신라 · 7세기", desc: "별 보는 돌탑과 서라벌 한복판. 월성 성벽과 천마총 속까지.", img: "cheom-thumb.jpg", ready: true },
  { slug: "seokguram", no: 2, title: "석굴암", era: "통일신라 · 8세기", desc: "바위를 파지 않고 돌을 쌓아 만든 신라의 인공 굴", img: "seokguram-thumb.jpg", ready: true },
  { slug: "jagyeongnu", no: 3, title: "자격루", era: "조선 · 1434년", desc: "물과 구슬로 스스로 시각을 알린 물시계", img: "jagyeongnu-thumb.jpg", ready: true },
  { slug: "janggyeong-panjeon", no: 4, title: "해인사 장경판전", era: "조선 · 15세기", desc: "창문 크기와 흙바닥으로 경판을 지킨 건물", img: "janggyeong-thumb.jpg", ready: true },
  { slug: "seongdeok-bell", no: 5, title: "성덕대왕신종", era: "통일신라 · 771년", desc: "18.9톤 종소리가 9초마다 되살아나는 비밀", img: "bell-thumb.jpg", ready: true },
  { slug: "seokbinggo", no: 6, title: "경주 석빙고", era: "조선 · 18세기", desc: "흙과 돌, 바람으로 얼음을 지킨 조선의 돌 냉장고", img: "seokbinggo-thumb.jpg", ready: true },
  { slug: "geobukseon", no: 7, title: "거북선", era: "조선 · 16세기", desc: "용머리부터 노 젓는 칸까지, 기록으로 본 돌격선", img: "geobukseon-thumb.jpg", ready: true },
  { slug: "geojunggi", no: 8, title: "거중기와 화성", era: "조선 · 1794년", desc: "도르래 8개로 돌을 든 거중기와 화성의 비밀", img: "geojunggi-thumb.jpg", ready: true },
  { slug: "ondol", no: 9, title: "온돌", era: "삼국 ~ 오늘", desc: "아궁이 불이 방바닥을 데우는 길을 따라가요", img: "ondol-thumb.jpg", ready: true },
];
window.SOG_CARD = function (e) {
  const pic = e.ready
    ? `<div class="pic" style="background-image:url('${e.img}')"><span class="badge">도감 ${e.no}</span></div>`
    : `<div class="pic ph" style="--t:${e.tint}"><span class="badge soon">준비 중</span><b>${e.title}</b></div>`;
  const inner = `${pic}<div class="tx"><small>${e.era}</small><h3>${e.title}</h3><p>${e.desc}</p></div>`;
  return e.ready ? `<a class="card" href="${e.slug}.html">${inner}</a>` : `<div class="card soon" aria-disabled="true">${inner}</div>`;
};
