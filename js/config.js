// 설문·피규어 공통 설정. 실제 실험 전에 바꿔야 하는 값은 [교체] 표시.

export const TOTAL = 40; // 모집 목표 인원. 피규어는 인원 제한 없이 주고, 이 안에 든 번호만 '초판'으로 표시

// Supabase 프로젝트 주소와 공개(publishable) 키. 비워 두면 '테스트 모드'로 이 브라우저에만 저장한다.
// 공개 키는 코드에 넣어도 되는 키다. 데이터는 schema.sql의 함수로만 읽고 쓸 수 있게 막아 둔다.
export const SUPABASE = {
  url: 'https://qteksocuwghyvefpmunv.supabase.co',
  anonKey: 'sb_publishable_OJ6fcfrLg93imCAg5ls-zg_xuL6luRW',
};

// 팀 목록: gol.gg의 LCK 2026 참가 팀 기준. 색은 각 팀 공식 사이트에서 확인한 값 (2026.11.28)
export const TEAMS = {
  t1: {
    name: 'T1', sub: '티원',
    theme: { accent: '#e2012b', glow: 'rgba(226, 1, 43, .38)', ink: '#ffffff' },
    figure: { label: 'RED', main: '#e2012b', dark: '#0a0a0a', accent: '#d4af37', rim: '#ff2a4d', bg: ['#4a0610', '#050505'],
              swatches: ['#e2012b', '#8b0a1f', '#0a0a0a', '#ffffff', '#d4af37'] },
  },
  geng: {
    name: 'Gen.G', sub: '젠지',
    theme: { accent: '#d2b883', glow: 'rgba(210, 184, 131, .32)', ink: '#0a0a0a' },
    figure: { label: 'GOLD', main: '#d2b883', dark: '#0a0a0a', accent: '#d2b883', rim: '#f2dfb4', bg: ['#3a3020', '#050505'],
              swatches: ['#d2b883', '#a8905f', '#0a0a0a', '#ffffff', '#5c4f36'] },
  },
  hle: { name: 'Hanwha Life', sub: '한화생명e스포츠' },
  dk: { name: 'Dplus KIA', sub: '디플러스 기아' },
  kt: { name: 'KT Rolster', sub: 'kt 롤스터' },
  drx: { name: 'Kiwoom DRX', sub: '키움 DRX' },
  ns: { name: 'Nongshim RedForce', sub: '농심 레드포스' },
  bfx: { name: 'BNK FearX', sub: 'BNK 피어엑스' },
  dns: { name: 'DN SOOPers', sub: 'DN 수퍼스' },
  bro: { name: 'HANJIN BRION', sub: '한진 브리온' },
  none: { name: '없음', sub: '응원하는 팀이 없어요' },
};
export const FOCUS_TEAMS = ['t1', 'geng']; // 분석 대상

// [교체] 실험 영상. 지금은 가상 팀(CRIMSON vs ONYX) 데모 영상으로 대신한다.
// 장면 A = T1에 유리한 장면, 장면 B = 젠지에 유리한 장면. 해설은 neutral(일반)·t1·geng 관점 3종.
// 지루하지 않게 해설은 영상 시작 1~2초 안에 나오고 끝까지 이어지게 만든다 (클립 20~30초).
export const STIMULI = {
  A: { neutral: 'media/demo_neutral.mp4', t1: 'media/demo_t1.mp4', geng: 'media/demo_geng.mp4' },
  B: { neutral: 'media/demo_neutral.mp4', t1: 'media/demo_t1.mp4', geng: 'media/demo_geng.mp4' },
};
// [교체] 장면별 내용 확인 문항 (주의해서 봤는지 확인)
export const SCENE_CHECK = {
  A: { q: '영상에서 오브젝트를 가져간 팀은?', options: ['CRIMSON', 'ONYX', '잘 모르겠다'], answer: 'ONYX' },
  B: { q: '영상에서 오브젝트를 가져간 팀은?', options: ['CRIMSON', 'ONYX', '잘 모르겠다'], answer: 'ONYX' },
};

// 관점 표시 문구 (집단 B에게만 영상 위에 보임)
export const LABELS = { neutral: 'AI 해설 · 중립 관점', t1: 'AI 해설 · T1 팬 관점', geng: 'AI 해설 · 젠지 팬 관점' };

// 장면·해설 순서 4가지 (역균형화). mine = 응원 팀 관점 해설
export const ORDERS = {
  1: [['A', 'neutral'], ['B', 'mine']],
  2: [['A', 'mine'], ['B', 'neutral']],
  3: [['B', 'neutral'], ['A', 'mine']],
  4: [['B', 'mine'], ['A', 'neutral']],
};

// 팬 확인 문항
export const FAN_CHECK = {
  t1: { q: '2026 시즌 T1의 미드라이너는?', options: ['Faker', 'Chovy', 'Zeka', 'ShowMaker'], answer: 'Faker' },
  geng: { q: '2026 시즌 젠지의 미드라이너는?', options: ['Faker', 'Chovy', 'Zeka', 'ShowMaker'], answer: 'Chovy' },
  other: { q: '2026 시즌 T1의 미드라이너는?', options: ['Faker', 'Chovy', 'Zeka', 'ShowMaker'], answer: 'Faker' },
};
