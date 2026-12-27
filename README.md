# ⛳ Golfys - ゴルフスコア管理・分析アプリ

ブラウザだけで動くゴルフスコア管理アプリです。スコアの手入力と、地図・GPS を使ったショット記録から、ラウンドを分析できます。

公開先: https://takiya21.github.io/Golf_Analytics/

## 主な機能

| 画面 | URL | 内容 |
|---|---|---|
| ホーム | `/` | 基本統計、スコア推移、最近のラウンド、データの書き出し・読み込み |
| スコア登録 | `/manual-score` | 18ホール分のスコアを手入力 |
| ラウンド中に記録 | `/memo`、`/memo/:holeId` | 地図と残り距離を見ながら、音声メモと現在地を1打ずつショットとして記録 |
| ラウンド履歴 | `/rounds` | ラウンドの確認・編集・削除 |
| コース分析 | `/courses`、`/hole/:holeId` | ホール別の地図、ショット記録、成績 |
| スコア分析 | `/analysis` | スコア分布、パーオン率、得意・苦手ホールなど |
| ショット分析 | `/shot-analysis` | クラブ別飛距離、傾斜別・地点別の成功率 |

対応コースはレイク浜松カントリークラブのみです。

## 開発

Node.js 18 以上が必要です。

```bash
npm run setup   # 依存パッケージのインストール
npm run dev     # 開発サーバー（http://localhost:3000/Golf_Analytics/）
npm test        # 自動テスト
npm run build   # ビルド（frontend/dist）
```

地図を表示するには、このフォルダに `.env` を作り、Google Maps の API キーを設定します。

```
VITE_GOOGLE_MAPS_API_KEY=取得したキー
```

キーは公開サイトの JavaScript に含まれます。Google Cloud 側で、利用できるサイト（HTTP リファラー）と API を必ず制限してください。

## 公開

`main` ブランチに push すると、GitHub Actions（`.github/workflows/deploy.yml`）がテストとビルドを行い、GitHub Pages に公開します。API キーはリポジトリの Secrets に `VITE_GOOGLE_MAPS_API_KEY` として登録します。

## 構成

```
frontend/
├── src/
│   ├── pages/        画面
│   ├── components/   画面の部品（hole/ はホール詳細用）
│   ├── hooks/        ショットログの状態管理
│   ├── data/         コース情報（Par・ヤード・座標）
│   ├── constants/    クラブ・傾斜などの選択肢と表示名
│   ├── utils/        日付・距離・統計の計算
│   ├── storage/      localStorage の読み書き、バックアップ
│   └── styles/       CSS
└── tests/            自動テスト
hole_img/             ホール画像
```

使用技術: React 18、React Router 6、Recharts 3、Google Maps JavaScript API、Vite 4、Vitest

## データの保存

記録は、使っているブラウザの localStorage だけに保存されます。端末間の同期はありません。ブラウザのデータを消すと記録も消えるので、ホームの「データ管理」から定期的に書き出してください。

| キー | 内容 |
|---|---|
| `golfys_rounds` | ラウンドごとのスコア |
| `golfys_shotlog_<ホール番号>` | 日付ごとのショット（位置・クラブ・傾斜・結果・メモ・記録時刻） |
| `golfys_green_notes_<ホール番号>` | グリーンの攻略メモ |

地図で記録したショットは、その日のラウンドのスコアに自動で反映されます。手入力・手直ししたホールは上書きされません。

音声メモで記録したショットは、クラブが未入力の間はスコアに反映しません。ホール内の全ショットのクラブを入力すると反映されます。聞き取りは「話し終わったら押す」まで続きます（2分間声がない、または画面を閉じると終了）。音声の文字起こしはブラウザの機能を使うため、音声が Google や Apple などに送られる場合があります。

## 集計のルール

- ベスト・平均スコアと平均パットは、18ホール完了したラウンドだけで計算します。
- FWキープ率は、Par3 と未入力のホールを除きます。
- パーオン率・ボギーオン率は、パットを入力したホールだけで計算します。

## ライセンス

MIT License
