import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';
import { CHART_COLORS, SHOT_RESULTS, isPutt, isOb, isScorable } from '../constants/shot';
import { getPar } from '../data/course';
import { loadShotLog } from '../storage/shotLogs';
import { formatDateLabel } from '../utils/date';
import { analyzeClubs, analyzePositions, analyzeSlopes, analyzeResults, withDistances } from '../utils/shotStats';
import '../styles/shotAnalysisPage.css';

/**
 * ショット分析ページ（トップレベル）
 * 全18ホールのショットログを集約し、全ラウンド/各ラウンドで分析
 */
const ShotAnalysisPage = () => {
  const navigate = useNavigate();

  // 全18ホールのショットログを読み込み
  const allHoleShotLogs = useMemo(() => {
    const result = {};
    for (let h = 1; h <= 18; h++) result[h] = loadShotLog(h);
    return result;
  }, []);

  // 全日付一覧（降順）
  const allDates = useMemo(() => {
    const dateSet = new Set();
    Object.values(allHoleShotLogs).forEach((holeDateMap) => {
      Object.keys(holeDateMap).forEach((d) => {
        if (holeDateMap[d] && holeDateMap[d].length > 0) {
          dateSet.add(d);
        }
      });
    });
    return [...dateSet].sort((a, b) => b.localeCompare(a));
  }, [allHoleShotLogs]);

  // 選択中のラウンド日付 (null = 全ラウンド)
  const [selectedRound, setSelectedRound] = useState(null);

  // 各日付ごとのホール数とショット数
  const roundSummaries = useMemo(() => {
    return allDates.map((date) => {
      let totalShots = 0;
      let holeCount = 0;
      for (let h = 1; h <= 18; h++) {
        const holeData = allHoleShotLogs[h];
        if (holeData && holeData[date] && holeData[date].length > 0) {
          holeCount++;
          totalShots += holeData[date].length;
        }
      }
      return { date, holeCount, totalShots };
    });
  }, [allDates, allHoleShotLogs]);

  // フィルタ後の全ショット（飛距離 + ホール番号付き）
  const filteredShots = useMemo(() => {
    const result = [];
    for (let h = 1; h <= 18; h++) {
      const holeData = allHoleShotLogs[h];
      if (!holeData) continue;
      const dates = selectedRound ? [selectedRound] : Object.keys(holeData);
      dates.forEach((date) => {
        const shots = holeData[date];
        if (!shots || shots.length === 0) return;
        withDistances(shots).forEach((shot) => result.push({ ...shot, _date: date, _hole: h }));
      });
    }
    return result;
  }, [allHoleShotLogs, selectedRound]);

  // ── ホール別スコア（選択ラウンド） ──
  const holeScores = useMemo(() => {
    const dates = selectedRound ? [selectedRound] : allDates;
    const holesMap = {};
    for (let h = 1; h <= 18; h++) {
      const holeData = allHoleShotLogs[h];
      if (!holeData) continue;
      dates.forEach((date) => {
        const shots = holeData[date];
        if (!shots || !isScorable(shots)) return;
        if (!holesMap[h]) holesMap[h] = [];
        holesMap[h].push({
          date,
          shotCount: shots.length,
          puttCount: shots.filter(isPutt).length,
        });
      });
    }
    return holesMap;
  }, [allHoleShotLogs, selectedRound, allDates]);

  const clubAnalysis = useMemo(() => analyzeClubs(filteredShots), [filteredShots]);
  const positionAnalysis = useMemo(() => analyzePositions(filteredShots), [filteredShots]);
  const slopeAnalysis = useMemo(() => analyzeSlopes(filteredShots), [filteredShots]);

  // 傾斜別 積み上げチャート用データ
  const slopeStackedData = useMemo(() => {
    return slopeAnalysis.map((s) => {
      const row = { name: `${s.icon}${s.label}` };
      s.resultBreakdown.forEach((rb) => { row[rb.label] = rb.rate; });
      return row;
    });
  }, [slopeAnalysis]);

  // 傾斜チャートで使う結果ラベル一覧
  const slopeResultKeys = useMemo(() => {
    const keySet = new Set();
    slopeAnalysis.forEach((s) => s.resultBreakdown.forEach((rb) => keySet.add(rb.label)));
    // SHOT_RESULTS 順で並べる
    const order = Object.values(SHOT_RESULTS).map(r => r.label);
    return order.filter(l => keySet.has(l));
  }, [slopeAnalysis]);

  const resultAnalysis = useMemo(() => analyzeResults(filteredShots), [filteredShots]);

  // ── 全体サマリー ──
  const overallSummary = useMemo(() => {
    if (filteredShots.length === 0) return null;
    const dateSet = new Set(filteredShots.map(s => s._date));
    const holeSet = new Set(filteredShots.map(s => s._hole));
    const puttCount = filteredShots.filter(isPutt).length;
    const obCount = filteredShots.filter(isOb).length;
    return {
      totalShots: filteredShots.length,
      roundCount: dateSet.size,
      holeCount: holeSet.size,
      puttCount,
      obCount,
    };
  }, [filteredShots]);

  // ── ホール別スコアカード ──
  const holeScoreCards = useMemo(() => {
    const cards = [];
    for (let h = 1; h <= 18; h++) {
      const scores = holeScores[h] || [];
      if (scores.length === 0) continue;
      const avgScore = Math.round(scores.reduce((s, r) => s + r.shotCount, 0) / scores.length * 10) / 10;
      const avgPutts = Math.round(scores.reduce((s, r) => s + r.puttCount, 0) / scores.length * 10) / 10;
      const best = Math.min(...scores.map(s => s.shotCount));
      const par = getPar(h);
      const diff = +(avgScore - par).toFixed(1);
      const scoreSD = scores.length >= 2
        ? +(Math.sqrt(scores.reduce((sum, r) => sum + (r.shotCount - avgScore) ** 2, 0) / scores.length)).toFixed(1)
        : 0;
      const puttSD = scores.length >= 2
        ? +(Math.sqrt(scores.reduce((sum, r) => sum + (r.puttCount - avgPutts) ** 2, 0) / scores.length)).toFixed(1)
        : 0;
      cards.push({ hole: h, par, avgScore, avgPutts, best, diff, scoreSD, puttSD, rounds: scores.length });
    }
    return cards;
  }, [holeScores]);

  // ── ホール別レーダーチャートデータ ──
  const radarData = useMemo(() => {
    return holeScoreCards.map((c) => ({
      hole: `H${c.hole}`,
      スコア差: c.diff,
    }));
  }, [holeScoreCards]);

  // データなし
  if (allDates.length === 0) {
    return (
      <div className="sap-page">
        <div className="sap-header">
          <h1 className="sap-title">📊 ショット分析</h1>
        </div>
        <div className="sap-empty">
          <div className="sap-empty-icon">🏌️</div>
          <p>ショットログデータがありません</p>
          <p className="sap-empty-hint">
            ホール詳細画面のコースマップタブでショットを記録すると、<br />
            ここで全ラウンドの分析結果を確認できます
          </p>
          <button className="sap-btn-primary" onClick={() => navigate('/courses')}>
            コース分析へ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="sap-page">
      {/* ── ヘッダー ── */}
      <div className="sap-header">
        <h1 className="sap-title">📊 ショット分析</h1>
        <p className="sap-subtitle">
          全{allDates.length}ラウンド / {filteredShots.length}ショット
        </p>
      </div>

      {/* ── ラウンド選択 ── */}
      <div className="sap-round-selector">
        <button
          className={`sap-round-tab ${selectedRound === null ? 'active' : ''}`}
          onClick={() => setSelectedRound(null)}
        >
          📋 全ラウンド
        </button>
        {roundSummaries.map((rs) => (
          <button
            key={rs.date}
            className={`sap-round-tab ${selectedRound === rs.date ? 'active' : ''}`}
            onClick={() => setSelectedRound(rs.date)}
          >
            <span className="sap-round-date">{formatDateLabel(rs.date)}</span>
            <span className="sap-round-meta">{rs.holeCount}H / {rs.totalShots}打</span>
          </button>
        ))}
      </div>

      {/* ── 全体サマリー ── */}
      {overallSummary && (
        <section className="sap-section">
          <h2 className="sap-section-title">🏆 サマリー</h2>
          <div className="sap-summary-grid">
            <div className="sap-summary-card">
              <span className="sap-summary-value">{overallSummary.totalShots}</span>
              <span className="sap-summary-label">総ショット数</span>
            </div>
            <div className="sap-summary-card">
              <span className="sap-summary-value">{overallSummary.roundCount}</span>
              <span className="sap-summary-label">ラウンド数</span>
            </div>
            <div className="sap-summary-card">
              <span className="sap-summary-value">{overallSummary.holeCount}</span>
              <span className="sap-summary-label">記録ホール</span>
            </div>
            <div className="sap-summary-card">
              <span className="sap-summary-value">{overallSummary.puttCount}</span>
              <span className="sap-summary-label">パット数</span>
            </div>
            <div className="sap-summary-card warn">
              <span className="sap-summary-value">{overallSummary.obCount}</span>
              <span className="sap-summary-label">OB/ペナ</span>
            </div>
          </div>
        </section>
      )}

      {/* ── ホール別スコアカード ── */}
      {holeScoreCards.length > 0 && (
        <section className="sap-section">
          <h2 className="sap-section-title">⛳ ホール別スコア</h2>
          <div className="sap-hole-table">
            <div className="sap-hole-table-header">
              <span>Hole</span>
              <span>Par</span>
              <span>平均</span>
              <span>SD</span>
              <span>Best</span>
              <span>差</span>
              <span>パット</span>
              <span>SD</span>
            </div>
            {holeScoreCards.map((c) => (
              <div
                key={c.hole}
                className={`sap-hole-table-row ${c.diff <= 0 ? 'good' : c.diff >= 2 ? 'bad' : ''}`}
                onClick={() => navigate(`/hole/${c.hole}`)}
              >
                <span className="sap-hole-num">H{c.hole}</span>
                <span>{c.par}</span>
                <span className="sap-hole-avg">{c.avgScore}</span>
                <span className="sap-hole-sd">{c.scoreSD > 0 ? `±${c.scoreSD}` : '-'}</span>
                <span className="sap-hole-best">{c.best}</span>
                <span className={`sap-hole-diff ${c.diff <= 0 ? 'under' : 'over'}`}>
                  {c.diff > 0 ? '+' : ''}{c.diff}
                </span>
                <span>{c.avgPutts}</span>
                <span className="sap-hole-sd">{c.puttSD > 0 ? `±${c.puttSD}` : '-'}</span>
              </div>
            ))}
          </div>

          {/* レーダーチャート */}
          {radarData.length >= 3 && (
            <div className="sap-chart-container">
              <h3>ホール別 Par差</h3>
              <ResponsiveContainer width="100%" height={280}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="rgba(255,255,255,0.15)" />
                  <PolarAngleAxis dataKey="hole" tick={{ fill: 'rgba(255,255,255,0.7)', fontSize: 10 }} />
                  <PolarRadiusAxis tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }} />
                  <Radar name="スコア差" dataKey="スコア差" stroke="#667eea" fill="#667eea" fillOpacity={0.3} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {/* ── クラブ別分析 ── */}
      {clubAnalysis.length > 0 && (
        <section className="sap-section">
          <h2 className="sap-section-title">🏌️ クラブ別分析</h2>
          <div className="sap-table">
            <div className="sap-table-header seven-col">
              <span>クラブ</span>
              <span>回数</span>
              <span>平均</span>
              <span>SD</span>
              <span>最大</span>
              <span>Good</span>
              <span>ミス</span>
            </div>
            {clubAnalysis.map((item) => (
              <div key={item.club} className="sap-table-row seven-col">
                <span className="sap-cell-name">{item.club}</span>
                <span>{item.count}</span>
                <span className="sap-cell-highlight">{item.avg > 0 ? `${item.avg}yd` : '-'}</span>
                <span className="sap-cell-sd">{item.stdDev > 0 ? `±${item.stdDev}` : '-'}</span>
                <span>{item.max > 0 ? `${item.max}yd` : '-'}</span>
                <span className="sap-cell-good">{item.goodRate}%</span>
                <span className="sap-cell-miss">{item.missRate}%</span>
              </div>
            ))}
          </div>

          {clubAnalysis.filter(c => c.avg > 0).length > 0 && (
            <div className="sap-chart-container">
              <h3>📊 クラブ別平均飛距離</h3>
              <ResponsiveContainer width="100%" height={Math.max(200, clubAnalysis.filter(c => c.avg > 0).length * 36)}>
                <BarChart data={clubAnalysis.filter(c => c.avg > 0)} layout="vertical" margin={{ left: 10, right: 20, top: 5, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.7)', fontSize: 11 }} unit="yd" />
                  <YAxis type="category" dataKey="club" tick={{ fill: 'rgba(255,255,255,0.9)', fontSize: 12 }} width={40} />
                  <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 8 }} formatter={(v) => [`${v} yd`, '平均飛距離']} />
                  <Bar dataKey="avg" radius={[0, 4, 4, 0]}>
                    {clubAnalysis.filter(c => c.avg > 0).map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {/* ── 地点状況別分析 ── */}
      {positionAnalysis.length > 0 && (
        <section className="sap-section">
          <h2 className="sap-section-title">📍 地点状況別分析</h2>
          <div className="sap-cards-grid">
            {positionAnalysis.map((item) => (
              <div key={item.position} className="sap-stat-card">
                <div className="sap-stat-card-head">
                  <span className="sap-stat-icon">{item.icon}</span>
                  <span className="sap-stat-name">{item.label}</span>
                  <span className="sap-stat-count">{item.count}回</span>
                </div>
                <div className="sap-stat-bar">
                  <div className="sap-stat-bar-fill" style={{ width: `${item.goodRate}%` }} />
                </div>
                <div className="sap-stat-footer">
                  <span>👍 Good: {item.goodRate}%</span>
                  {Object.entries(item.results).filter(([k]) => k !== 'good' && k !== 'cup_in').length > 0 && (
                    <span className="sap-stat-detail">
                      {Object.entries(item.results).filter(([k]) => k !== 'good' && k !== 'cup_in')
                        .map(([k, v]) => { const i = SHOT_RESULTS[k]; return i ? `${i.icon}${v}` : ''; }).join(' ')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="sap-chart-container">
            <h3>地点状況の割合</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={positionAnalysis.map(p => ({ name: `${p.icon} ${p.label}`, value: p.count }))} dataKey="value" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                  {positionAnalysis.map((_, i) => (<Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />))}
                </Pie>
                <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* ── 傾斜別分析 ── */}
      {slopeAnalysis.length > 0 && (
        <section className="sap-section">
          <h2 className="sap-section-title">⛰️ 傾斜別分析</h2>

          {/* サマリーテーブル */}
          <div className="sap-table">
            <div className="sap-table-header four-col">
              <span>傾斜</span>
              <span>回数</span>
              <span>Good率</span>
              <span>ミス率</span>
            </div>
            {slopeAnalysis.map((item) => (
              <div key={item.slope} className="sap-table-row four-col">
                <span className="sap-cell-name">{item.icon} {item.label}</span>
                <span>{item.count}回</span>
                <span className="sap-cell-good">{item.goodRate}%</span>
                <span className="sap-cell-miss">{item.missRate}%</span>
              </div>
            ))}
          </div>

          {/* 傾斜別ショット結果内訳カード */}
          <div className="sap-slope-detail-list">
            {slopeAnalysis.map((item) => (
              <div key={item.slope} className="sap-slope-detail-card">
                <div className="sap-slope-detail-head">
                  <span className="sap-slope-detail-title">{item.icon} {item.label}</span>
                  <span className="sap-slope-detail-count">{item.count}回</span>
                </div>
                {/* 積み上げバー */}
                <div className="sap-slope-stacked-bar">
                  {item.resultBreakdown.map((rb) => (
                    rb.rate > 0 && (
                      <div
                        key={rb.result}
                        className="sap-slope-stacked-segment"
                        style={{ width: `${rb.rate}%`, backgroundColor: rb.color }}
                        title={`${rb.icon} ${rb.label}: ${rb.rate}%`}
                      />
                    )
                  ))}
                </div>
                {/* 結果ラベル一覧 */}
                <div className="sap-slope-detail-results">
                  {item.resultBreakdown.map((rb) => (
                    <span key={rb.result} className="sap-slope-result-tag" style={{ borderColor: rb.color }}>
                      {rb.icon} {rb.label} <strong>{rb.rate}%</strong> ({rb.count})
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* 傾斜×結果 積み上げ棒グラフ */}
          {slopeStackedData.length > 0 && slopeResultKeys.length > 0 && (
            <div className="sap-chart-container">
              <h3>傾斜別ショット結果率</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={slopeStackedData} layout="vertical" margin={{ left: 10, right: 20, top: 5, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.7)', fontSize: 11 }} unit="%" domain={[0, 100]} />
                  <YAxis type="category" dataKey="name" tick={{ fill: 'rgba(255,255,255,0.9)', fontSize: 11 }} width={75} />
                  <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 8 }} formatter={(v) => [`${v}%`]} />
                  {slopeResultKeys.map((key) => {
                    const entry = Object.values(SHOT_RESULTS).find(r => r.label === key);
                    return <Bar key={key} dataKey={key} stackId="a" fill={entry ? entry.color : '#999'} />;
                  })}
                  <Legend wrapperStyle={{ color: 'rgba(255,255,255,0.7)', fontSize: 11 }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {/* ── ショット結果分析 ── */}
      {resultAnalysis.length > 0 && (
        <section className="sap-section">
          <h2 className="sap-section-title">🎯 ショット結果分析</h2>
          <div className="sap-result-grid">
            {resultAnalysis.map((item) => (
              <div key={item.result} className="sap-result-card" style={{ borderLeftColor: item.color }}>
                <span className="sap-result-name">{item.name}</span>
                <span className="sap-result-count">{item.count}回</span>
                <div className="sap-result-bar">
                  <div className="sap-result-bar-fill" style={{ width: `${item.percentage}%`, backgroundColor: item.color }} />
                </div>
                <span className="sap-result-pct">{item.percentage}%</span>
              </div>
            ))}
          </div>

          <div className="sap-chart-container">
            <h3>結果の分布</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={resultAnalysis} dataKey="count" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                  {resultAnalysis.map((item, i) => (<Cell key={i} fill={item.color} />))}
                </Pie>
                <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
    </div>
  );
};

export default ShotAnalysisPage;
