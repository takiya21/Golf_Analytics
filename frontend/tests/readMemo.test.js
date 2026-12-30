import { describe, expect, it } from 'vitest';
import { markHandEdits, memoPatch, readMemo, saysHoled, saysPenalty } from '../src/utils/readMemo';

const EMPTY = { club: '', remainingYd: null, positionType: '', slopes: [], grass: [], wind: [], target: '', shotResult: '', outcomes: [] };

// [メモ, 読み取れるはずの項目]。書いていない項目は、空であることを確かめる。
// 読み取れない言い方が見つかったら、memoRules.js に言葉を、ここに例文を足す。
const EXAMPLES = [
  ['残り150、左足下がりのラフ、逆目でアゲンスト、7番でピン右狙い、ダフって右',
    { club: '7I', remainingYd: 150, positionType: 'rough', slopes: ['downhill'], grass: ['against'], wind: ['against'], target: 'ピン右', shotResult: 'fat', outcomes: ['right'] }],
  ['残り150左足下がりのラフ逆目でアゲンスト7番でピン右狙いダフって右', // 句読点なし
    { club: '7I', remainingYd: 150, positionType: 'rough', slopes: ['downhill'], grass: ['against'], wind: ['against'], target: 'ピン右', shotResult: 'fat', outcomes: ['right'] }],
  // クラブ
  ['ドライバー', { club: '1W' }],
  ['３番ウッド', { club: '3W' }],
  ['5番ユーティリティ', { club: '5U' }],
  ['ユーティリティの4番', { club: '4U' }],
  ['4U', { club: '4U' }],
  ['七番アイアン', { club: '7I' }],
  ['サンドウェッジ', { club: 'SW' }],
  ['52度', { club: 'AW' }],
  ['7番で打とうと思ったけど6番', { club: '6I' }],
  ['7番か8番で迷って8番', { club: '8I' }],
  ['7番じゃなくて8番', { club: '8I' }],
  ['1番手上げて6番', { club: '6I' }],
  ['12番ホール、9番', { club: '9I' }],
  // 残り距離
  ['残り130、いや140', { remainingYd: 140 }],
  ['残り1507番', { remainingYd: 150, club: '7I' }],
  ['残り百五十', { remainingYd: 150 }],
  ['ピンまで85ヤード', { remainingYd: 85 }],
  ['残り100メートル', { remainingYd: 109 }],
  ['残り7番', { club: '7I' }],
  ['200ヤード飛んだ', {}],
  ['残り150、9番でショート、残り30', { remainingYd: 150, club: '9I', outcomes: ['short'] }],
  // ボールの場所。打った後の場所は入れない
  ['来はフェアウェイで平ら、8番で乗った', { club: '8I', positionType: 'fairway', slopes: ['flat'], outcomes: ['on'] }],
  ['バンカーからサンドで出した', { club: 'SW', positionType: 'bunker' }],
  ['左のラフから9番', { club: '9I', positionType: 'rough' }],
  ['ラフに沈んでる、9番', { club: '9I', positionType: 'rough', grass: ['buried'] }],
  ['5番ユーティリティでグリーン手前狙い、トップして左のバンカー', { club: '5U', target: 'グリーン手前', shotResult: 'thin', outcomes: ['left'] }],
  ['フェアウェイから7番、右のラフ', { club: '7I', positionType: 'fairway', outcomes: ['right'] }],
  ['バンカー越え、9番', { club: '9I' }],
  ['林の中から7番', { club: '7I', positionType: 'trees' }],
  ['カラーからパター', { club: 'PT', positionType: 'fringe' }],
  ['パター、3メートル、ちょっとショート', { club: 'PT', positionType: 'green', outcomes: ['short'] }],
  // 傾斜・芝・風
  ['左足上がりのつま先下がり', { slopes: ['uphill', 'toe_down'] }],
  ['左足がちょっと下がってる', { slopes: ['downhill'] }],
  ['左足下がり、いや左足上がり', { slopes: ['uphill'] }],
  ['深いラフで順目', { positionType: 'rough', grass: ['deep', 'with'] }],
  ['左からのアゲンスト', { wind: ['left', 'against'] }],
  ['風は右から', { wind: ['right'] }],
  ['風はなし', { wind: ['none'] }],
  // 狙い
  ['狙いはグリーンセンター', { target: 'グリーンセンター' }],
  ['ピンの左を狙って9番', { club: '9I', target: 'ピンの左' }],
  ['7番で一本松を狙って', { club: '7I', target: '一本松' }],
  ['5番で刻む', { club: '5I', target: '刻み' }],
  // 結果
  ['7番で打って左に引っかけた', { club: '7I', outcomes: ['left'] }],
  ['8番、ナイスショット、まっすぐ', { club: '8I', shotResult: 'good', outcomes: ['straight'] }],
  ['スライスラインを読んでパター', { club: 'PT', positionType: 'green' }],
  ['トップしないように8番', { club: '8I' }],
  ['スライスをかけて7番、右に出た', { club: '7I', outcomes: ['right'] }],
  ['9番で奥にこぼれた', { club: '9I', outcomes: ['over'] }],
  ['7番で届かなかった', { club: '7I', outcomes: ['short'] }],
  ['9番で乗った、次はパター', { club: '9I', outcomes: ['on'] }],
  // 続けて話した長いメモ
  ['ドライバー右にすっぽ抜けて林', { club: '1W', outcomes: ['right'] }],
  ['残り210無理せず5番で刻んで残り80', { club: '5I', remainingYd: 210, target: '刻み' }],
  ['左足下がりで残り140ピッチングだと届かないから9番にした結果はグリーン左',
    { club: '9I', remainingYd: 140, slopes: ['downhill'], outcomes: ['left'] }],
  ['逆目のラフで抜けが悪くてショート残り20ヤード', { positionType: 'rough', grass: ['against'], outcomes: ['short'] }],
  ['ダフった、残り150の7番', { club: '7I', remainingYd: 150, shotResult: 'fat' }],
  ['PWでピン左3メートルにつけた', { club: 'PW', outcomes: ['on'] }],
  ['3番ウッドでチョロ', { club: '3W', outcomes: ['short'] }],
  ['つま先上がりだから左に行くと思って右狙い8番で打ったら思ったより左に行った',
    { club: '8I', slopes: ['toe_up'], target: '右', outcomes: ['left'] }],
  ['残り165ヤード左足上がりのフェアウェイから6番アイアンでグリーンの真ん中狙って打ったけどちょっとダフってショート',
    { club: '6I', remainingYd: 165, positionType: 'fairway', slopes: ['uphill'], target: 'グリーンの真ん中', shotResult: 'fat', outcomes: ['short'] }],
  ['残り150ラフから7番ダフった、いや8番', { club: '8I', remainingYd: 150, positionType: 'rough', shotResult: 'fat' }],
  ['残り150、7番でダフった、いや160', { club: '7I', remainingYd: 160, shotResult: 'fat' }],
  ['アゲンストで7番、トップ、いや無風', { club: '7I', wind: ['none'], shotResult: 'thin' }],
  // 関係のない話
  ['今日は暑い', {}],
  ['', {}],
];

describe('メモの読み取り', () => {
  it.each(EXAMPLES)('%s', (memo, expected) => {
    expect(readMemo(memo, { number: 2 })).toEqual({ ...EMPTY, ...expected });
  });
  it('1打目はティーからとし、話に出た場所は行き先と見なす', () => {
    expect(readMemo('ドライバー、フォロー、フェアウェイ左狙いでちょっとスライスして右のラフ', { number: 1 })).toEqual({
      ...EMPTY, club: '1W', positionType: 'tee', wind: ['follow'], target: 'フェアウェイ左', shotResult: 'slice', outcomes: ['right'],
    });
  });
});

describe('打数が変わる言葉', () => {
  it('OBや池は、なったときだけ確かめる', () => {
    expect(saysPenalty('右に出てOB')).toBe('ob');
    expect(saysPenalty('池に入った')).toBe('hazard');
    expect(saysPenalty('左はOBが怖いので右狙い')).toBeNull();
    expect(saysPenalty('池越え')).toBeNull();
  });
  it('カップインは、入ったときだけ確かめる', () => {
    expect(saysHoled('カップイン')).toBe(true);
    expect(saysHoled('パター入った')).toBe(true);
    expect(saysHoled('パター入らなかった')).toBe(false);
    expect(saysHoled('バンカーに入った')).toBe(false);
  });
});

describe('ショットへの反映', () => {
  const shot = { number: 2, club: '', slopes: [], positionType: '', shotResult: '', lie: '', shotType: 'normal', memo: '' };
  it('話すたびに読み直し、言い直しも反映する', () => {
    const first = { ...shot, ...memoPatch(shot, 'ラフから7番') };
    expect(first).toMatchObject({ club: '7I', positionType: 'rough', lie: 'ラフ', sources: { club: 'memo', positionType: 'memo' } });
    expect(memoPatch(first, 'ラフから7番、いや8番')).toMatchObject({ club: '8I', positionType: 'rough' });
    expect(memoPatch(first, '')).toMatchObject({ club: '', positionType: '', lie: '', sources: {} });
  });
  it('パターならパットとして数える', () => {
    expect(memoPatch(shot, 'パター').shotType).toBe('putt');
  });
  it('手で直した項目と、以前からある入力は変えない', () => {
    const read = { ...shot, ...memoPatch(shot, 'ラフから7番') };
    const edited = { ...read, club: '7W', slopes: ['flat'] };
    edited.sources = markHandEdits(read, edited);
    expect(edited.sources).toEqual({ club: 'hand', positionType: 'memo', slopes: 'hand' });
    const again = { ...edited, ...memoPatch(edited, 'バンカーから9番、左足下がり') };
    expect(again).toMatchObject({ club: '7W', slopes: ['flat'], positionType: 'bunker' });
    expect({ ...shot, club: '5I', ...memoPatch({ ...shot, club: '5I' }, '7番') }.club).toBe('5I');
  });
  it('手で消した項目も、読み直しで戻さない', () => {
    const read = { ...shot, ...memoPatch(shot, '7番でトップ') };
    const cleared = { ...read, shotResult: '' };
    cleared.sources = markHandEdits(read, cleared);
    expect({ ...cleared, ...memoPatch(cleared, '7番でトップ、右') }).toMatchObject({ shotResult: '', outcomes: ['right'] });
  });
});
