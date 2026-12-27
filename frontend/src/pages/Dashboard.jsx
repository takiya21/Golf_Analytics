import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import heroImage from '../assets/home-hero.jpg';
import DataBackup from '../components/DataBackup';
import ScoreCard from '../components/ScoreCard';
import { COURSE } from '../data/course';
import { loadRounds } from '../storage/rounds';
import { formatDateLabel } from '../utils/date';
import { formatPercent, summarizeHoles, summarizeRounds } from '../utils/roundStats';
import '../styles/dashboard.css';

const Dashboard = () => {
  // localStorage からラウンドデータを取得
  const rounds = useMemo(() => {
    const stored = loadRounds();
    return stored.sort((a, b) => new Date(a.play_date) - new Date(b.play_date));
  }, []);

  // 基本統計の計算
  const roundStats = useMemo(
    () => rounds.map(round => ({ ...round, ...summarizeHoles(round.holes) })),
    [rounds]
  );
  const stats = useMemo(() => summarizeRounds(roundStats), [roundStats]);
  const coursesPlayed = new Set(rounds.map(r => r.course_name)).size;

  // スコア推移グラフ用データ（18ホール完了したラウンドのみ）
  const chartData = useMemo(() => {
    return roundStats.filter(r => r.isComplete).map((r, idx) => ({
      date: new Date(r.play_date).toLocaleDateString('ja-JP'),
      score: r.totalScore,
      putts: r.totalPutts,
      scoreRest: Math.max(0, r.totalScore - r.totalPutts),
      roundIndex: idx + 1
    }));
  }, [roundStats]);

  // 最近のラウンド（最大5件）
  const recentRounds = useMemo(() => {
    return roundStats.slice(-5).reverse();
  }, [roundStats]);

  const lastRound = recentRounds[0];

  // カスタムラベルレンダー関数
  const renderLabel = (props) => {
    const { x, y, width, height, value } = props;
    return (
      <text
        x={x + width / 2}
        y={y + height / 2}
        fill="#fff"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize="12"
        fontWeight="bold"
      >
        {value}
      </text>
    );
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header" style={{ backgroundImage: `url(${heroImage})` }}>
        <h1>{COURSE.name}</h1>
        <Link to="/memo" className="home-record-btn">ラウンドを記録する</Link>
      </header>

      <div className="dashboard-container">
        <section className="last-round">
          {lastRound ? (
            <>
              <div className="last-round-head">
                <div>
                  <h2>前回のスコアカード</h2>
                  <p>{formatDateLabel(lastRound.play_date)}{!lastRound.isComplete && ` ${lastRound.holeCount}ホールまで`}</p>
                </div>
                <strong>{lastRound.totalScore}</strong>
              </div>
              <ScoreCard holes={lastRound.holes} />
            </>
          ) : (
            <>
              <h2>スコアカード</h2>
              <p>スコアを登録すると、ここに前回のスコアカードが出ます。</p>
            </>
          )}
          <Link to="/manual-score" className="link-more">終わったスコアを手で入力する</Link>
        </section>

        <section className="stats-summary">
          <h2>基本統計</h2>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">総ラウンド数</div>
              <div className="stat-value">{stats.totalRounds}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">平均スコア</div>
              <div className="stat-value">{stats.avgScore}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">平均パット数</div>
              <div className="stat-value">{stats.avgPutts}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">FWキープ率</div>
              <div className="stat-value">{formatPercent(stats.fairwayRate)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">ベストスコア</div>
              <div className="stat-value">{stats.bestScore}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">プレーコース数</div>
              <div className="stat-value">{coursesPlayed}</div>
            </div>
          </div>
          {stats.completeRounds < stats.totalRounds && (
            <p style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: '#888' }}>
              ※ スコアとパットは、18ホール完了した{stats.completeRounds}ラウンドで計算しています
            </p>
          )}
        </section>

        {chartData.length > 0 && (
          <section className="score-trend-section">
            <h2>スコア推移</h2>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fontSize: 12 }}
                  />
                  <YAxis />
                  <Tooltip 
                    cursor={{ fill: 'rgba(31, 107, 63, 0.1)' }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length > 0) {
                        const data = payload[0].payload;
                        return (
                          <div style={{ backgroundColor: '#fff', padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }}>
                            <p style={{ margin: '0', fontSize: '12px' }}>{data.date}</p>
                            <p style={{ margin: '4px 0 0 0', fontSize: '12px', fontWeight: 'bold' }}>スコア: {data.score}</p>
                            <p style={{ margin: '4px 0 0 0', fontSize: '12px', fontWeight: 'bold' }}>パット: {data.putts}</p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar 
                    dataKey="putts" 
                    fill="#f59e0b"
                    stackId="stack1"
                    radius={[0, 0, 0, 0]}
                    label={renderLabel}
                  />
                  <Bar 
                    dataKey="scoreRest" 
                    fill="#1f6b3f"
                    stackId="stack1"
                    radius={[8, 8, 0, 0]}
                    label={renderLabel}
                  />
                </BarChart>
              </ResponsiveContainer>
              <div style={{ textAlign: 'center', marginTop: '1rem', fontSize: '12px', color: '#999' }}>
                下段：パット数（オレンジ） / 上段：スコア（青）
              </div>
            </div>
          </section>
        )}

        <section className="recent-rounds">
          <div className="section-header-row">
            <h2>最近のラウンド</h2>
            <Link to="/rounds" className="btn btn-secondary btn-sm">ラウンド履歴</Link>
          </div>
          {recentRounds.length > 0 ? (
            <>
              <div className="rounds-preview">
                {recentRounds.map(round => (
                  <Link key={round.id} to={`/rounds/${round.id}`} className="round-preview-card" style={{ textDecoration: 'none', color: 'inherit' }}>
                    <div className="round-preview-info">
                      <h3>{round.course_name || 'Unknown Course'}</h3>
                      <p className="date">{round.play_date}</p>
                      <p className="score">スコア: {round.totalScore}{!round.isComplete && `（${round.holeCount}ホール）`}</p>
                      <p className="putts">パット: {round.totalPutts}</p>
                    </div>
                  </Link>
                ))}
              </div>
              {stats.totalRounds > 5 && (
                <Link to="/rounds" className="link-more">すべてのラウンドを表示</Link>
              )}
            </>
          ) : (
            <p>ラウンドデータがありません。スコアを登録してください。</p>
          )}
        </section>

        <DataBackup />
      </div>
    </div>
  );
};

export default Dashboard;
