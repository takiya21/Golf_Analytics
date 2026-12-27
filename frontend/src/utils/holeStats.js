/** 1ホール分の履歴から成績統計を計算する */
export function calcHoleStats(holeHistory, par) {
  if (!par || holeHistory.length === 0) {
    return {
      bestScore: '-',
      avgScore: '-',
      roundCount: 0,
      eagle: { count: 0, percentage: 0 },
      birdie: { count: 0, percentage: 0 },
      par: { count: 0, percentage: 0 },
      bogey: { count: 0, percentage: 0 },
      tripleBogie: { count: 0, percentage: 0 },
      extraBogie: { count: 0, percentage: 0 },
      avgPutts: '-',
      totalOB: { count: 0, percentage: 0 },
      totalBunker: { count: 0, percentage: 0 },
      totalPenalty: { count: 0, percentage: 0 },
      parOnRate: 0,
      bogeyOnRate: 0,
      fairwayKeptRate: 0,
      fairwayLeftRate: 0,
      fairwayRightRate: 0,
      fairwayShortRate: 0,
      birdieOrBetter: { count: 0, percentage: 0 },
      doubleBogey: { count: 0, percentage: 0 },
      tripleBogey: { count: 0, percentage: 0 },
      extraBogey: { count: 0, percentage: 0 }
    };
  }

  const holePar = par;
  const scores = holeHistory.map(h => h.score);
  const putts = holeHistory.map(h => h.putts);

  const bestScore = Math.min(...scores);
  const avgScore = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2);
  const avgPutts = (putts.reduce((a, b) => a + b, 0) / putts.length).toFixed(2);
  const roundCount = scores.length;

  // スコア分類
  const birdieOrBetterCount = scores.filter(s => s <= holePar - 1).length;
  const parCount = scores.filter(s => s === holePar).length;
  const bogeyCount = scores.filter(s => s === holePar + 1).length;
  const doubleBogeyCount = scores.filter(s => s === holePar + 2).length;
  const tripleBogeyCount = scores.filter(s => s === holePar + 3).length;
  const extraBogeyCount = scores.filter(s => s >= holePar + 4).length;

  // OB, バンカー, ペナルティ集計
  const obCount = holeHistory.reduce((sum, h) => sum + (h.ob_count || 0), 0);
  const bunkerCount = holeHistory.reduce((sum, h) => sum + (h.bunker_count || 0), 0);
  const penaltyCount = holeHistory.reduce((sum, h) => sum + (h.penalty_count || 0), 0);

  // フェアウェイキープ集計
  const fairwayKeptCount = holeHistory.filter(h => h.fairway_kept === '〇').length;
  const fairwayLeftCount = holeHistory.filter(h => h.fairway_kept === '左').length;
  const fairwayRightCount = holeHistory.filter(h => h.fairway_kept === '右').length;
  const fairwayShortCount = holeHistory.filter(h => h.fairway_kept === 'ショート').length;

  // 割合計算関数
  const calcPercentage = (count) => {
    return roundCount > 0 ? ((count / roundCount) * 100).toFixed(1) : 0;
  };

  // パーオン率（ショット数 = score - putts が par - 2 以下）
  const parOnCount = holeHistory.filter(h => (h.score - h.putts) <= (holePar - 2)).length;
  const parOnRate = calcPercentage(parOnCount);

  // ボギーオン率（ショット数 = score - putts が par - 1 以下、かつパーオンでない）
  const bogeyOnCount = holeHistory.filter(h => {
    const shotsToGreen = h.score - h.putts;
    return shotsToGreen === (holePar - 1);
  }).length;
  const bogeyOnRate = calcPercentage(bogeyOnCount);

  return {
    bestScore,
    avgScore,
    roundCount,
    birdieOrBetter: { count: birdieOrBetterCount, percentage: calcPercentage(birdieOrBetterCount) },
    par: { count: parCount, percentage: calcPercentage(parCount) },
    bogey: { count: bogeyCount, percentage: calcPercentage(bogeyCount) },
    doubleBogey: { count: doubleBogeyCount, percentage: calcPercentage(doubleBogeyCount) },
    tripleBogey: { count: tripleBogeyCount, percentage: calcPercentage(tripleBogeyCount) },
    extraBogey: { count: extraBogeyCount, percentage: calcPercentage(extraBogeyCount) },
    avgPutts,
    totalOB: { count: obCount, percentage: calcPercentage(obCount) },
    totalBunker: { count: bunkerCount, percentage: calcPercentage(bunkerCount) },
    totalPenalty: { count: penaltyCount, percentage: calcPercentage(penaltyCount) },
    parOnRate,
    bogeyOnRate,
    fairwayKeptRate: calcPercentage(fairwayKeptCount),
    fairwayLeftRate: calcPercentage(fairwayLeftCount),
    fairwayRightRate: calcPercentage(fairwayRightCount),
    fairwayShortRate: calcPercentage(fairwayShortCount)
  };
}

/** スコア分布グラフ用のデータ（0件の区分は除く） */
export function toScoreDistribution(stats) {
  const data = [];
  if (stats.birdieOrBetter.count > 0) data.push({ name: 'バーディ以下', value: stats.birdieOrBetter.count });
  if (stats.par.count > 0) data.push({ name: 'パー', value: stats.par.count });
  if (stats.bogey.count > 0) data.push({ name: 'ボギー', value: stats.bogey.count });
  if (stats.doubleBogey.count > 0) data.push({ name: 'ダブル', value: stats.doubleBogey.count });
  if (stats.tripleBogey.count > 0) data.push({ name: 'トリプル', value: stats.tripleBogey.count });
  if (stats.extraBogey.count > 0) data.push({ name: '＋４以上', value: stats.extraBogey.count });
  return data;
}
