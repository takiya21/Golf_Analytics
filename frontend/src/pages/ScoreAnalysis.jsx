import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, RadarChart, Radar,
  PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { getPar } from '../data/course';
import { loadRounds } from '../storage/rounds';
import { formatPercent, greenResult, percent, playedHoles, summarizeHoles, summarizeRounds } from '../utils/roundStats';
import '../styles/scoreAnalysis.css';

const COLORS_PIE = ['#4ecdc4', '#ff6b6b', '#f8b500', '#667eea', '#e67e22', '#e74c3c'];

const ScoreAnalysis = () => {
  const navigate = useNavigate();

  // localStorage から全ラウンドを取得
  const rounds = useMemo(() => {
    const stored = loadRounds();
    return stored.sort((a, b) => new Date(a.play_date) - new Date(b.play_date));
  }, []);

  // ===================== ラウンド全体統計 =====================
  const overallStats = useMemo(() => {
    if (rounds.length === 0) return null;

    const roundSummaries = rounds.map(round => ({
      id: round.id, date: round.play_date, ...summarizeHoles(round.holes)
    }));
    const holes = rounds.flatMap(round => playedHoles(round.holes));
    const totalHoles = holes.length;
    const sumOf = (key) => holes.reduce((s, h) => s + (h[key] || 0), 0);
    const countDiff = (test) => holes.filter(h => test(h.score - h.par)).length;
    const rate = (count) => percent(count, totalHoles) ?? 0;

    const totalBirdie = countDiff(d => d <= -1);
    const totalPar = countDiff(d => d === 0);
    const totalBogey = countDiff(d => d === 1);
    const totalDouble = countDiff(d => d === 2);
    const totalTriple = countDiff(d => d === 3);
    const totalQuadPlus = countDiff(d => d >= 4);

    // パーオン・ボギーオンは、パットが入力されたホールだけで計算する
    const greens = holes.map(h => greenResult(h, h.par)).filter(Boolean);
    const parOn = greens.filter(g => g === 'par').length;
    const bogeyOn = greens.filter(g => g === 'bogey').length;

    return {
      ...summarizeRounds(roundSummaries),
      totalHoles,
      totalOB: sumOf('ob_count'), totalBunker: sumOf('bunker_count'), totalPenalty: sumOf('penalty_count'),
      puttsPer18: greens.length > 0 ? sumOf('putts') / greens.length * 18 : null,
      birdieRate: rate(totalBirdie), parRate: rate(totalPar), bogeyRate: rate(totalBogey),
      doubleRate: rate(totalDouble), tripleRate: rate(totalTriple), quadPlusRate: rate(totalQuadPlus),
      parOnRate: percent(parOn, greens.length),
      bogeyOnRate: percent(bogeyOn, greens.length),
      bogeyOnOrBetterRate: percent(parOn + bogeyOn, greens.length),
      totalBirdie, totalPar, totalBogey, totalDouble, totalTriple, totalQuadPlus,
      roundSummaries
    };
  }, [rounds]);

  // ===================== スコア推移グラフデータ =====================
  const trendData = useMemo(() => {
    if (!overallStats) return [];
    return overallStats.roundSummaries.filter(r => r.isComplete).map((r, i) => ({
      label: new Date(r.date).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' }),
      score: r.totalScore,
      putts: r.totalPutts,
      out: r.outScore,
      in: r.inScore,
      index: i + 1
    }));
  }, [overallStats]);

  // ===================== スコア分布（円グラフ） =====================
  const distributionData = useMemo(() => {
    if (!overallStats) return [];
    const d = [];
    if (overallStats.totalBirdie > 0) d.push({ name: 'バーディ以下', value: overallStats.totalBirdie });
    if (overallStats.totalPar > 0) d.push({ name: 'パー', value: overallStats.totalPar });
    if (overallStats.totalBogey > 0) d.push({ name: 'ボギー', value: overallStats.totalBogey });
    if (overallStats.totalDouble > 0) d.push({ name: 'ダブルボギー', value: overallStats.totalDouble });
    if (overallStats.totalTriple > 0) d.push({ name: 'トリプルボギー', value: overallStats.totalTriple });
    if (overallStats.totalQuadPlus > 0) d.push({ name: '+4以上', value: overallStats.totalQuadPlus });
    return d;
  }, [overallStats]);

  // ===================== ホール別パーオン率・ボギーオン率 =====================
  const holeOnRateData = useMemo(() => {
    if (rounds.length === 0) return [];
    return Array.from({ length: 18 }, (_, i) => {
      const holeNum = i + 1;
      const par = getPar(holeNum);
      let total = 0, parOnCount = 0, bogeyOnCount = 0;

      rounds.forEach(round => {
        const hole = round.holes[holeNum];
        if (!hole || !hole.score) return;
        const result = greenResult(hole, par);
        if (!result) return;
        total++;
        if (result === 'par') parOnCount++;
        else if (result === 'bogey') bogeyOnCount++;
      });

      return {
        hole: `H${holeNum}`,
        holeNum,
        par,
        parOnRate: total > 0 ? parseFloat(((parOnCount / total) * 100).toFixed(1)) : 0,
        bogeyOnRate: total > 0 ? parseFloat(((bogeyOnCount / total) * 100).toFixed(1)) : 0,
        parOnCount,
        bogeyOnCount,
        total
      };
    });
  }, [rounds]);

  // ===================== ホール別平均スコア =====================
  const holeAvgData = useMemo(() => {
    if (rounds.length === 0) return [];
    return Array.from({ length: 18 }, (_, i) => {
      const holeNum = i + 1;
      const scores = rounds
        .map(r => r.holes[holeNum]?.score)
        .filter(s => s != null && s > 0);
      const avg = scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
      const par = getPar(holeNum);
      return {
        hole: `H${holeNum}`,
        holeNum,
        avg: parseFloat(avg.toFixed(2)),
        par,
        diff: parseFloat((avg - par).toFixed(2)),
        count: scores.length
      };
    });
  }, [rounds]);

  // ===================== パー別平均スコア =====================
  const parGroupData = useMemo(() => {
    if (rounds.length === 0) return [];
    const groups = { 3: [], 4: [], 5: [] };
    rounds.forEach(round => {
      for (let h = 1; h <= 18; h++) {
        const hole = round.holes[h];
        if (!hole || !hole.score) continue;
        const par = getPar(h);
        if (groups[par]) groups[par].push(hole.score - par);
      }
    });
    return Object.entries(groups).map(([par, diffs]) => ({
      par: `Par ${par}`,
      avg: diffs.length > 0 ? parseFloat((diffs.reduce((a, b) => a + b, 0) / diffs.length).toFixed(2)) : 0,
      count: diffs.length
    }));
  }, [rounds]);

  // ===================== レーダーチャート（スキルバランス） =====================
  const radarData = useMemo(() => {
    if (!overallStats) return [];
    const rs = overallStats;
    // 各スキルを0-100スケールに正規化
    const parOnPct = parseFloat(rs.parOnRate ?? 0);
    const fwPct = parseFloat(rs.fairwayRate ?? 0);
    // パット: 平均36パットを基準（低いほど良い）
    const puttScore = Math.max(0, Math.min(100, (36 - (rs.puttsPer18 ?? 36)) / 36 * 100 + 50));
    // OBなし率
    const { totalHoles } = rs;
    const obFreeRate = totalHoles > 0 ? ((totalHoles - rs.totalOB) / totalHoles * 100) : 100;
    // バンカー回避率
    const bunkerFreeRate = totalHoles > 0 ? ((totalHoles - rs.totalBunker) / totalHoles * 100) : 100;

    return [
      { skill: 'パーオン率', value: Math.min(100, parOnPct) },
      { skill: 'FWキープ率', value: Math.min(100, fwPct) },
      { skill: 'パット', value: Math.min(100, puttScore) },
      { skill: 'OB回避', value: Math.min(100, obFreeRate) },
      { skill: 'バンカー回避', value: Math.min(100, bunkerFreeRate) },
    ];
  }, [overallStats]);

  // ===================== 苦手ホール / 得意ホール =====================
  const holeRanking = useMemo(() => {
    if (holeAvgData.length === 0) return { worst: [], best: [] };
    const withData = holeAvgData.filter(h => h.count > 0);
    const sorted = [...withData].sort((a, b) => b.diff - a.diff);
    return {
      worst: sorted.slice(0, 3),
      best: sorted.slice(-3).reverse().map(h => ({ ...h, diff: h.diff }))
    };
  }, [holeAvgData]);

  // ===================== 描画 =====================
  if (rounds.length === 0) {
    return (
      <div className="score-analysis-page">
        <h1>📊 スコア分析</h1>
        <div className="analysis-empty">
          <p>分析データがありません。</p>
          <p>スコアを登録してから分析をご利用ください。</p>
          <button className="btn btn-primary" onClick={() => navigate('/manual-score')}>
            ✍️ スコアを登録する
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="score-analysis-page">
      <h1>📊 スコア分析</h1>

      {/* ===== 全体サマリー ===== */}
      <section className="analysis-section">
        <h2>🏆 全体サマリー</h2>
        <div className="summary-grid">
          <div className="summary-card accent-green">
            <span className="summary-label">ベストスコア</span>
            <span className="summary-value">{overallStats.bestScore}</span>
          </div>
          <div className="summary-card accent-blue">
            <span className="summary-label">平均スコア</span>
            <span className="summary-value">{overallStats.avgScore}</span>
          </div>
          <div className="summary-card accent-orange">
            <span className="summary-label">ワーストスコア</span>
            <span className="summary-value">{overallStats.worstScore}</span>
          </div>
          <div className="summary-card accent-purple">
            <span className="summary-label">平均パット</span>
            <span className="summary-value">{overallStats.avgPutts}</span>
          </div>
          <div className="summary-card accent-teal">
            <span className="summary-label">FWキープ率</span>
            <span className="summary-value">{formatPercent(overallStats.fairwayRate)}</span>
          </div>
          <div className="summary-card accent-red">
            <span className="summary-label">総ラウンド数</span>
            <span className="summary-value">{overallStats.totalRounds}</span>
          </div>
        </div>
        {overallStats.completeRounds < overallStats.totalRounds && (
          <p style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: '#888' }}>
            ※ スコアとパットは、18ホール完了した{overallStats.completeRounds}ラウンドで計算しています
          </p>
        )}
      </section>

      {/* ===== OUT / IN 比較 ===== */}
      {(overallStats.avgOut !== '-' || overallStats.avgIn !== '-') && (
        <section className="analysis-section">
          <h2>🔄 OUT / IN 比較</h2>
          <div className="out-in-compare">
            <div className="out-in-card">
              <span className="out-in-label">OUT (1〜9H)</span>
              <span className="out-in-value">{overallStats.avgOut}</span>
              <span className="out-in-par">Par 36</span>
            </div>
            <div className="out-in-divider">vs</div>
            <div className="out-in-card">
              <span className="out-in-label">IN (10〜18H)</span>
              <span className="out-in-value">{overallStats.avgIn}</span>
              <span className="out-in-par">Par 36</span>
            </div>
          </div>
        </section>
      )}

      {/* ===== スコア推移 ===== */}
      {trendData.length > 1 && (
        <section className="analysis-section">
          <h2>📈 スコア推移</h2>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis domain={['dataMin - 5', 'dataMax + 5']} />
                <Tooltip
                  formatter={(val, name) => {
                    const labels = { score: 'スコア', putts: 'パット', out: 'OUT', in: 'IN' };
                    return [val, labels[name] || name];
                  }}
                />
                <Legend />
                <Line type="monotone" dataKey="score" stroke="#667eea" strokeWidth={2} dot={{ r: 4 }} name="スコア" />
                <Line type="monotone" dataKey="putts" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} name="パット" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* ===== スコア分布 ===== */}
      {distributionData.length > 0 && (
        <section className="analysis-section">
          <h2>🎯 スコア分布</h2>
          <div className="distribution-row">
            <div className="chart-wrapper pie-wrapper">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={distributionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={90}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {distributionData.map((_, i) => (
                      <Cell key={i} fill={COLORS_PIE[i % COLORS_PIE.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="distribution-stats">
              <div className="dist-row"><span className="dist-dot" style={{ background: '#4ecdc4' }} />バーディ以下: <strong>{overallStats.birdieRate}%</strong></div>
              <div className="dist-row"><span className="dist-dot" style={{ background: '#ff6b6b' }} />パー: <strong>{overallStats.parRate}%</strong></div>
              <div className="dist-row"><span className="dist-dot" style={{ background: '#f8b500' }} />ボギー: <strong>{overallStats.bogeyRate}%</strong></div>
              <div className="dist-row"><span className="dist-dot" style={{ background: '#667eea' }} />ダブルボギー: <strong>{overallStats.doubleRate}%</strong></div>
              <div className="dist-row"><span className="dist-dot" style={{ background: '#e67e22' }} />トリプルボギー: <strong>{overallStats.tripleRate}%</strong></div>
              <div className="dist-row"><span className="dist-dot" style={{ background: '#e74c3c' }} />+4以上: <strong>{overallStats.quadPlusRate}%</strong></div>
            </div>
          </div>
        </section>
      )}

      {/* ===== パーオン率・ボギーオン率 ===== */}
      {holeOnRateData.length > 0 && overallStats && (
        <section className="analysis-section">
          <h2>🟢 パーオン率・ボギーオン率</h2>
          <div className="on-rate-summary">
            <div className="on-rate-card par-on">
              <span className="on-rate-label">パーオン率</span>
              <span className="on-rate-value">{formatPercent(overallStats.parOnRate)}</span>
              <span className="on-rate-desc">ショット数 ≤ Par - 2</span>
            </div>
            <div className="on-rate-card bogey-on">
              <span className="on-rate-label">ボギーオン率</span>
              <span className="on-rate-value">{formatPercent(overallStats.bogeyOnRate)}</span>
              <span className="on-rate-desc">ショット数 = Par - 1</span>
            </div>
            <div className="on-rate-card combined">
              <span className="on-rate-label">ボギーオン以上</span>
              <span className="on-rate-value">{formatPercent(overallStats.bogeyOnOrBetterRate)}</span>
              <span className="on-rate-desc">パーオン + ボギーオン</span>
            </div>
          </div>
          <h3 style={{ textAlign: 'center', margin: '1.5rem 0 0.5rem', color: '#555', fontSize: '1rem' }}>⛳ ホール別 パーオン率 / ボギーオン率</h3>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={holeOnRateData} barGap={0}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="hole" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  formatter={(val, name) => {
                    const labels = { parOnRate: 'パーオン率', bogeyOnRate: 'ボギーオン率' };
                    return [`${val}%`, labels[name] || name];
                  }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const d = payload[0].payload;
                    return (
                      <div style={{ background: '#fff', padding: '8px 12px', border: '1px solid #ddd', borderRadius: 6, fontSize: '0.85rem' }}>
                        <p style={{ margin: 0, fontWeight: 'bold' }}>{label} (Par {d.par})</p>
                        <p style={{ margin: '4px 0 0', color: '#38c172' }}>パーオン: {d.parOnRate}% ({d.parOnCount}/{d.total})</p>
                        <p style={{ margin: '4px 0 0', color: '#f59e0b' }}>ボギーオン: {d.bogeyOnRate}% ({d.bogeyOnCount}/{d.total})</p>
                      </div>
                    );
                  }}
                />
                <Legend />
                <Bar dataKey="parOnRate" fill="#38c172" name="パーオン率" radius={[4, 4, 0, 0]} />
                <Bar dataKey="bogeyOnRate" fill="#f59e0b" name="ボギーオン率" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="on-rate-table-wrapper">
            <table className="on-rate-table">
              <thead>
                <tr>
                  <th>Hole</th>
                  <th>Par</th>
                  <th>パーオン率</th>
                  <th>ボギーオン率</th>
                  <th>合計</th>
                  <th>データ数</th>
                </tr>
              </thead>
              <tbody>
                {holeOnRateData.map(h => (
                  <tr key={h.holeNum}>
                    <td className="hole-num-cell">{h.holeNum}</td>
                    <td>{h.par}</td>
                    <td style={{ color: '#38c172', fontWeight: 600 }}>{h.parOnRate}%</td>
                    <td style={{ color: '#f59e0b', fontWeight: 600 }}>{h.bogeyOnRate}%</td>
                    <td style={{ fontWeight: 600 }}>{(h.parOnRate + h.bogeyOnRate).toFixed(1)}%</td>
                    <td className="data-count">{h.total}R</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ===== スキルレーダー ===== */}
      {radarData.length > 0 && (
        <section className="analysis-section">
          <h2>🕸️ スキルバランス</h2>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="70%">
                <PolarGrid />
                <PolarAngleAxis dataKey="skill" tick={{ fontSize: 12 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} />
                <Radar name="スキル" dataKey="value" stroke="#667eea" fill="#667eea" fillOpacity={0.3} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* ===== ホール別平均スコア ===== */}
      <section className="analysis-section">
        <h2>⛳ ホール別 平均スコア vs パー</h2>
        <div className="chart-wrapper">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={holeAvgData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="hole" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 'auto']} />
              <Tooltip
                formatter={(val, name) => {
                  const labels = { avg: '平均スコア', par: 'パー' };
                  return [val, labels[name] || name];
                }}
              />
              <Legend />
              <Bar dataKey="par" fill="#c8e6c9" name="パー" radius={[4, 4, 0, 0]} />
              <Bar dataKey="avg" fill="#667eea" name="平均スコア" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* ===== パー別平均差 ===== */}
      {parGroupData.length > 0 && (
        <section className="analysis-section">
          <h2>📏 パー別 平均オーバー数</h2>
          <div className="par-group-cards">
            {parGroupData.map(pg => (
              <div key={pg.par} className={`par-group-card ${pg.avg > 1 ? 'weak' : pg.avg <= 0.3 ? 'strong' : ''}`}>
                <span className="pg-par">{pg.par}</span>
                <span className="pg-avg">{pg.avg > 0 ? '+' : ''}{pg.avg}</span>
                <span className="pg-count">{pg.count}ホール</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ===== 苦手ホール / 得意ホール ===== */}
      <section className="analysis-section">
        <h2>🔥 苦手 & 得意ホール</h2>
        <div className="hole-ranking-row">
          <div className="ranking-col">
            <h3>😰 苦手ホール</h3>
            {holeRanking.worst.map((h, i) => (
              <div key={h.holeNum} className="ranking-item worst" onClick={() => navigate(`/hole/${h.holeNum}`)}>
                <span className="rank">#{i + 1}</span>
                <span className="rank-hole">Hole {h.holeNum}</span>
                <span className="rank-info">Par {h.par} / 平均 {h.avg}</span>
                <span className="rank-diff">{h.diff >= 0 ? '+' : ''}{h.diff.toFixed(1)}</span>
              </div>
            ))}
          </div>
          <div className="ranking-col">
            <h3>💪 得意ホール</h3>
            {holeRanking.best.map((h, i) => (
              <div key={h.holeNum} className="ranking-item best" onClick={() => navigate(`/hole/${h.holeNum}`)}>
                <span className="rank">#{i + 1}</span>
                <span className="rank-hole">Hole {h.holeNum}</span>
                <span className="rank-info">Par {h.par} / 平均 {h.avg}</span>
                <span className="rank-diff">{h.diff >= 0 ? '+' : ''}{h.diff.toFixed(1)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== トラブル統計 ===== */}
      <section className="analysis-section">
        <h2>⚠️ トラブル統計（全ラウンド合計）</h2>
        <div className="trouble-cards">
          <div className="trouble-card ob">
            <span className="trouble-icon">🚫</span>
            <span className="trouble-label">OB</span>
            <span className="trouble-value">{overallStats.totalOB}回</span>
            <span className="trouble-avg">18Hあたり {(overallStats.totalOB / (overallStats.totalHoles || 1) * 18).toFixed(1)}</span>
          </div>
          <div className="trouble-card bunker">
            <span className="trouble-icon">🏖️</span>
            <span className="trouble-label">バンカー</span>
            <span className="trouble-value">{overallStats.totalBunker}回</span>
            <span className="trouble-avg">18Hあたり {(overallStats.totalBunker / (overallStats.totalHoles || 1) * 18).toFixed(1)}</span>
          </div>
          <div className="trouble-card penalty">
            <span className="trouble-icon">🟡</span>
            <span className="trouble-label">ペナルティ</span>
            <span className="trouble-value">{overallStats.totalPenalty}回</span>
            <span className="trouble-avg">18Hあたり {(overallStats.totalPenalty / (overallStats.totalHoles || 1) * 18).toFixed(1)}</span>
          </div>
        </div>
      </section>

      {/* ===== ナビゲーション ===== */}
      <div className="analysis-nav">
        <button className="btn btn-secondary" onClick={() => navigate('/')}>🏠 ホームへ</button>
        <button className="btn btn-secondary" onClick={() => navigate('/courses')}>⛳ コース分析へ</button>
      </div>
    </div>
  );
};

export default ScoreAnalysis;
