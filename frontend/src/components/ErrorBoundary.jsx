import React from 'react';
import { downloadBackup } from '../utils/download';

/** 画面の表示中にエラーが起きたとき、真っ白にせず案内を出す */
class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ maxWidth: 480, margin: '4rem auto', padding: '2rem', textAlign: 'center', background: '#fff', color: '#333', borderRadius: 12 }}>
        <h1 style={{ fontSize: '1.3rem', marginBottom: '1rem' }}>⚠️ 画面を表示できませんでした</h1>
        <p style={{ marginBottom: '1.5rem' }}>記録は消えていません。念のため、書き出して保存しておくことをおすすめします。</p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={downloadBackup}>記録を書き出す</button>
          <a className="btn btn-secondary" href={import.meta.env.BASE_URL}>ホームへ戻る</a>
        </div>
        <p style={{ marginTop: '1.5rem', fontSize: '0.75rem', color: '#999' }}>{this.state.error.message}</p>
      </div>
    );
  }
}

export default ErrorBoundary;
