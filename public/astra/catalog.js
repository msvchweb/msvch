import { dictionary, dictionaryCategories } from "./dictionary.js";

export const categories = {
  type: "자막·글자", story: "설명·교육", data: "데이터",
  transition: "전환", intro: "오프닝·엔딩", photo: "사진·3D", notice: "공지·방송"
};
export const uses = { class: "강의", short: "쇼츠", report: "보고·업무", promo: "행사·홍보" };
export const ratios = { "16:9": "가로 16:9", "9:16": "세로 9:16", "1:1": "정사각형 1:1", "4:5": "세로 4:5" };
export const tools = { generic: "HyperFrames", codex: "Codex", claude: "Claude Code" };
export const defaults = { tool: "generic", ratio: "16:9", mood: "", video: "" };
const title = (label, example) => ({ key: "title", label, example });
const sub = (label, example) => ({ key: "sub", label, example, optional: true });
const file = (example = "photo.jpg") => ({ key: "file", label: "이미지 파일", example });
const data = (label, example) => ({ key: "data", label, example });
const entry = (id, category, name, english, description, motion, seconds, tags, fields, style, only3d = false) =>
  ({ id, category, name, english, description, motion, seconds, tags: tags.split(" "), fields, style, only3d });

export const catalog = [
  entry("lower-third", "type", "이름 자막", "Lower third", "강사나 인터뷰이의 이름과 소속을 화면 아래에 소개해요.", "왼쪽 아래에 짧은 강조선이 그어진 후 이름과 소속이 순서대로 밀려 올라오게 해 주세요.", 5, "class report promo", [title("이름", "정다온"), sub("직함/소속", "AI 영상 강사")], "navy"),
  entry("counter", "data", "숫자 카운트업", "Number counter", "수치가 올라가는 움직임으로 성과나 목표를 강조해요.", "숫자가 0에서 목표값까지 빠르게 증가하고 목표 근처에서 점차 느려지게 해 주세요.", 4, "report short promo", [title("수치 제목", "이번 달 참가자"), data("목표값과 단위", "128명")], "mint"),
  entry("photo-title", "photo", "사진 위 타이틀", "Photo title card", "사진 한 장과 제목으로 강의나 영상의 첫 장면을 열어요.", "사진이 느리게 확대되는 동안 그라데이션이 살짝 짙어지고, 하단 왼쪽의 제목과 부제가 차례로 나타나게 해 주세요.", 6, "class short promo", [title("제목", "빛을 따라"), sub("부제", "우리 동네 산책"), file()], "sand"),
  entry("kinetic", "type", "움직이는 핵심 문장", "Kinetic typography", "쇼츠 첫 문장처럼 한눈에 읽혀야 할 말을 리듬 있게 보여줘요.", "단어를 작은 그룹으로 나눠 차례로 나타내고 핵심 단어만 한 번 짧게 확대해 주세요.", 4, "short class promo", [title("핵심 문장", "지금 바로 시작"), sub("강조할 단어", "시작")], "pink"),
  entry("steps", "story", "단계별 흐름도", "Process diagram", "절차나 실습 순서가 눈앞에서 하나씩 이어져요.", "왼쪽에서 오른쪽으로 단계 카드를 차례로 띄운 다음 화살표로 연결해 주세요.", 8, "class report", [title("절차 이름", "첫 영상 만들기"), data("단계 목록", "기획, 제작, 확인")], "iris"),
  entry("wipe", "transition", "사선 밀기 전환", "Diagonal wipe", "앞 장면을 사선이 훑으며 다음 화면으로 넘겨요.", "사선으로 기울인 세 겹의 판이 왼쪽 아래에서 오른쪽 위 방향으로 화면을 가로질러 다음 장면을 드러내게 해 주세요.", 1.2, "short promo class", [title("다음 장면 제목", "실습으로")], "navy"),
  entry("line", "data", "선 그래프 그리기", "Animated line chart", "기간별 변화나 성장 흐름을 선이 그려지는 모습으로 보여줘요.", "가로축과 세로축이 먼저 나타나고 선이 왼쪽에서 오른쪽으로 그려진 뒤 마지막 값에 점과 라벨을 표시해 주세요.", 6, "report class", [title("그래프 제목", "월별 신청 추이"), data("기간과 값", "1월 22, 2월 39, 3월 32, 4월 61, 5월 79")], "navy"),
  entry("chapter", "intro", "챕터 시작 화면", "Chapter opener", "강의의 단원이 바뀔 때 다음 주제를 소개해요.", "작은 단원 번호가 먼저 뜬 뒤 굵은 제목이 아래에서 올라오고 짧은 선을 그어 주세요.", 4, "class short", [title("단원 제목", "프롬프트 실습"), sub("단원 번호", "LESSON 02")], "mint"),
  entry("orbit", "photo", "회전 사진 갤러리", "3D orbit gallery", "사진 카드 여러 장이 원형으로 돌며 한 장씩 앞으로 나와요.", "카드를 3D 원형 궤도에 배치하고 천천히 회전시키며 정면 카드가 가장 선명하게 보이도록 해 주세요.", 8, "promo short class", [title("갤러리 제목", "워크숍 스케치"), file("a.jpg, b.jpg, c.jpg")], "iris", true),
  entry("bars", "data", "막대 비교", "Animated bar chart", "서로 다른 항목의 규모를 막대 길이로 비교해요.", "수평 기준선이 먼저 나타나고 막대가 차례로 위로 자라게 한 다음 값 라벨을 표시해 주세요.", 6, "report class", [title("그래프 제목", "콘텐츠별 반응"), data("항목과 값", "영상 78, 카드 52, 글 36")], "sand"),
  entry("quote", "type", "인용문 카드", "Pull quote", "인터뷰나 후기에서 기억에 남는 한 문장을 뽑아 보여줘요.", "큰 따옴표가 옅게 먼저 나타나고 인용문과 출처가 차례로 페이드 인되게 해 주세요.", 6, "class promo report", [title("인용문", "작은 시도가 변화를 만든다"), sub("출처", "워크숍 참가자")], "iris"),
  entry("highlight", "type", "중요 단어 밑줄", "Underline reveal", "문장 속에서 지금 봐야 할 한 단어를 표시해요.", "문장은 고정하고 강조 단어 밑에 손으로 그은 듯한 선이 왼쪽에서 오른쪽으로 자라게 해 주세요.", 4, "class short report", [title("문장", "질문을 바꾸면 답이 달라져요"), sub("강조할 단어", "질문")], "mint"),
  entry("caption", "type", "말하는 대로 강조 자막", "Word highlight captions", "말의 리듬을 따라 자막 속 단어 색이 한 번씩 바뀌어요.", "말 순서대로 각 단어의 배경을 잠시 강조해 주세요. 음원이 제공되면 실제 발화 구간에 맞춰 주세요.", 6, "short class", [title("자막", "오늘은 영상부터 만들어 봐요"), sub("강조할 단어", "영상부터")], "navy"),
  entry("quiz", "story", "퀴즈 정답 공개", "Quiz reveal", "문제를 먼저 보여주고 생각할 시간을 준 뒤 정답을 표시해요.", "질문을 먼저 보여준 뒤 잠시 기다렸다가 정답 카드를 아래에서 올리고 한 번 강조해 주세요.", 8, "class short", [title("질문", "가로 영상의 기본 비율은?"), data("정답", "16:9")], "pink"),
  entry("compare", "story", "전후 비교 슬라이더", "Before and after reveal", "가운데 경계선을 움직여 변화한 부분을 비교해요.", "같은 위치에 두 화면을 겹치고 세로 경계선을 가운데에서 오른쪽으로 이동해 결과를 더 많이 보여 주세요.", 6, "class report promo", [title("비교 주제", "사진 보정"), data("전후 라벨", "원본, 보정 후"), sub("이미지 파일", "before.jpg, after.jpg")], "sand"),
  entry("callout", "story", "주목할 곳에 설명 달기", "Callout annotation", "복잡한 화면에서 버튼이나 기능 하나를 짚어줘요.", "지점에 원형 표시를 찍고 가는 선을 뻗은 뒤 끝에 설명 상자를 나타나게 해 주세요.", 5, "class report", [title("설명", "여기서 장면 추가"), sub("표시할 위치", "화면 오른쪽 위")], "navy"),
  entry("timeline", "story", "이정표 타임라인", "Milestone timeline", "과정이나 행사 일정을 시간 순서대로 한눈에 보여줘요.", "시간축이 왼쪽부터 그려지고 각 지점을 지날 때 날짜와 설명을 순차적으로 띄워 주세요.", 8, "class report promo", [title("일정 제목", "프로젝트 일정"), data("이정표", "5일 초안, 12일 피드백, 19일 공개")], "mint"),
  entry("donut", "data", "비율 채우기", "Progress ring", "목표 달성률이나 진행 상황을 원의 채움으로 보여줘요.", "12시 방향에서 시계 방향으로 원을 채우면서 중앙의 퍼센트도 같은 속도로 올려 주세요.", 4, "report class promo", [title("지표", "진행률"), data("퍼센트", "76%")], "iris"),
  entry("kpi", "data", "성과 지표 세 장", "KPI cards", "여러 핵심 수치를 카드 세 장으로 요약해요.", "같은 너비의 수치 카드를 일정한 간격으로 차례로 띄우고 마지막에 주요 지표를 한 번만 강조해 주세요.", 6, "report promo", [title("제목", "이번 주 리포트"), data("지표 목록", "참여 84명, 완료 71건, 만족 92%")], "navy"),
  entry("iris", "transition", "원형으로 열리는 화면", "Iris transition", "원 안에서 새 장면이 시작되어 화면 전체로 커져요.", "화면 중앙에 다음 장면을 작은 원으로 보인 후 모서리까지 다 덮을 정도로 확대해 주세요.", 1.5, "short class promo", [title("다음 장면 제목", "다음 장면")], "iris"),
  entry("flash", "transition", "빛이 지나가는 전환", "Light sweep", "밝은 빛줄기 한 번으로 장면을 자연스럽게 넘겨요.", "부드러운 빛줄기가 화면을 한 번 빠르게 이동할 때 다음 장면으로 바꾸고, 밝기가 천천히 원래대로 돌아오게 해 주세요.", 1.4, "short promo", [title("다음 장면 제목", "새로운 시선")], "sand"),
  entry("tiles", "transition", "격자 타일 전환", "Tile transition", "화면이 격자로 나뉘며 타일마다 다음 장면이 나타나요.", "직사각형 타일을 대각선 순서로 바꿔 다음 장면이 점진적으로 드러나게 해 주세요.", 1.6, "short promo class", [title("다음 장면 제목", "갤러리")], "mint"),
  entry("logo", "intro", "선으로 그리는 로고", "Line logo reveal", "로고의 윤곽부터 나타나고 마지막에 이름이 읽혀요.", "윤곽을 먼저 그린 뒤 내부 색을 채우고 로고 아래에 브랜드명을 표시해 주세요.", 5, "promo short report", [title("브랜드 이름", "모션 스튜디오"), sub("로고 파일", "logo.svg")], "navy"),
  entry("outro", "intro", "다음 행동 안내", "Call-to-action outro", "영상이 끝날 때 시청자가 할 일을 하나만 강조해요.", "마무리 인사 뒤 가운데에 행동 문구를 버튼 모양으로 표시하고 천천히 숨을 쉬듯 한 번만 키워 주세요.", 5, "short class promo", [title("마무리 문구", "함께해 주셔서 고마워요"), data("다음 행동", "무료 실습 자료 받기")], "pink"),
  entry("countdown", "intro", "시작 카운트다운", "Countdown opener", "발표나 행사 시작 전 짧은 카운트다운을 보여줘요.", "화면 중앙에서 초마다 숫자를 바꾸고 바깥의 진행 원이 한 바퀴 돌면 마지막 장면으로 넘어가게 해 주세요.", 5, "class promo", [title("시작 문구", "곧 시작합니다"), data("시작할 숫자", "5")], "navy"),
  entry("pan", "photo", "사진 패닝", "Ken Burns pan and zoom", "한 장의 사진을 천천히 확대하고 움직여 영상처럼 보여줘요.", "사진의 중심에서 살짝 벗어난 쪽으로 천천히 확대하면서 일정한 속도로 이동해 주세요.", 7, "promo class short", [title("장면 제목", "아침 산책"), file(), sub("움직일 방향", "오른쪽 위")], "sand"),
  entry("polaroid", "photo", "스냅사진 쌓기", "Photo print stack", "인화한 사진을 테이블 위에 펼치듯 여러 장 보여줘요.", "흰 테두리의 사진이 한 장씩 도착해 겹치고 각 사진이 조금씩 다른 각도로 놓이게 해 주세요.", 6, "promo short class", [title("사진 모음 제목", "하루의 기록"), file("one.jpg, two.jpg, three.jpg")], "pink"),
  entry("tilt", "photo", "기울어지는 입체 사진", "3D tilt card", "사진 한 장이 앞으로 다가오고 빛을 받아 반짝여요.", "원근을 적용한 사진 카드를 좌우로 작게 기울이고 카드 위의 반사광이 한 번 스치게 해 주세요.", 6, "promo short", [title("장면 제목", "이번 달의 장면"), file()], "iris", true),
  entry("diorama", "photo", "입체 모형 설명", "3D isometric diorama", "작은 입체 블록을 쌓듯 구성 요소 사이의 관계를 설명해요.", "아이소메트릭 시점의 블록 세 개가 차례로 위에서 내려오고 안정된 끝 프레임을 유지해 주세요.", 6, "class report promo", [title("모형 제목", "데이터의 세 층"), data("구성 요소", "입력, 가공, 출력")], "mint", true),
  entry("ticker", "notice", "흐르는 공지 띠", "News ticker", "화면 아래에서 여러 공지 문장을 차례로 읽게 해요.", "화면 아래 한 줄에 안내문을 충분한 간격으로 배치해 오른쪽에서 왼쪽으로 읽을 수 있는 속도로 흘려 주세요.", 9, "class promo report", [title("띠 제목", "수업 안내"), data("공지 문장", "자료 제출은 금요일까지 · 다음 주는 팀별 실습")], "navy"),
  entry("event", "notice", "일정 안내 카드", "Event announcement", "행사 이름, 날짜와 장소를 한 화면에 정리해요.", "달력 모양의 큰 날짜가 먼저 들어오고 행사 이름과 장소가 아래에 순서대로 표시되게 해 주세요.", 6, "promo class", [title("행사 이름", "AI 영상 워크숍"), data("날짜와 시간", "12월 12일 오후 2시"), sub("장소", "온라인 강의실")], "sand"),
  entry("question", "notice", "현장 질문 띄우기", "Audience question", "발표 화면을 가리지 않으면서 청중의 질문을 소개해요.", "왼쪽 위에 질문 아이콘과 문장을 차례로 띄우고 출처를 작게 표시한 채 충분한 시간을 주세요.", 6, "class report promo", [title("질문", "어디에서 더 연습할 수 있나요?"), sub("질문한 사람", "수강생 질문")], "pink"),
  entry("split", "notice", "두 화면 나란히", "Split screen", "발표자와 자료, 또는 두 시점을 나란히 배치해요.", "왼쪽과 오른쪽 영상 프레임을 동시에 등장시키고 각 화면의 설명 라벨을 아래에 붙여 주세요.", 6, "class report short", [title("비교 제목", "설명과 실습"), data("좌우 라벨", "강사 화면, 실습 화면"), sub("소스 파일", "speaker.mp4, screen.mp4")], "iris")
];

export const byId = new Map(catalog.map(item => [item.id, item]));
export const groups = Object.fromEntries(dictionaryCategories.map(([key, label]) => [key, label]));
groups.logo = "로고·오프닝·엔딩";
groups.photo = "사진";
groups.classroom = "수업·공지";

// 모션 랩의 ID와 사전 예시 키는 서로 독립이다. 같은 철자여도 이 표로만 연결한다.
const links = {
  "lower-third": "lower3", counter: "odo", steps: "flow", highlight: "rule",
  caption: "karaoke", compare: "beforeafter", iris: "ptrans", flash: "leak",
  logo: "logo", pan: "kenburns",
  kinetic: "split", line: "barline", bars: "barline", donut: "gauge",
  kpi: "infographic", countdown: "countdown", tilt: "tilt", diorama: "iso",
  split: "facesplit",
};

const newGroups = {
  "photo-title": "photo", orbit: "photo", polaroid: "photo",
  quiz: "classroom", callout: "classroom", timeline: "classroom",
  ticker: "classroom", event: "classroom", question: "classroom",
  wipe: "transition", tiles: "transition", chapter: "logo", outro: "logo", quote: "type",
};

function buildCards() {
  const cards = new Map();
  for (const original of dictionary) {
    const key = "dict:" + original.id;
    cards.set(key, { key, original, group: original.category, lessons: [] });
  }
  for (const item of catalog) {
    if (Object.hasOwn(links, item.id)) {
      cards.get("dict:" + links[item.id]).lessons.push(item);
    } else {
      const key = "lab:" + item.id;
      const group = newGroups[item.id];
      if (!group) throw new Error("분류가 필요한 실습 " + item.id);
      cards.set(key, { key, group, lessons: [item] });
    }
  }
  // 첫 화면에 자막, 수치, 사진, 전환과 편집 실습을 함께 배치한다.
  const featured = [
    "dict:lower3", "dict:odo", "dict:typing", "dict:barline", "lab:photo-title",
    "dict:beforeafter", "dict:karaoke", "dict:leak", "dict:flow",
  ];
  const first = featured.map(key => cards.get(key));
  return first.concat([...cards.values()].filter(card => !featured.includes(card.key)));
}

export const cards = buildCards();

function normalize(text) {
  return text.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");
}

function searchText(item) {
  const details = item.fields
    ? [categories[item.category], item.motion, ...item.fields.map(field => field.label),
        ...item.tags.map(tag => uses[tag]), item.only3d ? "3D 입체" : ""]
    : [item.request];
  return normalize([item.name, item.english, item.description, ...details].join(" "));
}

export function findCards({ query = "", group = "", picks = false, editable = false, use = "", only3d = false } = {}) {
  const phrase = normalize(query);
  const words = phrase.split(" ").filter(Boolean);
  const matches = [];
  for (const card of cards) {
    if (group && card.group !== group) continue;
    if (picks && !card.original?.recommended) continue;

    const original = card.original;
    const lessons = card.lessons.filter(item =>
      (!use || item.tags.includes(use)) && (!only3d || item.only3d)
    );
    const practice = editable || use || only3d || !original;
    if (practice && !lessons.length) continue;

    const base = normalize(groups[card.group] + " " + (original ? searchText(original) : ""));
    const candidates = practice ? lessons : [original, ...lessons];
    let selected;
    let best = -1;
    for (const item of candidates) {
      const text = item === original ? base : base + " " + searchText(item);
      if (!words.every(word => text.includes(word))) continue;
      const names = [normalize(item.name), normalize(item.english)];
      let score = 0;
      if (phrase && names.includes(phrase)) score = 3;
      else if (phrase && names.some(name => name.startsWith(phrase))) score = 2;
      else if (phrase && names.some(name => name.includes(phrase))) score = 1;
      if (score > best) {
        best = score;
        selected = item;
      }
    }
    if (selected) matches.push({ card, selected, score: best });
  }
  return matches.sort((a, b) => b.score - a.score);
}
