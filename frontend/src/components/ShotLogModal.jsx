import React, { useState, useEffect } from 'react';
import { CLUBS, PENALTIES, POSITIONS, SLOPES, SHOT_RESULTS, shotTypeOf } from '../constants/shot';

/**
 * ショット入力モーダル
 * 新規登録 / 編集の両モードに対応。
 * editingShot が渡されると編集モードになり、既存データをプリフィルする。
 */
/**
 * @param {boolean}  isOpen
 * @param {Function} onClose
 * @param {Function} onSave       - 新規: (shotData) => void / 編集: (shotData) => void
 * @param {number}   shotNumber
 * @param {object}   position     - { lat, lng }
 * @param {object|null} editingShot - 編集対象（null なら新規モード）
 * @param {Function|null} onDelete - 編集モード時の削除コールバック
 */
const ShotLogModal = ({ isOpen, onClose, onSave, shotNumber, position, editingShot, onDelete }) => {
  const [club, setClub] = useState('');
  const [slopes, setSlopes] = useState([]);
  const [positionType, setPositionType] = useState('');
  const [shotResult, setShotResult] = useState('');
  const [penalty, setPenalty] = useState('');
  const [memo, setMemo] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isEditMode = !!editingShot;

  // モーダルが開いた/editingShotが変わったときにフィールドを初期化
  useEffect(() => {
    if (!isOpen) {
      setConfirmDelete(false);
      return;
    }
    if (editingShot) {
      // 編集モード: 既存データをプリフィル
      setClub(editingShot.club || '');
      setSlopes(editingShot.slopes || []);
      setPositionType(editingShot.positionType || '');
      setShotResult(editingShot.shotResult || '');
      setPenalty(editingShot.penalty || '');
      setMemo(editingShot.memo || '');
    } else {
      // 新規モード
      setClub('');
      setSlopes([]);
      setPositionType(shotNumber === 1 ? 'tee' : '');
      setShotResult('');
      setPenalty('');
      setMemo('');
    }
    setConfirmDelete(false);
  }, [isOpen, editingShot, shotNumber]);

  if (!isOpen) return null;

  // 傾斜のトグル（複数選択対応）
  const toggleSlope = (value) => {
    setSlopes((prev) => {
      if (value === 'flat') {
        return prev.includes('flat') ? [] : ['flat'];
      }
      const withoutFlat = prev.filter((s) => s !== 'flat');
      if (withoutFlat.includes(value)) {
        return withoutFlat.filter((s) => s !== value);
      }
      return [...withoutFlat, value];
    });
  };

  const handleSave = () => {
    if (!club) {
      alert('クラブを選択してください');
      return;
    }
    onSave({
      number: shotNumber,
      pos: position,
      club,
      slopes,
      positionType,
      shotResult,
      memo: memo.trim(),
      lie: POSITIONS[positionType]?.label || '',
      penalty,
      shotType: shotTypeOf({ penalty, club, positionType }),
    });
  };

  const handleCancel = () => {
    onClose();
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    if (onDelete) onDelete();
  };

  return (
    <div className="shotlog-modal-overlay" onClick={handleCancel}>
      <div className="shotlog-modal-content" onClick={(e) => e.stopPropagation()}>
        {/* ヘッダー */}
        <div className={`shotlog-modal-header ${isEditMode ? 'shotlog-modal-header-edit' : ''}`}>
          <h3>ショット #{shotNumber} {isEditMode ? '編集' : '記録'}</h3>
          <button className="shotlog-modal-close" onClick={handleCancel} aria-label="閉じる">✕</button>
        </div>

        {/* 位置情報 */}
        <div className="shotlog-modal-position">
          <span className="shotlog-pos-text">
            {position ? `${position.lat.toFixed(6)}, ${position.lng.toFixed(6)}` : '位置不明'}
          </span>
        </div>

        {/* メモ */}
        <div className="shotlog-modal-section">
          <label className="shotlog-modal-label" htmlFor="shotlog-memo">メモ</label>
          <textarea
            id="shotlog-memo"
            className="shotlog-memo-input"
            rows={2}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
          />
        </div>

        {/* クラブ選択 */}
        <div className="shotlog-modal-section">
          <label className="shotlog-modal-label">使用クラブ *</label>
          <div className="shotlog-club-grid">
            {CLUBS.map((c) => (
              <button
                key={c}
                className={`shotlog-club-btn ${club === c ? 'active' : ''}`}
                onClick={() => setClub(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* 地点状況（単一選択） */}
        <div className="shotlog-modal-section">
          <label className="shotlog-modal-label">地点状況</label>
          <div className="shotlog-position-grid">
            {/* 「OB/ペナ」は罰打の欄に置き換えた。以前の記録を開いたときだけ出す */}
            {Object.entries(POSITIONS).filter(([value]) => value !== 'ob_penalty' || editingShot?.positionType === value).map(([value, p]) => (
              <button
                key={value}
                className={`shotlog-position-btn ${positionType === value ? 'active' : ''}`}
                onClick={() => setPositionType(value)}
              >
                <span className="shotlog-position-text">{p.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 傾斜（複数選択チェックボックス） */}
        <div className="shotlog-modal-section">
          <label className="shotlog-modal-label">傾斜 <span className="shotlog-label-hint">（複数選択可）</span></label>
          <div className="shotlog-slope-grid">
            {Object.entries(SLOPES).map(([value, s]) => {
              const checked = slopes.includes(value);
              return (
                <label
                  key={value}
                  className={`shotlog-slope-checkbox ${checked ? 'checked' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSlope(value)}
                  />
                  <span className="shotlog-slope-check-mark">{checked ? '✓' : ''}</span>
                  <span className="shotlog-slope-text">{s.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* ショット結果（単一選択） */}
        <div className="shotlog-modal-section">
          <label className="shotlog-modal-label">ショット結果</label>
          <div className="shotlog-result-grid">
            {Object.entries(SHOT_RESULTS).map(([value, r]) => (
              <button
                key={value}
                className={`shotlog-result-btn ${shotResult === value ? 'active' : ''} shotlog-result-${value}`}
                onClick={() => setShotResult(shotResult === value ? '' : value)}
              >
                <span className="shotlog-result-text">{r.label}{r.side && `(${r.side})`}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 罰打（単一選択） */}
        <div className="shotlog-modal-section">
          <label className="shotlog-modal-label">OB・罰打 <span className="shotlog-label-hint">（このショットがOBなどになったとき）</span></label>
          <div className="shotlog-penalty-grid">
            {Object.entries(PENALTIES).map(([value, p]) => (
              <button
                key={value}
                className={`shotlog-position-btn ${penalty === value ? 'active' : ''}`}
                aria-pressed={penalty === value}
                onClick={() => setPenalty(penalty === value ? '' : value)}
              >
                <span className="shotlog-position-text">{p.label}</span>
                <span className="shotlog-position-text">+{p.strokes}打</span>
              </button>
            ))}
          </div>
        </div>

        {/* アクションボタン */}
        <div className="shotlog-modal-actions">
          {isEditMode && onDelete && (
            <button
              className={`shotlog-btn-delete ${confirmDelete ? 'shotlog-btn-delete-confirm' : ''}`}
              onClick={handleDelete}
            >
              {confirmDelete ? '本当に削除' : '削除'}
            </button>
          )}
          <button className="shotlog-btn-cancel" onClick={handleCancel}>キャンセル</button>
          <button className="shotlog-btn-save" onClick={handleSave}>
            {isEditMode ? '更新する' : '記録する'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ShotLogModal;
