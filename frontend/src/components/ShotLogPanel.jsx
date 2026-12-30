import React, { useMemo, useState } from 'react';
import { PENALTIES, POSITIONS, SLOPES, SHOT_RESULTS, countStrokes, isHoledOut, isScorable } from '../constants/shot';
import { shotTags } from '../utils/shotTags';
import { shotDistanceYards } from '../utils/geo';

/**
 * ショットログパネル
 * 記録された全ショットの一覧と、クラブ別平均飛距離を表示
 * 各ショットをタップで編集、スワイプ/ボタンで削除
 */
const ShotLogPanel = ({ shots, onToggleHoleOut, onDeleteShot, onClearAll, onEditShot, selectedDates, dateColorMap }) => {
  // 複数日付表示中か
  const isMultiDate = selectedDates && selectedDates.length > 1;

  // 各ショットの飛距離を計算（同じ日付の次の地点までの距離）
  const shotsWithDistance = useMemo(() => {
    return shots.map((shot, idx) => {
      let distance = null;
      // 次のショットが同じ日付の場合のみ距離を計算
      if (idx < shots.length - 1) {
        const next = shots[idx + 1];
        if (shot._date === next._date) {
          distance = shotDistanceYards(shot, next);
        }
      }
      return { ...shot, distance };
    });
  }, [shots]);

  // クラブ別平均飛距離の算出
  const clubStats = useMemo(() => {
    const clubMap = {};
    shotsWithDistance.forEach((shot) => {
      if (shot.distance !== null && shot.shotType === 'normal' && shot.club !== 'PT') {
        if (!clubMap[shot.club]) {
          clubMap[shot.club] = { total: 0, count: 0, distances: [] };
        }
        clubMap[shot.club].total += shot.distance;
        clubMap[shot.club].count += 1;
        clubMap[shot.club].distances.push(shot.distance);
      }
    });
    return Object.entries(clubMap)
      .map(([club, data]) => ({
        club,
        avg: Math.round(data.total / data.count),
        max: Math.max(...data.distances),
        min: Math.min(...data.distances),
        count: data.count,
      }))
      .sort((a, b) => b.avg - a.avg);
  }, [shotsWithDistance]);

  // 合計距離
  const totalDistance = useMemo(() => {
    return shotsWithDistance.reduce((sum, s) => sum + (s.distance || 0), 0);
  }, [shotsWithDistance]);

  const date = shots[0]?._date;
  const holedOut = isHoledOut(shots, date);
  // 印を付け始める前の日の記録は、常にホールアウト済みなので取り消せない
  const canToggleHoleOut = !holedOut || !isHoledOut([{}], date);

  // ショット種別のアイコンと色
  const shotTypeInfo = {
    normal: { label: '通常', color: '#1f6b3f' },
    ob: { label: 'OB', color: '#e74c3c' },
    penalty: { label: 'ペナ', color: '#f39c12' },
    putt: { label: 'パット', color: '#4a574e' },
  };

  // ライのアイコン（後方互換用）

  if (shots.length === 0) {
    return (
      <div className="shotlog-panel">
        <div className="shotlog-panel-header">
          <h3>ショットログ</h3>
        </div>
        <div className="shotlog-empty">
          <p>まだショットが記録されていません</p>
          <p className="shotlog-empty-hint">
            マップ上の「現在地を記録」ボタンまたはマップをタップして地点を登録しましょう
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="shotlog-panel">
      {/* ヘッダー */}
      <div className="shotlog-panel-header">
        <h3>ショットログ ({countStrokes(shots)}打){isMultiDate && <span className="shotlog-header-date"> - {selectedDates.length}日分</span>}</h3>
        {onClearAll && (
          <button className="shotlog-clear-btn" onClick={onClearAll}>
            全消去
          </button>
        )}
      </div>

      {/* ホールアウト（1日分を表示しているときだけ） */}
      {!isMultiDate && (
        <div className="shotlog-hole-out">
          <p>
            {!holedOut ? 'ホールアウトすると、スコアに反映されます'
              : isScorable(shots, date) ? 'ホールアウト済み'
              : 'ホールアウト済み。クラブを入力するとスコアに反映されます'}
          </p>
          {canToggleHoleOut && (
            <button type="button" onClick={() => onToggleHoleOut(date)}>{holedOut ? '取り消す' : 'ホールアウト'}</button>
          )}
        </div>
      )}

      {/* 合計距離 */}
      <div className="shotlog-total-distance">
        <span className="shotlog-total-label">合計飛距離</span>
        <span className="shotlog-total-value">{totalDistance} yd</span>
      </div>

      {/* ショット一覧 */}
      <div className="shotlog-list">
        {shotsWithDistance.map((shot, idx) => {
          // 日付が変わったらセパレーター表示（複数日付時）
          const showDateHeader = isMultiDate && (idx === 0 || shot._date !== shotsWithDistance[idx - 1]._date);
          const typeInfo = shotTypeInfo[shot.shotType] || shotTypeInfo.normal;
          // 地点状況: 新フィールド優先、後方互換でlieを使用
          const posInfo = shot.positionType
            ? POSITIONS[shot.positionType]
            : null;
          const posLabel = posInfo
            ? `${posInfo.short}`
            : (shot.lie ? shot.lie : '');
          // 傾斜
          const slopeLabels = (shot.slopes && shot.slopes.length > 0)
            ? shot.slopes.map((sv) => SLOPES[sv] || { short: sv })
            : [];
          // ショット結果
          const extraTags = shotTags({ ...shot, shotResult: '' }).filter(({ key }) => !['club', 'lie', 'slope'].includes(key));
          const resInfo = shot.shotResult ? SHOT_RESULTS[shot.shotResult] : null;

          return (
            <React.Fragment key={idx}>
              {showDateHeader && (
                <div className="shotlog-date-group-header">
                  <span
                    className="shotlog-date-group-dot"
                    style={{ backgroundColor: (dateColorMap && dateColorMap[shot._date]) || '#1f6b3f' }}
                  />
                  <span className="shotlog-date-group-text">{shot._date}</span>
                </div>
              )}
              <div className={`shotlog-item shotlog-item-${shot.shotType}`}>
              {/* 日付カラーインジケーター（複数日付表示時） */}
              {isMultiDate && dateColorMap && shot._date && (
                <div
                  className="shotlog-item-date-bar"
                  style={{ backgroundColor: dateColorMap[shot._date] || '#1f6b3f' }}
                  title={shot._date}
                />
              )}
              <div className="shotlog-item-number">
                <span className="shotlog-number-badge">❶❷❸❹❺❻❼❽❾❿⓫⓬⓭⓮⓯⓰⓱⓲</span>
                <span className="shotlog-number-circle">{shot.number}</span>
              </div>
              <div className="shotlog-item-details">
                {/* 1行目: クラブ + 地点 + 種別 */}
                <div className="shotlog-item-top">
                  <span className="shotlog-club-badge">{shot.club || 'クラブ未入力'}</span>
                  {posLabel && <span className="shotlog-lie-badge">{posLabel}</span>}
                  <span
                    className="shotlog-type-badge"
                    style={{ backgroundColor: typeInfo.color }}
                  >
                    {shot.penalty ? `${PENALTIES[shot.penalty].label} +${PENALTIES[shot.penalty].strokes}` : typeInfo.label}
                  </span>
                </div>
                {/* 2行目: 傾斜 + ショット結果 */}
                {(slopeLabels.length > 0 || resInfo) && (
                  <div className="shotlog-item-meta">
                    {slopeLabels.length > 0 && (
                      <span className="shotlog-slope-badges">
                        {slopeLabels.map((sl, i) => (
                          <span key={i} className="shotlog-slope-tag">{sl.short}</span>
                        ))}
                      </span>
                    )}
                    {resInfo && (
                      <span
                        className="shotlog-result-tag"
                        style={{ backgroundColor: resInfo.color }}
                      >
                        {resInfo.short}
                      </span>
                    )}
                  </div>
                )}
                {extraTags.length > 0 && (
                  <div className="shotlog-item-meta shotlog-slope-badges">
                    {extraTags.map(({ key, text }) => <span key={key} className="shotlog-slope-tag">{text}</span>)}
                  </div>
                )}
                {shot.memo && <div className="shotlog-item-memo">{shot.memo}</div>}
                {/* 3行目: 飛距離 */}
                {shot.distance !== null && (
                  <div className="shotlog-item-distance">
                    <strong>{shot.distance} yd</strong>
                  </div>
                )}
              </div>
              <div className="shotlog-item-actions">
                {onEditShot && (
                  <button
                    className="shotlog-edit-btn"
                    onClick={() => onEditShot(idx, shot)}
                    title="編集"
                  >
                    編集
                  </button>
                )}
                {onDeleteShot && (
                  <button
                    className="shotlog-delete-btn"
                    onClick={() => {
                      if (window.confirm(`ショット #${shot.number} を削除しますか？`)) {
                        onDeleteShot(idx);
                      }
                    }}
                    title="削除"
                  >
                    削除
                  </button>
                )}
              </div>
            </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* クラブ別平均飛距離 */}
      {clubStats.length > 0 && (
        <div className="shotlog-club-stats">
          <h4>クラブ別飛距離</h4>
          <div className="shotlog-club-stats-table">
            <div className="shotlog-club-stats-header">
              <span>クラブ</span>
              <span>平均</span>
              <span>最大</span>
              <span>最小</span>
              <span>回数</span>
            </div>
            {clubStats.map((cs) => (
              <div key={cs.club} className="shotlog-club-stats-row">
                <span className="shotlog-club-stats-name">{cs.club}</span>
                <span className="shotlog-club-stats-avg">{cs.avg} yd</span>
                <span className="shotlog-club-stats-max">{cs.max} yd</span>
                <span className="shotlog-club-stats-min">{cs.min} yd</span>
                <span className="shotlog-club-stats-count">{cs.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ShotLogPanel;
