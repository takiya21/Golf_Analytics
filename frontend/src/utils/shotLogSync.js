import { countStrokes, isPutt, isOb, isScorable } from '../constants/shot';
import { COURSE, getPar } from '../data/course';

/** 2打目の地点からフェアウェイキープを判定する。Par3・判定できない場合は空 */
function judgeFairway(shots, par) {
  const second = shots[1]?.positionType;
  if (par === 3) return '';
  if (shots[0].penalty) return '外れ';
  if (!second || second === 'tee') return '';
  return ['fairway', 'green', 'fringe'].includes(second) ? '〇' : '外れ';
}

/** 1ホール分のショットからスコアを作る */
export function shotsToHoleScore(shots, holeNumber) {
  return {
    score: countStrokes(shots),
    putts: shots.filter(isPutt).length,
    first_club: shots[0].club || '',
    fairway_kept: judgeFairway(shots, getPar(holeNumber)),
    ob_count: shots.filter(isOb).length,
    bunker_count: shots.filter((s) => s.positionType === 'bunker').length,
    penalty_count: shots.filter((s) => s.penalty === 'hazard').length,
    _from_shotlog: 2, // 自動記録の印（値は形式の版）。手で直したホールからは外れる
  };
}

/**
 * ショットログの変更を、変更があった日付のラウンドだけに反映する。
 * 手入力・手直ししたホール（_from_shotlog が無い）は書き換えない。
 * ホールアウト前や、クラブ未入力のショットがある間は、打数が決まらないのでスコアを作らない。
 * @returns {Array} 反映後のラウンド一覧（引数は変更しない）
 */
export function applyShotLogToRounds(rounds, holeNumber, shotLogByDate, changedDates) {
  let result = rounds;
  changedDates.forEach((date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return; // 日付不明の旧データ
    const shots = shotLogByDate[date] || [];
    const round = result.find((r) => r.play_date === date);
    const current = round?.holes[holeNumber];
    if (current && !current._from_shotlog) return;

    if (isScorable(shots, date)) {
      const score = shotsToHoleScore(shots, holeNumber);
      if (round) {
        result = result.map((r) => (r === round ? { ...r, holes: { ...r.holes, [holeNumber]: score } } : r));
      } else {
        result = [...result, {
          id: Date.now() + Math.random(),
          course_id: COURSE.id,
          course_name: COURSE.name,
          play_date: date,
          holes: { [holeNumber]: score },
          created_at: new Date().toISOString(),
          _from_shotlog: true,
        }];
      }
    } else if (current) {
      // ログが全て消えた・ホールアウト前に戻った・未入力が残っているなら、自動記録のスコアも消す。空になった自動ラウンドは残さない
      const { [holeNumber]: _removed, ...holes } = round.holes;
      result = Object.keys(holes).length === 0 && round._from_shotlog
        ? result.filter((r) => r !== round)
        : result.map((r) => (r === round ? { ...r, holes } : r));
    }
  });
  return result;
}
