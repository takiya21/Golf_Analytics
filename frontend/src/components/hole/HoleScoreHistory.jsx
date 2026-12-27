import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

/** ホールの過去スコアの表と推移グラフ */
const HoleScoreHistory = ({ holeHistory }) => {
  if (holeHistory.length === 0) return null;

  // グラフ用データ
  const chartData = holeHistory.map((h, idx) => ({
    date: new Date(h.date).toLocaleDateString('ja-JP'),
    score: h.score,
    putts: h.putts,
    roundIndex: idx + 1
  }));

  return (
    <>
      <section className="score-history-summary-section">
        <h2>📋 過去のスコア</h2>
        <div className="table-container">
          <table className="summary-table">
            <thead>
              <tr>
                <th>日付</th>
                <th>スコア</th>
                <th>パット</th>
                <th>1打目</th>
                <th>FW</th>
                <th>OB</th>
                <th>Sand</th>
                <th>ペナ</th>
              </tr>
            </thead>
            <tbody>
              {holeHistory.map((record, idx) => (
                <tr key={idx}>
                  <td>{new Date(record.date).toLocaleDateString('ja-JP')}</td>
                  <td className="score-cell">{record.score}</td>
                  <td>{record.putts ?? '-'}</td>
                  <td>{record.first_club}</td>
                  <td>{record.fairway_kept}</td>
                  <td>{record.ob_count}</td>
                  <td>{record.bunker_count}</td>
                  <td>{record.penalty_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="graph-section">
        <h2>📈 スコア推移</h2>
        <div className="chart-container">
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="date" 
                angle={-45}
                textAnchor="end"
                height={80}
                tick={{ fontSize: 12 }}
              />
              <YAxis label={{ value: 'スコア', angle: -90, position: 'insideLeft' }} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#f5f5f5', border: '1px solid #ddd' }}
                formatter={(value) => value}
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="score" 
                stroke="#ff6b6b" 
                dot={{ fill: '#ff6b6b', r: 4 }}
                strokeWidth={2}
                name="スコア"
              />
              <Line 
                type="monotone" 
                dataKey="putts" 
                stroke="#4ecdc4" 
                dot={{ fill: '#4ecdc4', r: 4 }}
                strokeWidth={2}
                name="パット"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
    </>
  );
};

export default HoleScoreHistory;
