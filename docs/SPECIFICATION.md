# VOICEROID動画自動生成システム 仕様書

**バージョン:** 2.9.0
**最終更新日:** 2026-02-02
**作成者:** Claude Opus 4.5

---

## 目次

1. [システム概要](#1-システム概要)
2. [システムアーキテクチャ](#2-システムアーキテクチャ)
3. [ディレクトリ構成](#3-ディレクトリ構成)
4. [Episode Spec仕様](#4-episode-spec仕様)
5. [Remotionコンポーネント仕様](#5-remotionコンポーネント仕様)
6. [スクリプト仕様](#6-スクリプト仕様)
7. [対応話者一覧](#7-対応話者一覧)
8. [音声ファイル形式](#8-音声ファイル形式)
9. [CLIコマンド仕様](#9-cliコマンド仕様)
10. [動画出力仕様](#10-動画出力仕様)
11. [拡張ガイド](#11-拡張ガイド)

---

## 1. システム概要

### 1.1 目的

Markdown形式の台本とVOICEROID/VOICEBOX等の合成音声ファイルから、字幕付き動画を自動生成するシステム。

### 1.2 主要機能

| 機能 | 説明 |
|------|------|
| 台本→JSON変換 | Markdown台本からEpisode Spec (JSON)を自動生成 |
| 音声長自動取得 | WAVファイルヘッダーを解析して正確な再生時間を取得 |
| 動画レンダリング | Remotionによる高品質な動画出力 |
| タイトル画面 | アニメーション付きのタイトル表示 |
| エンディング | カスタマイズ可能なエンディング画面 |
| 画像挿入 | セリフ単位・シーン単位での画像表示 |
| バリデーション | Zodスキーマによる入力データ検証 |
| キャラクター立ち絵 | レイヤー合成によるキャラクター表示 |
| 口パクアニメーション | 音声振幅に連動した口の開閉 |
| 目パチアニメーション | ランダム間隔での自然な瞬き |
| スタイル設定 | 背景色・背景画像のカスタマイズ |
| ユニットテスト | Vitestによるフック・スキーマのテスト |

### 1.3 技術スタック

| 技術 | バージョン | 用途 |
|------|-----------|------|
| Node.js | 22.x | 実行環境 |
| Remotion | 4.0.407 | 動画レンダリング |
| React | 19.x | UIコンポーネント |
| TypeScript | 5.9.x | 型安全な開発 |
| Zod | 3.22.x | スキーマバリデーション |
| ts-node | 10.9.x | TypeScript実行 |
| Vitest | 4.x | ユニットテスト |

---

## 2. システムアーキテクチャ

### 2.1 データフロー

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   script.md     │     │   *.wav files   │     │  episode.json   │
│   (台本)        │     │   (音声)        │     │  (Episode Spec) │
└────────┬────────┘     └────────┬────────┘     └────────┬────────┘
         │                       │                       │
         └───────────┬───────────┘                       │
                     ▼                                   │
         ┌─────────────────────┐                        │
         │  md-to-episode.ts   │                        │
         │  (変換スクリプト)    │                        │
         └──────────┬──────────┘                        │
                    │                                    │
                    ▼                                    │
         ┌─────────────────────┐◄───────────────────────┘
         │   episode.json      │
         │   (生成/手動作成)    │
         └──────────┬──────────┘
                    │
                    ▼
         ┌─────────────────────┐
         │   Remotion Studio   │
         │   / CLI render      │
         └──────────┬──────────┘
                    │
                    ▼
         ┌─────────────────────┐
         │     *.mp4 / *.png   │
         │     (出力動画)       │
         └─────────────────────┘
```

### 2.2 コンポーネント構成

```
┌─────────────────────────────────────────────────────────────┐
│                        EpisodeVideo                          │
├─────────────────────────────────────────────────────────────┤
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐   │
│  │ TitleScreen   │  │   Lines       │  │   Ending      │   │
│  │ Component     │  │   Section     │  │   Component   │   │
│  └───────────────┘  └───────┬───────┘  └───────────────┘   │
│                             │                               │
│              ┌──────────────┼──────────────┐               │
│              ▼              ▼              ▼               │
│      ┌───────────┐  ┌───────────┐  ┌───────────┐          │
│      │SceneImage │  │  Audio    │  │ Subtitle  │          │
│      │ Display   │  │           │  │           │          │
│      └───────────┘  └───────────┘  └───────────┘          │
│              │                                              │
│              ▼                                              │
│      ┌───────────┐                                         │
│      │LineImage  │                                         │
│      └───────────┘                                         │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. ディレクトリ構成

```
testRemotionProject/
├── src/                          # Remotionソースコード
│   ├── index.ts                  # Remotionエントリポイント
│   ├── Root.tsx                  # Composition定義、propsバリデーション
│   ├── EpisodeVideo.tsx          # メイン動画コンポーネント
│   ├── schema.ts                 # Zodスキーマ定義
│   ├── types.ts                  # 型定義（schemaから再エクスポート）
│   ├── components/               # UIコンポーネント
│   │   └── CharacterSprite.tsx   # キャラクタースプライト
│   ├── hooks/                    # カスタムフック
│   │   ├── useBlink.ts           # 目パチ処理
│   │   ├── useLipSync.ts         # 口パク処理
│   │   ├── useAudioAmplitude.ts  # 音声振幅取得
│   │   └── useCharacterState.ts  # キャラクター状態管理
│   └── utils/                    # ユーティリティ
│       └── audioAnalysis.ts      # 音声解析（RMS計算）
│
├── scripts/                      # ユーティリティスクリプト
│   ├── md-to-episode.ts          # Markdown→JSON変換
│   ├── episode-cli.ts            # エピソード操作CLI
│   ├── template-cli.ts           # テンプレート管理CLI
│   └── batch-render.ts           # バッチレンダリング
│
├── templates/                    # テンプレートファイル
│   ├── styles/                   # スタイルテンプレート
│   │   ├── default.json
│   │   ├── tech-channel.json
│   │   └── comedy.json
│   ├── characters/               # キャラクターテンプレート
│   │   ├── aoi-akane.json
│   │   └── zundamon-metan.json
│   ├── animations/               # アニメーションテンプレート
│   │   ├── slide-in.json
│   │   └── image-effects.json
│   └── full/                     # 完全テンプレート
│       └── voiceroid-standard.json
│
├── content/                      # コンテンツデータ
│   └── episodes/
│       ├── 001/
│       │   ├── script.md         # 台本（オプション）
│       │   └── episode.json      # Episode Spec
│       ├── 002/
│       ├── 003/
│       └── .../
│
├── public/                       # 静的ファイル（Remotion参照用）
│   ├── audio/
│   │   ├── 001/                  # エピソード001の音声
│   │   │   └── *.wav
│   │   ├── 002/
│   │   └── .../
│   ├── images/
│   │   ├── 001/                  # エピソード001の画像
│   │   └── .../
│   └── characters/               # キャラクター画像
│       ├── aoi/                  # 葵のアセット
│       │   ├── base.png
│       │   ├── eyes_open.png
│       │   ├── eyes_blink.png
│       │   ├── mouth_close.png
│       │   └── mouth_open.png
│       └── akane/                # 茜のアセット
│
├── out/                          # 出力先
│   ├── 001.mp4
│   ├── 001_thumbnail.png
│   └── .../
│
├── docs/                         # ドキュメント
│   └── SPECIFICATION.md          # 本仕様書
│
├── package.json
├── tsconfig.json
├── remotion.config.ts
├── README.md
└── CLAUDE.md                     # AI向け指示書
```

---

## 4. Episode Spec仕様

### 4.1 概要

Episode Specは動画生成に必要なすべての情報を定義するJSONファイルです。
Zodスキーマ（`src/schema.ts`）でバリデーションされます。

### 4.2 ルートオブジェクト

| フィールド | 型 | 必須 | デフォルト | 説明 |
|-----------|-----|------|-----------|------|
| `meta` | `EpisodeMeta` | ✓ | - | エピソードメタ情報 |
| `fps` | `number` | ✓ | 30 | フレームレート |
| `resolution` | `Resolution` | ✓ | - | 解像度設定 |
| `lines` | `Line[]` | ✓ | - | セリフ配列（1件以上） |
| `sceneImages` | `SceneImage[]` | - | [] | シーン画像配列 |
| `titleScreen` | `TitleScreen` | - | enabled: true | タイトル画面設定 |
| `ending` | `Ending` | - | enabled: true | エンディング設定 |
| `characters` | `Character[]` | - | [] | キャラクター定義配列 |
| `style` | `Style` | - | {} | スタイル設定 |
| `animations` | `Animation[]` | - | [] | アニメーション定義配列 |
| `bgm` | `Bgm \| Bgm[]` | - | - | BGM設定（単一または配列） |
| `soundEffects` | `SoundEffect[]` | - | [] | 効果音設定配列 |

### 4.3 EpisodeMeta

```typescript
interface EpisodeMeta {
  episodeId: string;  // "001", "002" など
  title: string;      // "AIエージェント分業の基本"
}
```

### 4.4 Resolution

```typescript
interface Resolution {
  width: number;   // 1920 (Full HD)
  height: number;  // 1080 (Full HD)
}
```

**推奨解像度:**
- Full HD: 1920 x 1080
- 4K: 3840 x 2160
- YouTube Shorts: 1080 x 1920

### 4.5 Line

```typescript
interface Line {
  id: string;                    // "001", "002" など（連番推奨）
  speaker: string;               // 話者ID（"aoi", "akane" など）
  text: string;                  // 字幕に表示するテキスト（改行対応: \n で改行）
  subtitleSegments?: SubtitleSegment[]; // 字幕分割表示（指定時はtextより優先）
  audio: string;                 // 音声ファイルパス（/audio/から始まる）
  durationInSeconds: number;     // 再生時間（秒）
  pauseAfter?: number;           // セリフ後の無音時間（秒、デフォルト: 0）
  image?: Image;                 // セリフ単位の画像（オプション）
  imageSegments?: ImageSegment[]; // 画像分割表示（指定時はimageより優先）
  expression?: Record<string, string>; // キャラクターごとの表情（例: { aoi: "happy" }）
  transitionIn?: Transition;     // セリフ開始時のトランジション
  transitionOut?: Transition;    // セリフ終了時のトランジション
}

interface SubtitleSegment {
  text: string;                  // セグメントのテキスト
  startSeconds?: number;         // 表示開始秒数（省略時は均等分割）
}

interface ImageSegment {
  src: string;                                             // 画像ファイルパス
  startSeconds?: number;                                   // 表示開始秒数（省略時は均等分割）
  position?: "center" | "left" | "right" | "background";   // 表示位置（省略時はimageから継承）
  x?: number;                                              // X軸オフセット（省略時はimageから継承）
  y?: number;                                              // Y軸オフセット（省略時はimageから継承）
  scale?: number;                                          // 拡大率（省略時はimageから継承）
  zIndex?: number;                                         // 重なり順（省略時はimageから継承）
}
```

**pauseAfterの動作:**
- セリフ終了後に指定秒数の無音を挿入
- 無音中は字幕・キャラクターは非表示
- 次のセリフはpauseAfter経過後に開始

**字幕テキストの改行:**
- `text`フィールドで`\n`を使用すると改行が反映されます
- 例: `"text": "こんにちは！\n今日もいい天気ですね"`

**字幕分割表示（subtitleSegments）:**
- 1つのセリフ内で字幕を複数回に分けて表示できます
- `subtitleSegments`が指定されている場合、`text`より優先されます
- タイミング指定には2つのモードがあります：
  1. **明示的タイミング**: 各セグメントに`startSeconds`を指定
  2. **均等分割**: `startSeconds`を省略すると、セリフの長さで均等に分割

```json
{
  "id": "001",
  "text": "これは表示されません",
  "durationInSeconds": 6.0,
  "subtitleSegments": [
    { "text": "最初の字幕" },
    { "text": "次の字幕" },
    { "text": "最後の字幕" }
  ]
}
```
上記の例では、6秒のセリフを3等分し、各2秒ずつ表示されます。

明示的タイミングの例：
```json
{
  "subtitleSegments": [
    { "text": "最初の字幕", "startSeconds": 0 },
    { "text": "次の字幕", "startSeconds": 2.5 },
    { "text": "最後の字幕", "startSeconds": 4.0 }
  ]
}
```

**画像分割表示（imageSegments）:**
- 1つのセリフ内で画像を複数回に分けて表示できます
- `imageSegments`が指定されている場合、`image`より優先されます
- 各セグメントのプロパティ（position, scale, x, y, zIndex）は`image`から継承されます
- タイミング指定には2つのモードがあります：
  1. **明示的タイミング**: 各セグメントに`startSeconds`を指定
  2. **均等分割**: `startSeconds`を省略すると、セリフの長さで均等に分割

```json
{
  "id": "001",
  "text": "3つのポイントを説明します",
  "durationInSeconds": 9.0,
  "image": {
    "position": "center",
    "scale": 1.2
  },
  "imageSegments": [
    { "src": "/images/001/point1.png" },
    { "src": "/images/001/point2.png" },
    { "src": "/images/001/point3.png" }
  ]
}
```
上記の例では、9秒のセリフを3等分し、各3秒ずつ異なる画像が表示されます。
`position`と`scale`は`image`から継承されます。

明示的タイミングの例：
```json
{
  "imageSegments": [
    { "src": "/images/001/point1.png", "startSeconds": 0 },
    { "src": "/images/001/point2.png", "startSeconds": 3.5 },
    { "src": "/images/001/point3.png", "startSeconds": 6.0 }
  ]
}
```

### 4.6 Image

```typescript
interface Image {
  src: string;                                           // 画像パス
  position?: "center" | "left" | "right" | "background"; // 表示位置
  x?: number;                                            // X軸オフセット（ピクセル、正の値で右へ移動）
  y?: number;                                            // Y軸オフセット（ピクセル、正の値で下へ移動）
  scale?: number;                                        // 拡大率（0.1〜3）
  zIndex?: number;                                       // 重なり順（0〜100、デフォルト: 1）
}
```

**position の動作:**

| 値 | 配置 | 不透明度 | サイズ |
|-----|------|---------|--------|
| `center` | 画面中央 | 100% | 最大60% x 50% |
| `left` | 左寄せ（100px余白） | 100% | 最大60% x 50% |
| `right` | 右寄せ（100px余白） | 100% | 最大60% x 50% |
| `background` | 画面全体 | 50% | 画面いっぱい |

**x/y オフセットの動作:**
- `x`: 正の値で右方向、負の値で左方向に移動（ピクセル単位）
- `y`: 正の値で下方向、負の値で上方向に移動（ピクセル単位）
- オフセットは`position`による基本配置からの相対移動として適用されます
- 例: `position: "center"` + `x: 100` = 中央から100px右に配置

### 4.7 SceneImage

複数セリフにわたって継続表示する画像。

```typescript
interface SceneImage {
  src: string;                                           // 画像パス
  startLineId: string;                                   // 開始セリフID
  endLineId: string;                                     // 終了セリフID
  position?: "center" | "left" | "right" | "background"; // 表示位置
  x?: number;                                            // X軸オフセット（ピクセル、正の値で右へ移動）
  y?: number;                                            // Y軸オフセット（ピクセル、正の値で下へ移動）
  scale?: number;                                        // 拡大率（0.1〜3）
  zIndex?: number;                                       // 重なり順（0〜100、デフォルト: 1）
  transitionIn?: Transition;                             // 画像表示開始時のトランジション
  transitionOut?: Transition;                            // 画像表示終了時のトランジション
}
```

**動作仕様:**
- `startLineId`のセリフ開始時点で表示開始
- `endLineId`のセリフ終了時点で表示終了
- 該当セリフIDが見つからない場合は無視される
- 複数のSceneImageが同時に表示されることも可能

### 4.8 TitleScreen

```typescript
interface TitleScreen {
  enabled?: boolean;           // デフォルト: true
  durationInSeconds?: number;  // デフォルト: 3
  subtitle?: string;           // サブタイトル（オプション）
  backgroundImage?: string;    // 背景画像パス（オプション）
}
```

**アニメーション:**
- フェードイン: 0〜15フレーム
- スプリングアニメーション: タイトルのスケール
- フェードアウト: 終了15フレーム前〜終了

### 4.9 Ending

```typescript
interface Ending {
  enabled?: boolean;           // デフォルト: true
  durationInSeconds?: number;  // デフォルト: 3
  text?: string;               // デフォルト: "ご視聴ありがとうございました"
  backgroundImage?: string;    // 背景画像パス（オプション）
}
```

### 4.10 Style

```typescript
interface Style {
  backgroundColor?: string;    // デフォルト: "#1a1a2e"
  backgroundImage?: string;    // 背景画像パス（オプション）
  subtitle?: SubtitleConfig;   // 字幕設定（オプション）
  characterIdleOpacity?: number; // 喋っていない時の透明度（0-1、デフォルト: 0.6）
}
```

**characterIdleOpacity について:**
- 喋っていないキャラクターの透明度を制御します
- デフォルト値は`0.6`（従来の動作）
- `1`を設定すると全キャラクターが常に不透明で表示されます（コント動画などに有効）
- `0`に近い値を設定すると、喋っていないキャラクターがより透明になります

### 4.10.1 SubtitleConfig

字幕の位置、スタイル、フォント等を細かくカスタマイズできます。

```typescript
interface SubtitleConfig {
  // 位置設定
  position?: "bottom" | "top";   // 表示位置（デフォルト: "bottom"）
  paddingBottom?: number;        // 下からの距離（px、デフォルト: 100）
  paddingTop?: number;           // 上からの距離（px、デフォルト: 100）
  maxWidth?: string;             // 最大幅（CSS値、デフォルト: "80%"）

  // ボックススタイル
  backgroundColor?: string;      // 背景色（デフォルト: "rgba(0, 0, 0, 0.7)"）
  paddingVertical?: number;      // 上下パディング（px、デフォルト: 20）
  paddingHorizontal?: number;    // 左右パディング（px、デフォルト: 40）
  borderRadius?: number;         // 角丸（px、デフォルト: 10）

  // テキストスタイル
  fontFamily?: string;           // フォント（デフォルト: "'Noto Sans JP', sans-serif"）
  fontSize?: number;             // 文字サイズ（px、デフォルト: 36）
  textColor?: string;            // 文字色（デフォルト: "#FFFFFF"）
  lineHeight?: number;           // 行の高さ（デフォルト: 1.4）

  // 話者名スタイル
  showSpeakerName?: boolean;     // 話者名を表示するか（デフォルト: true）
  speakerFontSize?: number;      // 話者名の文字サイズ（px、デフォルト: 24）
  speakerMarginBottom?: number;  // 話者名と字幕の間隔（px、デフォルト: 10）
}
```

**使用例:**

```json
{
  "style": {
    "backgroundColor": "#1a1a2e",
    "subtitle": {
      "position": "bottom",
      "paddingBottom": 120,
      "fontSize": 42,
      "fontFamily": "'M PLUS Rounded 1c', sans-serif",
      "backgroundColor": "rgba(0, 0, 0, 0.8)",
      "borderRadius": 15,
      "showSpeakerName": true,
      "speakerFontSize": 28
    }
  }
}
```

### 4.11 Character

```typescript
interface Character {
  id: string;                  // キャラクターID（speakerと一致）
  displayName: string;         // 表示名
  assets: CharacterAssets;     // アセット定義
  layout?: CharacterLayout;    // レイアウト設定
  defaults?: CharacterDefaults; // デフォルトアニメーション設定
}

interface CharacterAssets {
  base: string;                // ベース画像パス
  eyes: {
    open: string;              // 目開き
    half?: string;             // 半目（オプション）
    blink: string;             // 瞬き
  };
  mouth: {
    close: string;             // 口閉じ
    small?: string;            // 小さく開いた口（オプション）
    open: string;              // 口開き
  };
}

interface CharacterLayout {
  anchor?: "topLeft" | "topRight" | "bottomLeft" | "bottomRight" | "center";
  x?: number;                  // デフォルト: 140
  y?: number;                  // デフォルト: 980
  scale?: number;              // デフォルト: 0.9
  zIndex?: number;             // 重なり順（0〜100、デフォルト: 5）
}

interface CharacterDefaults {
  expression?: string;         // デフォルト: "neutral"
  blink?: BlinkConfig;
  lipSync?: LipSyncConfig;
}
```

### 4.12 LipSyncConfig

```typescript
interface LipSyncConfig {
  mode?: "amplitude" | "track";  // デフォルト: "amplitude"
  sensitivity?: number;          // 感度（0-2、デフォルト: 1.0）
  openThreshold?: number;        // 口を開けるしきい値（0-1、デフォルト: 0.6）
  smallThreshold?: number;       // 小さい口のしきい値（0-1、デフォルト: 0.3）
  smoothingFrames?: number;      // 平滑化フレーム数（1-20、デフォルト: 3）
  trackPath?: string;            // タイミングファイルパス（track mode用）
}
```

**口パクの動作:**
- `amplitude` モード: 音声のRMS振幅に連動して口を開閉
- フレームベースのフォールバック: 音声データがない場合はサイン波合成で自然な動き

### 4.13 BlinkConfig

```typescript
interface BlinkConfig {
  mode?: "auto" | "track";       // デフォルト: "auto"
  intervalMinSec?: number;       // 最小間隔（デフォルト: 2.0秒）
  intervalMaxSec?: number;       // 最大間隔（デフォルト: 5.0秒）
  blinkDurMs?: number;           // 瞬き継続時間（デフォルト: 120ms）
  seed?: string;                 // 再現性のためのシード値
  trackPath?: string;            // タイミングファイルパス（track mode用）
}
```

**目パチの動作:**
- シード値ベースの疑似乱数でランダムな間隔
- 瞬きサイクル: half(閉じる) → blink(完全閉じ) → half(開く)
- 同じシードなら同じタイミングで瞬き（再現性）

### 4.14 Animation

キャラクターや画像にアニメーション効果を適用できます。

```typescript
interface Animation {
  id: string;                    // アニメーションID（一意）
  target: AnimationTarget;       // アニメーション対象
  timing: AnimationTiming;       // タイミング設定
  properties: PropertyAnimation[]; // アニメーションするプロパティ
}

interface AnimationTarget {
  type: "character" | "sceneImage" | "lineImage";
  characterId?: string;          // type="character"の場合
  sceneImageIndex?: number;      // type="sceneImage"の場合
  lineId?: string;               // type="lineImage"の場合
}

interface AnimationTiming {
  startLineId: string;           // 開始セリフID
  endLineId?: string;            // 終了セリフID（省略時はdurationInSeconds使用）
  startOffset?: number;          // 開始オフセット（秒、デフォルト: 0）
  durationInSeconds?: number;    // 継続時間（秒、endLineId未指定時）
}

interface PropertyAnimation {
  property: "x" | "y" | "scale" | "opacity" | "rotation";
  from: number;                  // 開始値
  to: number;                    // 終了値
  easing?: "linear" | "easeIn" | "easeOut" | "easeInOut" | "spring";
  springConfig?: SpringConfig;   // easing="spring"の場合
}

interface SpringConfig {
  damping?: number;              // 減衰係数（0-200、デフォルト: 100）
  stiffness?: number;            // バネの硬さ（0-500、デフォルト: 200）
  mass?: number;                 // 質量（0.1-10、デフォルト: 1）
}
```

**アニメーション例:**

```json
{
  "animations": [
    {
      "id": "aoi-slide-in",
      "target": {
        "type": "character",
        "characterId": "aoi"
      },
      "timing": {
        "startLineId": "001",
        "durationInSeconds": 0.5
      },
      "properties": [
        {
          "property": "x",
          "from": -300,
          "to": 140,
          "easing": "spring",
          "springConfig": { "damping": 80, "stiffness": 150 }
        },
        {
          "property": "opacity",
          "from": 0,
          "to": 1,
          "easing": "easeOut"
        }
      ]
    },
    {
      "id": "image-zoom",
      "target": {
        "type": "sceneImage",
        "sceneImageIndex": 0
      },
      "timing": {
        "startLineId": "003",
        "startOffset": 0.5,
        "durationInSeconds": 1.0
      },
      "properties": [
        {
          "property": "scale",
          "from": 0.5,
          "to": 1.2,
          "easing": "easeOut"
        }
      ]
    }
  ]
}
```

**アニメーション可能なプロパティ:**

| プロパティ | 説明 | 例 |
|-----------|------|-----|
| `x` | X座標（ピクセル） | キャラクターをスライドイン |
| `y` | Y座標（ピクセル） | 上下に移動 |
| `scale` | 拡大率 | ズームイン/アウト |
| `opacity` | 透明度（0-1） | フェードイン/アウト |
| `rotation` | 回転角度（度） | 回転アニメーション |

**イージング関数:**

| イージング | 説明 |
|-----------|------|
| `linear` | 一定速度 |
| `easeIn` | 徐々に加速 |
| `easeOut` | 徐々に減速（デフォルト） |
| `easeInOut` | 加速してから減速 |
| `spring` | 物理ベースのバネアニメーション |

### 4.15 Transition（トランジション効果）

セリフ、シーン画像の切り替え時にトランジション効果を適用できます。

```typescript
interface Transition {
  type: TransitionType;          // トランジション種別
  durationSeconds?: number;      // 時間（0.1-3秒、デフォルト: 0.3）
  easing?: "linear" | "easeIn" | "easeOut" | "easeInOut"; // イージング
}

type TransitionType =
  | "none"           // なし
  | "fadeIn"         // フェードイン
  | "fadeOut"        // フェードアウト
  | "crossDissolve"  // クロスディゾルブ
  | "slideLeft"      // 左へスライド
  | "slideRight"     // 右へスライド
  | "slideUp"        // 上へスライド
  | "slideDown"      // 下へスライド
  | "wipeLeft"       // 左へワイプ
  | "wipeRight"      // 右へワイプ
  | "zoomIn"         // ズームイン
  | "zoomOut"        // ズームアウト
  | "blur";          // ブラー
```

**グローバルトランジション設定:**

```typescript
interface GlobalTransitions {
  defaultLine?: Transition;        // セリフのデフォルト
  defaultSceneImage?: Transition;  // シーン画像のデフォルト
  titleToContent?: Transition;     // タイトル→本編
  contentToEnding?: Transition;    // 本編→エンディング
}
```

**使用例:**

```json
{
  "transitions": {
    "defaultLine": {
      "type": "fadeIn",
      "durationSeconds": 0.2
    },
    "titleToContent": {
      "type": "crossDissolve",
      "durationSeconds": 0.5
    }
  },
  "lines": [
    {
      "id": "001",
      "speaker": "aoi",
      "text": "こんにちは！",
      "transitionIn": {
        "type": "slideRight",
        "durationSeconds": 0.3,
        "easing": "easeOut"
      }
    }
  ]
}
```

### 4.16 Expression（表情）

セリフごとにキャラクターの表情を指定できます。

**利用可能な表情:**

| 表情 | 説明 |
|------|------|
| `neutral` | 通常（デフォルト） |
| `happy` | 喜び |
| `sad` | 悲しみ |
| `angry` | 怒り |
| `surprised` | 驚き |
| `thinking` | 考え中 |
| `smug` | ドヤ顔 |
| `embarrassed` | 照れ |

**使用例:**

```json
{
  "lines": [
    {
      "id": "001",
      "speaker": "aoi",
      "text": "やったー！成功したよ！",
      "expression": { "aoi": "happy" }
    },
    {
      "id": "002",
      "speaker": "akane",
      "text": "えっ、マジで！？",
      "expression": { "akane": "surprised", "aoi": "happy" }
    }
  ]
}
```

**表情用アセット構成:**

表情を使用するには、キャラクターアセットに表情別の画像を追加します。

```json
{
  "characters": [
    {
      "id": "aoi",
      "assets": {
        "base": "/characters/aoi/base.png",
        "eyes": {
          "open": "/characters/aoi/eyes_open.png",
          "blink": "/characters/aoi/eyes_blink.png",
          "happy": "/characters/aoi/eyes_happy.png",
          "surprised": "/characters/aoi/eyes_surprised.png"
        },
        "mouth": {
          "close": "/characters/aoi/mouth_close.png",
          "open": "/characters/aoi/mouth_open.png",
          "happy": "/characters/aoi/mouth_smile.png"
        }
      }
    }
  ]
}
```

### 4.17 Bgm

動画にBGMを追加できます。フェードイン・フェードアウト、ループ再生、セリフベースの開始・終了タイミングに対応しています。

```typescript
interface Bgm {
  id?: string;              // BGM識別子（オプション）
  src: string;              // 音声ファイルパス（/bgm/music.mp3 など）
  volume?: number;          // 音量（0-1、デフォルト: 0.3）
  loop?: boolean;           // ループ再生（デフォルト: true）
  fadeInSeconds?: number;   // フェードイン時間（秒、デフォルト: 0）
  fadeOutSeconds?: number;  // フェードアウト時間（秒、デフォルト: 0）
  startLineId?: string;     // 開始セリフID（省略時は動画開始から）
  endLineId?: string;       // 終了セリフID（省略時は動画終了まで）
}
```

**使用例:**

```json
{
  "bgm": {
    "src": "/bgm/background-music.mp3",
    "volume": 0.3,
    "loop": true,
    "fadeInSeconds": 2,
    "fadeOutSeconds": 2,
    "startLineId": "001",
    "endLineId": "010"
  }
}
```

**複数BGMの場合:**

```json
{
  "bgm": [
    {
      "id": "intro",
      "src": "/bgm/intro.mp3",
      "volume": 0.4,
      "loop": false,
      "fadeOutSeconds": 1,
      "endLineId": "003"
    },
    {
      "id": "main",
      "src": "/bgm/main-theme.mp3",
      "volume": 0.3,
      "loop": true,
      "fadeInSeconds": 2,
      "startLineId": "004"
    }
  ]
}
```

### 4.18 SoundEffect

効果音を特定のタイミングで再生できます。セリフの開始・終了時点、または絶対時間でトリガーできます。

```typescript
interface SoundEffect {
  id?: string;              // 効果音識別子（オプション）
  src: string;              // 音声ファイルパス
  volume?: number;          // 音量（0-1、デフォルト: 0.8）
  trigger: SoundEffectTrigger; // トリガー設定
}

// トリガータイプ
type SoundEffectTrigger =
  | { type: "lineStart"; lineId: string; offsetSeconds?: number }
  | { type: "lineEnd"; lineId: string; offsetSeconds?: number }
  | { type: "timestamp"; seconds: number };
```

**使用例:**

```json
{
  "soundEffects": [
    {
      "id": "question",
      "src": "/se/question.mp3",
      "volume": 0.8,
      "trigger": {
        "type": "lineStart",
        "lineId": "003",
        "offsetSeconds": 0.5
      }
    },
    {
      "id": "answer",
      "src": "/se/correct.mp3",
      "volume": 0.7,
      "trigger": {
        "type": "lineEnd",
        "lineId": "005"
      }
    },
    {
      "id": "intro-chime",
      "src": "/se/chime.mp3",
      "volume": 0.6,
      "trigger": {
        "type": "timestamp",
        "seconds": 5.0
      }
    }
  ]
}
```

**トリガータイプの説明:**

| タイプ | 説明 |
|--------|------|
| `lineStart` | 指定セリフの開始時点でトリガー |
| `lineEnd` | 指定セリフの終了時点でトリガー |
| `timestamp` | 動画開始からの絶対時間でトリガー |

### 4.19 完全なサンプル

```json
{
  "meta": {
    "episodeId": "001",
    "title": "AIエージェント分業の基本"
  },
  "fps": 30,
  "resolution": {
    "width": 1920,
    "height": 1080
  },
  "lines": [
    {
      "id": "001",
      "speaker": "aoi",
      "text": "今日はAIエージェントを分業させると何が嬉しいかを解説します。",
      "audio": "/audio/001/001_aoi_001.wav",
      "durationInSeconds": 5.2
    },
    {
      "id": "002",
      "speaker": "akane",
      "text": "結論から言うと、品質とスピードが両立しやすくなるんや！",
      "audio": "/audio/001/001_akane_002.wav",
      "durationInSeconds": 4.5,
      "image": {
        "src": "/images/001/point.png",
        "position": "right",
        "scale": 1.2
      }
    },
    {
      "id": "003",
      "speaker": "aoi",
      "text": "図を見ながら説明しますね。",
      "audio": "/audio/001/001_aoi_003.wav",
      "durationInSeconds": 3.0
    },
    {
      "id": "004",
      "speaker": "akane",
      "text": "この部分がポイントやで！",
      "audio": "/audio/001/001_akane_004.wav",
      "durationInSeconds": 2.5
    }
  ],
  "sceneImages": [
    {
      "src": "/images/001/diagram.png",
      "startLineId": "003",
      "endLineId": "004",
      "position": "center",
      "scale": 1.0
    }
  ],
  "titleScreen": {
    "enabled": true,
    "durationInSeconds": 3,
    "subtitle": "第1回"
  },
  "ending": {
    "enabled": true,
    "durationInSeconds": 3,
    "text": "チャンネル登録よろしくお願いします！"
  }
}
```

---

## 5. Remotionコンポーネント仕様

### 5.1 index.ts

```typescript
// Remotionエントリポイント
import { registerRoot } from "remotion";
import { RemotionRoot } from "./Root";

registerRoot(RemotionRoot);
```

### 5.2 Root.tsx

**責務:**
- `getInputProps()`でepisode.jsonを受け取り
- Zodスキーマでバリデーション
- 総フレーム数の計算
- Composition定義

**総フレーム数計算:**
```
totalFrames = titleDuration + sum(lineDurations) + endingDuration
```

### 5.3 EpisodeVideo.tsx

**コンポーネント階層:**

```
EpisodeVideo
├── BackgroundImage (if style.backgroundImage)
├── TitleScreenComponent (Sequence)
├── CharacterDisplay[] (Sequence) ← キャラクター表示
│   └── CharacterSprite
│       ├── BaseImage
│       ├── EyesImage
│       └── MouthImage
├── SceneImageDisplay[] (Sequence) ← シーン画像
├── LineSequence[] (Sequence)
│   ├── LineImage (if exists)
│   ├── Audio
│   └── Subtitle
└── EndingComponent (Sequence)
```

**コンポーネント詳細:**

| コンポーネント | Props | 説明 |
|---------------|-------|------|
| `TitleScreenComponent` | title, subtitle?, backgroundImage? | タイトル画面表示 |
| `EndingComponent` | text, backgroundImage? | エンディング表示 |
| `CharacterDisplay` | character, line, speaking | キャラクター状態管理 |
| `CharacterSprite` | character, eyeState, mouthState, speaking, intensity | レイヤー合成表示 |
| `SceneImageDisplay` | sceneImage | シーン画像表示 |
| `LineImage` | image | セリフ単位画像表示 |
| `Subtitle` | line | 字幕表示 |

### 5.4 schema.ts

Zodスキーマ定義ファイル。すべての型はここで定義され、`types.ts`経由で再エクスポートされる。

**エクスポート:**
- スキーマ: `EpisodePropsSchema`, `LineSchema`, etc.
- 型: `EpisodeProps`, `Line`, `Image`, etc.
- 関数: `parseEpisodeProps()`, `safeParseEpisodeProps()`

---

## 6. スクリプト仕様

### 6.1 md-to-episode.ts

**概要:** Markdown台本と音声ファイルからepisode.jsonを生成

**入力:**
- `content/episodes/{id}/script.md` - 台本（オプション）
- `public/audio/{id}/*.wav` - 音声ファイル

**出力:**
- `content/episodes/{id}/episode.json`

**台本フォーマット:**

```markdown
# エピソード001: タイトル

## セクション名

- 葵: セリフテキスト
- 茜: セリフテキスト
```

**対応パターン:**
| パターン | 例 |
|---------|-----|
| 箇条書き+コロン | `- 葵: セリフ` |
| コロンのみ | `茜: セリフ` |
| カギ括弧 | `葵「セリフ」` |
| 二重カギ括弧 | `茜『セリフ』` |

**音声ファイルマッチング:**
1. 話者IDが一致
2. テキストの先頭一致でスコアリング
3. 最高スコアの音声ファイルを選択
4. 順序非依存（ファイル連番と台本順序が異なっていてもOK）

**WAV長さ取得:**
```typescript
function getWavDuration(filePath: string): number | null
```
- RIFFヘッダーを解析
- fmtチャンクからbyteRateを取得
- dataチャンクからサイズを取得
- `duration = dataSize / byteRate`

### 6.2 episode-cli.ts

**概要:** エピソード操作の統合CLIツール

**コマンド:**

| コマンド | 説明 |
|---------|------|
| `list` | 利用可能なエピソード一覧 |
| `dev <id>` | Remotion Studio起動 |
| `build <id>` | 動画レンダリング |
| `still <id>` | サムネイル生成 |
| `generate <id>` | episode.json生成 |

---

## 7. 対応話者一覧

### 7.1 話者ID一覧

| ソフト | キャラクター | 話者ID | 表示名 | 表示色 |
|-------|-------------|--------|-------|-------|
| AI.VOICE2 | 琴葉 葵 | `aoi` | 琴葉 葵 | #4A90D9 (青) |
| AI.VOICE2 | 琴葉 茜 | `akane` | 琴葉 茜 | #D94A4A (赤) |
| AI.VOICE2 | 結月ゆかり | `yukari` | 結月ゆかり | #E8A0C8 (ピンク) |
| VOICEBOX | ずんだもん | `zundamon` | ずんだもん | #7ED957 (緑) |
| VOICEBOX | 四国めたん | `metan` | 四国めたん | #E85DA8 (ピンク) |
| VOICEBOX | 春日部つむぎ | `tsumugi` | 春日部つむぎ | #F5A623 (オレンジ) |
| VOICEBOX | あんこもん | `ankomon` | あんこもん | #8B4513 (茶) |
| VOICEBOX | 東北ずん子 | `zunko` | 東北ずん子 | #7ED957 (緑) |

### 7.2 台本での話者指定

| 入力 | 変換後ID |
|-----|---------|
| `葵` / `aoi` / `琴葉葵` / `琴葉 葵` | `aoi` |
| `茜` / `akane` / `琴葉茜` / `琴葉 茜` | `akane` |
| `ゆかり` / `yukari` / `結月ゆかり` | `yukari` |
| `ずんだもん` / `zundamon` | `zundamon` |
| `四国めたん` / `metan` | `metan` |
| `春日部つむぎ` / `tsumugi` | `tsumugi` |
| `あんこもん` / `ankomon` | `ankomon` |
| `ずんこ` / `zunko` | `zunko` |

---

## 8. 音声ファイル形式

### 8.1 対応フォーマット

| ソフト | ファイル名形式 | 例 |
|-------|--------------|-----|
| AI.VOICE2 | `{yyyyMMdd}-{HHmmss}-{連番}-{キャラ名}({プリセット})_{ボイスプリセット}-{テキスト}.wav` | `20260117-183446-001-琴葉 葵(NV)_システム開発ラジオ-これはテストだよ.wav` |
| VOICEBOX | `{yyyyMMdd}-HHmmss-{連番}-{キャラ名}（{スタイル}）-{テキスト}.wav` | `20260117-HHmmss-001-ずんだもん（ノーマル）-こんにちは.wav` |

### 8.2 解析ロジック

```
ファイル名: 20260117-183446-001-琴葉 葵(NV)_システム開発ラジオ-これはテストだよ.wav
           ├──日付──┤├─時刻─┤├連番┤├────────キャラ部分───────────┤├─テキスト─┤

キャラ部分から話者IDを抽出:
  "琴葉 葵(NV)_システム開発ラジオ" → "(NV)_*" を除去 → "琴葉 葵" → "aoi"
```

### 8.3 WAVファイル仕様

| 項目 | 仕様 |
|-----|------|
| フォーマット | RIFF WAVE |
| サンプルレート | 任意（自動検出） |
| ビット深度 | 16bit / 24bit |
| チャンネル | モノラル / ステレオ |

---

## 9. CLIコマンド仕様

### 9.1 npm scripts

```json
{
  "scripts": {
    "ep": "npx ts-node --compilerOptions {...} scripts/episode-cli.ts",
    "dev": "npx remotion studio src/index.ts",
    "build": "npx remotion render src/index.ts Episode out/episode.mp4",
    "generate": "npx ts-node --compilerOptions {...} scripts/md-to-episode.ts",
    "template": "npx ts-node --compilerOptions {...} scripts/template-cli.ts",
    "batch": "npx ts-node --compilerOptions {...} scripts/batch-render.ts",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

### 9.2 エピソードCLI

```bash
# ヘルプ表示
npm run ep

# エピソード一覧
npm run ep list

# プレビュー
npm run ep dev 003

# 動画生成
npm run ep build 003

# サムネイル生成
npm run ep still 003

# episode.json生成
npm run ep generate 003
```

### 9.3 テンプレートCLI

テンプレートを使用して、スタイル・キャラクター・アニメーション設定を再利用できます。

```bash
# ヘルプ表示
npm run template

# 利用可能なテンプレート一覧
npm run template list

# テンプレート詳細表示
npm run template show <template-id>

# テンプレートをエピソードに適用
npm run template apply <episode-id> --style=<style-id> --characters=<char-id> --animations=<anim-id>

# 例：tech-channelスタイルとaoi-akaneキャラクターを適用
npm run template apply 001 --style=tech-channel --characters=aoi-akane
```

**テンプレートの種類:**

| 種類 | 場所 | 説明 |
|------|------|------|
| スタイル | `templates/styles/` | 背景、字幕、タイトル、エンディング設定 |
| キャラクター | `templates/characters/` | キャラクターアセット、レイアウト設定 |
| アニメーション | `templates/animations/` | スライドイン、ズームなどのアニメーションパターン |
| フル | `templates/full/` | スタイル+キャラクター+アニメーションの完全セット |

**利用可能なフルテンプレート:**

| テンプレート名 | 説明 |
|---------------|------|
| `voiceroid-standard` | 標準的なVOICEROID動画設定 |
| `sier-kaiwa` | しえる解説動画向け（明るい背景、ラノベPOPフォント、表情対応） |

### 9.4 バッチレンダリング

複数のエピソードを一括でレンダリングできます。

```bash
# 特定のエピソードをバッチレンダリング
npm run batch 001 002 003

# すべてのエピソードをレンダリング（all指定）
npm run batch all

# 並列処理数を指定（デフォルト: 2）
npm run batch 001 002 003 -- --parallel=4

# サムネイルも同時生成
npm run batch 001 002 003 -- --with-thumbnail

# ドライラン（実際にはレンダリングしない）
npm run batch 001 002 003 -- --dry-run

# エラーが発生しても続行
npm run batch all -- --continue-on-error

# 出力先ディレクトリを指定
npm run batch 001 002 -- --output=./custom-output
```

**オプション一覧:**

| オプション | デフォルト | 説明 |
|-----------|-----------|------|
| `--parallel=N` | 2 | 同時並列レンダリング数 |
| `--with-thumbnail` | false | サムネイルも生成 |
| `--dry-run` | false | レンダリングせず設定確認のみ |
| `--continue-on-error` | false | エラー発生時も残りを続行 |
| `--output=DIR` | `./out` | 出力先ディレクトリ |

**レンダリング結果:**

レンダリング完了後、`out/batch-report.json`に結果レポートが出力されます：

```json
{
  "startTime": "2026-01-22T10:00:00.000Z",
  "endTime": "2026-01-22T10:15:30.000Z",
  "totalEpisodes": 5,
  "successful": 4,
  "failed": 1,
  "results": [
    { "episodeId": "001", "status": "success", "outputPath": "./out/001.mp4" },
    { "episodeId": "002", "status": "failed", "error": "Episode not found" }
  ]
}
```

### 9.5 直接Remotionコマンド

```bash
# Studio起動
npx remotion studio src/index.ts --props=./content/episodes/003/episode.json

# 動画レンダリング
npx remotion render src/index.ts Episode out/003.mp4 --props=./content/episodes/003/episode.json

# サムネイル生成
npx remotion still src/index.ts Episode out/003_thumb.png --props=./content/episodes/003/episode.json
```

---

## 10. 動画出力仕様

### 10.1 デフォルト設定

| 項目 | 値 |
|-----|-----|
| コーデック | H.264 |
| 解像度 | 1920 x 1080 (episode.jsonで変更可) |
| フレームレート | 30fps (episode.jsonで変更可) |
| 並列処理 | 8x (自動) |
| 出力形式 | .mp4 |

### 10.2 タイムライン構成

```
┌────────────┬─────────────────────────────────┬────────────┐
│   Title    │            Lines                │   Ending   │
│  (3秒)     │    (音声長の合計)               │   (3秒)    │
└────────────┴─────────────────────────────────┴────────────┘
     ↑                    ↑                          ↑
  titleScreen          各Line                    ending
  .durationInSeconds   .durationInSeconds       .durationInSeconds
```

### 10.3 Zインデックス順序

zIndexはepisode.jsonで指定可能。デフォルト値は以下の通り：

```
10: Subtitle（字幕）                     ← 最前面（固定）
 5: Character（キャラクター）            ← デフォルト
 1: LineImage / SceneImage（通常画像）   ← デフォルト
 0: SceneImage (background)
-1: style.backgroundImage               ← 最背面
```

**zIndex指定の推奨値:**

| 要素 | 推奨zIndex | 説明 |
|------|-----------|------|
| 背景的な画像 | 0〜2 | キャラクターの後ろに表示 |
| 通常の画像 | 3〜4 | キャラクターの後ろに表示 |
| キャラクター | 5 | デフォルト値 |
| 前面に出したい画像 | 6〜9 | キャラクターより前に表示 |
| 字幕 | 10 | 固定（変更不可） |

---

## 11. 拡張ガイド

### 11.1 新しい話者の追加

**1. EpisodeVideo.tsx:**
```typescript
const SPEAKER_COLORS: Record<string, string> = {
  // 既存...
  newSpeaker: "#FF0000",
};

const SPEAKER_NAMES: Record<string, string> = {
  // 既存...
  newSpeaker: "新キャラ名",
};
```

**2. md-to-episode.ts:**
```typescript
const CHARACTER_TO_ID: Record<string, string> = {
  // 既存...
  "新キャラ名": "newSpeaker",
};

const SPEAKER_MAP: Record<string, string> = {
  // 既存...
  "新キャラ": "newSpeaker",
};
```

### 11.2 新しい画像ポジションの追加

**EpisodeVideo.tsx:**
```typescript
const positionStyles: Record<string, React.CSSProperties> = {
  // 既存...
  topLeft: {
    justifyContent: "flex-start",
    alignItems: "flex-start",
    padding: 50,
  },
};
```

**schema.ts:**
```typescript
position: z.enum(["center", "left", "right", "background", "topLeft"])
```

### 11.3 新しいアニメーション効果

Remotionの`interpolate`と`spring`を使用:

```typescript
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

const MyComponent = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const opacity = interpolate(frame, [0, 30], [0, 1]);
  const scale = spring({ frame, fps, config: { damping: 100 } });

  return <div style={{ opacity, transform: `scale(${scale})` }}>...</div>;
};
```

### 11.4 カスタムCompositionの追加

**Root.tsx:**
```typescript
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="Episode" ... />
      <Composition id="Shorts" ... />  {/* 縦型動画用 */}
      <Composition id="Preview" ... /> {/* プレビュー用 */}
    </>
  );
};
```

---

## 付録

### A. エラーコードと対処法

| エラー | 原因 | 対処法 |
|-------|------|-------|
| `Episode Spec validation failed` | episode.jsonが不正 | Zodエラーメッセージを確認 |
| `音声ファイルが見つかりません` | パス不一致 | public/audio/配下を確認 |
| `MISSING_*` in audio path | マッチング失敗 | 話者IDとテキストを確認 |
| `WAVヘッダー解析失敗` | 不正なWAVファイル | ファイル形式を確認 |

### B. パフォーマンス考慮事項

- 画像は事前に適切なサイズにリサイズ推奨
- 4K出力時はメモリ使用量に注意
- 長時間動画は分割レンダリングを検討

### C. 変更履歴

| 日付 | バージョン | 変更内容 |
|-----|-----------|---------|
| 2026-01-18 | 1.0.0 | 初版作成 |
| 2026-01-18 | 2.0.0 | キャラクター表示機能追加（口パク・目パチアニメーション）、スタイル設定追加、ユニットテスト追加 |
| 2026-01-18 | 2.1.0 | zIndex（重なり順）指定機能追加（Image, SceneImage, CharacterLayout） |
| 2026-01-18 | 2.2.0 | pauseAfter（セリフ後の無音時間）機能追加 |
| 2026-01-20 | 2.3.0 | 字幕設定（SubtitleConfig）追加 - 位置、フォント、スタイルのカスタマイズが可能に |
| 2026-01-20 | 2.4.0 | アニメーション機能（Animation）追加 - キャラクター・画像の移動、スケール、透明度、回転アニメーション |
| 2026-01-22 | 2.5.0 | BGM・効果音対応追加、テンプレートCLI追加、バッチレンダリング機能追加 |
| 2026-01-22 | 2.6.0 | トランジション効果追加、キャラクター表情差分追加、Episode Editor音声プレビュー機能追加 |
| 2026-01-25 | 2.7.0 | 字幕改行対応（\n）、Image/SceneImageにx/yオフセット追加、字幕分割表示（subtitleSegments）追加、テンプレート追加（sier-kaiwa） |
| 2026-01-25 | 2.8.0 | 画像分割表示（imageSegments）追加 - 1つのセリフ内で画像を複数回に分けて表示可能 |
| 2026-02-02 | 2.9.0 | characterIdleOpacity追加（喋っていないキャラクターの透明度制御）、YouTubeショート用テンプレート追加 |

---

*本仕様書はプロジェクトの現状を反映しています。機能追加時は本書も更新してください。*
