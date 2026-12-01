// =====================================================================
//  데굴데굴 쇠똥구리 — 밸런스 테이블  (기획서: docs/GDD.md, 테이블 설명: docs/balance-tables.md)
//  index.html 이 이 파일을 먼저 읽어서 스테이지 난이도 · 부스터 · 보상을 정한다.
//  값을 바꾼 뒤에는 밸런스 QA(.claude/agents/balance-qa.md)로 검증한다.
// =====================================================================
window.BALANCE = {
  version: 2,

  // ---- 1. 기본 난이도 곡선 (스테이지 번호 i = 0부터) --------------------------
  //  값 = min(max, base + perStage * i)
  curve: {
    noLinkUntil: 3,                                   // 1~3 스테이지는 사슬 없음 (튜토리얼)
    link:   { base: 0.18, perStage: 0.008, max: 0.50 }, // 대기열 한 줄에 사슬이 생길 확률
    jitter: { base: 0.05, perStage: 0.008, max: 0.35 }, // 쇠똥구리 순서를 뒤섞는 확률 (높을수록 "지금 못 먹는 색"이 위로 옴)
    ants:   { base: 14,   perStage: 0.35,  max: 30   }, // 목표 쇠똥구리 수 (많을수록 한 마리 숫자가 작고 선택이 잦음)
  },

  // ---- 2. 난이도 등급 (허들) ------------------------------------------------
  //  slots      : 쓸 수 있는 일터 칸 수 (5칸 중 나머지는 잠김 → 🔓 열쇠 부스터로 열 수 있음)
  //  linkAdd    : 사슬 확률 가산
  //  jitterAdd  : 순서 뒤섞기 확률 가산
  //  jitterSpan : 뒤섞을 때 최대 몇 칸까지 멀리 바꾸는지 (1 = 이웃끼리만)
  //  antMul     : 목표 쇠똥구리 수 배율
  //  qa         : QA 목표 구간 (BalanceQA 시뮬레이터 기준)
  //     randomFail : 아무거나 누르는 플레이어의 실패율 [최소, 최대]
  //     greedyFail : "지금 먹을 수 있는 색"만 고르는 플레이어의 실패율 [최소, 최대]
  //     solvable   : 잘 생각하면 반드시 깰 수 있어야 함
  tiers: {
    easy:   { label: '쉬움',        color: '#9fe08a', slots: 5, linkAdd: -0.10, jitterAdd: -0.05, jitterSpan: 1, antMul: 0.9,
              qa: { randomFail: [0, 0.15], greedyFail: [0, 0.02], solvable: true } },
    normal: { label: '보통',        color: '#f3e3c3', slots: 5, linkAdd: 0,     jitterAdd: 0,     jitterSpan: 1, antMul: 1.0,
              qa: { randomFail: [0, 0.35], greedyFail: [0, 0.08], solvable: true } },
    hard:   { label: '어려움',      color: '#ff9a6a', slots: 5, linkAdd: 0.05,  jitterAdd: 0.06,  jitterSpan: 2, antMul: 1.1,
              qa: { randomFail: [0.35, 0.85], greedyFail: [0.05, 0.40], solvable: true } },
    boss:   { label: '매우 어려움', color: '#d36bff', slots: 5, linkAdd: 0.10,  jitterAdd: 0.12,  jitterSpan: 2, antMul: 1.2,
              qa: { randomFail: [0.6, 1.0], greedyFail: [0.25, 0.75], solvable: true } },
  },

  // ---- 3. 허들 배치 규칙 (스테이지 번호 n = 1부터) ------------------------------
  //  위에서부터 처음 맞는 규칙의 등급을 씀. stages 표에 tier 를 적으면 그게 우선.
  pattern: [
    { when: 'n <= 3',       tier: 'easy'   },   // 튜토리얼
    { when: 'n % 10 === 0', tier: 'boss'   },   // 10, 20, 30, 40, 50 : 보스 허들
    { when: 'n % 10 === 5', tier: 'hard'   },   // 5, 15, 25, 35, 45 : 중간 허들
    { when: 'n % 10 === 1', tier: 'easy'   },   // 보스 다음은 숨 돌리기
    { when: 'true',         tier: 'normal' },
  ],

  // ---- 3-1. 기믹 (허들의 "재미 요소") -----------------------------------------
  //  숫자만 올리는 대신, 플레이어가 "어디부터 먹을지" 작전을 세우게 만드는 장치들.
  //  처음 나오는 스테이지에서 소개 창이 뜬다 (스테이지 번호는 gimmickRules 에서 자동 계산).
  gimmicks: {
    key:     { icon: '🔑', name: '열쇠 음식', color: '#ffd84a',
               desc: ['그림 속 🔑 음식을 쇠똥구리가 가져오면', '자물쇠가 하나 열려요 (잠긴 일터 → 잠긴 줄 순서).'],
               tip: '열쇠 쪽으로 길을 내는 색부터 골라 보세요!' },
    ice:     { icon: '🧊', name: '얼음 음식', color: '#bfe6ff',
               desc: ['얼어 있는 음식은 가져갈 수 없고 길도 막아요.', '바로 옆 음식을 먹으면 얼음이 깨져요.'],
               tip: '얼음 옆 음식을 먼저 먹어서 녹여요!' },
    colLock: { icon: '⛓', name: '잠긴 줄', color: '#c8c8d8',
               desc: ['자물쇠가 걸린 대기열 줄은 고를 수 없어요.', '그림 속 🔑 음식을 먹으면 풀려요.'],
               tip: '열린 두 줄로 열쇠까지 길을 내요!' },
    chain:   { icon: '🔗', name: '사슬', color: '#d8dde6',
               desc: ['사슬로 묶인 두 쇠똥구리는 함께 일터로 가요.', '둘 다 맨 위에 있고 빈 칸이 2개 있어야 해요.'],
               tip: '짝을 꺼내고, 칸 2개를 비워 두세요!' },
    gift:    { icon: '🎁', name: '선물 음식', color: '#ff8fbf',
               desc: ['🎁 음식을 가져오면 부스터를 하나 받아요!', '(혼자 하기에서만)'],
               tip: '받은 부스터는 🎒 가방에 모여요. 막힐 때 꺼내 써요!', rewards: ['undo', 'bomb', 'unchain', 'key'] },
  },
  //  스테이지별 기믹 양. 맞는 규칙을 위에서부터 모두 합침 (아래 규칙이 같은 키를 덮어씀)
  //   lockSlots : 잠긴 일터 칸 수 (🔑 하나에 한 칸씩 열림)
  //   lockCols  : 1이면 오른쪽 대기열 줄이 잠김 (일터 다음 순서로 🔑이 엶)
  //   keyAt     : 🔑을 숨길 위치 = 음식이 먹히는 순서의 몇 % 지점인지 (자물쇠마다)
  //   ice       : 얼음 음식 비율 (전체 음식 대비)
  //   giftAt    : 🎁을 숨길 위치 (먹히는 순서의 % 지점), 개수만큼
  gimmickRules: [
    //  13~52(3~7장)는 stages 행에서 직접 정함 — 지금은 비어 있음 (새 스테이지를 규칙으로 늘릴 때만 씀)
    //  (2026-11-18 4장 적용: ⛓ 첫 등장을 22 → 29(5장 첫 판)로 옮기고, 23~28 에 걸리던 예전 규칙을 뺌)
    //  (2026-11-19 5장 적용: 29~36 에 걸리던 예전 규칙(29 ⛓, 30 🔥, 35 ⚠, 3의 배수 🧊, 4k+2 ⛓)을 뺌)
    //  (2026-11-28 6장 적용: 37~42 에 걸리던 예전 규칙(38 🎁, 40 🔥, 3의 배수 🧊, 4k+2 ⛓)을 뺌)
    //  (2026-11-28 7장 적용: 43~52 에 걸리던 예전 규칙(3의 배수 🧊, 4k+2 ⛓, 45 ⚠, 48 🎁, 50 🔥)을 뺌 — 이제 모든 스테이지가 stages 행에서 정함)
  ],

  // ---- 4. 스테이지별 덮어쓰기 표 (키 = 스테이지 번호, 1부터) -------------------
  //  tier / slots / link / jitter / jitterSpan / ants / seed / reward / gimmicks 를 직접 지정할 수 있음.
  //  seed: 쇠똥구리 순서를 만드는 난수 번호. QA가 목표 구간에 맞는 번호를 찾아 적는다.
  //  reward: 처음 클리어했을 때 받는 부스터 { 부스터키: 개수 }
  //  (balance-qa 2차 튜닝 2026-11-09, 기믹 반영 — 측정값은 docs/balance-tables.md "QA 측정 결과")
  // ---------- 장(章) — 메뉴에서 한 쪽 = 한 장 (from·to 는 스테이지 번호, 1부터) ----------
  chapters: [
    { name: '기본',   icon: '🌱', from: 1,  to: 6  },
    { name: '사슬',   icon: '🔗', from: 7,  to: 12 },
    { name: '열쇠',   icon: '🔑', from: 13, to: 20 },
    { name: '얼음',   icon: '🧊', from: 21, to: 28 },
    { name: '잠긴 줄', icon: '⛓', from: 29, to: 36 },
    { name: '선물',   icon: '🎁', from: 37, to: 42 },
    { name: '종합',   icon: '🌍', from: 43, to: 52 },
  ],

  stages: {
    // ===== 1장: 기본 (기믹 없음) — 이 게임의 핵심 결정 "누구를 언제 일터에 넣을까"를 배움 =====
    //  4차 (2026-11-12) 초반 난이도 완화: "초반이 너무 어렵다. 재미가 어려운 난이도로만 조절되면 안 된다"
    //   · 칸 수를 3 → 4~5로 늘려 실수 한두 번은 버틸 수 있게 (아무거나 눌러도 대개 깨지지만, 요령을 알면 더 매끄러움)
    //   · 모든 판이 함정이 아니라 "배우는 판 → 쉬어 가는 판(🎁 선물) → 시험" 리듬으로 긴장과 풀림을 번갈아 줌
    //  흐름: 1 조작 → 2 못 먹는 색은 두기 → 3 같은 걸 칸 4로 → 4 숫자 보기(새 개념) → 5 쉬어 가기 🎁 → 6 시험
    //  qa.engine: 실제 엔진 자동 플레이 실패율 목표 (qa/functional-qa.js testLessons)
    //    random = 빈 칸이 생기면 아무거나 / greedy = 닿는 색이면 바로 / full = 숫자까지 보고 모자라면 기다림 (1장에서 배우는 것 전부)
    //    → "배울 것을 알면 반드시 풀린다(뒤 전략 0%)"와 "몰라도 너무 자주 막히지는 않는다(앞 전략 상한)"를 함께 확인
    //  gen: 레슨용 생성 손잡이 — pull: 못 먹는 색을 앞으로 / trap: 숫자가 닿는 음식보다 큰 쇠똥구리를 앞으로 / safeTop: 시작 맨 위 3마리는 그대로
    1:  { seed: 0, link: 0,
          lesson: '조작 익히기: 맨 위 쇠똥구리를 누르면 일터로 가서 같은 색 음식을 가져와요',
          qa: { engine: { randomFail: [0, 0.15], greedyFail: [0, 0], fullFail: [0, 0] } } },
    2:  { seed: 6, tier: 'easy', slots: 5, link: 0, jitter: 0, jitterSpan: 1, gen: { pull: 0.7, pullSpan: 6, safeTop: true },
          lesson: '지금 못 먹는 색은 넣지 않기 (칸만 차지함) — 칸 5개라 실수해도 거의 안 막힘',
          title: '💡 닿는 색부터!', intro: '그림 바깥에서 닿는 색인지 보고 골라요',
          hint: '바깥과 이어진 음식만 먹을 수 있어요. 못 먹는 쇠똥구리는 대기열에 두고 기다려요.',
          qa: { engine: { randomFail: [0, 0.3], greedyFail: [0, 0], fullFail: [0, 0] } } },
    3:  { seed: 5, tier: 'normal', slots: 4, link: 0, jitter: 0, jitterSpan: 1, gen: { pull: 0.8, pullSpan: 7, safeTop: true },
          lesson: '칸이 4개로 줄어듦 — 2번 레슨을 조금 더 신경 써서',
          title: '💡 칸이 4개!', intro: '칸이 하나 줄었어요. 바로 일할 쇠똥구리부터 넣어요',
          hint: '💤 쇠똥구리가 칸을 막으면 금방 꽉 차요. 서두르지 말고 길이 열릴 때까지 기다려도 돼요.',
          qa: { engine: { randomFail: [0.1, 0.6], greedyFail: [0, 0.1], fullFail: [0, 0] } } },
    4:  { seed: 7, tier: 'normal', slots: 4, link: 0, jitter: 0.1, jitterSpan: 1, ants: 16, gen: { busy: 3, big: 3, trap: 0.8, trapSpan: 2 },
          lesson: '숫자를 보기: 닿는 음식보다 숫자가 크면 일을 못 끝내고 칸을 막음 → 길을 여는 쇠똥구리 먼저',
          title: '💡 숫자를 봐요', intro: '쇠똥구리 숫자와 지금 먹을 수 있는 음식 수를 비교해요',
          hint: '숫자가 큰 쇠똥구리는 바깥 음식만으론 모자라서 💤 칸을 막아요. 길을 열어 줄 쇠똥구리를 먼저!',
          qa: { engine: { randomFail: [0.1, 0.65], greedyFail: [0.05, 0.4], fullFail: [0, 0] } } },
    5:  { seed: 2, tier: 'easy', slots: 5, link: 0, jitter: 0.1, jitterSpan: 1, ants: 20, gen: { busy: 4, big: 3, trap: 1, trapSpan: 3 },
          gimmicks: { giftAt: [0.5] },
          lesson: '쉬어 가기: 칸 5개로 넉넉하게 숫자 보기를 연습하고, 그림 속 🎁 선물을 가져옴',
          title: '🎁 선물이 숨어 있어요', intro: '그림 속 선물까지 길을 내 보세요',
          hint: '숫자가 큰 쇠똥구리는 길이 열린 뒤에 넣어요.',
          qa: { engine: { randomFail: [0, 0.35], greedyFail: [0, 0.15], fullFail: [0, 0] } } },
    6:  { seed: 4, tier: 'hard', slots: 4, link: 0, jitter: 0.15, jitterSpan: 1, ants: 18, gen: { busy: 3, big: 4, trap: 0.8, trapSpan: 3 },
          lesson: '1장 시험: 못 먹는 색은 두기 + 숫자 보기 + 기다리기를 한 판에 (칸 4개)',
          title: '⚠ 1장 시험', intro: '지금까지 배운 걸 모두 써요!', reward: { undo: 1 },
          hint: '누가 길을 열어 주는지 먼저 찾고, 숫자가 큰 쇠똥구리는 길이 열린 뒤에 넣어요.',
          qa: { engine: { randomFail: [0.5, 1], greedyFail: [0.1, 0.5], fullFail: [0, 0] } } },
    // ===== 2장: 사슬 (7~12) — "지금 참아야 다음에 넣을 수 있다" =====
    //  4차 완화: 칸 3 → 4~5. 요령이 꼭 필요한 판은 12번(장 시험) 하나뿐 — 8·10번도 닿는 색부터 고르면 막히지 않는 판으로 바꿈
    //  흐름: 7 사슬 소개 → 8 엇갈린 사슬 만나 보기 → 9 쉬어 가기 🎁 → 10 짝 꺼내기 연습 + 숫자 함정 → 11 쉬어 가기(칸 5) → 12 시험
    //  qa.engine 전략: chain = 2장 전부 (full + ①칸 2개 비워 두기 + ②짝을 가린 줄 먼저)
    //                  chainWait = ①만, chainFree = ②만
    //  gen.skew: 엇갈린 사슬(이웃 줄의 다른 높이 두 마리) 개수, skewMax: 최대 높이 차
    7:  { seed: 1, tier: 'normal', slots: 5, link: 0.5, jitter: 0.05, jitterSpan: 1,
          lesson: '사슬 소개: 묶인 둘은 함께, 빈 칸 2개 필요 (막히지 않는 판)',
          hint: '사슬로 묶인 둘은 함께 일터로 가요. 둘 다 맨 위에 있고 빈 칸이 2개 있어야 해요.',
          qa: { engine: { randomFail: [0, 0.2], greedyFail: [0, 0], fullFail: [0, 0], chainFail: [0, 0] } } },
    8:  { seed: 3, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, gen: { skew: 3, skewMax: 2 },
          lesson: '엇갈린 사슬 만나 보기: 한쪽만 맨 위면 그 줄이 막힌다는 걸 보여 줌 — 닿는 색부터 고르면 막히지 않는 판 (강제는 10번부터)',
          title: '💡 엇갈린 사슬', intro: '사슬 짝이 서로 다른 높이에 있어요',
          hint: '사슬 한쪽만 맨 위면 그 줄은 막혀요. 짝을 가린 줄을 먼저 꺼내고, 칸 2개를 비워 둬요.',
          qa: { engine: { randomFail: [0.1, 0.6], greedyFail: [0, 0], fullFail: [0, 0], chainFail: [0, 0] } } },
    9:  { seed: 4, tier: 'easy', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, gen: { skew: 3, skewMax: 2 },
          gimmicks: { giftAt: [0.5] },
          lesson: '쉬어 가기: 엇갈린 사슬이 있어도 막히지 않는 판에서 편하게 연습 + 🎁 선물',
          title: '🎁 사슬 연습', intro: '사슬을 풀면서 선물까지 가 봐요',
          hint: '사슬은 빈 칸이 2개 있어야 들어가요. 사슬이 맨 위에 오면 칸 2개가 빌 때까지 기다려요.',
          qa: { engine: { randomFail: [0, 0.3], greedyFail: [0, 0.1], fullFail: [0, 0], chainFail: [0, 0] } } },
    10: { seed: 5, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18,
          gen: { skew: 3, skewMax: 2, busy: 3, big: 3, trap: 0.6, trapSpan: 2 },
          lesson: '짝을 가린 줄 먼저 꺼내기 연습 + 1장 숫자 함정 — 아무거나 누르면 절반쯤 막히지만, 닿는 색부터 고르면 막히지 않음',
          title: '💡 짝을 찾아요', intro: '사슬 짝을 가리고 있는 줄이 어디인지 봐요',
          hint: '숫자가 큰 쇠똥구리는 길이 열린 뒤에! 사슬 짝을 가린 줄도 먼저 꺼내요.',
          qa: { engine: { randomFail: [0.2, 0.75], greedyFail: [0, 0], fullFail: [0, 0], chainFail: [0, 0] } } },
    11: { seed: 2, tier: 'easy', slots: 5, link: 0.2, jitter: 0.05, jitterSpan: 1, gen: { skew: 5, skewMax: 3 },
          lesson: '쉬어 가기: 칸 5개, 사슬이 많아도 여유 있게 풀리는 판 (시험 전 숨 고르기)',
          hint: '사슬 한쪽만 올라오면 줄이 막혀요. 짝을 가린 줄을 먼저 꺼내요.',
          qa: { engine: { randomFail: [0, 0.3], greedyFail: [0, 0.1], fullFail: [0, 0], chainFail: [0, 0] } } },
    //  12번 seed 3 → 25 (2026-11-13): 쇠똥구리가 테두리에서 곧게 들어가는 길로 다니게 고친 뒤 이동 시간이 달라져 full 전략도 풀리게 됨 → 같은 목표 구간의 seed 재탐색
    //  12번 seed 25 → 17 + 기준 완화 (2026-11-13): 예전 기준(full·chainWait·chainFree 가 모두 60% 이상 막힘)은 맞는 seed 가 100개 중 1개꼴이라
    //   동선 규칙을 바꿀 때마다 깨지고 다시 찾는 데 오래 걸렸음 → 시험의 뜻만 남김: 아무거나·닿는 색만으로는 자주 막히고, 2장 요령(chain)이면 반드시 풀림.
    //   seed 17 은 예전 동선 규칙과 지금 규칙(사분면 + 꺾임 3칸) 양쪽에서 기준 통과 (지금: random 75% / greedy 100% / chain 0%, 예전: 75% / 63% / 0%)
    12: { seed: 17, tier: 'hard', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18,
          gen: { skew: 4, skewMax: 2, busy: 3, big: 3, trap: 0.8, trapSpan: 2 },
          lesson: '2장 시험: 숫자 보기 + 짝 꺼내기 + 칸 2개 비우기 (칸 4개)',
          title: '⚠ 2장 시험', intro: '1장과 2장에서 배운 걸 모두 써요!', reward: { unchain: 1 },
          hint: '숫자 확인 → 사슬 짝 꺼내기 → 칸 2개 비우기. 하나라도 빠지면 막혀요.',
          qa: { engine: { randomFail: [0.5, 1], greedyFail: [0.1, 1], chainFail: [0, 0] } } },
    // ===== 3장: 열쇠 🔑 (13~20) — "열쇠를 먹으면 일터가 넓어진다" =====
    //  잠긴 일터 칸(자물쇠)으로 좁게 시작하고, 그림 속 🔑 음식을 가져오면 한 칸씩 열림.
    //  어려움으로 조이는 장이 아니라 "좁다 → 열쇠 → 넓어진다"는 풀림의 재미를 주는 장 (GDD 5.B 원칙 6).
    //  흐름: 13 열쇠 소개 → 14 깊은 곳의 열쇠 → 15 쉬어 가기 🎁 → 16 열쇠 2개 → 17 사슬과 조합 → 18 쉬어 가기 🎁 → 19 두 칸으로 시작 → 20 시험
    //  slots = 자물쇠가 다 열렸을 때의 칸 수, gimmicks.lockSlots = 잠긴 칸 수 (시작 칸 = slots - lockSlots)
    //  gen.keyDeep: 🔑을 그림 안쪽 깊은 곳(가장 깊은 칸 × 비율 이상)에만 둠
    //  qa.engine 전략: key = full + "🔑까지 가는 길을 막고 있는 색"을 먼저 고름
    //  ※ 측정 결과 key 전략이 full 보다 나은 판은 찾지 못함 (열쇠는 어차피 먹히므로) — "열쇠를 노려야만 풀리는" 강제 판은 없음.
    //    그래서 시험(20)은 "아무거나 누르면 막히고, 1장에서 배운 대로 하면 풀린다"로 검증. 자세한 건 docs/GDD.md 5.F
    //  ※ ants·jitterSpan 을 행에 직접 적음 (tier 를 바꿔도 판이 달라지지 않게)
    13: { seed: 1, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18,
          gimmicks: { lockSlots: 1, keyAt: [0.3] },
          lesson: '열쇠 소개: 칸 3개로 시작, 그림 속 🔑을 가져오면 잠긴 일터가 열림 (얕은 곳의 열쇠)',
          hint: '그림 속 🔑 음식을 가져오면 잠긴 일터가 열려요. 열쇠와 같은 색 쇠똥구리를 보내요.',
          qa: { engine: { randomFail: [0, 0.5], greedyFail: [0, 0], fullFail: [0, 0], keyFail: [0, 0] } } },
    14: { seed: 1, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18,
          gimmicks: { lockSlots: 1, keyAt: [0.5] }, gen: { keyDeep: 0.6 },
          lesson: '깊은 곳의 열쇠: 🔑이 그림 안쪽에 있음 → 어느 색을 먹어야 열쇠까지 길이 나는지 읽기',
          title: '💡 깊은 곳의 열쇠', intro: '열쇠까지 가는 길을 어떤 색이 막고 있는지 봐요',
          hint: '열쇠가 안쪽에 있어요. 열쇠를 가리고 있는 바깥쪽 음식부터 먹어서 길을 내요.',
          qa: { engine: { randomFail: [0.1, 0.65], greedyFail: [0, 0.1], fullFail: [0, 0], keyFail: [0, 0] } } },
    15: { seed: 1, tier: 'easy', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 20,
          gimmicks: { lockSlots: 1, keyAt: [0.4], giftAt: [0.6] }, gen: { keyDeep: 0.5 },
          lesson: '쉬어 가기: 칸 4개로 넉넉하게 시작, 열쇠와 🎁 선물을 모두 챙기는 판',
          title: '🎁 열쇠와 선물', intro: '열쇠도 선물도 그림 속에 있어요',
          hint: '열쇠와 선물을 가리고 있는 바깥쪽 음식부터 먹어요.',
          qa: { engine: { randomFail: [0, 0.3], greedyFail: [0, 0], fullFail: [0, 0], keyFail: [0, 0] } } },
    16: { seed: 3, tier: 'normal', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 19,
          gimmicks: { lockSlots: 2, keyAt: [0.3, 0.6] }, gen: { keyDeep: 0.6, busy: 3, big: 3, trap: 0.8, trapSpan: 2 },
          lesson: '열쇠 2개: 칸 3개로 시작해 5개까지. 가까운 열쇠부터 열고, 숫자 함정(1장)은 칸이 넓어진 뒤에',
          title: '💡 열쇠가 2개!', intro: '가까운 열쇠부터 열면 칸이 늘어나요',
          hint: '칸이 좁을 땐 숫자가 큰 쇠똥구리를 넣지 말고, 열쇠를 먼저 열어 칸을 늘려요.',
          qa: { engine: { randomFail: [0.3, 0.9], greedyFail: [0, 0.15], fullFail: [0, 0], keyFail: [0, 0] } } },
    17: { seed: 2, tier: 'normal', slots: 5, link: 0.35, jitter: 0.05, jitterSpan: 1, ants: 19,
          gimmicks: { lockSlots: 1, keyAt: [0.5] }, gen: { keyDeep: 0.6 },
          lesson: '사슬과 조합: 사슬은 칸 2개가 필요 → 열쇠로 칸을 늘리면 사슬이 편해짐 (안내 없이)',
          hint: '사슬은 빈 칸이 2개 필요해요. 열쇠를 먼저 열면 사슬 넣기가 쉬워져요.',
          qa: { engine: { randomFail: [0.1, 0.65], greedyFail: [0, 0.1], fullFail: [0, 0], keyFail: [0, 0], chainFail: [0, 0] } } },
    18: { seed: 2, tier: 'easy', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 19,
          gimmicks: { lockSlots: 1, keyAt: [0.4], giftAt: [0.6] }, gen: { keyDeep: 0.5 },
          lesson: '쉬어 가기: 시험 전 숨 고르기 + 🎁 선물',
          hint: '열쇠와 선물을 가리고 있는 바깥쪽 음식부터 먹어요.',
          qa: { engine: { randomFail: [0, 0.35], greedyFail: [0, 0], fullFail: [0, 0], keyFail: [0, 0] } } },
    //  19번 seed 1 → 3 (2026-11-13): 12번과 같은 이유 (동선 수정 뒤 seed 1 은 full·key 도 63% 막힘)
    //  19번 seed 3 → 15 (2026-11-19): 일터 자체가 굴이 되어 일꾼 출발점이 62px 아래로 내려감 → 이동 타이밍이 바뀌어 seed 3 은 full·key 38% 막힘.
    //   seed 15: 24판씩 재확인 random 63% / greedy 0% / full 0% / key 0% (예전 기록과 같은 성격)
    19: { seed: 15, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 20,
          gimmicks: { lockSlots: 2, keyAt: [0.25, 0.5] }, gen: { keyDeep: 0.6, busy: 3, big: 3, trap: 0.8, trapSpan: 2 },
          lesson: '두 칸으로 시작: 칸 2개뿐이라 한 마리만 막혀도 위험 → 열쇠부터 (시험 연습)',
          title: '💡 칸이 2개뿐!', intro: '열쇠 두 개를 열어 칸을 넓혀요',
          hint: '칸이 2개뿐일 땐 바로 일을 끝낼 쇠똥구리만 넣고, 열쇠를 열어 칸부터 늘려요.',
          qa: { engine: { randomFail: [0.3, 0.9], greedyFail: [0, 0.5], fullFail: [0, 0], keyFail: [0, 0] } } },
    20: { seed: 9, tier: 'hard', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 24,
          gimmicks: { lockSlots: 3, keyAt: [0.2, 0.4, 0.6] }, gen: { keyDeep: 0.6, busy: 3, big: 3, trap: 0.8, trapSpan: 3 },
          lesson: '3장 시험: 칸 2개로 시작해 열쇠 3개로 5칸까지 — 숫자 보기(1장) + 열쇠로 칸 늘리기',
          title: '⚠ 3장 시험', intro: '열쇠 3개! 칸을 하나씩 넓혀 가요', reward: { key: 1 },
          hint: '칸이 좁을 땐 숫자가 큰 쇠똥구리를 넣지 말아요. 열쇠를 하나씩 열면 점점 쉬워져요.',
          qa: { engine: { randomFail: [0.7, 1], greedyFail: [0.2, 0.75], fullFail: [0, 0], keyFail: [0, 0] } } },
    // ===== 4장: 얼음 🧊 (21~28) — "길목 얼음, 어느 색으로 녹일까" =====
    //  2026-11-18: 그림을 겨울·얼음 그림 8개로 새로 그림 (index.html REPLACE_ARTS 20~27) → seed 를 새 그림 기준으로 잼
    //  얼음을 무작위로 흩뿌리지 않고 **길목**(그 칸이 막히면 안쪽까지 먹어야 할 음식이 크게 늘어나는 칸)에만 둠 = gen.iceGate (개수)
    //   → 얼음 바로 옆 음식을 먹어야 녹으므로 "어느 색을 먼저 넣어 길목을 녹일지"가 고민거리
    //  흐름: 21 얼음 소개 → 22 길목 얼음 → 23 쉬어 가기 🎁 → 24 길목 여러 개 + 숫자 함정 → 25 얼음 뒤의 열쇠(3장과 조합)
    //        → 26 쉬어 가기 🎁 + 사슬 → 27 칸 3개로 연습 → 28 시험 (보상 💣)
    //  qa.engine 전략: ice = full + "얼음 바로 옆의 지금 닿는 음식 색"을 먼저 (+ 열쇠가 있으면 key 요령)
    //  ※ ants·jitterSpan 을 행에 직접 적음 (tier 를 바꿔도 판이 달라지지 않게)
    21: { seed: 1, tier: 'normal', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18, gen: { iceGate: 2 },
          lesson: '얼음 소개: 길목 얼음 2개. 옆 음식을 먹으면 깨진다는 것만 보여 주는 막히지 않는 판',
          hint: '얼음 바로 옆 음식을 먹으면 얼음이 깨져요. 얼음 옆 색 쇠똥구리를 보내요.',
          qa: { engine: { randomFail: [0, 0.3], greedyFail: [0, 0], fullFail: [0, 0], iceFail: [0, 0] } } },
    22: { seed: 3, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18, gen: { iceGate: 3 },
          lesson: '길목 얼음: 얼음이 안쪽 길을 막음 → 얼음 옆 색을 먼저 넣어 길을 엶',
          title: '💡 길목 얼음', intro: '얼음이 안쪽으로 가는 길을 막고 있어요',
          hint: '얼음이 녹아야 안쪽 음식이 열려요. 얼음 바로 옆 음식 색 쇠똥구리를 먼저 넣어요.',
          qa: { engine: { randomFail: [0.1, 0.65], greedyFail: [0, 0.25], fullFail: [0, 0], iceFail: [0, 0] } } },
    //  23번 seed 1 → 18 (2026-11-19): 19번과 같은 이유 (seed 1 은 random 38% 로 상한 35% 를 넘음). seed 18: 24판씩 random 25% / 나머지 0%
    23: { seed: 18, tier: 'easy', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 19, gen: { iceGate: 2 },
          gimmicks: { giftAt: [0.5] },
          lesson: '쉬어 가기: 칸 5개로 넉넉하게, 얼음을 녹이며 🎁 선물까지',
          title: '🎁 얼음 속 선물', intro: '얼음을 녹이고 선물까지 가 봐요',
          hint: '얼음 옆 음식을 먼저 먹으면 길이 열려요.',
          qa: { engine: { randomFail: [0, 0.35], greedyFail: [0, 0.1], fullFail: [0, 0], iceFail: [0, 0] } } },
    24: { seed: 2, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 19,
          gen: { iceGate: 4, busy: 3, big: 3, trap: 0.8, trapSpan: 2 },
          lesson: '길목 여러 개 + 숫자 함정(1장): 숫자가 큰 쇠똥구리는 얼음이 녹아 길이 열린 뒤에',
          title: '💡 얼음이 여러 개!', intro: '어느 얼음부터 녹일지 골라요',
          hint: '숫자가 큰 쇠똥구리는 얼음이 녹은 뒤에 넣어요. 얼음 옆 색부터!',
          qa: { engine: { randomFail: [0.1, 0.9], greedyFail: [0, 0.5], fullFail: [0, 0], iceFail: [0, 0] } } },
    25: { seed: 1, tier: 'normal', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 19,
          gimmicks: { lockSlots: 1, keyAt: [0.4] }, gen: { iceGate: 3, keyDeep: 0.5 },
          lesson: '얼음 뒤의 열쇠(3장과 조합): 🔑이 길목 얼음 너머에 → 얼음을 녹여 열쇠까지 길을 냄',
          title: '💡 얼음 뒤의 열쇠', intro: '열쇠로 가는 길을 얼음이 막고 있어요',
          hint: '열쇠 쪽 얼음 옆 음식을 먼저 먹어요. 얼음이 깨지면 열쇠까지 길이 나요.',
          qa: { engine: { randomFail: [0, 0.75], greedyFail: [0, 0.25], fullFail: [0, 0], iceFail: [0, 0] } } },
    26: { seed: 3, tier: 'easy', slots: 5, link: 0.3, jitter: 0.05, jitterSpan: 1, ants: 19, gen: { iceGate: 2 },
          gimmicks: { giftAt: [0.5] },
          lesson: '쉬어 가기: 사슬(2장)과 얼음이 함께 있지만 칸 5개로 여유 있게 + 🎁',
          hint: '사슬은 빈 칸이 2개 필요해요. 얼음 옆 색부터 넣으면 길이 넓어져요.',
          qa: { engine: { randomFail: [0, 0.35], greedyFail: [0, 0.1], fullFail: [0, 0], iceFail: [0, 0] } } },
    27: { seed: 1, tier: 'normal', slots: 3, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18,
          gen: { iceGate: 3, busy: 2, big: 3, trap: 0.6, trapSpan: 2 },
          lesson: '칸 3개로 연습(시험 전): 칸이 좁아 얼음을 늦게 녹이면 막힘',
          title: '💡 칸이 3개!', intro: '좁을수록 얼음부터 녹여요',
          hint: '칸이 3개뿐이에요. 얼음 옆 색과 바로 일을 끝낼 쇠똥구리만 넣어요.',
          qa: { engine: { randomFail: [0.2, 1], greedyFail: [0, 0.75], fullFail: [0, 0], iceFail: [0, 0] } } },
    28: { seed: 3, tier: 'hard', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 22,
          gen: { iceGate: 5, busy: 3, big: 3, trap: 0.8, trapSpan: 3 },
          lesson: '4장 시험: 길목 얼음 5개 + 숫자 보기(1장), 칸 4개',
          title: '⚠ 4장 시험', intro: '얼음을 녹일 순서를 생각해요!', reward: { bomb: 1 },
          hint: '얼음 옆 색을 먼저, 숫자가 큰 쇠똥구리는 길이 열린 뒤에. 💣 폭탄은 얼음째 날려요.',
          qa: { engine: { randomFail: [0.4, 1], greedyFail: [0.1, 1], fullFail: [0, 0], iceFail: [0, 0] } } },
    // ===== 5장: 잠긴 줄 ⛓ (29~36) — "열린 두 줄로 열쇠까지" =====
    //  2026-11-19: 그림을 보물찾기·바다 그림 8개로 새로 그림 (index.html REPLACE_ARTS 28~35) → seed 를 새 그림 기준으로 잼
    //  오른쪽 대기열 줄이 ⛓ 잠긴 채 시작 → 고를 수 있는 줄이 2개뿐. 그림 속 🔑을 먹으면 풀림 (잠긴 칸이 있으면 칸 먼저, 줄은 그다음 열쇠)
    //   생성기는 잠긴 동안 나올 쇠똥구리를 열린 두 줄에만 넣으므로, 잠긴 줄에는 열쇠를 먹은 뒤의 쇠똥구리만 있음
    //  흐름: 29 소개 → 30 깊은 열쇠(두 줄로 길 내기) → 31 쉬어 가기 🎁 → 32 얼음 뒤의 열쇠(4장과 조합)
    //        → 33 잠긴 칸 + 잠긴 줄(열쇠 2개) → 34 쉬어 가기 🎁 + 사슬 → 35 칸 3개로 연습 → 36 시험 (보상 ✂)
    //  qa.engine 전략: key = full + 🔑까지 길을 내는 색 먼저 (잠긴 줄은 원래 못 고름) / ice: 얼음이 있는 판
    //  ※ tier·ants·jitterSpan 을 행에 직접 적음 (30·35 가 pattern 의 보스·어려움으로 바뀌지 않게)
    29: { seed: 8, tier: 'normal', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18,
          gimmicks: { lockCols: 1, keyAt: [0.15] },
          lesson: '잠긴 줄 소개: 오른쪽 줄이 잠겨 두 줄로만 시작, 얕은 🔑을 먹으면 풀림. 막히지 않는 판',
          hint: '그림 속 🔑을 먹으면 잠긴 줄이 풀려요. 열린 두 줄로 열쇠 쪽 색을 보내요.',
          qa: { engine: { randomFail: [0, 0.35], greedyFail: [0, 0], fullFail: [0, 0], keyFail: [0, 0] } } },
    30: { seed: 1, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18,
          gimmicks: { lockCols: 1, keyAt: [0.3] }, gen: { keyDeep: 0.6 },
          lesson: '깊은 열쇠: 🔑이 안쪽에 — 열린 두 줄에서 열쇠까지 길을 내는 색부터',
          title: '💡 두 줄로 열쇠까지', intro: '열린 두 줄로 열쇠까지 길을 내요',
          hint: '열쇠까지 가는 길을 막은 색을 먼저 보내요. 줄이 풀리면 고를 쇠똥구리가 늘어나요.',
          qa: { engine: { randomFail: [0, 0.75], greedyFail: [0, 0.25], fullFail: [0, 0], keyFail: [0, 0] } } },
    31: { seed: 1, tier: 'easy', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 19,
          gimmicks: { lockCols: 1, keyAt: [0.2], giftAt: [0.5] },
          lesson: '쉬어 가기: 칸 5개로 넉넉하게, 잠긴 줄을 풀고 🎁 선물까지',
          title: '🎁 앵무새의 선물', intro: '열쇠와 선물을 모두 챙겨요',
          hint: '열쇠 쪽 색을 먼저 보내면 줄이 빨리 풀려요.',
          qa: { engine: { randomFail: [0, 0.35], greedyFail: [0, 0.1], fullFail: [0, 0], keyFail: [0, 0] } } },
    32: { seed: 5, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 19,
          gimmicks: { lockCols: 1, keyAt: [0.3] }, gen: { iceGate: 3, iceGateMin: 12, keyDeep: 0.5 },   // 가는 그림(등대)이라 길목 점수 하한 30 → 12
          lesson: '얼음 뒤의 열쇠(4장과 조합): 🔑까지 길목 얼음 — 두 줄로 얼음을 녹여 열쇠까지',
          title: '💡 얼음 너머 열쇠', intro: '얼음을 녹여야 열쇠에 닿아요',
          hint: '열쇠 쪽 얼음 옆 색을 먼저 보내요. 얼음이 깨지면 열쇠까지 길이 나요.',
          qa: { engine: { randomFail: [0, 0.75], greedyFail: [0, 0.25], fullFail: [0, 0], iceFail: [0, 0] } } },
    33: { seed: 8, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 20,
          gimmicks: { lockSlots: 1, lockCols: 1, keyAt: [0.2, 0.45] }, gen: { keyDeep: 0.5 },
          lesson: '잠긴 칸 + 잠긴 줄(3장과 조합): 칸 3개·줄 2개로 시작, 첫 🔑은 칸, 둘째 🔑은 줄을 엶',
          title: '💡 열쇠가 2개!', intro: '첫 열쇠는 칸, 둘째 열쇠는 줄을 열어요',
          hint: '칸도 줄도 좁을 땐 열쇠 쪽 색과 바로 일을 끝낼 쇠똥구리만 넣어요.',
          qa: { engine: { randomFail: [0, 0.9], greedyFail: [0, 0.5], fullFail: [0, 0], keyFail: [0, 0] } } },
    34: { seed: 1, tier: 'easy', slots: 5, link: 0.3, jitter: 0.05, jitterSpan: 1, ants: 19,
          gimmicks: { lockCols: 1, keyAt: [0.25], giftAt: [0.6] },
          lesson: '쉬어 가기: 사슬(2장)과 잠긴 줄이 함께 있지만 칸 5개로 여유 있게 + 🎁',
          hint: '사슬은 빈 칸이 2개 필요해요. 열쇠를 먹으면 셋째 줄이 풀려요.',
          qa: { engine: { randomFail: [0, 0.35], greedyFail: [0, 0.1], fullFail: [0, 0], keyFail: [0, 0] } } },
    35: { seed: 4, tier: 'normal', slots: 3, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18,
          gimmicks: { lockCols: 1, keyAt: [0.3] }, gen: { keyDeep: 0.5, busy: 2, big: 3, trap: 0.6, trapSpan: 2 },
          lesson: '칸 3개로 연습(시험 전): 칸도 줄도 좁아 숫자가 큰 쇠똥구리를 넣으면 막힘',
          title: '💡 칸 3개, 줄 2개!', intro: '좁을수록 열쇠부터',
          hint: '칸이 3개뿐이에요. 숫자가 큰 쇠똥구리는 줄이 풀리고 길이 열린 뒤에 넣어요.',
          qa: { engine: { randomFail: [0.2, 1], greedyFail: [0, 0.75], fullFail: [0, 0], keyFail: [0, 0] } } },
    36: { seed: 37, tier: 'hard', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 22,
          gimmicks: { lockSlots: 1, lockCols: 1, keyAt: [0.2, 0.45] }, gen: { iceGate: 2, iceGateMin: 15, keyDeep: 0.5, busy: 3, big: 3, trap: 0.8, trapSpan: 3 },
          lesson: '5장 시험: 잠긴 칸 + 잠긴 줄 + 길목 얼음 + 숫자 보기(1장)',
          title: '⚠ 5장 시험', intro: '열쇠 2개로 칸과 줄을 열어요!', reward: { unchain: 1 },
          hint: '열쇠 쪽 색(얼음 옆 색)을 먼저, 숫자가 큰 쇠똥구리는 칸과 줄이 열린 뒤에.',
          qa: { engine: { randomFail: [0.4, 1], greedyFail: [0.1, 1], fullFail: [0, 0], iceFail: [0, 0] } } },
    // ===== 6장: 선물 🎁 (37~42) — "깊은 곳 선물은 노려야 일찍 받는다" =====
    //  2026-11-28: 그림을 생일·파티 그림 6개로 새로 그림 (index.html REPLACE_ARTS 36~41)
    //  gen.giftDeep 으로 🎁을 **깊은 곳**(그냥 먹으면 절반이 지난 뒤에야 닿는 곳)에 숨김. 선물은 막히게 하는 기믹이 아니라 보상:
    //   일찍 가져오면 그 판에서 바로 부스터를 쓸 수 있음. "선물까지 길을 내는 색"을 먼저 보내야 일찍 받음
    //  처음 계획("선물만 쫓으면 칸이 묶여 막힘")은 엔진에서 안 됨 — 칸 3개에서도 giftRush(빈 칸 1개여도 선물 쪽) 실패 0% (seed 8개×여러 판)
    //   → 3~5장처럼 "요령을 알면 이득"으로 바꿔 **언제 받았는지**를 잼
    //  흐름: 37 소개(얕은 선물) → 38 깊은 선물 → 39 선물 2개 → 40 열쇠와 선물(3장과 조합) → 41 칸 3개로 연습 → 42 시험 (보상 🔓)
    //  qa.engine 전략: gift = full + 🎁까지 길을 내는 색 먼저 (모자란 쇠똥구리는 빈 칸 2개 이상일 때만)
    //    xxxLate = xxx 로 플레이하고 첫 🎁을 음식 절반이 먹힌 뒤에 받으면 실패로 셈 → fullLate 는 높고(늦음) giftLate 는 낮게(일찍)
    //  ※ tier·ants·jitterSpan 을 행에 직접 적음 (40 이 pattern 의 보스로 바뀌지 않게)
    37: { seed: 2, tier: 'easy', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18,
          gimmicks: { giftAt: [0.3] },
          lesson: '선물 소개: 얕은 곳의 🎁 — 가져오면 부스터를 받음. 막히지 않는 판',
          title: '🎁 생일 선물', intro: '선물을 가져오면 부스터를 받아요',
          hint: '🎁 쪽으로 길을 내는 색을 먼저 보내 보세요.',
          qa: { engine: { randomFail: [0, 0.35], greedyFail: [0, 0], fullFail: [0, 0], giftFail: [0, 0] } } },
    38: { seed: 8, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 19,
          gimmicks: { giftAt: [0.5] }, gen: { giftDeep: 0.35 },
          lesson: '깊은 선물: 🎁이 안쪽에 — 그냥 먹으면 끝나 갈 때 받고, 선물 쪽 색부터 보내면 일찍 받음',
          title: '💡 깊은 곳의 선물', intro: '선물까지 길을 내는 색을 먼저!',
          hint: '선물을 일찍 받으면 이번 판에서 바로 쓸 수 있어요. 선물 쪽 색부터 보내요.',
          qa: { engine: { randomFail: [0, 0.75], greedyFail: [0, 0.25], fullFail: [0, 0], giftFail: [0, 0], fullLateFail: [0.5, 1], giftLateFail: [0, 0.25] } } },
    39: { seed: 1, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 19,
          gimmicks: { giftAt: [0.6, 0.75] }, gen: { giftDeep: 0.5 },
          lesson: '선물 2개: 둘 다 깊은 곳 — 가까운 선물부터 길을 냄',
          title: '💡 선물이 2개!', intro: '가까운 선물부터 하나씩',
          hint: '가까운 선물 쪽 색부터 보내요. 하나를 받으면 다음 선물 쪽으로.',
          qa: { engine: { randomFail: [0, 0.75], greedyFail: [0, 0.25], fullFail: [0, 0], giftFail: [0, 0], fullLateFail: [0.5, 1], giftLateFail: [0, 0.25] } } },
    40: { seed: 2, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 20,
          gimmicks: { lockSlots: 1, keyAt: [0.25], giftAt: [0.3] }, gen: { keyDeep: 0.5, giftDeep: 0.6 },
          lesson: '열쇠와 선물(3장과 조합): 칸 3개로 시작, 깊은 🔑과 깊은 🎁 — 어느 쪽 길부터 낼지',
          title: '💡 열쇠와 선물', intro: '열쇠도 선물도 깊은 곳에',
          hint: '열쇠로 칸을 늘리고, 선물 쪽 색도 잊지 말아요.',
          qa: { engine: { randomFail: [0, 0.5], greedyFail: [0, 0.5], fullFail: [0, 0], keyFail: [0, 0], giftFail: [0, 0], fullLateFail: [0.5, 1], giftLateFail: [0, 0.25] } } },
    41: { seed: 1, tier: 'normal', slots: 3, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18,
          gimmicks: { giftAt: [0.6] }, gen: { giftDeep: 0.5 },
          lesson: '칸 3개로 연습(시험 전): 좁은 칸으로 깊은 선물까지 + 숫자 보기(1장)',
          title: '💡 칸 3개!', intro: '좁아도 선물 쪽 색부터',
          hint: '칸이 3개뿐이에요. 숫자가 다 채워지는 쇠똥구리로 선물 쪽 길을 내요.',
          qa: { engine: { randomFail: [0.2, 1], greedyFail: [0, 0.75], fullFail: [0, 0], giftFail: [0, 0], fullLateFail: [0.5, 1], giftLateFail: [0, 0.25] } } },
    //  42: 처음엔 seed 20 · trap 0.7 (random 96 / greedy 100 / gift 100%) — 너무 가팔라 기능 QA 자동 플레이 봇이 부스터 6번으로도 못 깸
    //      → trap 0.5 · trapSpan 2, seed 2 (5장 시험 36번과 비슷한 경사)
    42: { seed: 2, tier: 'hard', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 22,
          gimmicks: { lockCols: 1, keyAt: [0.25], giftAt: [0.6, 0.75] }, gen: { iceGate: 2, iceGateMin: 15, keyDeep: 0.5, giftDeep: 0.5, busy: 3, big: 3, trap: 0.5, trapSpan: 2 },
          lesson: '6장 시험: 잠긴 줄 + 길목 얼음 + 깊은 선물 2개 + 숫자 보기(1장)',
          title: '⚠ 6장 시험', intro: '열쇠도 선물도 깊은 곳에!', reward: { key: 1 },
          hint: '얼음 옆·열쇠 쪽 색을 먼저, 숫자가 큰 쇠똥구리는 길이 열린 뒤에.',
          qa: { engine: { randomFail: [0.3, 1], greedyFail: [0.1, 1], fullFail: [0, 0], iceFail: [0, 0], giftFail: [0, 0] } } },
    // ===== 7장: 종합 (43~52) — 세계 여행 =====
    //  새 기믹 없이 앞 장 기믹 2~3개를 섞음. 판마다 "이번엔 어떤 요령이 핵심인가"를 시작 배너에서 알려 줌
    //  흐름: 43 사슬+열쇠 → 44 얼음+열쇠 → 45 잠긴 줄+선물 → 46 사슬+얼음 → 47 열쇠 2개+잠긴 줄 → 48 얼음+깊은 선물(쉬어 가기)
    //        → 49 칸 3개로 연습 → 50 ⚠ 마지막 시험(전부, 보상 💣) → 51·52 엔딩 보너스(그림 감상, 쉬움)
    //  qa.engine 전략: all = 앞 장 요령 전부 (칸 2개 비워 사슬 → 얼음 옆 → 열쇠 길 → 선물 길 → 짝 꺼내기 + 숫자 보기)
    //  ※ tier·ants·jitterSpan 을 행에 직접 적음 (45·50 이 pattern 의 어려움·보스로 바뀌지 않게)
    43: { seed: 9, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 20,
          gimmicks: { lockSlots: 1, keyAt: [0.3] }, gen: { skew: 3, skewMax: 2, keyDeep: 0.5 },
          lesson: '사슬 + 열쇠(2·3장): 칸 3개로 시작 — 사슬이 맨 위면 칸 2개를 비워 둬야 함 (숫자만 보면 막힘)',
          title: '🎈 사슬과 열쇠', intro: '칸이 좁아요. 열쇠부터 열어 볼까요?',
          hint: '사슬이 맨 위에 오면 칸 2개가 빌 때까지 기다려요. 열쇠 쪽 색을 먼저 보내면 칸이 늘어요.',
          qa: { engine: { randomFail: [0.2, 1], greedyFail: [0.1, 1], fullFail: [0.5, 1], allFail: [0, 0] } } },
    44: { seed: 2, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 20,
          gimmicks: { lockSlots: 1, keyAt: [0.4] }, gen: { iceGate: 2, iceGateMin: 12, keyDeep: 0.5 },
          lesson: '얼음 + 열쇠(3·4장): 열쇠 가는 길목을 얼음이 막음 — 얼음 옆 색부터',
          title: '🚂 얼음 너머 열쇠', intro: '열쇠 가는 길을 얼음이 막고 있어요',
          hint: '얼음 옆 음식을 먼저 먹어 얼음을 녹이고, 열쇠까지 길을 내요.',
          qa: { engine: { randomFail: [0.1, 0.75], greedyFail: [0.1, 0.75], fullFail: [0, 0], allFail: [0, 0] } } },
    45: { seed: 7, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 20,
          gimmicks: { lockCols: 1, keyAt: [0.3], giftAt: [0.5] }, gen: { keyDeep: 0.4, giftDeep: 0.5 },
          lesson: '잠긴 줄 + 선물(5·6장): 두 줄로 시작, 열쇠로 줄을 열고 깊은 🎁까지',
          title: '🐫 잠긴 줄과 선물', intro: '두 줄뿐이에요. 열쇠 다음엔 선물!',
          hint: '열쇠 쪽 색으로 오른쪽 줄을 열고, 선물 쪽 색을 먼저 보내요.',
          qa: { engine: { randomFail: [0, 0.5], greedyFail: [0, 0.25], fullFail: [0, 0], allFail: [0, 0], fullLateFail: [0.5, 1], allLateFail: [0, 0.25] } } },
    46: { seed: 9, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 20,
          gen: { skew: 3, skewMax: 2, iceGate: 2, iceGateMin: 12 },
          lesson: '사슬 + 얼음(2·4장): 얼음 옆 색 먼저 + 사슬은 칸 2개 비워 두기',
          title: '🌷 사슬과 얼음', intro: '얼음 옆 색부터, 사슬은 칸 2개!',
          hint: '사슬이 올라오면 칸 2개를 비워 둬요. 얼음 옆 음식을 먼저 먹으면 길이 넓어져요.',
          qa: { engine: { randomFail: [0.4, 1], greedyFail: [0.1, 0.75], fullFail: [0, 0], allFail: [0, 0] } } },
    47: { seed: 1, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 21,
          gimmicks: { lockSlots: 1, lockCols: 1, keyAt: [0.25, 0.5] }, gen: { keyDeep: 0.5, busy: 3, big: 3, trap: 0.5, trapSpan: 2 },
          lesson: '열쇠 2개 + 잠긴 줄(3·5장) + 숫자 보기: 칸 3개·두 줄로 시작 — 첫 열쇠는 칸, 둘째 열쇠는 줄',
          title: '🗼 열쇠가 2개', intro: '첫 열쇠는 칸을, 둘째는 줄을 열어요',
          hint: '가까운 열쇠부터 길을 내요. 하나 열면 다음 열쇠 쪽으로.',
          qa: { engine: { randomFail: [0.3, 1], greedyFail: [0, 0.6], fullFail: [0, 0], allFail: [0, 0] } } },
    48: { seed: 11, tier: 'easy', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 20,
          gimmicks: { giftAt: [0.5] }, gen: { iceGate: 2, iceGateMin: 12, giftDeep: 0.5 },
          lesson: '쉬어 가기: 얼음 + 깊은 선물(4·6장), 칸 5개로 넉넉하게',
          title: '🏔 얼음 속 선물', intro: '얼음을 녹이고 선물을 찾아요',
          hint: '얼음 옆 색부터 먹으면 선물까지 길이 빨리 열려요.',
          qa: { engine: { randomFail: [0, 0.5], greedyFail: [0, 0.25], fullFail: [0, 0], allFail: [0, 0], fullLateFail: [0.5, 1], allLateFail: [0, 0.25] } } },
    49: { seed: 9, tier: 'normal', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 20,
          gimmicks: { lockSlots: 1, keyAt: [0.35] }, gen: { skew: 3, skewMax: 2, keyDeep: 0.5, busy: 3, big: 3, trap: 0.5, trapSpan: 2 },
          lesson: '칸 3개로 연습(시험 전): 사슬 + 깊은 열쇠 + 숫자 보기(1장)',
          title: '💡 칸 3개!', intro: '숫자를 보고, 열쇠부터',
          hint: '숫자가 다 채워지는 쇠똥구리로 열쇠 길을 내요. 사슬은 칸이 늘어난 뒤에.',
          qa: { engine: { randomFail: [0.1, 0.75], greedyFail: [0.1, 0.75], fullFail: [0, 0], allFail: [0, 0] } } },
    //  50: seed 1 (random 67 / greedy 17%)은 기능 QA 자동 플레이 봇이 부스터 6번으로도 못 깸 → seed 19 (봇은 부스터 없이 깸)
    50: { seed: 19, tier: 'hard', slots: 4, link: 0, jitter: 0.05, jitterSpan: 1, ants: 24,
          gimmicks: { lockSlots: 1, lockCols: 1, keyAt: [0.2, 0.45], giftAt: [0.6] },
          gen: { skew: 3, skewMax: 2, iceGate: 2, iceGateMin: 12, keyDeep: 0.4, giftDeep: 0.5, busy: 3, big: 3, trap: 0.7, trapSpan: 2 },
          lesson: '마지막 시험: 칸 3개·두 줄로 시작, 사슬 + 열쇠 2개(칸·줄) + 길목 얼음 + 깊은 선물 + 숫자 보기',
          title: '⚠ 마지막 시험', intro: '지금까지 배운 걸 모두 써요!', reward: { bomb: 1 },
          hint: '얼음 옆·열쇠 쪽 색 먼저, 사슬은 칸 2개, 숫자가 큰 쇠똥구리는 길이 열린 뒤에.',
          qa: { engine: { randomFail: [0.3, 1], greedyFail: [0.1, 1], fullFail: [0, 0], allFail: [0, 0] } } },
    51: { seed: 3, tier: 'easy', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18,
          gimmicks: { giftAt: [0.3, 0.6] },
          lesson: '엔딩 보너스: 선물 2개, 막히지 않는 판',
          title: '🐧 거의 다 왔어요', intro: '선물을 받으며 쉬어 가요',
          hint: '선물 쪽 색을 먼저 보내 보세요.',
          qa: { engine: { randomFail: [0, 0.3], greedyFail: [0, 0], allFail: [0, 0], fullLateFail: [0.5, 1], allLateFail: [0, 0.25] } } },
    52: { seed: 2, tier: 'easy', slots: 5, link: 0, jitter: 0.05, jitterSpan: 1, ants: 18,
          lesson: '엔딩: 집으로 — 그림 감상, 막히지 않는 판',
          title: '🏡 집으로', intro: '긴 여행을 마치고 집으로 돌아와요',
          hint: '닿는 색부터 차근차근 먹어요.',
          qa: { engine: { randomFail: [0, 0.3], greedyFail: [0, 0.1], allFail: [0, 0] } } },
  },


  // ---- 5. 부스터 (보관형 아이템: 모아 뒀다가 막힐 때 꺼내 씀) --------------------
  boosters: {
    undo:    { icon: '↩', name: '돌려보내기', color: '#9fe08a', rescue: true,
               desc: ['일터의 쇠똥구리 하나를 대기열 맨 아래로 돌려보내요.', '못 움직이는 쇠똥구리부터 골라요.'] },
    key:     { icon: '🔓', name: '일터 열쇠', color: '#ffd84a', rescue: true,
               desc: ['잠긴 일터 칸을 이번 판 동안 열어 줘요.', '(어려운 스테이지에서만 쓸 수 있어요)'] },
    unchain: { icon: '✂', name: '사슬 끊기', color: '#bfe6ff', rescue: false,
               desc: ['대기열의 사슬이 전부 풀려요.', '묶여 있던 쇠똥구리도 하나씩 고를 수 있어요.'] },
    bomb:    { icon: '💣', name: '폭탄',     color: '#ffb070', rescue: false,
               desc: ['그림을 눌러 그 자리 주변 3×3 음식을 펑!', '막힌 길을 뚫을 때 좋아요.'] },
  },
  boosterOrder: ['undo', 'key', 'unchain', 'bomb'],
  startInventory: { undo: 1 },   // 처음 시작할 때 주는 부스터
  maxPerBooster: 9,

  // ---- 6. 클리어 보상 규칙 -----------------------------------------------------
  //  "보스 바로 앞 스테이지"를 처음 깨면 1개, 10스테이지마다(보스 클리어) 1개.  → 10스테이지에 약 2개
  //  (2026-11-28) 1~52 는 장 시험 stages[n].reward 로 정해서 지금은 보스 스테이지가 없음 → 아래 두 규칙은 쓰이지 않음 (스테이지를 늘릴 때를 위해 남김)
  rewards: {
    beforeBoss: { undo: 1 },                               // 보스 직전 스테이지 클리어 선물
    bossCycle: [{ key: 1 }, { bomb: 1 }, { unchain: 1 }],   // 보스를 깰 때마다 차례대로
  },

  // ---- 7. 숨은 아이템 (음식 속에 숨어 즉시 발동) — 경쟁 모드 전용 재미 요소 --------
  hiddenItems: {
    solo:   { count: 0 },
    coop:   { count: 0 },
    versus: { count: 4, perStage: 1 / 10, max: 8, types: ['speed', 'unchain', 'bomb', 'slow', 'slow'] },
  },
};
