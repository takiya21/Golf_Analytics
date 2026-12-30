import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { countStrokes, isHoledOut, numberShots } from '../constants/shot';
import { loadRounds, saveRounds } from '../storage/rounds';
import { loadShotLog, saveShotLog } from '../storage/shotLogs';
import { toLocalDateString } from '../utils/date';
import { applyShotLogToRounds } from '../utils/shotLogSync';

/** id のショットに patch（変更内容か、ショットから変更内容を作る関数）を反映したログを返す。見つからなければ元のログをそのまま返す */
const patchById = (log, id, patch) => {
  const date = Object.keys(log).find((d) => log[d].some((s) => s.id === id));
  if (!date) return log; // 既に削除されている
  return { ...log, [date]: numberShots(log[date].map((s) => (s.id === id ? { ...s, ...(typeof patch === 'function' ? patch(s) : patch) } : s))) };
};

// 表示中のホール番号 → 画面側の更新処理
const openLogs = new Map();

/**
 * 後から届いた位置をショットに付ける。待つ間に別のホールや画面へ移っていても保存する。
 */
export function attachToShot(holeNumber, id, patch) {
  const updateOpen = openLogs.get(holeNumber);
  if (updateOpen) {
    updateOpen(id, patch);
    return;
  }
  const log = loadShotLog(holeNumber);
  const updated = patchById(log, id, patch);
  if (updated !== log) saveShotLog(holeNumber, updated);
}

/** 1ホール分のショットログの読み書きと、表示する日付の選択を管理する */
export function useShotLog(currentHoleNumber, onRoundsChanged) {
  // ── ショットログ state ──
  // LocalStorage キー: golfys_shotlog_<holeNumber>
  // 保存形式: { "YYYY-MM-DD": [shot, ...], ... }（日付別にグループ化）
  // 今日の日付文字列
  const todayStr = toLocalDateString();

  const [shotLogByDate, setShotLogByDate] = useState(() => loadShotLog(currentHoleNumber));

  // 選択中の日付（複数選択対応）
  const [selectedDates, setSelectedDates] = useState([todayStr]);

  // 利用可能な日付一覧（降順ソート）
  const availableDates = useMemo(() => {
    return Object.keys(shotLogByDate)
      .filter((d) => shotLogByDate[d] && shotLogByDate[d].length > 0)
      .sort((a, b) => b.localeCompare(a));
  }, [shotLogByDate]);

  // 日付ごとのショット数マップ
  const shotCountByDate = useMemo(() => {
    const counts = {};
    availableDates.forEach((d) => {
      counts[d] = countStrokes(shotLogByDate[d] || []);
    });
    return counts;
  }, [shotLogByDate, availableDates]);

  // 全選択中かどうか
  const isAllSelected = useMemo(() => {
    return availableDates.length > 0 && availableDates.every((d) => selectedDates.includes(d));
  }, [availableDates, selectedDates]);

  // 日付トグル
  const handleToggleDate = useCallback((date) => {
    setSelectedDates((prev) => {
      if (prev.includes(date)) {
        const next = prev.filter((d) => d !== date);
        return next.length > 0 ? next : [date]; // 最低1つは選択
      }
      return [...prev, date];
    });
  }, []);

  // 全選択 / 全解除
  const handleToggleAllDates = useCallback(() => {
    if (isAllSelected) {
      // 全解除 → 今日のみ or 最新日付のみ
      setSelectedDates([availableDates[0] || todayStr]);
    } else {
      setSelectedDates([...availableDates]);
    }
  }, [isAllSelected, availableDates, todayStr]);

  // 選択中の全日付のショットを結合（日付情報タグ付き）
  const shotLog = useMemo(() => {
    const combined = [];
    // 選択日付を昇順で処理
    const sortedDates = [...selectedDates].sort();
    sortedDates.forEach((date) => {
      const shots = shotLogByDate[date] || [];
      shots.forEach((shot) => {
        combined.push({ ...shot, _date: date });
      });
    });
    return combined;
  }, [shotLogByDate, selectedDates]);

  // 新しいショットは今日のログに追加されるので、番号も今日の打数から決める
  const nextShotNumber = countStrokes(shotLogByDate[todayStr] || []) + 1;

  // ログが変わったときだけ保存し、変わった日付のスコアに反映する。
  // 画面を開いただけでは反映しない（手直しや削除を元に戻さないため）。
  const savedLogRef = useRef(shotLogByDate);
  useEffect(() => {
    const before = savedLogRef.current;
    if (before === shotLogByDate) return;
    savedLogRef.current = shotLogByDate;
    if (!saveShotLog(currentHoleNumber, shotLogByDate)) return;

    const changedDates = [...new Set([...Object.keys(before), ...Object.keys(shotLogByDate)])]
      .filter((d) => before[d] !== shotLogByDate[d]);
    const rounds = loadRounds();
    const updated = applyShotLogToRounds(rounds, currentHoleNumber, shotLogByDate, changedDates);
    if (updated !== rounds && saveRounds(updated)) onRoundsChanged();
  }, [shotLogByDate, currentHoleNumber, onRoundsChanged]);

  // ショット追加（今日の日付に追加）
  const handleAddShot = useCallback((shotData) => {
    const dateKey = todayStr;
    setShotLogByDate((prev) => {
      const existing = prev[dateKey] || [];
      return { ...prev, [dateKey]: numberShots([...existing, shotData]) };
    });
    // 今日が選択に入っていなければ追加
    setSelectedDates((prev) => prev.includes(todayStr) ? prev : [...prev, todayStr]);
  }, [todayStr]);

  // ショット削除（_date タグから対象日付を特定）
  const handleDeleteShot = useCallback((combinedIndex) => {
    const target = shotLog[combinedIndex];
    if (!target) return;
    const dateKey = target._date;
    setShotLogByDate((prev) => {
      const existing = prev[dateKey] || [];
      // combinedIndex は結合配列内の位置なので、対象日付内の位置に直す
      const sortedDates = [...selectedDates].sort();
      let offset = 0;
      for (const d of sortedDates) {
        if (d === dateKey) break;
        offset += (prev[d] || []).length;
      }
      const dateIndex = combinedIndex - offset;

      const updated = numberShots(existing.filter((_, i) => i !== dateIndex));
      if (updated.length === 0) {
        const newState = { ...prev };
        delete newState[dateKey];
        return newState;
      }
      return { ...prev, [dateKey]: updated };
    });
  }, [shotLog, selectedDates]);

  // ショット編集（_date タグから対象日付を特定）
  const handleEditShot = useCallback((combinedIndex, updatedData) => {
    const target = shotLog[combinedIndex];
    if (!target) return;
    const dateKey = target._date;
    setShotLogByDate((prev) => {
      const sortedDates = [...selectedDates].sort();
      let offset = 0;
      for (const d of sortedDates) {
        if (d === dateKey) break;
        offset += (prev[d] || []).length;
      }
      const dateIndex = combinedIndex - offset;

      const existing = prev[dateKey] || [];
      // 録音時刻など、編集画面に無い項目は残す
      const updated = numberShots(existing.map((s, i) => (i === dateIndex ? { ...s, ...updatedData } : s)));
      return { ...prev, [dateKey]: updated };
    });
  }, [shotLog, selectedDates]);

  // id を指定して一部の項目だけ書き換える（位置や音声が後から届くとき用）
  const handleUpdateShot = useCallback((id, patch) => {
    setShotLogByDate((prev) => patchById(prev, id, patch));
  }, []);

  useEffect(() => {
    openLogs.set(currentHoleNumber, handleUpdateShot);
    return () => {
      if (openLogs.get(currentHoleNumber) === handleUpdateShot) openLogs.delete(currentHoleNumber);
    };
  }, [currentHoleNumber, handleUpdateShot]);

  // その日の最後のショットに、ホールアウトの印を付ける・外す
  const handleToggleHoleOut = useCallback((date) => {
    setShotLogByDate((prev) => {
      const shots = prev[date] || [];
      if (shots.length === 0) return prev;
      const last = { ...shots[shots.length - 1] };
      if (isHoledOut(shots, date)) {
        last.holedOut = false;
        if (last.shotResult === 'cup_in') last.shotResult = '';
      } else {
        last.holedOut = true;
      }
      return { ...prev, [date]: [...shots.slice(0, -1), last] };
    });
  }, []);

  // 全ショットクリア（選択中の全日付のショットをクリア）
  const handleClearShots = useCallback(() => {
    const dateLabel = selectedDates.length > 1
      ? `${selectedDates.length}日分`
      : selectedDates[0];
    if (window.confirm(`${dateLabel} のショットログを全て削除しますか？`)) {
      setShotLogByDate((prev) => {
        const newState = { ...prev };
        selectedDates.forEach((d) => delete newState[d]);
        return newState;
      });
    }
  }, [selectedDates]);

  return {
    shotLogByDate, shotLog, selectedDates, availableDates, shotCountByDate, isAllSelected, nextShotNumber,
    handleToggleDate, handleToggleAllDates, handleAddShot, handleDeleteShot, handleEditShot, handleUpdateShot, handleToggleHoleOut, handleClearShots,
  };
}
