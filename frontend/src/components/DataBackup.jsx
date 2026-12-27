import React, { useRef } from 'react';
import { parseBackup, restoreBackup } from '../storage/backup';
import { downloadBackup } from '../utils/download';

/** 記録の書き出しと読み込み */
const DataBackup = () => {
  const inputRef = useRef(null);

  const handleFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // 同じファイルをもう一度選べるようにする
    if (!file) return;
    try {
      const { data, roundCount } = parseBackup(await file.text());
      if (!window.confirm(
        `${roundCount}ラウンドのバックアップを読み込みます。\n今この端末にある記録は、すべて置き換えられます。よろしいですか？`
      )) return;
      restoreBackup(data);
      alert('読み込みました');
      window.location.reload();
    } catch (err) {
      alert(`読み込めませんでした: ${err.message}`);
    }
  };

  return (
    <section className="action-area">
      <h2>💾 データ管理</h2>
      <p style={{ marginBottom: '1rem', fontSize: '0.9rem', color: '#666' }}>
        記録はこの端末のブラウザ内だけにあります。定期的に書き出しておくと、機種変更やデータ削除に備えられます。
      </p>
      <div className="button-group">
        <button className="btn btn-primary" onClick={downloadBackup}>⬇️ 書き出す</button>
        <button className="btn btn-secondary" onClick={() => inputRef.current.click()}>⬆️ 読み込む</button>
      </div>
      <input ref={inputRef} type="file" accept=".json,application/json" onChange={handleFile} style={{ display: 'none' }} />
    </section>
  );
};

export default DataBackup;
