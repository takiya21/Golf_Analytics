import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { GoogleMapsContext } from '../App';
import CourseMap from '../components/CourseMap';
import ShotLogModal from '../components/ShotLogModal';
import { COURSE, getHole } from '../data/course';
import { HOLE_COORDINATES } from '../data/courseCoordinates';
import { useCurrentPosition } from '../hooks/useCurrentPosition';
import { useShotLog } from '../hooks/useShotLog';
import { useWakeLock } from '../hooks/useWakeLock';
import { findLastRecordedHole } from '../storage/shotLogs';
import { toLocalDateString } from '../utils/date';
import { shotDistanceYards } from '../utils/geo';
import { MEMO_ITEMS, appendMemo, recordedItems } from '../utils/memo';
import { isSpeechSupported, startSpeech } from '../utils/speech';
import '../styles/gpsNavigation.css';
import '../styles/shotLog.css';
import '../styles/roundMemo.css';

const LOW_ACCURACY_M = 20;
const noop = () => {};
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const formatTime = (iso) => new Date(iso).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });

/** 位置からグリーン中央までの直線距離（ヤード）。位置が無ければ null */
const yardsToGreen = (holeNumber, pos) => shotDistanceYards({ pos }, { pos: HOLE_COORDINATES[holeNumber]?.green });

const positionText = (shot) => {
  if (!shot.pos) return '📍 位置なし';
  if (shot.accuracy == null) return '📍 位置あり';
  return `📍 誤差 約${shot.accuracy}m${shot.accuracy > LOW_ACCURACY_M ? ' ⚠️' : ''}`;
};

/** 話す項目の目安。shot を渡すと、触れた項目に ✓ を付ける */
const MemoChecklist = ({ shot }) => {
  const done = shot ? recordedItems(shot) : [];
  return (
    <ul className="memo-checklist" aria-label="記録する項目の目安">
      {MEMO_ITEMS.map(({ key, label, example }) => (
        <li key={key} className={done.includes(key) ? 'is-done' : ''}>
          <strong>{done.includes(key) ? '✓ ' : ''}{label}</strong>
          <span>{example}</span>
        </li>
      ))}
    </ul>
  );
};

/** 1ホール分の記録。ホールを変えると作り直される */
const HoleMemo = ({ hole, fix, capture }) => {
  const holeNumber = hole.hole_number;
  const { isLoaded, loadError, hasValidKey } = useContext(GoogleMapsContext);
  const {
    shotLog: shots, handleAddShot, handleUpdateShot, handleEditShot, handleDeleteShot,
  } = useShotLog(holeNumber, noop);
  const [listeningId, setListeningId] = useState(null);
  const [speechError, setSpeechError] = useState(null);
  const [editing, setEditing] = useState(null); // { index, shot }
  const speechRef = useRef(null);
  const canSpeak = isSpeechSupported();

  useWakeLock(Boolean(listeningId));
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
      setSpeechError('音声認識を始められませんでした。');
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
  const listeningShot = listeningId && shots.find((s) => s.id === listeningId);

  return (
    <>
      {isLoaded ? (
        <CourseMap holeNumber={holeNumber} yardage={hole.yardage} shots={shots} currentPos={fix?.pos} />
      ) : (
        <p className="memo-map-fallback">
          {hasValidKey && !loadError ? '地図を読み込み中…' : '地図を表示できません。記録はこのまま使えます。'}
        </p>
      )}

      <div className="memo-list-area">
        {HOLE_COORDINATES[holeNumber]?.needsReview && (
          <p className="memo-hint">⚠️ このホールは登録座標がヤード表示と合わないため、残り距離は目安です</p>
        )}
        {shots.length === 0 && <p className="memo-empty">今日の記録はまだありません</p>}
        <ol className="memo-list">
          {shots.map((shot, index) => {
            const key = shot.id || `old-${index}`;
            const isListening = shot.id && shot.id === listeningId;
            const toGreen = yardsToGreen(holeNumber, shot.pos);
            const done = recordedItems(shot);
            const missing = MEMO_ITEMS.filter((item) => !done.includes(item.key));
            return (
              <li key={key} className={`memo-item ${isListening ? 'is-listening' : ''}`}>
                <div className="memo-item-head">
                  <strong>{shot.number}打目</strong>
                  {shot.recordedAt && <span>{formatTime(shot.recordedAt)}</span>}
                  {toGreen !== null && <span>GPS残り {toGreen}yd</span>}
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
                {shot.id && missing.length > 0 && (
                  <p className="memo-missing">まだ：{missing.map((item) => item.label).join('、')}</p>
                )}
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
        <p className="memo-hint">
          {!canSpeak && <>このブラウザは音声認識に対応していません。記録した後、メモ欄でキーボードのマイクを使ってください。<br /></>}
          <Link to={`/hole/${holeNumber}`}>コース分析でこのホールを見る</Link>
          <br />
          音声の文字起こしはブラウザの機能を使うため、音声が Google や Apple などに送られる場合があります。
        </p>
      </div>

      {/* 地図や一覧を動かしても押せるよう、画面の下に固定する */}
      <div className="memo-dock">
        {speechError && (
          <p className="memo-error" role="alert">{speechError} ここまでの記録は保存済みです。一覧の「続けて話す」かメモ欄から続けられます。</p>
        )}
        {listeningShot && (
          <p className="memo-live" aria-live="polite">{listeningShot.memo || '話してください…（黙っても続きます）'}</p>
        )}
        <MemoChecklist shot={listeningShot} />
        <button
          type="button"
          className={`memo-record-btn ${listeningId ? 'is-listening' : ''}`}
          onClick={listeningId ? () => speechRef.current?.stop() : record}
        >
          {listeningId ? '⏹ 話し終わったら押す' : `${canSpeak ? '🎤' : '📍'} ${shots.length + 1}打目を記録`}
        </button>
      </div>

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

/** ラウンド中に、地図を見ながら音声メモと現在地を1打ずつ記録する画面 */
const RoundMemo = () => {
  const { holeId } = useParams();
  const navigate = useNavigate();
  const { fix, error, capture } = useCurrentPosition();
  const [defaultHole] = useState(() => findLastRecordedHole(toLocalDateString()) || 1);
  const hole = getHole(holeId) || getHole(defaultHole);
  const number = hole.hole_number;
  const remaining = yardsToGreen(number, fix?.pos);
  const goTo = useCallback((n) => navigate(`/memo/${n}`, { replace: true }), [navigate]);

  return (
    <div className="round-memo">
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
        {remaining !== null && <strong>残り {remaining} yd</strong>}
        {error || (fix ? `📍 誤差 約${fix.accuracy ?? '?'}m` : '📍 現在地を探しています…')}
      </p>

      <HoleMemo key={number} hole={hole} fix={fix} capture={capture} />
    </div>
  );
};

export default RoundMemo;
