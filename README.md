# Chat App AI 評価システム

PDFをアップロードするだけで、Claude Code（AI）がチャットアプリを自動評価するWebアプリです。
**APIキー不要** — Claude Codeのログイン認証をそのまま利用します。

---

## セットアップ

### 1. 依存パッケージをインストール

```bash
cd Evaluation
npm install
```

### 2. サーバーを起動

```bash
node server.js
```

ブラウザで [http://localhost:3002](http://localhost:3002) を開いてください。

> **前提**: Claude Code (`claude` コマンド) がインストール済みでログイン済みであること。

---

## 使い方

1. アプリ名・チーム名を入力（任意）
2. 評価したいチャットアプリのPDFをドラッグ&ドロップ、または「ファイルを選択」でアップロード（最大5ファイル・各20MBまで）
3. 「AI評価を開始」ボタンをクリック
4. AIが自動で評価し、結果レポートを表示します
5. 「結果をコピー」でテキストをクリップボードにコピー、または「印刷」で印刷できます

---

## 評価基準

AIは以下の3軸で各1〜5点（合計最大15点）を採点します。

| 項目 | 内容 |
|------|------|
| **利便性** | UIの使いやすさ・直感性・ユーザー体験の質 |
| **完成度** | 機能の充実度・バグの少なさ・全体的な仕上がり |
| **アイデア・独自性** | 革新性・差別化ポイント・市場ニーズへの対応 |

### 総合グレード

| スコア | グレード |
|--------|----------|
| 14〜15 | S — Outstanding |
| 11〜13 | A — Excellent |
| 8〜10  | B — Good |
| 5〜7   | C — Fair |
| 3〜4   | D — 要改善 |

---

## ファイル構成

```
Evaluation/
├── server.js       # Express サーバー（API + 静的ファイル配信）
├── package.json    # 依存関係
├── .env.example    # 環境変数テンプレート（ポート設定のみ）
├── index.html      # フロントエンド HTML
├── style.css       # スタイルシート
├── script.js       # フロントエンド JS
└── README.md       # このファイル
```

---

## 技術スタック

- **バックエンド**: Node.js + Express + multer + pdf-parse
- **AI**: Claude Code CLI (`claude -p`) — APIキー不要
- **フロントエンド**: バニラ HTML / CSS / JavaScript

---

*Chat App AI Evaluation System — Hackathon 2026*
