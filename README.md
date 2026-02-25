# VOICEROID動画自動生成プロジェクト

Markdown台本 + VOICEROID等の音声ファイル(wav) から Episode Spec(JSON) を経由して Remotion で動画を自動レンダリングするプロジェクトです。

**こちらのプロジェクトは"Claude Code"、"Cursor"、"Antigravity"などのツールに読み込ませて、AIと一緒に動画編集をする体験をしたいというアイデアから作られました。**

本プロジェクトをツールに読み込ませてAIと一緒に動画編集を行うという体験をしていただければ幸いです。(もちろん、単純に動画編集のツールとしてもご活用ください。)

---

## ライセンスと権利情報

### 本プロジェクトのライセンス

本プロジェクトのソースコードは [MIT License](./LICENSE) の下で公開されています。

> **注意**: MITライセンスはこのリポジトリのコードにのみ適用されます。キャラクターIPの利用許諾や、依存ライブラリのライセンスは含まれません。

本プロジェクトには権利を侵害する意図は一切ありません。万が一問題がある場合は、お手数ですが以下のメールアドレスまで連絡ください。
pawaramorucha@gmail.com


### Remotionのライセンスについて

本プロジェクトは映像生成フレームワーク [Remotion](https://www.remotion.dev/) を使用しています。Remotionは**独自のライセンス（Remotion License）**で提供されており、MITライセンスではありません。

**以下はあくまで2026/2/11時点のものです。最新の情報は必ずご自身で確認のうえ、本プロジェクトを利用してください。**
詳細は公式のライセンスページを確認してください: https://www.remotion.dev/docs/license/

### キャラクターIPについて

本プロジェクトのテンプレートには、以下のキャラクターの名前が含まれています。これらのキャラクターIPは各権利者に帰属します。利用する際は各ガイドラインに従ってください。

**以下はあくまで2026/2/11時点のものです。最新の情報は必ずご自身で確認のうえ、本プロジェクトを利用してください。**
| キャラクター | 権利者 | ガイドライン |
|-------------|--------|-------------|
| 琴葉茜・琴葉葵 | 株式会社エーアイ | https://www.ai-j.jp/commons/kotonoha_guideline.html |
| ずんだもん・四国めたん等 | SSS合同会社 | https://zunko.jp/guideline.html |

- VOICEVOX音声を使用して動画を公開する場合は、各キャラクターのクレジット表記が必要です
- デフォルトのエピソード（001）はジェネリックな話者名（話者A/話者B）を使用しており、特定のキャラクターIPに依存しません
- `templates/` ディレクトリ内のテンプレートはキャラクター名を含みますが、利用者が意識的に選択するものです

---

## 目次

- [セットアップ](#セットアップ)
- [プロジェクト構造](#プロジェクト構造)
- [使い方](#使い方)
  - [1. 台本を作成する](#1-台本を作成する)
  - [2. 音声ファイルを生成する](#2-音声ファイルを生成する)
  - [3. Episode Specを作成する](#3-episode-specを作成する)
  - [4. プレビューで確認する](#4-プレビューで確認する)
  - [5. 動画を書き出す](#5-動画を書き出す)
- [キャラクター表示機能](#キャラクター表示機能)
- [Episode Spec仕様](#episode-spec仕様)
- [Episode Editor](#episode-editor)
- [カスタマイズ](#カスタマイズ)
- [トラブルシューティング](#トラブルシューティング)

## 関連ドキュメント

| ドキュメント | 説明 |
|-------------|------|
| [SCRIPT_FORMAT.md](./docs/SCRIPT_FORMAT.md) | 台本（script.md）の形式定義。ChatGPTでepisode.jsonに変換する際に参照 |
| [sample_script.md](./docs/sample_script.md) | script.mdのサンプルファイル |
| [SPECIFICATION.md](./docs/SPECIFICATION.md) | システム全体の詳細仕様書 |
| [ARCHITECTURE.md](./docs/ARCHITECTURE.md) | コード設計ドキュメント（内部アーキテクチャ、設計パターン） |

## セットアップ

```bash
# 依存関係のインストール
npm install

# Remotion Studioを起動
npm run dev
```

## プロジェクト構造

```
testRemotionProject/
├── src/                      # Remotionソースコード
│   ├── index.ts              # エントリポイント
│   ├── Root.tsx              # Composition定義
│   ├── EpisodeVideo.tsx      # 動画コンポーネント
│   ├── schema.ts             # Zodスキーマ定義
│   ├── types.ts              # 型定義
│   ├── components/           # UIコンポーネント
│   │   └── CharacterSprite.tsx  # キャラクタースプライト
│   ├── hooks/                # カスタムフック
│   │   ├── useBlink.ts       # 目パチ処理
│   │   ├── useLipSync.ts     # 口パク処理
│   │   ├── useAudioAmplitude.ts # 音声振幅取得
│   │   └── useCharacterState.ts # キャラクター状態管理
│   └── utils/                # ユーティリティ
│       └── audioAnalysis.ts  # 音声解析（RMS計算）
├── apps/                     # サブアプリケーション
│   └── episode-editor/       # Episode Editor（GUI編集ツール）
│       ├── src/
│       │   ├── components/   # Reactコンポーネント
│       │   ├── store/        # Zustand状態管理
│       │   └── types/        # 型定義
│       └── README.md
├── content/                  # コンテンツデータ
│   └── episodes/
│       └── 001/
│           ├── episode.json  # Episode Spec（動画設計データ）
│           └── script.md     # 企画/台本（オプション）
├── public/                   # 静的ファイル
│   ├── audio/
│   │   └── 001/              # エピソード001の音声ファイル
│   ├── images/
│   │   └── 001/              # エピソード001の画像ファイル
│   └── characters/           # キャラクター画像
│       ├── aoi/              # 葵のアセット
│       │   ├── base.png
│       │   ├── eyes_open.png
│       │   ├── eyes_blink.png
│       │   ├── mouth_close.png
│       │   └── mouth_open.png
│       └── akane/            # 茜のアセット
├── out/                      # 出力先
├── tsconfig.json
├── remotion.config.ts
└── package.json
```

## 使い方

### 1. 台本を作成する

`content/episodes/XXX/script.md` に台本を作成します（オプション）。

```markdown
# エピソード001: AIエージェント分業の基本

## イントロ

- 葵: 今日はAIエージェントを分業させると何が嬉しいかを解説します。
- 茜: 結論から言うと、品質とスピードが両立しやすくなるんや！

## 本編

- 葵: まず、分業のメリットから説明しますね。
- 茜: 一人で全部やるより効率ええんやで！
```

### 2. 音声ファイルを生成する

合成音声ソフトで各セリフの音声を生成し、`public/audio/XXX/` に配置します。

**対応する音声ファイル形式:**

| ソフト | 形式 |
|-------|------|
| AI.VOICE2 | `{yyyyMMdd}-{HHmmss}-{連番}-{キャラ}-{テキスト}.wav` |
| VOICEBOX | `{日付}-HHmmss-{連番}-{キャラ}（{スタイル}）-{テキスト}.wav` |

**AI.VOICE2の例:**
```
20260117-183446-001-琴葉 葵(NV)_システム開発ラジオ-これはテストだよ.wav
20260117-183447-002-琴葉 茜(NV)_システム開発ラジオ-これはテストだよ.wav
```

**VOICEBOXの例:**
```
20260117-HHmmss-001-ずんだもん（ノーマル）-こんにちは.wav
20260117-HHmmss-002-四国めたん（ノーマル）-こんにちは.wav
```

**対応話者:**

| ソフト | キャラクター | 内部ID | 表示色 |
|-------|-------------|--------|-------|
| AI.VOICE2 | 琴葉 葵 | aoi | 青 |
| AI.VOICE2 | 琴葉 茜 | akane | 赤 |
| VOICEBOX | ずんだもん | zundamon | 緑 |
| VOICEBOX | 四国めたん | metan | ピンク |
| VOICEBOX | 春日部つむぎ | tsumugi | オレンジ |
| VOICEBOX | あんこもん | ankomon | 茶 |

### 3. Episode Specを自動生成する

台本（script.md）から Episode Spec（episode.json）を自動生成できます。

```bash
npm run generate -- <エピソードID>

# 例
npm run generate -- 001
```

**実行結果:**
```
✓ content\episodes\001\episode.json を生成しました
  タイトル: AIエージェント分業の基本
  セリフ数: 12

次のステップ:
  1. 音声ファイルを public/audio/001/ に配置
     - 001_aoi_001.wav
     - 001_akane_002.wav
     ...
  2. npm run dev でプレビュー確認
  3. npm run build:episode
```

**対応する台本フォーマット:**

| 形式 | 例 |
|-----|-----|
| 箇条書き＋コロン | `- 葵: セリフ` |
| コロンのみ | `茜: セリフ` |
| カギ括弧 | `葵「セリフ」` |
| 二重カギ括弧 | `茜『セリフ』` |

**台本で使える話者名:**

| 入力 | ID | 表示色 |
|-----|-----|-------|
| 葵 / aoi | aoi | 青 |
| 茜 / akane | akane | 赤 |
| ずんだもん / zundamon | zundamon | 緑 |
| 四国めたん / metan | metan | ピンク |
| 春日部つむぎ / tsumugi | tsumugi | オレンジ |
| あんこもん / ankomon | ankomon | 茶 |

**マッチング機能:**
- 台本（script.md）と音声ファイルは**順序非依存**でマッチング
- AI.VOICE2とVOICEBOXの連番が入れ子になっていても正しくマッチング
- 話者とテキストの先頭一致でスコアリングして最適な音声ファイルを選択

**音声長さの自動取得:**
- WAVファイルが存在する場合、ヘッダーを解析して正確な再生時間を自動取得
- WAVファイルがない場合や解析に失敗した場合は、文字数から推定（約6文字/秒）
- 手動調整も可能

<details>
<summary>手動でepisode.jsonを作成する場合</summary>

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
      "durationInSeconds": 4.0
    },
    {
      "id": "002",
      "speaker": "akane",
      "text": "結論から言うと、品質とスピードが両立しやすくなるんや！",
      "audio": "/audio/001/001_akane_002.wav",
      "durationInSeconds": 3.5
    }
  ]
}
```

</details>

### 4. プレビューで確認する

```bash
npm run dev
```

ブラウザで http://localhost:3000 を開いてプレビューを確認します。

**Remotion Studioの機能:**
- 動画のリアルタイムプレビュー
- タイムラインでのフレーム単位の確認
- propsの編集（Studioから直接JSONを編集可能）

### 5. 動画を書き出す

```bash
# デフォルト設定で書き出し
npm run build

# Episode Specを指定して書き出し
npm run build:episode

# サムネイル画像を書き出し
npm run still
```

**出力ファイル:**
- `out/episode.mp4` - デフォルト出力
- `out/001.mp4` - エピソード指定出力
- `out/001_thumbnail.png` - サムネイル

## NPMスクリプト一覧

### エピソード操作CLI（推奨）

`npm run ep` コマンドで任意のエピソード番号を指定して操作できます。

| コマンド | 説明 |
|---------|------|
| `npm run ep list` | 利用可能なエピソード一覧を表示 |
| `npm run ep dev <ID>` | 指定エピソードのStudioを起動 |
| `npm run ep build <ID>` | 指定エピソードの動画をレンダリング |
| `npm run ep still <ID>` | 指定エピソードのサムネイルを生成 |
| `npm run ep generate <ID>` | 指定エピソードのepisode.jsonを生成 |

**使用例:**
```bash
npm run ep list          # エピソード一覧
npm run ep dev 003       # エピソード003のプレビュー
npm run ep build 003     # エピソード003の動画を生成
npm run ep generate 003  # エピソード003のJSONを生成
```

### テンプレートCLI

`npm run template` コマンドでテンプレートを管理できます。

| コマンド | 説明 |
|---------|------|
| `npm run template list` | テンプレート一覧を表示 |
| `npm run template show <type> <name>` | テンプレートの内容を表示 |
| `npm run template apply <ID> --style=<name>` | テンプレートを適用 |
| `npm run template create <ID> --from=<name>` | テンプレートから新規作成 |
| `npm run template save <ID> --name=<name>` | テンプレートとして保存 |

**使用例:**
```bash
npm run template list
npm run template apply 005 -- --style=tech-channel --characters=aoi-akane
npm run template create 006 -- --from=voiceroid-standard --title="新エピソード"
```

### バッチレンダリング

`npm run batch` コマンドで複数エピソードを一括レンダリングできます。

| コマンド | 説明 |
|---------|------|
| `npm run batch all` | 全エピソードをレンダリング |
| `npm run batch 001 002 003` | 指定エピソードをレンダリング |
| `npm run batch 001-010` | 範囲指定でレンダリング |
| `npm run batch all -- --parallel=4` | 並列数を指定 |
| `npm run batch all -- --with-thumbnail` | サムネイルも生成 |
| `npm run batch all -- --dry-run` | ドライラン |

### 基本コマンド

| コマンド | 説明 |
|---------|------|
| `npm run dev` | Remotion Studioを起動（デフォルトprops） |
| `npm run build` | デフォルト設定でmp4を書き出し |
| `npm run generate -- <ID>` | script.md → episode.json を自動生成 |
| `npm test` | ユニットテストを実行 |
| `npm run test:watch` | ウォッチモードでテストを実行 |

## キャラクター表示機能

キャラクター立ち絵を表示し、口パクアニメーションを行う機能です。

### セットアップ

1. **キャラクターアセットを配置**

`public/characters/<キャラクターID>/` に以下のPNGファイルを配置します：

| ファイル名 | 説明 |
|-----------|------|
| `base.png` | ベース画像（体） |
| `eyes_open.png` | 目（開いた状態） |
| `eyes_half.png` | 目（半開き、オプション） |
| `eyes_blink.png` | 目（閉じた状態） |
| `mouth_close.png` | 口（閉じた状態） |
| `mouth_small.png` | 口（小さく開いた状態、オプション） |
| `mouth_open.png` | 口（開いた状態） |

2. **episode.jsonにキャラクター定義を追加**

```json
{
  "characters": [
    {
      "id": "aoi",
      "displayName": "琴葉葵",
      "assets": {
        "base": "/characters/aoi/base.png",
        "eyes": {
          "open": "/characters/aoi/eyes_open.png",
          "blink": "/characters/aoi/eyes_blink.png"
        },
        "mouth": {
          "close": "/characters/aoi/mouth_close.png",
          "open": "/characters/aoi/mouth_open.png"
        }
      },
      "layout": {
        "anchor": "bottomLeft",
        "x": 100,
        "y": 50,
        "scale": 0.8
      },
      "defaults": {
        "expression": "neutral",
        "blink": {
          "mode": "auto",
          "intervalMinSec": 2.0,
          "intervalMaxSec": 5.0,
          "blinkDurMs": 150
        },
        "lipSync": {
          "mode": "amplitude",
          "sensitivity": 1.0,
          "openThreshold": 0.5,
          "smallThreshold": 0.2,
          "smoothingFrames": 10
        }
      }
    }
  ]
}
```

### レイアウト設定

| パラメータ | 説明 |
|-----------|------|
| `anchor` | 基準点（`bottomLeft`, `bottomRight`, `topLeft`, `topRight`, `center`） |
| `x` | 端からの水平距離（px） |
| `y` | 端からの垂直距離（px） |
| `scale` | サイズ倍率（1.0 = 300px） |
| `zIndex` | 重なり順（0〜100、デフォルト5、大きいほど前面） |

### 口パク設定

| パラメータ | 説明 | 目安 |
|-----------|------|------|
| `mode` | 口パクモード | `amplitude`（音声連動）または `track`（タイミングファイル） |
| `smoothingFrames` | 口パク速度（大きいほど遅い） | 6=普通、10=遅め、15=ゆっくり |
| `sensitivity` | 感度 | 1.0 が標準 |
| `openThreshold` | 口を大きく開けるしきい値 | 0.5〜0.7 |
| `smallThreshold` | 口を少し開けるしきい値 | 0.2〜0.4 |

### 目パチ設定

| パラメータ | 説明 | 目安 |
|-----------|------|------|
| `mode` | 目パチモード | `auto`（自動）または `track`（タイミングファイル） |
| `intervalMinSec` | 瞬き最小間隔（秒） | 2.0 |
| `intervalMaxSec` | 瞬き最大間隔（秒） | 5.0 |
| `blinkDurMs` | 瞬き継続時間（ミリ秒） | 120〜200 |
| `seed` | 再現性のためのシード値 | キャラクターIDがデフォルト |

### 動作

- **話している時**: 口パクアニメーション（音声振幅に連動）、明るく表示、フェードイン効果
- **話していない時**: 口を閉じる、やや暗く表示（opacity: 0.6）、フェードアウト効果
- **目パチ**: ランダムな間隔で自然に瞬き（half → blink → half のサイクル）

## Episode Spec仕様

Episode SpecはZodスキーマでバリデーションされます（`src/schema.ts`）。

### 全体構造

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `meta` | object | エピソードのメタ情報 |
| `fps` | number | フレームレート（通常30） |
| `resolution` | object | 解像度設定 |
| `lines` | array | セリフの配列 |
| `characters` | array | キャラクター定義（オプション） |
| `sceneImages` | array | シーン画像（複数セリフ間で継続表示、オプション） |
| `titleScreen` | object | タイトル画面設定（オプション） |
| `ending` | object | エンディング設定（オプション） |
| `style` | object | スタイル設定（背景色など、オプション） |
| `animations` | array | アニメーション定義（キャラクター・画像の移動・変形、オプション） |
| `bgm` | object/array | BGM設定（単一または複数、オプション） |
| `soundEffects` | array | 効果音設定（オプション） |

### meta

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `episodeId` | string | エピソードID（例: "001"） |
| `title` | string | エピソードタイトル |

### resolution

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `width` | number | 横幅（例: 1920） |
| `height` | number | 縦幅（例: 1080） |

### lines（各要素）

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `id` | string | セリフID（連番） |
| `speaker` | string | 話者ID |
| `text` | string | セリフテキスト（字幕表示、`\n`で改行可能） |
| `subtitleSegments` | array | 字幕分割表示（オプション、指定時はtextより優先） |
| `audio` | string | 音声ファイルパス（/audio/から始まる） |
| `durationInSeconds` | number | セリフの長さ（秒） |
| `pauseAfter` | number | セリフ後の無音時間（秒、オプション、デフォルト0） |
| `image` | object | 画像設定（オプション） |
| `imageSegments` | array | 画像分割表示（オプション、指定時はimageより優先） |
| `actor` | object | キャラクター演技指示（オプション） |
| `expression` | object | キャラクターごとの表情（オプション） |
| `transitionIn` | object | セリフ開始時のトランジション（オプション） |
| `transitionOut` | object | セリフ終了時のトランジション（オプション） |

**pauseAfter の使い方:**

セリフとセリフの間に「間」を入れたい場合に使用します。

```json
{
  "id": "001",
  "speaker": "aoi",
  "text": "ここで一呼吸置きます。",
  "audio": "/audio/001/001.wav",
  "durationInSeconds": 3.0,
  "pauseAfter": 1.5
}
```

上記の例では、セリフ終了後に1.5秒の無音が入り、その後次のセリフが始まります。

### image（セリフに関連付ける画像）

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `src` | string | 画像ファイルパス（/images/から始まる） |
| `position` | string | 表示位置: "center", "left", "right", "background" |
| `x` | number | X軸オフセット（ピクセル、オプション） |
| `y` | number | Y軸オフセット（ピクセル、オプション） |
| `scale` | number | 拡大率（0.1〜3、デフォルト1） |
| `zIndex` | number | 重なり順（0〜100、デフォルト1、大きいほど前面） |

### imageSegments（画像分割表示）

1つのセリフ内で画像を複数回に分けて表示できます。字幕分割表示と同様の仕組みです。

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `src` | string | 画像ファイルパス |
| `startSeconds` | number | 表示開始秒数（省略時は均等分割） |
| `position` | string | 表示位置（省略時はimageから継承） |
| `x` | number | X軸オフセット（省略時はimageから継承） |
| `y` | number | Y軸オフセット（省略時はimageから継承） |
| `scale` | number | 拡大率（省略時はimageから継承） |
| `zIndex` | number | 重なり順（省略時はimageから継承） |

**使用例:**
```json
{
  "id": "001",
  "speaker": "aoi",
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

### sceneImages（複数セリフ間で継続表示する画像）

複数のセリフにわたって同じ画像を表示し続けたい場合に使用します。

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `src` | string | 画像ファイルパス（/images/から始まる） |
| `startLineId` | string | 表示開始するセリフID |
| `endLineId` | string | 表示終了するセリフID（このセリフまで表示） |
| `position` | string | 表示位置: "center", "left", "right", "background" |
| `x` | number | X軸オフセット（ピクセル、オプション） |
| `y` | number | Y軸オフセット（ピクセル、オプション） |
| `scale` | number | 拡大率（0.1〜3、デフォルト1） |
| `zIndex` | number | 重なり順（0〜100、デフォルト1、大きいほど前面） |
| `transitionIn` | object | 画像表示開始時のトランジション（オプション） |
| `transitionOut` | object | 画像表示終了時のトランジション（オプション） |

**使用例:**
```json
{
  "lines": [
    { "id": "001", "speaker": "aoi", "text": "図解を見てください", ... },
    { "id": "002", "speaker": "akane", "text": "この部分がポイントです", ... },
    { "id": "003", "speaker": "aoi", "text": "次の話題に移ります", ... }
  ],
  "sceneImages": [
    {
      "src": "/images/001/diagram.png",
      "startLineId": "001",
      "endLineId": "002",
      "position": "center",
      "zIndex": 2
    }
  ]
}
```
上記の例では、セリフ001〜002の間、diagram.pngが継続して表示されます。

### titleScreen（タイトル画面）

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `enabled` | boolean | タイトル画面を表示するか（デフォルト: true） |
| `durationInSeconds` | number | 表示時間（デフォルト: 3秒） |
| `subtitle` | string | サブタイトル（オプション） |
| `backgroundImage` | string | 背景画像パス（オプション） |

### ending（エンディング）

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `enabled` | boolean | エンディングを表示するか（デフォルト: true） |
| `durationInSeconds` | number | 表示時間（デフォルト: 3秒） |
| `text` | string | エンディングテキスト（デフォルト: "ご視聴ありがとうございました"） |
| `backgroundImage` | string | 背景画像パス（オプション） |

### style（スタイル設定）

動画全体の見た目を設定します。

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `backgroundColor` | string | 背景色（デフォルト: "#1a1a2e"） |
| `backgroundImage` | string | 背景画像パス（オプション） |
| `characterIdleOpacity` | number | 喋っていないキャラクターの透明度（0-1、デフォルト: 0.6、1で常に不透明） |
| `subtitle` | object | 字幕のスタイル設定（オプション） |

**使用例:**
```json
{
  "style": {
    "backgroundColor": "#FFFFFF",
    "backgroundImage": "/images/001/background.png",
    "characterIdleOpacity": 1
  }
}
```

**characterIdleOpacity について:**
- デフォルトでは、喋っていないキャラクターは透明度0.6で暗く表示されます
- `1`を設定すると、全キャラクターが常に不透明で表示されます（コント動画などに有効）

### animations（アニメーション定義）

キャラクターや画像に対してアニメーションを定義できます。

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `id` | string | アニメーションID（一意の識別子） |
| `target` | object | アニメーション対象（character/sceneImage/lineImage） |
| `timing` | object | タイミング設定（ライン基準） |
| `properties` | array | アニメーションするプロパティ |

**target の種類:**

| type | 追加フィールド | 説明 |
|------|---------------|------|
| `character` | `characterId` | キャラクターID |
| `sceneImage` | `sceneImageIndex` | sceneImages配列のインデックス |
| `lineImage` | `lineId` | 画像を持つセリフID |

**timing 設定:**

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `startLineId` | string | アニメーション開始セリフID |
| `endLineId` | string | 終了セリフID（オプション） |
| `startOffset` | number | 開始オフセット（秒、デフォルト0） |
| `durationInSeconds` | number | 継続時間（秒、endLineId未指定時に使用） |

**アニメーション可能なプロパティ:**

| property | 説明 |
|----------|------|
| `x` | X座標（px） |
| `y` | Y座標（px） |
| `scale` | 拡大率 |
| `opacity` | 透明度（0〜1） |
| `rotation` | 回転角度（度） |

**イージング:**

| easing | 説明 |
|--------|------|
| `linear` | 一定速度 |
| `easeIn` | ゆっくり開始 |
| `easeOut` | ゆっくり終了（デフォルト） |
| `easeInOut` | ゆっくり開始・終了 |
| `spring` | バネ物理（springConfig で調整可能） |

**使用例:**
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
          "from": -600,
          "to": -200,
          "easing": "spring",
          "springConfig": { "damping": 80, "stiffness": 150, "mass": 0.8 }
        },
        {
          "property": "opacity",
          "from": 0,
          "to": 1,
          "easing": "easeOut"
        }
      ]
    }
  ]
}
```

上記の例では、セリフ001の開始時に葵が左からスライドインしながらフェードインします。

### bgm（BGM設定）

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `id` | string | BGM識別子（複数BGM切り替え時に使用、オプション） |
| `src` | string | 音声ファイルパス（/audio/bgm/から始まる） |
| `volume` | number | 音量（0-1、デフォルト0.3） |
| `loop` | boolean | ループ再生（デフォルトtrue） |
| `fadeInSeconds` | number | フェードイン秒数（デフォルト0） |
| `fadeOutSeconds` | number | フェードアウト秒数（デフォルト0） |
| `startLineId` | string | 開始セリフID（省略時は動画開始から） |
| `endLineId` | string | 終了セリフID（省略時は動画終了まで） |

**使用例:**
```json
{
  "bgm": {
    "src": "/audio/bgm/calm.mp3",
    "volume": 0.25,
    "loop": true,
    "fadeInSeconds": 2,
    "fadeOutSeconds": 3
  }
}
```

### soundEffects（効果音設定）

| フィールド | 型 | 説明 |
|-----------|-----|------|
| `id` | string | 効果音識別子（オプション） |
| `src` | string | 音声ファイルパス（/audio/se/から始まる） |
| `volume` | number | 音量（0-1、デフォルト0.8） |
| `trigger` | object | 再生トリガー |

**trigger の種類:**

| type | 追加フィールド | 説明 |
|------|---------------|------|
| `lineStart` | `lineId`, `offsetSeconds` | セリフ開始時 |
| `lineEnd` | `lineId`, `offsetSeconds` | セリフ終了時 |
| `timestamp` | `seconds` | 絶対時間指定 |

**使用例:**
```json
{
  "soundEffects": [
    {
      "id": "ping",
      "src": "/audio/se/notification.mp3",
      "volume": 0.6,
      "trigger": {
        "type": "lineStart",
        "lineId": "003",
        "offsetSeconds": 0.5
      }
    }
  ]
}
```

### トランジション効果

セリフや画像の切り替え時にトランジション効果を追加できます。

**利用可能なトランジション:**

| type | 説明 |
|------|------|
| `none` | トランジションなし |
| `fadeIn` | フェードイン |
| `fadeOut` | フェードアウト |
| `crossDissolve` | クロスディゾルブ |
| `slideLeft/Right/Up/Down` | スライド |
| `wipeLeft/Right` | ワイプ |
| `zoomIn/Out` | ズーム |
| `blur` | ブラー |

**使用例:**
```json
{
  "transitions": {
    "defaultLine": {
      "type": "fadeIn",
      "durationSeconds": 0.2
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

### 表情差分

セリフごとにキャラクターの表情を切り替えられます。

**利用可能な表情:**
`neutral`, `happy`, `sad`, `angry`, `surprised`, `thinking`, `smug`, `embarrassed`

**使用例:**
```json
{
  "lines": [
    {
      "id": "001",
      "speaker": "aoi",
      "text": "やったー！",
      "expression": { "aoi": "happy" }
    }
  ]
}
```

表情用の画像アセットは `characters/[name]/eyes_[expression].png`, `mouth_[expression].png` として配置します。

## カスタマイズ

### 話者の追加

`src/EpisodeVideo.tsx` を編集して新しい話者を追加できます。

```tsx
const SPEAKER_COLORS: Record<string, string> = {
  aoi: "#4A90D9",
  akane: "#D94A4A",
  // 新しい話者を追加
  zunko: "#7ED957",
};

const SPEAKER_NAMES: Record<string, string> = {
  aoi: "葵",
  akane: "茜",
  // 新しい話者を追加
  zunko: "ずんこ",
};
```

### 字幕スタイルの変更

`src/EpisodeVideo.tsx` の `Subtitle` コンポーネントでスタイルを調整できます。

### 背景の変更

`EpisodeVideo` コンポーネントの `backgroundColor` を変更するか、画像を追加できます。

## トラブルシューティング

### 音声が再生されない

1. 音声ファイルが `public/audio/` に正しく配置されているか確認
2. episode.jsonの `audio` パスが `/audio/...` で始まっているか確認
3. ファイル名が正確か確認（大文字小文字も一致させる）

### プレビューが表示されない

```bash
# node_modulesを再インストール
rm -rf node_modules
npm install
```

### レンダリングが失敗する

1. FFmpegがインストールされているか確認（Remotionが自動でダウンロードする場合あり）
2. `out/` フォルダへの書き込み権限を確認
3. episode.jsonの構文エラーをチェック

### キャラクターが表示されない

1. `public/characters/<id>/` にPNGファイルが配置されているか確認
2. episode.jsonの`assets`パスが正しいか確認（`/characters/...` で始まる）
3. 画像ファイル名が正確か確認

### 口パクが早すぎる/遅すぎる

episode.jsonの `lipSync.smoothingFrames` を調整：
- 早すぎる場合: 値を大きく（例: 10〜15）
- 遅すぎる場合: 値を小さく（例: 4〜6）

### Windowsでの注意点

- `--props` オプションにはJSONファイルのパスを指定（JSON文字列直書きは避ける）
- パスの区切りは `/` を使用

## 今後の拡張

- [x] Markdown → Episode Spec 自動変換スクリプト
- [x] 音声ファイルから自動で `durationInSeconds` を取得
- [x] 図解・画像挿入機能
- [x] タイトル画面・エンディング追加
- [x] Zodスキーマによるバリデーション
- [x] キャラクター立ち絵表示
- [x] 口パクアニメーション
- [x] 目パチアニメーション（ランダム間隔での自然な瞬き）
- [x] 振幅ベースの口パク（音声解析）
- [x] 背景色・背景画像の設定
- [x] zIndex（重なり順）指定機能（画像・キャラクター）
- [x] pauseAfter（セリフ後の無音時間）機能
- [x] Episode Editor（GUIでepisode.jsonを編集）
- [x] アニメーション機能（キャラクター・画像の移動・スケール・透明度・回転）
- [x] テンプレート機能（スタイル・キャラクター・アニメーションの再利用）
- [x] バッチレンダリング（複数エピソードの一括処理）
- [x] BGM・効果音対応（フェードイン/アウト、セリフ連動SE）
- [x] トランジション効果（フェード、スライド、ワイプ、ズーム等）
- [x] キャラクター表情差分（喜怒哀楽の表情切り替え）
- [x] Episode Editor 音声プレビュー（タイムライン再生機能）
- [x] 字幕分割表示（subtitleSegments）- 1つのセリフ内で字幕を複数回に分けて表示
- [x] 画像分割表示（imageSegments）- 1つのセリフ内で画像を複数回に分けて表示
- [x] 画像のx/yオフセット - 微調整が可能に
- [x] キャラクター透明度設定（characterIdleOpacity）- 喋っていないキャラクターの透明度を制御
- [x] YouTubeショート用テンプレート（youtube-shorts-comedy）- 縦型1080x1920、字幕なし、コント向け

## Episode Editor

episode.json をGUIで編集するためのWebアプリケーションです。

### 起動方法

```bash
cd apps/episode-editor
npm install
npm run dev
```

ブラウザで http://localhost:5173 を開きます。

### 主な機能

- ドラッグ&ドロップでJSONファイルを読み込み
- ツリービューで構造を確認・選択
- インスペクターパネルでプロパティを編集
- セリフ・シーン画像・キャラクターの追加・削除
- Undo/Redo機能
- 編集結果をJSONファイルとしてダウンロード
- 音声プレビュー機能（タイムライン上で再生）

詳細は [apps/episode-editor/README.md](./apps/episode-editor/README.md) を参照してください。

