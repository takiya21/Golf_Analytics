import React, { useState } from 'react';
import { CLUBS, FW_OPTIONS, clubLabel } from '../../constants/shot';
import { COURSE } from '../../data/course';
import { loadRounds, saveRounds } from '../../storage/rounds';
import { toLocalDateString } from '../../utils/date';
import { parseCount } from '../../utils/number';

const emptyForm = () => ({
  date: toLocalDateString(),
  score: '',
  putts: '',
  first_club: '',
  fairway_kept: '',
  ob_count: 0,
  bunker_count: 0,
  penalty_count: 0,
});

/** 1ホール分のスコアを追加するフォーム。保存後に onSaved を呼ぶ */
const HoleScoreForm = ({ holeNumber, onSaved }) => {
  const [formData, setFormData] = useState(emptyForm);

  const handleAddScore = () => {
    const score = parseCount(formData.score);
    if (!formData.date || !score) {
      alert('プレー日とスコアを入力してください');
      return;
    }

    const rounds = loadRounds();
    const round = rounds.find(r => r.play_date === formData.date);
    if (round?.holes[holeNumber]?.score
      && !window.confirm(`${formData.date} のホール ${holeNumber} は記録済みです。上書きしますか？`)) return;

    const hole = {
      score,
      putts: parseCount(formData.putts),
      first_club: formData.first_club,
      fairway_kept: formData.fairway_kept,
      ob_count: formData.ob_count,
      bunker_count: formData.bunker_count,
      penalty_count: formData.penalty_count,
    };
    if (round) {
      round.holes[holeNumber] = hole;
    } else {
      rounds.push({
        id: Date.now(),
        course_id: COURSE.id,
        course_name: COURSE.name,
        play_date: formData.date,
        holes: { [holeNumber]: hole },
        created_at: new Date().toISOString(),
      });
    }
    if (!saveRounds(rounds)) return;

    onSaved();
    alert('スコアが保存されました！');
    setFormData(emptyForm());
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
            {CLUBS.map(club => (
              <option key={club} value={club}>{clubLabel(club)}</option>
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
