import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ShotLogModal from '../components/ShotLogModal';
import { COURSE, getHole } from '../data/course';
import { useCurrentPosition } from '../hooks/useCurrentPosition';
import { useShotLog } from '../hooks/useShotLog';
import { findLastRecordedHole } from '../storage/shotLogs';
import { toLocalDateString } from '../utils/date';
import { appendMemo, isSpeechSupported, startSpeech } from '../utils/speech';
import '../styles/shotLog.css';
import '../styles/roundMemo.css';

const LOW_ACCURACY_M = 20;
const noop = () => {};
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const formatTime = (iso) => new Date(iso).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });

const positionText = (shot) => {
  if (!shot.pos) return '📍 位置なし';
  if (shot.accuracy == null) return '📍 位置あり';
  return `📍 誤差 約${shot.accuracy}m${shot.accuracy > LOW_ACCURACY_M ? ' ⚠️' : ''}`;
};

/** 1ホール分の記録。ホールを変えると作り直される */
const HoleMemo = ({ holeNumber, capture }) => {
  const {
    shotLog: shots, handleAddShot, handleUpdateShot, handleEditShot, handleDeleteShot,
  } = useShotLog(holeNumber, noop);
  const [listeningId, setListeningId] = useState(null);
  const [speechError, setSpeechError] = useState(null);
  const [editing, setEditing] = useState(null); // { index, shot }
  const speechRef = useRef(null);
  const canSpeak = isSpeechSupported();

  useEffect(() => () => speechRef.current?.abort(), []);

  const listen = (id, memo) => {
    setSpeechError(null);
    try {
      speechRef.current = startSpeech({
        onText: (text) => handleUpdateShot(id, { memo: appendMemo(memo, text) }),
        onError: setSpeechError,
        onEnd: () => setListeningId(null),
      });
      setListeningId(id);
    } catch {
      setSpeechError('音声認識を始められませんでした。メモ欄に入力してください。');
    }
  };

  const attachPosition = (id) => capture(({ pos, accuracy }) => handleUpdateShot(id, { pos, accuracy }));

  // 聞き取りに失敗しても残るよう、先に時刻と位置をショットとして保存する
  const record = () => {
    const id = newId();
    handleAddShot({
      id, recordedAt: new Date().toISOString(), pos: null, accuracy: null, memo: '',
      club: '', slopes: [], positionType: '', shotResult: '', lie: '', shotType: 'normal',
    });
    attachPosition(id);
    if (canSpeak) listen(id, '');
  };

  const live = editing && shots[editing.index];

  return (
    <>
      <button
        type="button"
        className={`memo-record-btn ${listeningId ? 'is-listening' : ''}`}
        onClick={listeningId ? () => speechRef.current?.stop() : record}
      >
        <span className="memo-record-icon">{listeningId ? '⏹' : canSpeak ? '🎤' : '📍'}</span>
        {listeningId ? '聞き取り中… 押すと終了' : `${shots.length + 1}打目を記録`}
      </button>
      <p className="memo-hint">
        {canSpeak
          ? '打つ前に、ボールの横で押して話してください。例：残り150、左足下がりのラフ、7番、ピン右狙い'
          : 'このブラウザは音声認識に対応していません。記録した後、メモ欄でキーボードのマイクを使ってください。'}
      </p>
      {speechError && (
        <p className="memo-error" role="alert">{speechError} ショットは保存済みです。メモ欄でキーボードのマイクも使えます。</p>
      )}

      {shots.length === 0 && <p className="memo-empty">今日の記録はまだありません</p>}
      <ol className="memo-list">
        {shots.map((shot, index) => {
          const key = shot.id || `old-${index}`;
          const isListening = shot.id && shot.id === listeningId;
          return (
            <li key={key} className={`memo-item ${isListening ? 'is-listening' : ''}`}>
              <div className="memo-item-head">
                <strong>{shot.number}打目</strong>
                {shot.recordedAt && <span>{formatTime(shot.recordedAt)}</span>}
                <span>{positionText(shot)}</span>
                <span className="memo-item-club">{shot.club || 'クラブ未入力'}</span>
              </div>
              {shot.id ? (
                <textarea
                  aria-label={`${shot.number}打目のメモ`}
                  rows={2}
                  value={shot.memo}
                  readOnly={Boolean(isListening)}
                  placeholder={isListening ? '話してください…' : 'メモ'}
                  onChange={(e) => handleUpdateShot(shot.id, { memo: e.target.value })}
                />
              ) : shot.memo && <p>{shot.memo}</p>}
              <div className="memo-item-actions">
                {shot.id && canSpeak && (
                  <button type="button" disabled={Boolean(listeningId)} onClick={() => listen(shot.id, shot.memo)}>🎤 続けて話す</button>
                )}
                {shot.id && !shot.pos && (
                  <button type="button" onClick={() => attachPosition(shot.id)}>📍 今の位置を付ける</button>
                )}
                <button type="button" disabled={Boolean(listeningId)} onClick={() => setEditing({ index, shot })}>✏️ 詳細</button>
                <button
                  type="button"
                  disabled={Boolean(listeningId)}
                  onClick={() => window.confirm(`${shot.number}打目を削除しますか？`) && handleDeleteShot(index)}
                >
                  🗑 削除
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      {shots.some((s) => !s.club) && (
        <p className="memo-hint">クラブが未入力のショットがある間は、このホールはスコアに反映されません。「✏️ 詳細」で後から入力できます。</p>
      )}

      <ShotLogModal
        isOpen={Boolean(live)}
        editingShot={editing?.shot}
        shotNumber={live?.number}
        position={live?.pos ?? null}
        onClose={() => setEditing(null)}
        onSave={(data) => { handleEditShot(editing.index, data); setEditing(null); }}
        onDelete={() => { handleDeleteShot(editing.index); setEditing(null); }}
      />
    </>
  );
};

/** ラウンド中に、音声メモと現在地を1打ずつ記録する画面 */
const RoundMemo = () => {
  const { holeId } = useParams();
  const navigate = useNavigate();
  const { fix, error, capture } = useCurrentPosition();
  const [defaultHole] = useState(() => findLastRecordedHole(toLocalDateString()) || 1);
  const hole = getHole(holeId) || getHole(defaultHole);
  const number = hole.hole_number;
  const goTo = useCallback((n) => navigate(`/memo/${n}`, { replace: true }), [navigate]);

  return (
    <div className="round-memo">
      <h1>🎤 ラウンド中に記録</h1>
      <div className="memo-hole-nav">
        <button type="button" aria-label="前のホール" disabled={number === 1} onClick={() => goTo(number - 1)}>←</button>
        <select aria-label="ホール" value={number} onChange={(e) => goTo(e.target.value)}>
          {COURSE.holes.map((h) => (
            <option key={h.hole_number} value={h.hole_number}>
              {h.hole_number}番 Par{h.par} {h.yardage}yd
            </option>
          ))}
        </select>
        <button type="button" aria-label="次のホール" disabled={number === COURSE.holes.length} onClick={() => goTo(number + 1)}>→</button>
      </div>
      <p className={`memo-gps ${error ? 'memo-error' : ''}`}>
        {error || (fix ? `📍 現在地を取得中（誤差 約${fix.accuracy ?? '?'}m）` : '📍 現在地を探しています…')}
      </p>

      <HoleMemo key={number} holeNumber={number} capture={capture} />

      <p className="memo-hint">
        <Link to={`/hole/${number}`}>地図で見る</Link>
        <br />
        音声の文字起こしはブラウザの機能を使うため、音声が Google や Apple などに送られる場合があります。
      </p>
    </div>
  );
};

export default RoundMemo;
