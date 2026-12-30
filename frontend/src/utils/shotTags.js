import { GRASS, OUTCOMES, POSITIONS, SHOT_RESULTS, SLOPES, WINDS } from '../constants/shot';

const labels = (values, options) => (values || []).map((v) => options[v]?.label || v).join('・');

/** ショットの項目。key は編集画面の欄の名前と同じ */
export const SHOT_ITEMS = [
  { key: 'club', label: 'クラブ', text: (s) => s.club },
  { key: 'remaining', label: '残りyd', text: (s) => (s.remainingYd ? `残り${s.remainingYd}yd` : '') },
  { key: 'lie', label: 'ライ', text: (s) => POSITIONS[s.positionType]?.label || s.lie || '' },
  { key: 'slope', label: '傾斜', text: (s) => labels(s.slopes, SLOPES) },
  { key: 'grass', label: '芝', text: (s) => (s.grass?.length > 0 ? `芝 ${labels(s.grass, GRASS)}` : '') },
  { key: 'wind', label: '風', text: (s) => (s.wind?.length > 0 ? `風 ${labels(s.wind, WINDS)}` : '') },
  { key: 'target', label: '狙い', text: (s) => (s.target ? `狙い ${s.target}` : '') },
  { key: 'result', label: '結果', text: (s) => [SHOT_RESULTS[s.shotResult]?.label, labels(s.outcomes, OUTCOMES)].filter(Boolean).join('・') },
];

/** 入力済みの項目を { key, text } の一覧にする */
export const shotTags = (shot) => SHOT_ITEMS.map(({ key, text }) => ({ key, text: text(shot) })).filter((tag) => tag.text);

/** 打った結果か罰打が入っているか */
export const hasResult = (shot) => Boolean(shot.shotResult || shot.penalty || shot.outcomes?.length > 0);

/** 結果をまだ入れていない、いちばん新しいショット。パットは結果を入れなくてもよいので除く */
export const findResultPending = (shots) => shots.filter((s) => s.id && s.club !== 'PT' && !hasResult(s)).at(-1);

const OPPOSITES = { straight: ['left', 'right'], left: ['straight', 'right'], right: ['straight', 'left'], short: ['over', 'on'], over: ['short', 'on'], on: ['short', 'over'] };

/** 行き先の選択・解除。「左」と「右」のように両立しないものは入れ替える */
export const toggleOutcome = (outcomes = [], value) => (outcomes.includes(value)
  ? outcomes.filter((v) => v !== value)
  : [...outcomes.filter((v) => !OPPOSITES[value].includes(v)), value]);

/** 打つ前に話す項目のうち、まだ入っていないものの名前。パットとティーショットでは、ふつう話さない項目を数えない */
export const missingItems = (shot) => {
  if (shot.club === 'PT') return [];
  const skipped = shot.positionType === 'tee' ? ['result', 'remaining', 'slope', 'grass'] : ['result'];
  return SHOT_ITEMS.filter(({ key, text }) => !skipped.includes(key) && !text(shot)).map(({ label }) => label);
};
