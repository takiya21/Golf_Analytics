import React, { useState, useEffect, useRef } from 'react';
import { CLUBS, GRASS, OUTCOMES, PENALTIES, POSITIONS, SLOPES, SHOT_RESULTS, WINDS, shotTypeOf } from '../constants/shot';
import { markHandEdits, readMemo } from '../utils/readMemo';

/** 複数選べる項目の選択・解除。none（平坦・無風）は、ほかの値と同時に選べない */
const toggleValue = (values, value, none) => {
  if (values.includes(value)) return values.filter((v) => v !== value);
  return value === none ? [value] : [...values.filter((v) => v !== none), value];
};

const CheckGrid = ({ options, values, onToggle }) => (
  <div className="shotlog-slope-grid">
    {Object.entries(options).map(([value, { label }]) => {
      const checked = values.includes(value);
      return (
        <label key={value} className={`shotlog-slope-checkbox ${checked ? 'checked' : ''}`}>
          <input type="checkbox" checked={checked} onChange={() => onToggle(value)} />
          <span className="shotlog-slope-check-mark">{checked ? '✓' : ''}</span>
          <span className="shotlog-slope-text">{label}</span>
        </label>
      );
    })}
  </div>
);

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
 * @param {string} focus - 開いたときに見せる欄（utils/shotTags.js の key）
 */
const ShotLogModal = ({ isOpen, onClose, onSave, shotNumber, position, editingShot, onDelete, focus }) => {
  const [club, setClub] = useState('');
  const [slopes, setSlopes] = useState([]);
  const [positionType, setPositionType] = useState('');
  const [shotResult, setShotResult] = useState('');
  const [penalty, setPenalty] = useState('');
  const [remainingYd, setRemainingYd] = useState('');
  const [grass, setGrass] = useState([]);
  const [wind, setWind] = useState([]);
  const [target, setTarget] = useState('');
  const [outcomes, setOutcomes] = useState([]);
  const contentRef = useRef(null);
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
    setRemainingYd(editingShot?.remainingYd ?? '');
    setGrass(editingShot?.grass || []);
    setWind(editingShot?.wind || []);
    setTarget(editingShot?.target || '');
    setOutcomes(editingShot?.outcomes || []);
    setConfirmDelete(false);
  }, [isOpen, editingShot, shotNumber]);

  useEffect(() => {
    if (isOpen && focus) contentRef.current?.querySelector(`[data-field="${focus}"]`)?.scrollIntoView({ block: 'start' });
  }, [isOpen, focus]);

  if (!isOpen) return null;

  const handleSave = () => {
    // メモだけで記録したショットは、クラブが分からないままでも、ほかの項目を直せるようにする
    if (!club && (!isEditMode || editingShot.club)) {
      alert('クラブを選択してください');
      return;
    }
    const data = {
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
      remainingYd: Number(remainingYd) || null,
      grass,
      wind,
      target: target.trim(),
      outcomes,
    };
    onSave(isEditMode ? { ...data, sources: markHandEdits(editingShot, data) } : data);
  };

  // メモから読み取れた項目だけを画面に入れる。保存するまでは記録に反映しない
  const handleReadMemo = () => {
    const read = readMemo(memo, { number: shotNumber });
    if (read.club) setClub(read.club);
    if (read.remainingYd) setRemainingYd(read.remainingYd);
    if (read.positionType) setPositionType(read.positionType);
    if (read.slopes.length > 0) setSlopes(read.slopes);
    if (read.grass.length > 0) setGrass(read.grass);
    if (read.wind.length > 0) setWind(read.wind);
    if (read.target) setTarget(read.target);
    if (read.shotResult) setShotResult(read.shotResult);
    if (read.outcomes.length > 0) setOutcomes(read.outcomes);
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
      <div className="shotlog-modal-content" ref={contentRef} onClick={(e) => e.stopPropagation()}>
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
          {memo.trim() && (
            <button type="button" className="shotlog-read-memo-btn" onClick={handleReadMemo}>メモから各項目に入れる</button>
          )}
        </div>

        {/* クラブ選択 */}
        <div className="shotlog-modal-section" data-field="club">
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

        <div className="shotlog-modal-section" data-field="remaining">
          <label className="shotlog-modal-label" htmlFor="shotlog-remaining">残りヤード</label>
          <input
            id="shotlog-remaining"
            className="shotlog-memo-input"
            type="number"
            inputMode="numeric"
            min="1"
            value={remainingYd}
            onChange={(e) => setRemainingYd(e.target.value)}
          />
        </div>

        {/* 地点状況（単一選択） */}
        <div className="shotlog-modal-section" data-field="lie">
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

        {/* 傾斜・芝・風（複数選択） */}
        <div className="shotlog-modal-section" data-field="slope">
          <span className="shotlog-modal-label">傾斜 <span className="shotlog-label-hint">（複数選択可）</span></span>
          <CheckGrid options={SLOPES} values={slopes} onToggle={(v) => setSlopes((prev) => toggleValue(prev, v, 'flat'))} />
        </div>
        <div className="shotlog-modal-section" data-field="grass">
          <span className="shotlog-modal-label">芝 <span className="shotlog-label-hint">（複数選択可）</span></span>
          <CheckGrid options={GRASS} values={grass} onToggle={(v) => setGrass((prev) => toggleValue(prev, v))} />
        </div>
        <div className="shotlog-modal-section" data-field="wind">
          <span className="shotlog-modal-label">風 <span className="shotlog-label-hint">（複数選択可）</span></span>
          <CheckGrid options={WINDS} values={wind} onToggle={(v) => setWind((prev) => toggleValue(prev, v, 'none'))} />
        </div>
        <div className="shotlog-modal-section" data-field="target">
          <label className="shotlog-modal-label" htmlFor="shotlog-target">狙い</label>
          <input id="shotlog-target" className="shotlog-memo-input" value={target} onChange={(e) => setTarget(e.target.value)} />
        </div>

        {/* ショット結果（単一選択） */}
        <div className="shotlog-modal-section" data-field="result">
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

        <div className="shotlog-modal-section">
          <span className="shotlog-modal-label">行き先 <span className="shotlog-label-hint">（複数選択可）</span></span>
          <CheckGrid options={OUTCOMES} values={outcomes} onToggle={(v) => setOutcomes((prev) => toggleValue(prev, v))} />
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
