import React, { useState, useMemo, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import GpsNavigation from '../components/GpsNavigation';
import GreenDetailPopup from '../components/GreenDetailPopup';
import ShotAnalysis from '../components/ShotAnalysis';
import HoleStatsTable from '../components/hole/HoleStatsTable';
import ScoreDistributionChart from '../components/hole/ScoreDistributionChart';
import HoleScoreForm from '../components/hole/HoleScoreForm';
import HoleScoreHistory from '../components/hole/HoleScoreHistory';
import { getHole } from '../data/course';
import { useShotLog } from '../hooks/useShotLog';
import { loadRounds } from '../storage/rounds';
import { calcHoleStats } from '../utils/holeStats';
import '../styles/holeDetail.css';
import '../styles/gpsNavigation.css';
import '../styles/shotLog.css';
import '../styles/shotAnalysis.css';

const HoleDetail = () => {
  const navigate = useNavigate();
  const { holeId } = useParams();

  const currentHoleNumber = parseInt(holeId);
  const hole = getHole(currentHoleNumber);

  // ローカルストレージからこのホールの履歴データを取得
  const [rounds, setRounds] = useState(loadRounds);
  const refreshRounds = useCallback(() => setRounds(loadRounds()), []);

  const holeHistory = useMemo(() => {
    return rounds
      .flatMap(round => {
        const holeData = round.holes[currentHoleNumber];
        if (!holeData || !holeData.score) return [];
        return {
          date: round.play_date,
          score: holeData.score,
          putts: holeData.putts,
          first_club: holeData.first_club || '-',
          fairway_kept: holeData.fairway_kept || '-',
          ob_count: holeData.ob_count || 0,
          bunker_count: holeData.bunker_count || 0,
          penalty_count: holeData.penalty_count || 0
        };
      })
      .sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [rounds, currentHoleNumber]);

  const stats = useMemo(() => calcHoleStats(holeHistory, hole?.par), [holeHistory, hole]);

  // グリーン攻略図ポップアップ状態
  const [isGreenPopupOpen, setIsGreenPopupOpen] = useState(false);
  const handleGreenTap = useCallback(() => setIsGreenPopupOpen(true), []);
  const handleGreenClose = useCallback(() => setIsGreenPopupOpen(false), []);

  // タブ切り替え状態
  const [activeTab, setActiveTab] = useState('map');

  const {
    shotLogByDate, shotLog, selectedDates, availableDates, shotCountByDate, isAllSelected, nextShotNumber,
    handleToggleDate, handleToggleAllDates, handleAddShot, handleDeleteShot, handleEditShot, handleClearShots,
  } = useShotLog(currentHoleNumber, refreshRounds);

  if (!hole) {
    return (
      <div className="hole-detail-page">
        <h1>ホール詳細</h1>
        <div style={{ padding: '2rem', textAlign: 'center', color: '#999' }}>
          <p>ホール情報が見つかりません</p>
          <button onClick={() => navigate('/courses')} className="btn btn-primary">
            コース選択に戻る
          </button>
        </div>
      </div>
    );
  }

  const prevHole = hole.hole_number > 1 ? hole.hole_number - 1 : null;
  const nextHole = hole.hole_number < 18 ? hole.hole_number + 1 : null;

  return (
    <div className="hole-detail-page hole-detail-tabbed">
      <div className="hole-detail-container">

        {/* ===== コースマップ タブ ===== */}
        {activeTab === 'map' && (
          <>
            {/* ホールナビゲーション（マップ上部） */}
            <div className="navigation-buttons map-top-nav">
              {prevHole ? (
                <button className="btn btn-secondary" onClick={() => navigate(`/hole/${prevHole}`)}>
                  ← Hole {prevHole}
                </button>
              ) : <span />}
              <button className="btn btn-tertiary" onClick={() => navigate('/courses')}>
                コース一覧
              </button>
              {nextHole ? (
                <button className="btn btn-secondary" onClick={() => navigate(`/hole/${nextHole}`)}>
                  Hole {nextHole} →
                </button>
              ) : <span />}
            </div>

            <GpsNavigation
              holeNumber={hole.hole_number}
              par={hole.par}
              yardage={hole.yardage}
              onGreenTap={handleGreenTap}
              shots={shotLog}
              nextShotNumber={nextShotNumber}
              onAddShot={handleAddShot}
              onDeleteShot={handleDeleteShot}
              onEditShot={handleEditShot}
              onClearShots={handleClearShots}
              selectedDates={selectedDates}
              availableDates={availableDates}
              shotCountByDate={shotCountByDate}
              isAllSelected={isAllSelected}
              onToggleDate={handleToggleDate}
              onToggleAllDates={handleToggleAllDates}
            />

            {/* スコア詳細カード */}
            <div className="hole-score-summary-card">
              <div className="hole-score-summary-header">
                <span className="hole-score-summary-title">Hole {hole.hole_number}</span>
                <span className="hole-score-summary-par">Par {hole.par} / {hole.yardage}yd</span>
              </div>
              {stats.roundCount > 0 ? (
                <div className="hole-score-summary-stats">
                  <div className="hole-score-mini-stat">
                    <span className="mini-stat-value">{stats.bestScore}</span>
                    <span className="mini-stat-label">ベスト</span>
                  </div>
                  <div className="hole-score-mini-stat">
                    <span className="mini-stat-value">{stats.avgScore}</span>
                    <span className="mini-stat-label">平均</span>
                  </div>
                  <div className="hole-score-mini-stat">
                    <span className="mini-stat-value">{stats.avgPutts}</span>
                    <span className="mini-stat-label">Avg パット</span>
                  </div>
                  <div className="hole-score-mini-stat">
                    <span className="mini-stat-value">{stats.roundCount}</span>
                    <span className="mini-stat-label">ラウンド</span>
                  </div>
                </div>
              ) : (
                <p className="hole-score-summary-empty">まだスコアデータがありません</p>
              )}
              <button
                className="hole-score-detail-btn"
                onClick={() => setActiveTab('score')}
              >
                📊 スコア詳細を見る
              </button>
            </div>
          </>
        )}

        {/* ===== スコア入力 タブ ===== */}
        {activeTab === 'score' && (
          <div className="hole-content">
            {/* コースマップへ戻るボタン */}
            <div className="tab-switch-banner">
              <button
                className="tab-switch-btn to-map"
                onClick={() => setActiveTab('map')}
              >
                🗺️ コースマップを見る
              </button>
            </div>

            <HoleStatsTable stats={stats} />
            <ScoreDistributionChart stats={stats} />
            <HoleScoreForm holeNumber={currentHoleNumber} onSaved={refreshRounds} />
            <HoleScoreHistory holeHistory={holeHistory} />

          {/* ホールナビゲーション */}
          <div className="navigation-buttons">
            {prevHole && (
              <button className="btn btn-secondary" onClick={() => navigate(`/hole/${prevHole}`)}>
                ← Hole {prevHole}
              </button>
            )}
            <button className="btn btn-tertiary" onClick={() => navigate('/courses')}>
              コース一覧
            </button>
            {nextHole && (
              <button className="btn btn-secondary" onClick={() => navigate(`/hole/${nextHole}`)}>
                Hole {nextHole} →
              </button>
            )}
          </div>
          </div>
        )}

        {/* ===== ショット分析 タブ ===== */}
        {activeTab === 'analysis' && (
          <>
            <div className="tab-switch-banner">
              <button
                className="tab-switch-btn to-map"
                onClick={() => setActiveTab('map')}
              >
                🗺️ コースマップを見る
              </button>
            </div>
            <div className="shot-analysis-wrapper">
              <h2 className="shot-analysis-page-title">📊 Hole {hole.hole_number} ショット分析</h2>
              <ShotAnalysis
                shotLogByDate={shotLogByDate}
              />
            </div>
          </>
        )}

      </div>

      {/* ===== 下部タブバー ===== */}
      <div className="hole-tab-bar">
        <button
          className={`hole-tab-btn ${activeTab === 'map' ? 'active' : ''}`}
          onClick={() => setActiveTab('map')}
        >
          <span className="hole-tab-icon">🗺️</span>
          <span className="hole-tab-label">コースマップ</span>
        </button>
        <button
          className={`hole-tab-btn ${activeTab === 'score' ? 'active' : ''}`}
          onClick={() => setActiveTab('score')}
        >
          <span className="hole-tab-icon">📝</span>
          <span className="hole-tab-label">スコア入力</span>
        </button>
        <button
          className={`hole-tab-btn ${activeTab === 'analysis' ? 'active' : ''}`}
          onClick={() => setActiveTab('analysis')}
        >
          <span className="hole-tab-icon">📊</span>
          <span className="hole-tab-label">ショット分析</span>
        </button>
      </div>

      {/* グリーン攻略図ポップアップ */}
      <GreenDetailPopup
        holeNumber={hole.hole_number}
        par={hole.par}
        yardage={hole.yardage}
        isOpen={isGreenPopupOpen}
        onClose={handleGreenClose}
      />
    </div>
  );
};

export default HoleDetail;
