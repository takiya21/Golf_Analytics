import React from 'react';
import { formatPercent } from '../../utils/roundStats';

/** ホールの成績統計（スコア別・パーオン率・FWキープ） */
const HoleStatsTable = ({ stats }) => (
    <section className="stats-section">
      <h2>📊 成績統計</h2>
    <div className="stats-table-wrapper">
      <div className="stats-summary-row">
        <div className="stats-summary-item">
          <span className="stats-summary-label">ベストスコア</span>
          <span className="stats-summary-value">{stats.bestScore}</span>
        </div>
        <div className="stats-summary-item">
          <span className="stats-summary-label">平均スコア</span>
          <span className="stats-summary-value">{stats.avgScore}</span>
        </div>
        <div className="stats-summary-item">
          <span className="stats-summary-label">平均パット</span>
          <span className="stats-summary-value">{stats.avgPutts}</span>
        </div>
        <div className="stats-summary-item">
          <span className="stats-summary-label">ラウンド数</span>
          <span className="stats-summary-value">{stats.roundCount}</span>
        </div>
      </div>

      <div className="stats-transposed-container">
        {stats.roundCount > 0 && (
          <>
            <div className="stats-transposed-section">
              <h3>スコア別成績</h3>
              <table className="stats-table-transposed">
                <thead>
                  <tr>
                    <th>バーディ以下</th>
                    <th>パー</th>
                    <th>ボギー</th>
                    <th>ダブル</th>
                    <th>トリプル</th>
                    <th>＋４以上</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="stats-percentage">{stats.birdieOrBetter.percentage}%</td>
                    <td className="stats-percentage">{stats.par.percentage}%</td>
                    <td className="stats-percentage">{stats.bogey.percentage}%</td>
                    <td className="stats-percentage">{stats.doubleBogey.percentage}%</td>
                    <td className="stats-percentage">{stats.tripleBogey.percentage}%</td>
                    <td className="stats-percentage">{stats.extraBogey.percentage}%</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="stats-transposed-section">
              <h3>成績統計</h3>
              <table className="stats-table-transposed">
                <thead>
                  <tr>
                    <th>パーオン率</th>
                    <th>ボギーオン率</th>
                    <th>OB</th>
                    <th>バンカー</th>
                    <th>ペナルティ</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="stats-percentage">{formatPercent(stats.parOnRate)}</td>
                    <td className="stats-percentage">{formatPercent(stats.bogeyOnRate)}</td>
                    <td className="stats-percentage">{stats.totalOB.percentage}%</td>
                    <td className="stats-percentage">{stats.totalBunker.percentage}%</td>
                    <td className="stats-percentage">{stats.totalPenalty.percentage}%</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {stats.fairwayCount > 0 && (
              <div className="stats-transposed-section">
                <h3>FW統計</h3>
                <table className="stats-table-transposed">
                  <thead>
                    <tr>
                      <th>FWキープ</th>
                      <th>左</th>
                      <th>右</th>
                      <th>ショート</th>
                      <th>外れ</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="stats-percentage">{formatPercent(stats.fairwayKeptRate)}</td>
                      <td className="stats-percentage">{formatPercent(stats.fairwayLeftRate)}</td>
                      <td className="stats-percentage">{formatPercent(stats.fairwayRightRate)}</td>
                      <td className="stats-percentage">{formatPercent(stats.fairwayShortRate)}</td>
                      <td className="stats-percentage">{formatPercent(stats.fairwayMissRate)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  </section>
);

export default HoleStatsTable;
