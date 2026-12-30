import { CLUBS, POSITIONS, shotTypeOf } from '../constants/shot';
import {
  AFTER_SHOT_WORDS, CLUB_WORDS, FIXES, GRASS_WORDS, HOLED_WORDS, IGNORES, LIE_WORDS, OUTCOME_WORDS, PENALTY_WORDS,
  RESULT_WORDS, SIDE_MOVES, SLOPE_WORDS, TARGET_WORDS, WIND_WORDS,
} from './memoRules';

const YARDS_PER_METER = 1.09361;

const compile = (table) => Object.entries(table)
  .flatMap(([value, words]) => words.map((word) => ({ value, regex: new RegExp(word, 'g') })));

const fixes = FIXES.map(([from, to]) => [new RegExp(from, 'g'), to]);
const ignores = IGNORES.map((word) => new RegExp(word, 'g'));
const tables = {
  lie: compile(LIE_WORDS),
  slope: compile(SLOPE_WORDS),
  grass: compile(GRASS_WORDS),
  wind: compile(WIND_WORDS),
  result: compile(RESULT_WORDS),
  outcome: compile(OUTCOME_WORDS),
  club: compile(CLUB_WORDS),
  after: compile({ after: AFTER_SHOT_WORDS }),
  penalty: compile(PENALTY_WORDS),
  holed: compile({ holed: HOLED_WORDS }),
};

// ── 文字をそろえる ──

const KANJI_DIGITS = '一二三四五六七八九';
const KANJI_NUMBER = '[一二三四五六七八九十百]+';

const kanjiToNumber = (kanji) => {
  let total = 0;
  let digit = 0;
  [...kanji].forEach((c) => {
    const unit = { 十: 10, 百: 100 }[c];
    if (unit) {
      total += (digit || 1) * unit;
      digit = 0;
    } else {
      digit = KANJI_DIGITS.indexOf(c) + 1;
    }
  });
  return String(total + digit);
};

/** 同じ長さの読点で埋める（前後の言葉がつながらないようにするため） */
const blank = (s) => '、'.repeat(s.length);

const prepare = (memo) => {
  let text = (memo || '').normalize('NFKC').toUpperCase()
    .replace(/(\d)\s+(?=\d)/g, '$1、')
    .replace(/\s+/g, '')
    .replace(/,/g, '、')
    .replace(new RegExp(`${KANJI_NUMBER}(?=番|ヤード|YD|メートル|ウッド|アイアン|ユーティリティ)`, 'g'), kanjiToNumber)
    .replace(new RegExp(`(残り)(${KANJI_NUMBER})`, 'g'), (_, head, kanji) => head + kanjiToNumber(kanji));
  fixes.forEach(([from, to]) => { text = text.replace(from, to); });
  ignores.forEach((regex) => { text = text.replace(regex, blank); });
  // 「残り150 7番」が「残り1507番」とつながって届くことがある
  text = text.replace(/(\d{2,3})(?=[1-9](番|アイアン|ウッド|ユーティリティ))/g, '$1、');
  // 次の1打の話は読まない
  const next = text.search(/次(は|の|打|が)/);
  return next > 8 ? text.slice(0, next) : text;
};

// ── 言葉を探す ──

const NEGATED = /^[ぁ-ん]{0,2}(じゃな|ではな|でもな|くな[いか]|しな[いか]|せず|しそう|たくな|ないよう|なかった|(が|は|に|だけは?)(怖|嫌|注意|避))/;
const CORRECTION = /(いや|違う|違った|間違い|間違えた|訂正|じゃなくて|ではなくて?)[、。]?$/;
const isRejected = ({ rest, isReplaced }) => isReplaced || NEGATED.test(rest);

/** 表の言葉を全て探し、出てきた順に返す。長い言葉に含まれる短い言葉は除く */
const scan = (text, table) => {
  const found = [];
  table.forEach(({ value, regex }) => {
    for (const m of text.matchAll(regex)) {
      const end = m.index + m[0].length;
      found.push({
        value, match: m, index: m.index, end,
        rest: text.slice(end, end + 14),
        // 「いや8番」のような、はっきりした言い直しか
        isCorrection: CORRECTION.test(text.slice(0, m.index)) || /^(いや|違|じゃな|ではな)/.test(m[0]),
      });
    }
  });
  return found
    .filter((a) => !found.some((b) => b !== a && b.index <= a.index && b.end >= a.end && b.end - b.index > a.end - a.index))
    .sort((a, b) => a.index - b.index)
    // 「左足下がり、いや左足上がり」のように、同じ項目で言い直された方に印を付ける
    .map((f, i, all) => ({ ...f, isReplaced: Boolean(all[i + 1]?.isCorrection) }));
};

/** 言い直しは後を採る。ただし打った後の話より、打つ前の話を優先する */
const choose = (found, shotAt) => found.filter((f) => f.isCorrection).at(-1) || found.filter((f) => f.index < shotAt).at(-1) || found[0];

const valuesOf = (found) => [...new Set(found.filter((f) => !isRejected(f)).map((f) => f.value))];

/** 「平ら」「無風」のような「無い」を表す値は、ほかの値と一緒には残さない */
const withoutNone = (values, none) => (values.length > 1 ? values.filter((v) => v !== none) : values);

// ── 項目ごとの読み取り ──

const NUMBERED_CLUBS = [
  { regex: /(\d)番?(ウッド|W)/g, suffix: 'W' },
  { regex: /ウッドの?(\d)番?/g, suffix: 'W' },
  { regex: /(\d)番?(ユーティリティ|ハイブリッド|UT|U)/g, suffix: 'U' },
  { regex: /(ユーティリティ|ハイブリッド|UT)の?(\d)番?/g, suffix: 'U' },
  { regex: /(\d)番?(アイアン|I)/g, suffix: 'I' },
  { regex: /アイアンの?(\d)番?/g, suffix: 'I' },
  { regex: /(\d)番(?!目|手)/g, suffix: 'I' }, // 番号だけならアイアン
].map(({ regex, suffix }) => ({ regex, value: suffix }));

const HESITATED = /^(アイアン|ウッド)?((で|を|に|と|か)?.{0,6}(思っ|迷っ|やめ|考え)|じゃな|ではな|だと|か\d)/;

const findClubs = (text) => {
  const found = scan(text, [...tables.club, ...NUMBERED_CLUBS])
    .filter((f) => !/\d/.test(text[f.index - 1] || '') || !/^\d/.test(f.match[0]))
    .map((f) => {
      if (f.value.length > 1) return f;
      const number = f.match[0].match(/\d/)[0];
      return { ...f, value: number === '1' ? '1W' : number + f.value };
    })
    .filter((f) => CLUBS.includes(f.value));
  const decided = found.filter((f) => !HESITATED.test(f.rest) && !isRejected(f));
  return decided.length > 0 ? decided : found.slice(-1);
};

const DISTANCE_HEAD = '(?:残り|のこり|ピンまで|グリーンまで|カップまで|エッジまで|あと)(?:の?距離)?(?:は|が|で|も|の|約|だいたい|大体|およそ|ちょうど|、)*';
const DISTANCES = [
  { regex: new RegExp(`${DISTANCE_HEAD}(\\d{1,3})(?!\\d|番|打|パット|ホール|度|つ|人)(ヤード|YD|メートル|M)?`, 'g') },
  { regex: /(\d{2,3})(ヤード|YD)(?!.{0,4}(飛|刻|打|先|地点|ショート|オーバー|手前|奥|左|右))/g },
  { regex: /(?:いや|じゃなくて|ではなくて?|違う|違った)、?(\d{2,3})(?!\d|番|度)(ヤード|YD|メートル|M)?/g },
];

const readRemaining = (text, shotAt, lastClubAt, isPutt) => {
  // 打った後に言った距離は次の1打のもの。ただし、後にクラブの話が続くなら、この1打のもの
  const found = scan(text, DISTANCES)
    .filter((f) => !/^(じゃな|ではな)/.test(f.rest) && (f.isCorrection || f.index < shotAt || f.index < lastClubAt));
  const f = choose(found, shotAt);
  if (!f) return null;
  const inMeters = /^M|メートル/.test(f.match[2] || '');
  if (inMeters && isPutt) return null; // パットの「3メートル」は残りヤードにしない
  const yards = Math.round(Number(f.match[1]) * (inMeters ? YARDS_PER_METER : 1));
  return yards > 0 && yards <= 650 ? yards : null;
};

const targetWords = `(?:${TARGET_WORDS.join('|')})+`;
const TARGETS = [
  new RegExp(`(?:狙い|ねらい)(?:は|が|、)+(${targetWords})`),
  new RegExp(`(${targetWords})(?:を|に|へ|で)?(?:狙|ねら)[いっうえ目]?`),
  /([^、。]{1,14}?)(?:を|に|へ)?(?:狙い|狙って|狙った|狙う)/,
];

/** 狙いを読み、狙いの言葉（「ピン右」など）を除いた残りの文も返す */
const takeTarget = (text) => {
  for (const regex of TARGETS) {
    const m = text.match(regex);
    const target = m?.[1].split(/で|は|から|が|けど/).at(-1).replace(/^の+|の+$/g, '');
    if (target && !/^\d+番?$/.test(target)) {
      // 手前にあるクラブなどは残し、狙いの言葉から後ろだけを除く
      const start = m.index + m[0].lastIndexOf(target);
      const end = m.index + m[0].length;
      return { target, rest: text.slice(0, start) + blank(text.slice(start, end)) + text.slice(end) };
    }
  }
  return { target: /刻[みむん]/.test(text) ? '刻み' : '', rest: text };
};

const readLie = (text, shotAt, clubAt) => {
  const found = scan(text, tables.lie).filter((f) => !isRejected(f));
  // 「ラフから」「ライはラフ」は、どこに出てきてもボールのあった場所
  const sure = found.filter((f) => /^(?:の中|の上|上)?から/.test(f.rest) || /ライ(は|が|、)?$/.test(text.slice(0, f.index)));
  if (sure.length > 0) return choose(sure, shotAt).value;
  return found.filter((f) => {
    if (f.index >= shotAt) return false;
    if (/^(へ|まで|方向|キープ|に(?!浮|沈|埋|あ|つか))/.test(f.rest)) return false;
    return !(f.index > clubAt && /[左右奥](の|側の)?$/.test(text.slice(0, f.index)));
  }).at(-1)?.value || '';
};

const LANDING = /^(の|側の)?(ラフ|バンカー|林|池|カラー)(?!から)/;
const sideMoves = new RegExp(`^${SIDE_MOVES}`);

const readSides = (text, shotAt, clubAt) => {
  const found = scan(text, [{ value: 'left', regex: /左/g }, { value: 'right', regex: /右/g }]);
  return found.filter(({ index, rest, isReplaced }) => {
    if (isReplaced || /^(足|から)/.test(rest)) return false;
    return sideMoves.test(rest) || index > shotAt || (index > clubAt && LANDING.test(rest));
  }).map((f) => f.value);
};

const INTENDED = /^(をかけ|かけ|風|回転|打ち|をイメージ|のイメージ|系)/;

/**
 * 1打分のメモから、読み取れた項目を返す。読み取れない項目は空にし、推測で埋めない。
 * @param {string} memo
 * @param {{ number?: number, club?: string }} shot 何打目かと、手で選んだクラブ（あれば）
 */
export function readMemo(memo, { number, club: chosenClub } = {}) {
  const { target, rest: text } = takeTarget(prepare(memo));

  const results = scan(text, tables.result).filter((f) => !isRejected(f) && !INTENDED.test(f.rest));
  const outcomes = scan(text, tables.outcome).filter((f) => !isRejected(f));
  const shotAt = Math.min(Infinity, ...[...results, ...outcomes, ...scan(text, tables.after)].map((f) => f.index));

  const clubs = findClubs(text);
  const clubFound = choose(clubs, shotAt);
  const club = chosenClub || clubFound?.value || '';
  const clubAt = clubFound?.index ?? (number === 1 ? -1 : Infinity);

  // 1打目は必ずティーから、パターはふつうグリーン上から
  const positionType = number === 1 ? 'tee' : readLie(text, shotAt, clubAt) || (club === 'PT' ? 'green' : '');

  return {
    club,
    remainingYd: readRemaining(text, shotAt, clubs.at(-1)?.index ?? -1, club === 'PT'),
    positionType,
    slopes: withoutNone(valuesOf(scan(text, tables.slope)), 'flat'),
    grass: valuesOf(scan(text, tables.grass)),
    wind: withoutNone(valuesOf(scan(text, tables.wind)), 'none'),
    target,
    shotResult: results[0]?.value || '',
    outcomes: [...new Set([...outcomes.map((f) => f.value), ...readSides(text, shotAt, clubAt)])],
  };
}

/** 罰打になったと話していそうなら 'ob' か 'hazard'。無ければ null */
export const saysPenalty = (memo) => scan(prepare(memo), tables.penalty).find((f) => !isRejected(f))?.value || null;

/** カップに入ったと話していそうか */
export const saysHoled = (memo) => scan(prepare(memo), tables.holed).some((f) => !isRejected(f) && !/^[らりっ]*な/.test(f.rest));

// ── ショットへの反映 ──

const FIELDS = ['club', 'remainingYd', 'positionType', 'slopes', 'grass', 'wind', 'target', 'shotResult', 'outcomes'];
const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

/**
 * メモを書き換えるときの変更内容を作る。メモから読み取った項目も一緒に更新する。
 * 手で入力した項目は変えない。どちらで入れたかは shot.sources に 'memo' / 'hand' で残す。
 */
export function memoPatch(shot, memo) {
  const sources = { ...shot.sources };
  const read = readMemo(memo, { number: shot.number, club: sources.club !== 'memo' ? shot.club : '' });
  const patch = { memo, sources };
  FIELDS.forEach((field) => {
    if (sources[field] === 'hand' || (!sources[field] && !isEmpty(shot[field]))) return;
    patch[field] = read[field];
    if (isEmpty(read[field])) delete sources[field];
    else sources[field] = 'memo';
  });
  const next = { ...shot, ...patch };
  patch.shotType = shotTypeOf(next);
  if (next.positionType || shot.positionType) patch.lie = POSITIONS[next.positionType]?.label || '';
  return patch;
}

/** 編集画面で変えた項目を、手入力として印を付ける */
export function markHandEdits(before, after) {
  const sources = { ...before.sources };
  FIELDS.forEach((field) => {
    const same = isEmpty(before[field]) ? isEmpty(after[field]) : JSON.stringify(before[field]) === JSON.stringify(after[field]);
    if (!same) sources[field] = 'hand';
  });
  return sources;
}
