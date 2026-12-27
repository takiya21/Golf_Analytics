import { createBackup } from '../storage/backup';
import { toLocalDateString } from './date';

/** 全データのバックアップをファイルとしてダウンロードする */
export function downloadBackup() {
  const url = URL.createObjectURL(new Blob([createBackup()], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `golfys-backup-${toLocalDateString()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
