import React, { useState } from 'react';
import { SCORE_CLUBS, FW_OPTIONS } from '../../constants/shot';
import { COURSE } from '../../data/course';
import { loadRounds, saveRounds } from '../../storage/rounds';
import { toLocalDateString } from '../../utils/date';

/** 1ホール分のスコアを追加するフォーム */
const HoleScoreForm = ({ holeNumber }) => {
  // フォーム状態
  const [formData, setFormData] = useState({
    date: toLocalDateString(),
    score: '',
    putts: '',
    first_club: '',
    fairway_kept: '',
    ob_count: 0,
    bunker_count: 0,
    penalty_count: 0
  });

  // スコア追加
  const handleAddScore = () => {
    if (!formData.score) {
      alert('スコアを入力してください');
      return;
    }

    const rounds = loadRounds();
    
    // 新しいラウンドを作成するか、既存ラウンドに追加するか判定
    const existingRound = rounds.find(r => r.play_date === formData.date);
    
    if (existingRound) {
      // 既存ラウンドに追加
      existingRound.holes[holeNumber] = {
        score: parseInt(formData.score),
        putts: parseInt(formData.putts) || 0,
        first_club: formData.first_club,
        fairway_kept: formData.fairway_kept,
        ob_count: parseInt(formData.ob_count) || 0,
        bunker_count: parseInt(formData.bunker_count) || 0,
        penalty_count: parseInt(formData.penalty_count) || 0
      };
    } else {
      // 新しいラウンドを作成
      const newRound = {
        id: Date.now(),
        course_id: COURSE.id,
        course_name: COURSE.name,
        play_date: formData.date,
        holes: {
          [holeNumber]: {
            score: parseInt(formData.score),
            putts: parseInt(formData.putts) || 0,
            first_club: formData.first_club,
            fairway_kept: formData.fairway_kept,
            ob_count: parseInt(formData.ob_count) || 0,
            bunker_count: parseInt(formData.bunker_count) || 0,
            penalty_count: parseInt(formData.penalty_count) || 0
          }
        },
        created_at: new Date().toISOString()
      };
      rounds.push(newRound);
    }

    saveRounds(rounds);
    
    alert('スコアが保存されました！');
    
    // フォームをリセット
    setFormData({
      date: toLocalDateString(),
      score: '',
      putts: '',
      first_club: '',
      fairway_kept: '',
      ob_count: 0,
      bunker_count: 0,
      penalty_count: 0
    });
  };

  return (
    <section className="input-form-section">
      <h2>➕ スコアを追加</h2>
      <div className="input-form">
        <div className="form-group">
          <label>プレー日</label>
          <input 
            type="date" 
            value={formData.date}
            onChange={(e) => setFormData({...formData, date: e.target.value})}
          />
        </div>

        <div className="form-group">
          <label>スコア *</label>
          <input 
            type="number" 
            min="1" 
            max="12"
            value={formData.score}
            onChange={(e) => setFormData({...formData, score: e.target.value})}
            placeholder="スコアを入力"
          />
        </div>

        <div className="form-group">
          <label>パット</label>
          <input 
            type="number" 
            min="0" 
            max="12"
            value={formData.putts}
            onChange={(e) => setFormData({...formData, putts: e.target.value})}
            placeholder="パット数"
          />
        </div>

        <div className="form-group">
          <label>1打目クラブ</label>
          <select 
            value={formData.first_club}
            onChange={(e) => setFormData({...formData, first_club: e.target.value})}
          >
            <option value="">選択してください</option>
            {SCORE_CLUBS.map(club => (
              <option key={club} value={club}>{club}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>FWキープ</label>
          <select 
            value={formData.fairway_kept}
            onChange={(e) => setFormData({...formData, fairway_kept: e.target.value})}
          >
            <option value="">選択してください</option>
            {FW_OPTIONS.map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>OB</label>
          <input 
            type="number" 
            min="0" 
            max="3"
            value={formData.ob_count}
            onChange={(e) => setFormData({...formData, ob_count: parseInt(e.target.value) || 0})}
          />
        </div>

        <div className="form-group">
          <label>バンカー</label>
          <input 
            type="number" 
            min="0" 
            max="3"
            value={formData.bunker_count}
            onChange={(e) => setFormData({...formData, bunker_count: parseInt(e.target.value) || 0})}
          />
        </div>

        <div className="form-group">
          <label>ペナルティ</label>
          <input 
            type="number" 
            min="0" 
            max="3"
            value={formData.penalty_count}
            onChange={(e) => setFormData({...formData, penalty_count: parseInt(e.target.value) || 0})}
          />
        </div>

        <button onClick={handleAddScore} className="btn btn-primary btn-block">
          スコアを保存
        </button>
      </div>
    </section>
  );
};

export default HoleScoreForm;
