/** スコア入力で選べる1打目のクラブ */
export const SCORE_CLUBS = ['ドライバー', '3W', '5W', '4U', '5U', '6U', '2I', '3I', '4I', '5I', '6I', '7I', '8I', '9I', 'PW', 'AW', 'SW', 'パター'];

/** ショットログで選べるクラブ */
export const SHOT_CLUBS = [
  '1W', '3W', '5W', '7W',
  '3U', '4U', '5U',
  '2I', '3I', '4I', '5I', '6I', '7I', '8I', '9I',
  'PW', 'AW', 'SW', 'LW',
  'PT',
];

/** フェアウェイキープの選択肢 */
export const FW_OPTIONS = ['〇', '左', '右', 'ショート'];

// label: 通常の表示名 / short: 一覧など狭い場所での表示名

/** 地点状況 */
export const POSITIONS = {
  tee:         { label: 'ティー', short: 'ティー', icon: '🔴' },
  fairway:     { label: 'フェアウェイ', short: 'FW', icon: '🟢' },
  rough:       { label: 'ラフ', short: 'ラフ', icon: '🌿' },
  bunker:      { label: 'バンカー', short: 'バンカー', icon: '⛱️' },
  green:       { label: 'グリーン', short: 'グリーン', icon: '🏁' },
  ob_penalty:  { label: 'OB/ペナ', short: 'OB/ペナ', icon: '🚫' },
  bare_ground: { label: 'ベアグラウンド', short: 'ベア', icon: '🟤' },
};

/** 傾斜 */
export const SLOPES = {
  flat:     { label: '平坦', short: '平坦', icon: '➖' },
  uphill:   { label: '左足上がり', short: '左足上', icon: '⬆️' },
  downhill: { label: '左足下がり', short: '左足下', icon: '⬇️' },
  toe_up:   { label: 'つま先上がり', short: 'つま先上', icon: '↗️' },
  toe_down: { label: 'つま先下がり', short: 'つま先下', icon: '↘️' },
};

/** ショット結果 */
export const SHOT_RESULTS = {
  good:   { label: 'ナイスショット', short: 'ナイス', icon: '👍', color: '#4ecdc4' },
  cup_in: { label: 'カップイン', short: 'カップイン', icon: '🕳️', color: '#ffd700' },
  fat:    { label: 'ダフり', short: 'ダフり', icon: '💥', color: '#e74c3c' },
  thin:   { label: 'トップ', short: 'トップ', icon: '⚡', color: '#f39c12' },
  slice:  { label: 'スライス', short: 'スライス', side: '右', icon: '➡️', color: '#e67e22' },
  hook:   { label: 'フック', short: 'フック', side: '左', icon: '⬅️', color: '#9b59b6' },
  shank:  { label: 'シャンク', short: 'シャンク', icon: '💀', color: '#c0392b' },
};

/** 分析グラフの配色 */
export const CHART_COLORS = ['#667eea', '#4ecdc4', '#ff6b6b', '#f39c12', '#9b59b6', '#e67e22', '#00C851', '#03a9f4'];

export const isPutt = (shot) => shot.shotType === 'putt' || shot.club === 'PT';
export const isOb = (shot) => shot.shotType === 'ob' || shot.positionType === 'ob_penalty';
