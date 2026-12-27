import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toLocalDateString } from '../utils/date';
import { collectHoles } from '../utils/holeInput';
import { parseCount } from '../utils/number';
import { CLUBS, FW_OPTIONS, clubLabel } from '../constants/shot';
import { COURSE } from '../data/course';
import { loadRounds, saveRounds } from '../storage/rounds';
import '../styles/manualScore.css';

const ManualScore = () => {
  const navigate = useNavigate();
  const [playDate, setPlayDate] = useState(toLocalDateString());
  const [roundData, setRoundData] = useState({});

  // ホール毎のデータを更新
  const updateHoleData = (holeNumber, field, value) => {
    setRoundData(prev => ({
      ...prev,
      [holeNumber]: {
        ...(prev[holeNumber] || {}),
        [field]: value
      }
    }));
  };

  // データを localStorage に保存
  const handleSubmit = () => {
    const { holes, missing } = collectHoles(roundData);
    if (missing.length > 0) {
      alert(`${missing.join('・')}番のスコアが未入力です。スコアを入れるか、そのホールの入力を消してください`);
      return;
    }
    if (!playDate || Object.keys(holes).length === 0) {
      alert('プレー日と、1ホール以上のスコアを入力してください');
      return;
    }

    const rounds = loadRounds();
    const sameDay = rounds.find(r => r.play_date === playDate);
    if (sameDay && window.confirm(
      `${playDate} のラウンドは既にあります。\nOK: 入力したホールを既存のラウンドに上書きする\nキャンセル: 別のラウンドとして保存する`
    )) {
      Object.assign(sameDay.holes, holes);
    } else {
      rounds.push({
        id: Date.now(),
        course_id: COURSE.id,
        course_name: COURSE.name,
        play_date: playDate,
        holes,
        created_at: new Date().toISOString()
      });
    }
    if (!saveRounds(rounds)) return;

    alert(`${playDate} のラウンドデータが保存されました！`);
    navigate('/');
  };

  return (
    <div className="manual-score-page">
      <h1>スコアを手動入力</h1>
      <Link to="/memo" className="memo-entry-link">ラウンド中に音声メモで記録する</Link>
      
      <div className="form-header">
        <div className="form-group">
          <label>コース</label>
          <input type="text" value={COURSE.name} disabled />
        </div>

        <div className="form-group">
          <label>プレー日</label>
          <input 
            type="date" 
            value={playDate} 
            onChange={(e) => setPlayDate(e.target.value)} 
          />
        </div>
      </div>

      <div className="scores-table">
        <table>
          <thead>
            <tr>
              <th>Hole</th>
              <th>Par</th>
              <th>スコア</th>
              <th>パット</th>
              <th>1打目</th>
              <th>FWキープ</th>
              <th>OB</th>
              <th>Sand</th>
              <th>Penalty</th>
            </tr>
          </thead>
          <tbody>
            {COURSE.holes.map(hole => (
              <tr key={hole.hole_number}>
                <td className="hole-col">{hole.hole_number}</td>
                <td className="par-col">{hole.par}</td>
                <td>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={roundData[hole.hole_number]?.score ?? ''}
                    onChange={(e) => updateHoleData(hole.hole_number, 'score', parseCount(e.target.value))}
                    placeholder="-"
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    max="12"
                    value={roundData[hole.hole_number]?.putts ?? ''}
                    onChange={(e) => updateHoleData(hole.hole_number, 'putts', parseCount(e.target.value))}
                    placeholder="-"
                  />
                </td>
                <td>
                  <select
                    value={roundData[hole.hole_number]?.first_club || ''}
                    onChange={(e) => updateHoleData(hole.hole_number, 'first_club', e.target.value)}
                  >
                    <option value="">-</option>
                    {CLUBS.map(club => (
                      <option key={club} value={club}>{clubLabel(club)}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <select
                    value={roundData[hole.hole_number]?.fairway_kept || ''}
                    onChange={(e) => updateHoleData(hole.hole_number, 'fairway_kept', e.target.value)}
                  >
                    <option value="">-</option>
                    {FW_OPTIONS.map(option => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    max="3"
                    value={roundData[hole.hole_number]?.ob_count ?? ''}
                    onChange={(e) => updateHoleData(hole.hole_number, 'ob_count', parseCount(e.target.value))}
                    placeholder="0"
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    max="3"
                    value={roundData[hole.hole_number]?.bunker_count ?? ''}
                    onChange={(e) => updateHoleData(hole.hole_number, 'bunker_count', parseCount(e.target.value))}
                    placeholder="0"
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    max="3"
                    value={roundData[hole.hole_number]?.penalty_count ?? ''}
                    onChange={(e) => updateHoleData(hole.hole_number, 'penalty_count', parseCount(e.target.value))}
                    placeholder="0"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="button-group">
        <button onClick={handleSubmit} className="btn btn-primary">保存する</button>
        <button onClick={() => navigate(-1)} className="btn btn-secondary">戻る</button>
      </div>
    </div>
  );
};

export default ManualScore;
