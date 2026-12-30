import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { GoogleMapsContext } from '../contexts/GoogleMaps';
import CourseMap from '../components/CourseMap';
import ShotLogModal from '../components/ShotLogModal';
import { PENALTIES, countStrokes, isHoledOut, shotTypeOf } from '../constants/shot';
import { COURSE, getHole } from '../data/course';
import { HOLE_COORDINATES } from '../data/courseCoordinates';
import { useCurrentPosition } from '../hooks/useCurrentPosition';
import { attachToShot, useShotLog } from '../hooks/useShotLog';
import { useWakeLock } from '../hooks/useWakeLock';
import { findLastRecordedHole } from '../storage/shotLogs';
import { toLocalDateString } from '../utils/date';
import { shotDistanceYards } from '../utils/geo';
import { appendMemo } from '../utils/memo';
import { memoPatch, saysHoled, saysPenalty } from '../utils/readMemo';
import { missingItems, shotTags } from '../utils/shotTags';
import { isSpeechSupported, startSpeech } from '../utils/speech';
import '../styles/gpsNavigation.css';
import '../styles/shotLog.css';
import '../styles/roundMemo.css';

const LOW_ACCURACY_M = 20;
const noop = () => {};
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
// 重ねて表示する残り距離を避けて、ホール全体を収める
const MAP_PADDING = { top: 90, bottom: 60, left: 0, right: 0 };
const formatTime = (iso) => new Date(iso).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });

/** 位置からグリーン中央までの直線距離（ヤード）。位置が無ければ null */
const yardsToGreen = (holeNumber, pos) => shotDistanceYards({ pos }, { pos: HOLE_COORDINATES[holeNumber]?.green });

const positionText = (shot) => {
  if (!shot.pos) return '位置なし';
  if (shot.accuracy == null) return '位置あり';
  return `誤差 約${shot.accuracy}m${shot.accuracy > LOW_ACCURACY_M ? '（ずれ大）' : ''}`;
};

const MicIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
);
const StopIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="2" width="16" height="16" rx="3" fill="currentColor" /></svg>
);

/** メモで罰打に触れたショットに、打数へ入れるかを確かめる */
const PenaltyQuestion = ({ kind, onAnswer }) => (
  <div className="memo-question">
    <p>{kind === 'ob' ? 'OBですか？' : '池・ロストなどの罰打ですか？'}</p>
    <div>
      {Object.entries(PENALTIES).filter(([, p]) => (p.shotType === 'ob') === (kind === 'ob')).map(([value, p]) => (
        <button key={value} type="button" onClick={() => onAnswer(value)}>{p.label}（+{p.strokes}打）</button>
      ))}
      <button type="button" onClick={() => onAnswer('')}>いいえ</button>
    </div>
  </div>
);

/** 1ホール分の記録。ホールを変えると作り直される */
const HoleMemo = ({ hole, fix, gpsError, capture, onNextHole }) => {
  const holeNumber = hole.hole_number;
  const { isLoaded, loadError, hasValidKey } = useContext(GoogleMapsContext);
  const {
    shotLog: shots, handleAddShot, handleUpdateShot, handleEditShot, handleDeleteShot, handleToggleHoleOut,
  } = useShotLog(holeNumber, noop);
  const [listeningId, setListeningId] = useState(null);
  const [speechError, setSpeechError] = useState(null);
  const [editing, setEditing] = useState(null); // { index, shot, focus }
  const speechRef = useRef(null);
  const canSpeak = isSpeechSupported();

  useWakeLock(Boolean(listeningId));
  useEffect(() => () => speechRef.current?.abort(), []);

  const listen = (id, memo) => {
    setSpeechError(null);
    try {
      speechRef.current = startSpeech({
        onText: (text) => handleUpdateShot(id, (shot) => memoPatch(shot, appendMemo(memo, text))),
        onError: setSpeechError,
        onEnd: () => setListeningId(null),
      });
      setListeningId(id);
    } catch {
      setSpeechError('音声認識を始められませんでした。');
    }
  };

  const attachPosition = (id) => capture(({ pos, accuracy }) => attachToShot(holeNumber, id, { pos, accuracy }));

  // 聞き取りに失敗しても残るよう、先に時刻と位置をショットとして保存する
  const record = () => {
    const id = newId();
    handleAddShot({
      id, recordedAt: new Date().toISOString(), pos: null, accuracy: null, memo: '',
      club: '', slopes: [], positionType: '', shotResult: '', lie: '', shotType: 'normal',
    });
    handleUpdateShot(id, (shot) => memoPatch(shot, ''));
    attachPosition(id);
    if (canSpeak) listen(id, '');
  };

  const remaining = yardsToGreen(holeNumber, fix?.pos);
  const listRef = useRef(null);
  const live = editing && shots[editing.index];
  const strokes = countStrokes(shots);
  const today = shots[0]?._date;
  const holedOut = isHoledOut(shots, today);
  const noClubCount = shots.filter((s) => !s.club).length;
  const setPenalty = (id, penalty) => handleUpdateShot(id, (shot) => ({
    penalty, shotType: shotTypeOf({ ...shot, penalty }), penaltyAsked: true,
  }));
  const listeningShot = listeningId && shots.find((s) => s.id === listeningId);

  return (
    <>
      <div className="memo-stage">
        {isLoaded ? (
          <CourseMap
            holeNumber={holeNumber}
            yardage={hole.yardage}
            shots={shots}
            currentPos={fix?.pos}
            padding={MAP_PADDING}
            showControls={false}
          />
        ) : (
          <p className="memo-map-fallback">
            {hasValidKey && !loadError ? '地図を読み込み中…' : '地図を表示できません。記録はこのまま使えます。'}
          </p>
        )}
        <div className="memo-status">
          {remaining !== null && (
            <p className="memo-remaining"><span>グリーンまで</span><strong>{remaining}</strong> yd</p>
          )}
          <p className={gpsError ? 'memo-error' : ''}>
            {gpsError || (fix ? `位置の誤差 約${fix.accuracy ?? '?'}m` : '現在地を探しています…')}
          </p>
          {shots.length > 0 && (
            <button type="button" onClick={() => listRef.current?.scrollIntoView({ block: 'start' })}>
              記録した{strokes}打を見る
            </button>
          )}
        </div>
      </div>

      <div className="memo-list-area" ref={listRef}>
        {shots.length === 0 && <p className="memo-empty">今日の記録はまだありません</p>}
        <ol className="memo-list">
          {shots.map((shot, index) => {
            const key = shot.id || `old-${index}`;
            const isListening = shot.id && shot.id === listeningId;
            const toGreen = yardsToGreen(holeNumber, shot.pos);
            const missing = missingItems(shot);
            const penaltyKind = !isListening && !shot.penalty && !shot.penaltyAsked && saysPenalty(shot.memo);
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
                    onChange={(e) => {
                      const memo = e.target.value;
                      handleUpdateShot(shot.id, (s) => memoPatch(s, memo));
                    }}
                  />
                ) : shot.memo && <p>{shot.memo}</p>}
                <div className="memo-tags">
                  {shotTags(shot).map(({ key: focus, text }) => (
                    <button key={focus} type="button" disabled={Boolean(listeningId)} aria-label={`${text}を直す`} onClick={() => setEditing({ index, shot, focus })}>
                      {text}
                    </button>
                  ))}
                </div>
                {shot.id && missing.length > 0 && (
                  <p className="memo-missing">まだ：{missing.join('、')}</p>
                )}
                {shot.id && (
                  <label className="memo-penalty">
                    OB・罰打
                    <select
                      value={shot.penalty || ''}
                      onChange={(e) => setPenalty(shot.id, e.target.value)}
                    >
                      <option value="">なし</option>
                      {Object.entries(PENALTIES).map(([value, p]) => (
                        <option key={value} value={value}>{p.label}（+{p.strokes}打）</option>
                      ))}
                    </select>
                  </label>
                )}
                {shot.id && penaltyKind && <PenaltyQuestion kind={penaltyKind} onAnswer={(value) => setPenalty(shot.id, value)} />}
                {!isListening && index === shots.length - 1 && !holedOut && saysHoled(shot.memo) && (
                  <div className="memo-question">
                    <p>カップインですか？</p>
                    <div><button type="button" onClick={() => handleToggleHoleOut(today)}>ホールアウトにする</button></div>
                  </div>
                )}
                <div className="memo-item-actions">
                  {shot.id && canSpeak && (
                    <button type="button" disabled={Boolean(listeningId)} onClick={() => listen(shot.id, shot.memo)}>続けて話す</button>
                  )}
                  {shot.id && !shot.pos && (
                    <button type="button" onClick={() => attachPosition(shot.id)}>今の位置を付ける</button>
                  )}
                  <button type="button" disabled={Boolean(listeningId)} onClick={() => setEditing({ index, shot })}>詳細</button>
                  <button
                    type="button"
                    disabled={Boolean(listeningId)}
                    onClick={() => window.confirm(`${shot.number}打目を削除しますか？`) && handleDeleteShot(index)}
                  >
                    削除
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
        {noClubCount > 0 && (
          <p className="memo-hint">クラブが未入力のショットがある間は、このホールはスコアに反映されません。「詳細」で後から入力できます。</p>
        )}
        {!canSpeak && (
          <p className="memo-hint">このブラウザは音声認識に対応していません。記録した後、メモ欄でキーボードのマイクを使ってください。</p>
        )}
        <Link to={`/hole/${holeNumber}`} className="outline-btn">このホールのコース分析</Link>
      </div>

      {/* 地図や一覧を動かしても押せるよう、画面の下に固定する */}
      <div className="memo-dock">
        {speechError && (
          <p className="memo-error" role="alert">{speechError} ここまでの記録は保存済みです。一覧の「続けて話す」かメモ欄から続けられます。</p>
        )}
        {listeningShot && (
          <>
            <p className="memo-live" aria-live="polite">{listeningShot.memo || '話してください…（黙っても続きます）'}</p>
            <p className="memo-live-tags">{shotTags(listeningShot).map(({ key, text }) => <span key={key}>{text}</span>)}</p>
          </>
        )}
        {holedOut && !listeningId && (
          <p className="memo-live">
            {strokes}打でホールアウト{noClubCount > 0 && `（クラブ未入力が${noClubCount}打あり、まだスコアに入りません）`}
          </p>
        )}
        <div className="memo-dock-buttons">
          {listeningId ? (
            <button type="button" className="memo-record-btn is-listening" onClick={() => speechRef.current?.stop()}>
              <StopIcon />話し終わる
            </button>
          ) : holedOut ? (
            <button type="button" className="memo-record-btn is-next" onClick={onNextHole}>
              {holeNumber < COURSE.holes.length ? `${holeNumber + 1}番へ進む` : 'ホームで結果を見る'}
            </button>
          ) : (
            <button type="button" className="memo-record-btn" onClick={record}>
              {canSpeak && <MicIcon />}{strokes + 1}打目を記録
            </button>
          )}
          {shots.length > 0 && !listeningId && (
            <button type="button" className="memo-hole-out-btn" onClick={() => handleToggleHoleOut(today)}>
              {holedOut ? '取り消す' : 'ホールアウト'}
            </button>
          )}
        </div>
      </div>

      <ShotLogModal
        isOpen={Boolean(live)}
        editingShot={editing?.shot}
        shotNumber={live?.number}
        focus={editing?.focus}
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
  // 前の画面のスクロール位置が残ると地図の上側が隠れるので、先頭から表示する
  // 新しい Chrome の scrollTo は Promise を返すので、effect の戻り値にしない
  useEffect(() => { window.scrollTo(0, 0); }, []);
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
      <HoleMemo
        key={number}
        hole={hole} fix={fix} gpsError={error} capture={capture}
        onNextHole={() => (number < COURSE.holes.length ? goTo(number + 1) : navigate('/'))}
      />
    </div>
  );
};

export default RoundMemo;
