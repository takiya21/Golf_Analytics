/** クラブ（全画面共通。保存値もこの表記） */
export const CLUBS = [
  '1W', '3W', '5W', '7W',
  '3U', '4U', '5U', '6U',
  '2I', '3I', '4I', '5I', '6I', '7I', '8I', '9I',
  'PW', 'AW', 'SW', 'LW',
  'PT',
];

const CLUB_NAMES = { '1W': '1W（ドライバー）', PT: 'PT（パター）' };

/** 選択肢に表示するクラブ名 */
export const clubLabel = (club) => CLUB_NAMES[club] || club;

/** フェアウェイキープの選択肢（「外れ」は方向が分からない場合） */
export const FW_OPTIONS = ['〇', '左', '右', 'ショート', '外れ'];

// label: 通常の表示名 / short: 一覧など狭い場所での表示名

/** 地点状況 */
export const POSITIONS = {
  tee:         { label: 'ティー', short: 'ティー' },
  fairway:     { label: 'フェアウェイ', short: 'FW' },
  rough:       { label: 'ラフ', short: 'ラフ' },
  bunker:      { label: 'バンカー', short: 'バンカー' },
  green:       { label: 'グリーン', short: 'グリーン' },
  ob_penalty:  { label: 'OB/ペナ', short: 'OB/ペナ' },
  bare_ground: { label: 'ベアグラウンド', short: 'ベア' },
  trees:       { label: '林', short: '林' },
  fringe:      { label: 'カラー', short: 'カラー' },
};

/** 傾斜 */
export const SLOPES = {
  flat:     { label: '平坦', short: '平坦' },
  uphill:   { label: '左足上がり', short: '左足上' },
  downhill: { label: '左足下がり', short: '左足下' },
  toe_up:   { label: 'つま先上がり', short: 'つま先上' },
  toe_down: { label: 'つま先下がり', short: 'つま先下' },
};

/** 芝の状態 */
export const GRASS = {
  with:     { label: '順目' },
  against:  { label: '逆目' },
  deep:     { label: '深い' },
  shallow:  { label: '浅い' },
  floating: { label: '浮いている' },
  buried:   { label: '沈んでいる' },
  wet:      { label: '濡れている' },
};

/** 風 */
export const WINDS = {
  none:    { label: '無風' },
  against: { label: 'アゲンスト' },
  follow:  { label: 'フォロー' },
  left:    { label: '左から' },
  right:   { label: '右から' },
};

/** 打った後の行き先 */
export const OUTCOMES = {
  straight: { label: 'まっすぐ' },
  left:     { label: '左へ' },
  right:    { label: '右へ' },
  short:    { label: 'ショート' },
  over:     { label: 'オーバー' },
  on:       { label: '乗った' },
};

/** ショット結果 */
export const SHOT_RESULTS = {
  good:   { label: 'ナイスショット', short: 'ナイス', color: '#1f6b3f' },
  cup_in: { label: 'カップイン', short: 'カップイン', color: '#ffd700' },
  fat:    { label: 'ダフり', short: 'ダフり', color: '#e74c3c' },
  thin:   { label: 'トップ', short: 'トップ', color: '#f39c12' },
  slice:  { label: 'スライス', short: 'スライス', side: '右', color: '#e67e22' },
  hook:   { label: 'フック', short: 'フック', side: '左', color: '#9b59b6' },
  shank:  { label: 'シャンク', short: 'シャンク', color: '#c0392b' },
};

/** 分析グラフの配色 */
export const CHART_COLORS = ['#1f6b3f', '#4a90a4', '#ff6b6b', '#f39c12', '#9b59b6', '#e67e22', '#00C851', '#03a9f4'];

export const isPutt = (shot) => shot.shotType === 'putt' || shot.club === 'PT';
export const isOb = (shot) => shot.shotType === 'ob' || shot.positionType === 'ob_penalty';

/** そのショットに付く罰打。strokes は、打った1打のほかに足す打数 */
export const PENALTIES = {
  ob_replay:  { label: 'OB・打ち直し', short: 'OB', strokes: 1, shotType: 'ob' },
  ob_forward: { label: 'OB・前方から', short: 'OB', strokes: 2, shotType: 'ob' },
  hazard:     { label: '池・その他', short: '罰打', strokes: 1, shotType: 'penalty' },
};

/** 罰打・クラブ・地点状況から、保存するショット種別を決める（ob_penalty は以前の記録にだけある） */
export const shotTypeOf = ({ penalty, club, positionType }) => PENALTIES[penalty]?.shotType
  || (positionType === 'ob_penalty' ? 'ob' : club === 'PT' ? 'putt' : 'normal');

const strokesOf = (shot) => 1 + (PENALTIES[shot.penalty]?.strokes || 0);

/** 罰打を含む打数 */
export const countStrokes = (shots) => shots.reduce((sum, s) => sum + strokesOf(s), 0);

/** 罰打を数えて「何打目か」を付け直す */
export const numberShots = (shots) => shots.map((s, i) => ({ ...s, number: countStrokes(shots.slice(0, i)) + 1 }));

/** ホールアウトの記録を始めた日。これより前の記録には印が無いので、全てホールアウト済みとみなす */
const HOLE_OUT_SINCE = '2026-12-28';

/** 最後のショットでホールアウトしているか（unknown は日付の無い旧形式の記録） */
export const isHoledOut = (shots, date) => {
  const last = shots[shots.length - 1];
  if (!last) return false;
  return Boolean(last.holedOut) || last.shotResult === 'cup_in' || date === 'unknown' || date < HOLE_OUT_SINCE;
};

/** スコアに数えられるか。ホールアウト済みで、クラブ未入力（音声メモだけ）のショットが無いこと */
export const isScorable = (shots, date) => isHoledOut(shots, date) && shots.every((s) => s.club);
