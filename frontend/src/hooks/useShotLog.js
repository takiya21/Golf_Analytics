import { useState, useMemo, useCallback, useEffect } from 'react';
import { isPutt, isOb } from '../constants/shot';
import { COURSE, getHole } from '../data/course';
import { loadRounds, saveRounds } from '../storage/rounds';
import { loadShotLog, saveShotLog } from '../storage/shotLogs';
import { toLocalDateString } from '../utils/date';

/** 1ホール分のショットログの読み書きと、表示する日付の選択を管理する */
export function useShotLog(currentHoleNumber) {
  // ── ショットログ state ──
  // LocalStorage キー: golfys_shotlog_<holeNumber>
  // 保存形式: { "YYYY-MM-DD": [shot, ...], ... }（日付別にグループ化）
  // 今日の日付文字列
  const todayStr = toLocalDateString();

  const [shotLogByDate, setShotLogByDate] = useState(() => loadShotLog(currentHoleNumber, todayStr));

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
      counts[d] = (shotLogByDate[d] || []).length;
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

  // 編集・削除対象の日付を特定するためのアクティブ編集日付
  // （パネルから操作される場合、ショットの _date を使う）

  // ショットログをローカルストレージに同期
  useEffect(() => {
    saveShotLog(currentHoleNumber, shotLogByDate);
  }, [shotLogByDate, currentHoleNumber]);

  // ── ショットログからスコアを自動記録 ──
  useEffect(() => {
    if (!getHole(currentHoleNumber)) return;
    const rounds = loadRounds();
    let updated = false;

    Object.entries(shotLogByDate).forEach(([date, shots]) => {
      if (!shots || shots.length === 0) return;
      const shotCount = shots.length;
      const puttCount = shots.filter(isPutt).length;
      const obCount = shots.filter(isOb).length;
      const bunkerCount = shots.filter(s => s.positionType === 'bunker').length;
      const firstClub = shots[0]?.club || '-';
      // フェアウェイキープ判定: 2打目がフェアウェイなら〇
      const secondShot = shots[1];
      let fwKept = '-';
      if (secondShot) {
        if (secondShot.positionType === 'fairway') fwKept = '〇';
        else if (secondShot.positionType === 'rough') fwKept = '左'; // 簡易判定
      }

      const holeScore = {
        score: shotCount,
        putts: puttCount,
        first_club: firstClub,
        fairway_kept: fwKept,
        ob_count: obCount,
        bunker_count: bunkerCount,
        penalty_count: obCount,
        _from_shotlog: true, // ショットログから自動記録のマーカー
      };

      let existingRound = rounds.find(r => r.play_date === date);
      if (existingRound) {
        // 既存ラウンドのこのホールにショットログデータを更新
        const existingHole = existingRound.holes[currentHoleNumber];
        if (!existingHole || existingHole._from_shotlog) {
          existingRound.holes[currentHoleNumber] = holeScore;
          updated = true;
        }
      } else {
        rounds.push({
          id: Date.now() + Math.random(),
          course_id: COURSE.id,
          course_name: COURSE.name,
          play_date: date,
          holes: { [currentHoleNumber]: holeScore },
          created_at: new Date().toISOString(),
          _from_shotlog: true,
        });
        updated = true;
      }
    });

    if (updated) {
      saveRounds(rounds);
    }
  }, [shotLogByDate, currentHoleNumber]);

  // ショット追加（今日の日付に追加）
  const handleAddShot = useCallback((shotData) => {
    const dateKey = todayStr;
    setShotLogByDate((prev) => {
      const existing = prev[dateKey] || [];
      return { ...prev, [dateKey]: [...existing, shotData] };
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

      const updated = existing.filter((_, i) => i !== dateIndex)
        .map((s, i) => ({ ...s, number: i + 1 }));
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
      const updated = existing.map((s, i) => {
        if (i === dateIndex) {
          return { ...updatedData, number: i + 1 };
        }
        return s;
      });
      return { ...prev, [dateKey]: updated };
    });
  }, [shotLog, selectedDates]);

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
    shotLogByDate, shotLog, selectedDates, availableDates, shotCountByDate, isAllSelected,
    handleToggleDate, handleToggleAllDates, handleAddShot, handleDeleteShot, handleEditShot, handleClearShots,
  };
}
