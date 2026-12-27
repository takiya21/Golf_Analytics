import React from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { toScoreDistribution } from '../../utils/holeStats';

const COLORS = ['#4ecdc4', '#ff6b6b', '#95e1d3', '#f8b500', '#e67e22', '#e74c3c'];

/** スコア分布の円グラフ */
const ScoreDistributionChart = ({ stats }) => {
  const data = toScoreDistribution(stats);
  if (data.length === 0) return null;

  return (
    <section className="score-distribution-section">
      <h2>📊 スコア分布</h2>
      <div className="chart-container pie-chart-container">
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ name, value, percent }) => `${name} ${value} (${(percent * 100).toFixed(0)}%)`}
              outerRadius={100}
              innerRadius={60}
              fill="#8884d8"
              dataKey="value"
            >
              {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};

export default ScoreDistributionChart;
