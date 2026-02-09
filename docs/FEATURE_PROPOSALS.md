# 追加機能提案仕様書

**作成日:** 2026-01-21
**作成者:** Claude Opus 4.5

本ドキュメントは、VOICEROID動画自動生成システムの追加機能について、詳細な仕様を定義します。

---

## 目次

1. [BGM・効果音対応](#1-bgm効果音対応)
2. [トランジション効果](#2-トランジション効果)
3. [キャラクター表情差分](#3-キャラクター表情差分)
4. [Episode Editor 音声プレビュー](#4-episode-editor-音声プレビュー)
5. [テンプレート機能](#5-テンプレート機能)
6. [バッチレンダリング](#6-バッチレンダリング)
7. [VOICEVOX API連携](#7-voicevox-api連携)
8. [字幕エフェクト](#8-字幕エフェクト)
9. [Episode Editor ドラッグ操作](#9-episode-editor-ドラッグ操作)
10. [YouTube自動アップロード](#10-youtube自動アップロード)
11. [自動字幕タイミング調整](#11-自動字幕タイミング調整)
12. [マルチトラック対応](#12-マルチトラック対応)

---

## 1. BGM・効果音対応

### 1.1 概要

動画にBGM（バックグラウンドミュージック）と効果音（SE）を追加する機能。音量調整、フェードイン/アウト、ループ再生に対応。

### 1.2 ユースケース

- 動画全体にBGMを流す
- 特定のシーンでBGMを切り替える
- セリフのタイミングで効果音を再生する
- タイトル画面・エンディングで異なるBGMを使用する

### 1.3 スキーマ設計

```typescript
// src/schema.ts に追加

// BGM設定
export const BgmSchema = z.object({
  id: z.string().optional(),                    // BGM識別子（複数BGM切り替え用）
  src: z.string(),                              // 音声ファイルパス
  volume: z.number().min(0).max(1).default(0.3), // 音量（0-1）
  loop: z.boolean().default(true),              // ループ再生
  fadeInSeconds: z.number().min(0).default(0),  // フェードイン秒数
  fadeOutSeconds: z.number().min(0).default(0), // フェードアウト秒数
  startLineId: z.string().optional(),           // 開始セリフID（省略時は動画開始から）
  endLineId: z.string().optional(),             // 終了セリフID（省略時は動画終了まで）
});

// 効果音設定
export const SoundEffectSchema = z.object({
  id: z.string().optional(),                    // SE識別子
  src: z.string(),                              // 音声ファイルパス
  volume: z.number().min(0).max(1).default(0.8), // 音量（0-1）
  trigger: z.discriminatedUnion("type", [
    z.object({
      type: z.literal("lineStart"),             // セリフ開始時
      lineId: z.string(),
      offsetSeconds: z.number().default(0),     // オフセット（秒）
    }),
    z.object({
      type: z.literal("lineEnd"),               // セリフ終了時
      lineId: z.string(),
      offsetSeconds: z.number().default(0),
    }),
    z.object({
      type: z.literal("timestamp"),             // 絶対時間指定
      seconds: z.number(),
    }),
  ]),
});

// EpisodePropsSchemaに追加
export const EpisodePropsSchema = z.object({
  // ... 既存フィールド
  bgm: z.union([BgmSchema, z.array(BgmSchema)]).optional(), // 単一または複数BGM
  soundEffects: z.array(SoundEffectSchema).optional(),
});
```

### 1.4 episode.json 例

```json
{
  "bgm": {
    "src": "/audio/bgm/calm_tech.mp3",
    "volume": 0.25,
    "loop": true,
    "fadeInSeconds": 2,
    "fadeOutSeconds": 3
  },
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
    },
    {
      "id": "whoosh",
      "src": "/audio/se/whoosh.mp3",
      "volume": 0.5,
      "trigger": {
        "type": "lineStart",
        "lineId": "005",
        "offsetSeconds": 0
      }
    }
  ]
}
```

### 1.5 複数BGM切り替え例

```json
{
  "bgm": [
    {
      "id": "intro",
      "src": "/audio/bgm/upbeat.mp3",
      "volume": 0.3,
      "fadeInSeconds": 1,
      "fadeOutSeconds": 1,
      "endLineId": "003"
    },
    {
      "id": "main",
      "src": "/audio/bgm/calm.mp3",
      "volume": 0.2,
      "fadeInSeconds": 2,
      "startLineId": "004",
      "endLineId": "008"
    },
    {
      "id": "ending",
      "src": "/audio/bgm/outro.mp3",
      "volume": 0.3,
      "fadeInSeconds": 1,
      "startLineId": "009"
    }
  ]
}
```

### 1.6 script.md 形式

```markdown
## BGM

- メインBGM: /audio/bgm/calm.mp3, 音量=0.3, フェードイン=2秒, フェードアウト=3秒

## 効果音

- 通知音: /audio/se/ping.mp3, トリガー=003開始+0.5秒, 音量=0.6
- スライド音: /audio/se/whoosh.mp3, トリガー=005開始, 音量=0.5
```

### 1.7 実装方針

1. **Remotionコンポーネント**
   - `<BgmPlayer>`: BGM再生コンポーネント（フェード制御付き）
   - `<SoundEffectPlayer>`: SE再生コンポーネント（タイミング制御）

2. **音声ミキシング**
   - Remotionの `<Audio>` コンポーネントを使用
   - `volume` propで音量制御
   - `interpolate()` でフェード効果を実装

3. **タイミング計算**
   - ライン開始フレームを計算し、SEトリガーに変換
   - BGMの開始/終了フレームを計算

### 1.8 変更ファイル一覧

| ファイル | 変更内容 |
|---------|---------|
| `src/schema.ts` | BgmSchema, SoundEffectSchema追加 |
| `src/EpisodeVideo.tsx` | BgmPlayer, SoundEffectPlayer統合 |
| `src/components/BgmPlayer.tsx` | 新規作成 |
| `src/components/SoundEffectPlayer.tsx` | 新規作成 |
| `scripts/md-to-episode.ts` | BGM/SE解析追加 |

### 1.9 ディレクトリ構成

```
public/
  audio/
    bgm/           # BGMファイル
      calm.mp3
      upbeat.mp3
    se/            # 効果音ファイル
      ping.mp3
      whoosh.mp3
```

---

## 2. トランジション効果

### 2.1 概要

セリフ間、シーン画像切り替え時、タイトル画面/エンディングの切り替えにトランジション効果を追加する機能。

### 2.2 ユースケース

- セリフ開始時にフェードイン
- 画像切り替え時にクロスフェード
- シーン転換時にワイプ効果
- 話者変更時のスライド効果

### 2.3 スキーマ設計

```typescript
// トランジション種別
export const TransitionTypeSchema = z.enum([
  "none",           // トランジションなし
  "fadeIn",         // フェードイン
  "fadeOut",        // フェードアウト
  "crossDissolve",  // クロスディゾルブ
  "slideLeft",      // 左へスライド
  "slideRight",     // 右へスライド
  "slideUp",        // 上へスライド
  "slideDown",      // 下へスライド
  "wipeLeft",       // 左へワイプ
  "wipeRight",      // 右へワイプ
  "zoomIn",         // ズームイン
  "zoomOut",        // ズームアウト
  "blur",           // ブラー
]);

// トランジション設定
export const TransitionSchema = z.object({
  type: TransitionTypeSchema.default("none"),
  durationSeconds: z.number().min(0.1).max(3).default(0.3),
  easing: EasingSchema.optional(),
});

// Lineスキーマに追加
export const LineSchema = z.object({
  // ... 既存フィールド
  transitionIn: TransitionSchema.optional(),   // 開始時トランジション
  transitionOut: TransitionSchema.optional(),  // 終了時トランジション
});

// SceneImageスキーマに追加
export const SceneImageSchema = z.object({
  // ... 既存フィールド
  transitionIn: TransitionSchema.optional(),
  transitionOut: TransitionSchema.optional(),
});

// グローバルトランジション設定
export const GlobalTransitionsSchema = z.object({
  defaultLine: TransitionSchema.optional(),       // セリフのデフォルト
  defaultSceneImage: TransitionSchema.optional(), // シーン画像のデフォルト
  titleToContent: TransitionSchema.optional(),    // タイトル→本編
  contentToEnding: TransitionSchema.optional(),   // 本編→エンディング
});

// EpisodePropsSchemaに追加
export const EpisodePropsSchema = z.object({
  // ... 既存フィールド
  transitions: GlobalTransitionsSchema.optional(),
});
```

### 2.4 episode.json 例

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
    },
    "contentToEnding": {
      "type": "fadeOut",
      "durationSeconds": 1.0
    }
  },
  "lines": [
    {
      "id": "001",
      "speaker": "aoi",
      "text": "...",
      "transitionIn": {
        "type": "slideRight",
        "durationSeconds": 0.3,
        "easing": "easeOut"
      }
    },
    {
      "id": "005",
      "speaker": "akane",
      "text": "...",
      "transitionIn": {
        "type": "zoomIn",
        "durationSeconds": 0.4
      }
    }
  ],
  "sceneImages": [
    {
      "src": "/images/001/diagram.png",
      "startLineId": "003",
      "endLineId": "005",
      "transitionIn": {
        "type": "fadeIn",
        "durationSeconds": 0.5
      },
      "transitionOut": {
        "type": "fadeOut",
        "durationSeconds": 0.3
      }
    }
  ]
}
```

### 2.5 script.md 形式

```markdown
## 本編

- 葵: こんにちは！ [トランジション: slideRight, 0.3秒]
- 茜: 元気やで！ [トランジション: zoomIn]

[シーン画像開始: /images/diagram.png, トランジションイン: fadeIn, トランジションアウト: fadeOut]
- 葵: この図を見てください。
[シーン画像終了]
```

### 2.6 実装方針

1. **トランジションコンポーネント**
   - `<Transition>`: 汎用トランジションラッパー
   - 各トランジション効果を `interpolate()` と CSS transform で実装

2. **トランジション効果の実装例**

```typescript
// fadeIn
const opacity = interpolate(frame, [0, durationFrames], [0, 1]);

// slideRight
const translateX = interpolate(frame, [0, durationFrames], [100, 0]);

// zoomIn
const scale = interpolate(frame, [0, durationFrames], [0.8, 1]);

// wipeLeft (mask-based)
const clipPath = `inset(0 ${100 - progress}% 0 0)`;
```

3. **適用順序**
   - transitionIn: セリフ/画像開始時に適用
   - transitionOut: セリフ/画像終了時に適用
   - 両方指定時は重なる部分をクロスフェード

### 2.7 変更ファイル一覧

| ファイル | 変更内容 |
|---------|---------|
| `src/schema.ts` | TransitionSchema追加 |
| `src/EpisodeVideo.tsx` | トランジション適用ロジック |
| `src/components/Transition.tsx` | 新規作成 |
| `src/utils/transitions.ts` | トランジション計算関数 |

---

## 3. キャラクター表情差分

### 3.1 概要

セリフごとにキャラクターの表情を切り替える機能。喜怒哀楽などの感情表現を追加。

### 3.2 ユースケース

- 嬉しい話題で笑顔に
- 驚きのシーンで驚き表情
- 悲しい話題で悲しみ表情
- 怒りのシーンで怒り表情

### 3.3 スキーマ設計

```typescript
// 表情定義
export const ExpressionSchema = z.enum([
  "neutral",    // 通常
  "happy",      // 喜び
  "sad",        // 悲しみ
  "angry",      // 怒り
  "surprised",  // 驚き
  "thinking",   // 考え中
  "smug",       // ドヤ顔
  "embarrassed", // 照れ
]).default("neutral");

// キャラクターアセット拡張
export const CharacterAssetsSchema = z.object({
  base: z.string(),
  eyes: z.object({
    open: z.string(),
    half: z.string().optional(),
    blink: z.string(),
    // 表情別の目
    happy: z.string().optional(),      // 笑顔の目
    sad: z.string().optional(),        // 悲しみの目
    angry: z.string().optional(),      // 怒りの目
    surprised: z.string().optional(),  // 驚きの目
  }),
  mouth: z.object({
    close: z.string(),
    small: z.string().optional(),
    open: z.string(),
    // 表情別の口
    happy: z.string().optional(),      // 笑顔の口
    sad: z.string().optional(),        // 悲しみの口
    angry: z.string().optional(),      // 怒りの口
  }),
  // 表情別のベース画像（オプション、顔全体が変わる場合）
  expressions: z.record(z.string(), z.object({
    base: z.string().optional(),
    eyes: z.object({
      open: z.string(),
      blink: z.string(),
    }).optional(),
    mouth: z.object({
      close: z.string(),
      open: z.string(),
    }).optional(),
  })).optional(),
});

// Lineスキーマに表情追加
export const LineSchema = z.object({
  // ... 既存フィールド
  expression: z.record(z.string(), ExpressionSchema).optional(),
  // 例: { "aoi": "happy", "akane": "surprised" }
});
```

### 3.4 episode.json 例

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
  ],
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
    },
    {
      "id": "003",
      "speaker": "aoi",
      "text": "うーん、でも問題があって...",
      "expression": { "aoi": "thinking" }
    }
  ]
}
```

### 3.5 script.md 形式

```markdown
## 本編

- 葵[happy]: やったー！成功したよ！
- 茜[surprised]: えっ、マジで！？
- 葵[thinking]: うーん、でも問題があって...
- 茜[angry]: なんでやねん！
```

### 3.6 アセットディレクトリ構成

```
public/characters/aoi/
  base.png              # ベース画像
  # 目（通常）
  eyes_open.png
  eyes_half.png
  eyes_blink.png
  # 目（表情別）
  eyes_happy.png        # 笑顔（^_^的な）
  eyes_sad.png          # 悲しみ
  eyes_angry.png        # 怒り
  eyes_surprised.png    # 驚き（@_@的な）
  # 口（通常）
  mouth_close.png
  mouth_small.png
  mouth_open.png
  # 口（表情別）
  mouth_smile.png       # 笑顔
  mouth_sad.png         # への字口
  mouth_angry.png       # 怒り口
```

### 3.7 実装方針

1. **CharacterSprite拡張**
   - 現在のフレームの表情を取得
   - 表情に応じたアセットを選択
   - 口パク・目パチは表情別アセットで動作

2. **表情切り替えロジック**

```typescript
function getExpressionAssets(
  character: Character,
  expression: string
): { eyes: EyeAssets; mouth: MouthAssets } {
  const expr = character.assets.expressions?.[expression];
  if (expr) {
    return {
      eyes: expr.eyes ?? character.assets.eyes,
      mouth: expr.mouth ?? character.assets.mouth,
    };
  }
  // フォールバック: 個別アセット
  return {
    eyes: {
      open: character.assets.eyes[expression] ?? character.assets.eyes.open,
      blink: character.assets.eyes.blink,
    },
    mouth: {
      close: character.assets.mouth[expression] ?? character.assets.mouth.close,
      open: character.assets.mouth.open,
    },
  };
}
```

3. **表情の継続**
   - 指定がない場合は前のセリフの表情を継続
   - 明示的に `neutral` を指定するまで維持

### 3.8 変更ファイル一覧

| ファイル | 変更内容 |
|---------|---------|
| `src/schema.ts` | ExpressionSchema、アセット拡張 |
| `src/components/CharacterSprite.tsx` | 表情切り替えロジック |
| `src/hooks/useCharacterState.ts` | 表情状態管理 |
| `scripts/md-to-episode.ts` | 表情パース追加 |

---

## 4. Episode Editor 音声プレビュー

### 4.1 概要

Episode Editorのタイムライン上で音声を再生し、セリフのタイミングを確認できる機能。

### 4.2 ユースケース

- 音声ファイルの内容を確認
- セリフの長さを視聴しながら調整
- タイムライン上で再生位置を確認
- 全体のプレビュー再生

### 4.3 機能詳細

#### 4.3.1 個別再生

```
[Line 001] ▶️ "こんにちは！" [3.5s] 🔊
              └── 再生ボタン
```

- 各セリフの横に再生ボタン
- クリックでその音声のみ再生
- 再生中は停止ボタンに切り替え

#### 4.3.2 タイムライン再生

```
┌─────────────────────────────────────────────┐
│ ◀️ ▶️ ⏹️  🔊━━━○━━━  00:15 / 02:30          │
├─────────────────────────────────────────────┤
│ ▌Title▐▌Line001▐▌Line002▐▌Line003▐...      │
│         △ 現在位置                           │
└─────────────────────────────────────────────┘
```

- 再生/一時停止/停止ボタン
- シークバーで任意の位置に移動
- 現在再生中のセリフをハイライト
- 音量調整スライダー

#### 4.3.3 区間リピート

- 特定のセリフ範囲をループ再生
- A-Bリピート機能

### 4.4 技術実装

```typescript
// apps/episode-editor/src/hooks/useAudioPlayer.ts

interface AudioPlayerState {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  currentLineId: string | null;
}

interface AudioPlayerActions {
  play: () => void;
  pause: () => void;
  stop: () => void;
  seek: (time: number) => void;
  playLine: (lineId: string) => void;
  setVolume: (volume: number) => void;
}

function useAudioPlayer(
  episode: EpisodeProps,
  projectBasePath: string
): [AudioPlayerState, AudioPlayerActions] {
  // Web Audio API または HTMLAudioElement を使用
  // Electron版ではローカルファイルを直接読み込み
}
```

### 4.5 UI コンポーネント

```typescript
// apps/episode-editor/src/components/AudioPlayer.tsx

interface AudioPlayerProps {
  episode: EpisodeProps;
  projectBasePath: string;
  onTimeUpdate?: (time: number, lineId: string | null) => void;
}

// apps/episode-editor/src/components/Timeline.tsx
// 既存のTimelineコンポーネントに再生機能を統合
```

### 4.6 Electron対応

```typescript
// apps/episode-editor/electron/preload.ts に追加

contextBridge.exposeInMainWorld('electronAPI', {
  // 既存...
  getAudioBuffer: async (filePath: string): Promise<ArrayBuffer> => {
    return ipcRenderer.invoke('get-audio-buffer', filePath);
  },
});

// apps/episode-editor/electron/main.ts に追加

ipcMain.handle('get-audio-buffer', async (event, filePath: string) => {
  const buffer = await fs.promises.readFile(filePath);
  return buffer.buffer;
});
```

### 4.7 変更ファイル一覧

| ファイル | 変更内容 |
|---------|---------|
| `apps/episode-editor/src/hooks/useAudioPlayer.ts` | 新規作成 |
| `apps/episode-editor/src/components/AudioPlayer.tsx` | 新規作成 |
| `apps/episode-editor/src/components/Timeline.tsx` | 再生機能統合 |
| `apps/episode-editor/src/components/LineItem.tsx` | 個別再生ボタン |
| `apps/episode-editor/electron/preload.ts` | 音声読み込みAPI |
| `apps/episode-editor/electron/main.ts` | IPCハンドラ |

---

## 5. テンプレート機能

### 5.1 概要

よく使うスタイル設定、キャラクター定義、アニメーションパターンをテンプレートとして保存・再利用する機能。

### 5.2 ユースケース

- チャンネル固有のスタイルを統一
- 新しいエピソード作成時のボイラープレート
- キャラクター設定の使い回し
- アニメーションパターンの再利用

### 5.3 テンプレート構造

```
templates/
  styles/
    default.json           # デフォルトスタイル
    tech-channel.json      # 技術系チャンネル
    comedy.json            # コメディ系
  characters/
    aoi-akane.json         # 葵＆茜セット
    zundamon-metan.json    # ずんだもん＆めたん
  animations/
    slide-in.json          # スライドインパターン
    zoom-effects.json      # ズーム効果パターン
  full/
    my-channel-template.json  # 完全なテンプレート
```

### 5.4 スタイルテンプレート例

```json
// templates/styles/tech-channel.json
{
  "name": "テクノロジーチャンネル",
  "description": "技術解説動画向けのダークテーマ",
  "style": {
    "backgroundColor": "#1a1a2e",
    "subtitle": {
      "position": "bottom",
      "paddingBottom": 100,
      "maxWidth": "85%",
      "backgroundColor": "rgba(0, 0, 0, 0.8)",
      "borderRadius": 12,
      "fontFamily": "'M PLUS 1 Code', monospace",
      "fontSize": 38,
      "textColor": "#E0E0E0",
      "showSpeakerName": true
    }
  },
  "titleScreen": {
    "enabled": true,
    "durationInSeconds": 3
  },
  "ending": {
    "enabled": true,
    "durationInSeconds": 4,
    "text": "チャンネル登録・高評価よろしくお願いします！"
  }
}
```

### 5.5 キャラクターテンプレート例

```json
// templates/characters/aoi-akane.json
{
  "name": "葵＆茜",
  "description": "琴葉姉妹のデフォルト設定",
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
        "x": 140,
        "y": 50,
        "scale": 0.9
      },
      "defaults": {
        "lipSync": { "smoothingFrames": 8 },
        "blink": { "intervalMinSec": 2, "intervalMaxSec": 5 }
      }
    },
    {
      "id": "akane",
      "displayName": "琴葉茜",
      "assets": {
        "base": "/characters/akane/base.png",
        "eyes": {
          "open": "/characters/akane/eyes_open.png",
          "blink": "/characters/akane/eyes_blink.png"
        },
        "mouth": {
          "close": "/characters/akane/mouth_close.png",
          "open": "/characters/akane/mouth_open.png"
        }
      },
      "layout": {
        "anchor": "bottomRight",
        "x": 140,
        "y": 50,
        "scale": 0.9
      }
    }
  ]
}
```

### 5.6 アニメーションテンプレート例

```json
// templates/animations/slide-in.json
{
  "name": "スライドイン",
  "description": "キャラクター登場用のスライドインアニメーション",
  "animations": {
    "leftCharacterEntry": {
      "target": { "type": "character", "characterId": "{{leftCharacterId}}" },
      "timing": { "startLineId": "{{startLineId}}", "durationInSeconds": 0.5 },
      "properties": [
        { "property": "x", "from": -600, "to": "{{targetX}}", "easing": "spring", "springConfig": { "damping": 80, "stiffness": 150 } },
        { "property": "opacity", "from": 0, "to": 1, "easing": "easeOut" }
      ]
    },
    "rightCharacterEntry": {
      "target": { "type": "character", "characterId": "{{rightCharacterId}}" },
      "timing": { "startLineId": "{{startLineId}}", "durationInSeconds": 0.5 },
      "properties": [
        { "property": "x", "from": 600, "to": "{{targetX}}", "easing": "spring", "springConfig": { "damping": 80, "stiffness": 150 } },
        { "property": "opacity", "from": 0, "to": 1, "easing": "easeOut" }
      ]
    }
  }
}
```

### 5.7 CLI コマンド

```bash
# テンプレート一覧
npm run template list

# テンプレート適用（新規エピソード作成）
npm run template apply --style=tech-channel --characters=aoi-akane --episode=005

# テンプレートから新規エピソード作成
npm run template create 005 --from=my-channel-template

# 現在のエピソードからテンプレート作成
npm run template save 001 --name=my-template --type=full
```

### 5.8 Episode Editor 統合

テンプレート選択ダイアログ:

```
┌─────────────────────────────────────────┐
│ テンプレートを選択                        │
├─────────────────────────────────────────┤
│ 📁 スタイル                              │
│    ├── デフォルト                         │
│    ├── テクノロジーチャンネル ✓           │
│    └── コメディ                          │
│ 📁 キャラクター                          │
│    ├── 葵＆茜 ✓                          │
│    └── ずんだもん＆めたん                 │
│ 📁 アニメーション                         │
│    └── スライドイン                       │
├─────────────────────────────────────────┤
│ [キャンセル]              [適用]         │
└─────────────────────────────────────────┘
```

### 5.9 変更ファイル一覧

| ファイル | 変更内容 |
|---------|---------|
| `templates/` | 新規ディレクトリ作成 |
| `scripts/template-cli.ts` | 新規作成 |
| `apps/episode-editor/src/components/TemplateDialog.tsx` | 新規作成 |
| `package.json` | template コマンド追加 |

---

## 6. バッチレンダリング

### 6.1 概要

複数のエピソードを一括でレンダリングする機能。キュー管理、並列実行、進捗表示に対応。

### 6.2 ユースケース

- シリーズ全エピソードの一括レンダリング
- 修正後の複数エピソード再レンダリング
- 夜間バッチ処理
- CI/CDパイプラインでの自動レンダリング

### 6.3 CLI コマンド

```bash
# 全エピソードをレンダリング
npm run ep build-all

# 指定エピソードを一括レンダリング
npm run ep build 001 002 003 005

# 範囲指定
npm run ep build 001-010

# 並列数を指定（デフォルト: 2）
npm run ep build-all --parallel=4

# ドライラン（実行せずに対象確認）
npm run ep build-all --dry-run

# 失敗時も継続
npm run ep build-all --continue-on-error

# サムネイルも一緒に生成
npm run ep build-all --with-thumbnail
```

### 6.4 設定ファイル

```json
// batch-config.json
{
  "parallel": 2,
  "continueOnError": true,
  "withThumbnail": true,
  "outputDir": "out",
  "episodes": ["001", "002", "003"],
  "exclude": ["test", "draft"],
  "notifications": {
    "onComplete": true,
    "onError": true,
    "webhook": "https://hooks.slack.com/..."
  }
}
```

### 6.5 進捗表示

```
🎬 バッチレンダリング開始
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

[001] AIエージェント入門
  ████████████████████████████████████████ 100% ✓

[002] 効率的な開発手法
  ██████████████████░░░░░░░░░░░░░░░░░░░░░░  45% 🔄

[003] チーム開発の極意
  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░   0% ⏳

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
完了: 1/3  失敗: 0  残り: 2
経過時間: 00:05:23  推定残り時間: 00:10:46
```

### 6.6 実装

```typescript
// scripts/batch-render.ts

interface BatchConfig {
  parallel: number;
  continueOnError: boolean;
  withThumbnail: boolean;
  outputDir: string;
  episodes: string[];
}

interface RenderResult {
  episodeId: string;
  success: boolean;
  outputPath?: string;
  error?: string;
  duration: number;
}

async function batchRender(config: BatchConfig): Promise<RenderResult[]> {
  const queue = [...config.episodes];
  const results: RenderResult[] = [];
  const active: Promise<RenderResult>[] = [];

  while (queue.length > 0 || active.length > 0) {
    // 並列数まで追加
    while (active.length < config.parallel && queue.length > 0) {
      const episodeId = queue.shift()!;
      active.push(renderEpisode(episodeId, config));
    }

    // いずれかの完了を待つ
    const completed = await Promise.race(active);
    results.push(completed);
    active.splice(active.indexOf(completed), 1);

    updateProgress(results, config.episodes.length);
  }

  return results;
}

async function renderEpisode(
  episodeId: string,
  config: BatchConfig
): Promise<RenderResult> {
  const startTime = Date.now();
  try {
    // Remotion render を spawn
    await spawnRemotion(episodeId, config);

    if (config.withThumbnail) {
      await spawnRemotion(episodeId, config, { still: true });
    }

    return {
      episodeId,
      success: true,
      outputPath: `${config.outputDir}/${episodeId}.mp4`,
      duration: Date.now() - startTime,
    };
  } catch (error) {
    return {
      episodeId,
      success: false,
      error: error.message,
      duration: Date.now() - startTime,
    };
  }
}
```

### 6.7 レポート出力

```json
// out/batch-report-20260121-143000.json
{
  "startTime": "2026-01-21T14:30:00.000Z",
  "endTime": "2026-01-21T15:45:00.000Z",
  "totalDuration": 4500000,
  "config": {
    "parallel": 2,
    "episodes": ["001", "002", "003", "004", "005"]
  },
  "results": [
    { "episodeId": "001", "success": true, "duration": 180000 },
    { "episodeId": "002", "success": true, "duration": 220000 },
    { "episodeId": "003", "success": false, "error": "Missing audio file", "duration": 5000 },
    { "episodeId": "004", "success": true, "duration": 195000 },
    { "episodeId": "005", "success": true, "duration": 210000 }
  ],
  "summary": {
    "total": 5,
    "success": 4,
    "failed": 1
  }
}
```

### 6.8 変更ファイル一覧

| ファイル | 変更内容 |
|---------|---------|
| `scripts/batch-render.ts` | 新規作成 |
| `scripts/episode-cli.ts` | build-all コマンド追加 |
| `package.json` | batch 関連スクリプト追加 |

---

## 7. VOICEVOX API連携

### 7.1 概要

VOICEVOX Engine APIと連携し、台本から音声ファイルを自動生成する機能。

### 7.2 ユースケース

- script.md から直接音声生成
- episode.json から音声生成
- キャラクターごとの音声パラメータ設定
- バッチ音声生成

### 7.3 前提条件

- VOICEVOX Engine がローカルで起動していること
- デフォルト: `http://localhost:50021`

### 7.4 CLI コマンド

```bash
# script.md から音声生成
npm run voice generate 001

# episode.json から音声生成
npm run voice generate 001 --from-json

# 特定のセリフのみ再生成
npm run voice generate 001 --lines=003,005,007

# 音声パラメータを指定
npm run voice generate 001 --speed=1.1 --pitch=0.05

# ドライラン（生成せずにテキスト確認）
npm run voice generate 001 --dry-run

# VOICEVOX Engineのアドレスを指定
npm run voice generate 001 --engine=http://localhost:50021
```

### 7.5 設定ファイル

```json
// voice-config.json
{
  "engine": "http://localhost:50021",
  "outputDir": "public/audio",
  "speakers": {
    "aoi": {
      "speakerId": 8,
      "speedScale": 1.0,
      "pitchScale": 0.0,
      "intonationScale": 1.0,
      "volumeScale": 1.0
    },
    "akane": {
      "speakerId": 9,
      "speedScale": 1.05,
      "pitchScale": 0.02,
      "intonationScale": 1.1,
      "volumeScale": 1.0
    },
    "zundamon": {
      "speakerId": 3,
      "speedScale": 1.0,
      "pitchScale": 0.0,
      "intonationScale": 1.0,
      "volumeScale": 1.0
    },
    "metan": {
      "speakerId": 2,
      "speedScale": 1.0,
      "pitchScale": 0.0,
      "intonationScale": 1.0,
      "volumeScale": 1.0
    }
  },
  "fileNameFormat": "{episodeId}_{speaker}_{lineId}.wav"
}
```

### 7.6 VOICEVOX API 呼び出し

```typescript
// scripts/voice-generator.ts

interface VoicevoxConfig {
  speakerId: number;
  speedScale?: number;
  pitchScale?: number;
  intonationScale?: number;
  volumeScale?: number;
}

async function generateVoice(
  text: string,
  config: VoicevoxConfig,
  engineUrl: string
): Promise<ArrayBuffer> {
  // 1. 音声合成用のクエリを作成
  const queryResponse = await fetch(
    `${engineUrl}/audio_query?text=${encodeURIComponent(text)}&speaker=${config.speakerId}`,
    { method: 'POST' }
  );
  const query = await queryResponse.json();

  // 2. パラメータを調整
  query.speedScale = config.speedScale ?? 1.0;
  query.pitchScale = config.pitchScale ?? 0.0;
  query.intonationScale = config.intonationScale ?? 1.0;
  query.volumeScale = config.volumeScale ?? 1.0;

  // 3. 音声合成
  const synthesisResponse = await fetch(
    `${engineUrl}/synthesis?speaker=${config.speakerId}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(query),
    }
  );

  return synthesisResponse.arrayBuffer();
}
```

### 7.7 バッチ生成

```typescript
async function generateAllVoices(
  episodeId: string,
  lines: Line[],
  config: VoiceGeneratorConfig
): Promise<GenerationResult[]> {
  const results: GenerationResult[] = [];

  for (const line of lines) {
    const speakerConfig = config.speakers[line.speaker];
    if (!speakerConfig) {
      console.warn(`Unknown speaker: ${line.speaker}`);
      continue;
    }

    try {
      const audioBuffer = await generateVoice(
        line.text,
        speakerConfig,
        config.engine
      );

      const fileName = config.fileNameFormat
        .replace('{episodeId}', episodeId)
        .replace('{speaker}', line.speaker)
        .replace('{lineId}', line.id);

      const outputPath = path.join(config.outputDir, episodeId, fileName);
      await fs.promises.writeFile(outputPath, Buffer.from(audioBuffer));

      // 音声長を取得してepisode.jsonを更新
      const duration = await getWavDuration(outputPath);

      results.push({
        lineId: line.id,
        success: true,
        outputPath,
        duration,
      });
    } catch (error) {
      results.push({
        lineId: line.id,
        success: false,
        error: error.message,
      });
    }
  }

  return results;
}
```

### 7.8 進捗表示

```
🎤 音声生成開始: エピソード001
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

[001] 葵: "今日はAIエージェントについて..." ✓ (3.2s)
[002] 茜: "分業させると効率ええんやで！" ✓ (2.8s)
[003] 葵: "具体的なメリットを見ていき..." 🔄
[004] 茜: "品質とスピードが両立するん..." ⏳

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
完了: 2/10  生成中: 1  残り: 7
```

### 7.9 変更ファイル一覧

| ファイル | 変更内容 |
|---------|---------|
| `scripts/voice-generator.ts` | 新規作成 |
| `voice-config.json` | 新規作成 |
| `package.json` | voice コマンド追加 |

---

## 8. 字幕エフェクト

### 8.1 概要

字幕にアニメーション効果やテキストハイライトを追加する機能。

### 8.2 ユースケース

- タイプライター効果（1文字ずつ表示）
- 重要な単語をハイライト
- 字幕のフェードイン/アウト
- カラオケ風の文字送り
- 震える文字（感情表現）

### 8.3 スキーマ設計

```typescript
// 字幕エフェクト種別
export const SubtitleEffectTypeSchema = z.enum([
  "none",           // エフェクトなし
  "typewriter",     // タイプライター
  "fadeIn",         // フェードイン
  "fadeInUp",       // 下からフェードイン
  "slideIn",        // スライドイン
  "karaoke",        // カラオケ風
  "shake",          // 震え
  "bounce",         // バウンス
  "glow",           // 光る
]);

// 字幕エフェクト設定
export const SubtitleEffectSchema = z.object({
  type: SubtitleEffectTypeSchema.default("none"),
  durationSeconds: z.number().min(0).optional(), // エフェクト時間
  delay: z.number().min(0).default(0),           // 開始遅延
});

// ハイライト設定
export const HighlightSchema = z.object({
  text: z.string(),                              // ハイライト対象テキスト
  color: z.string().optional(),                  // ハイライト色
  bold: z.boolean().default(false),              // 太字
  underline: z.boolean().default(false),         // 下線
  effect: SubtitleEffectTypeSchema.optional(),   // 個別エフェクト
});

// Lineスキーマに追加
export const LineSchema = z.object({
  // ... 既存フィールド
  subtitleEffect: SubtitleEffectSchema.optional(),
  highlights: z.array(HighlightSchema).optional(),
});
```

### 8.4 episode.json 例

```json
{
  "lines": [
    {
      "id": "001",
      "speaker": "aoi",
      "text": "今日は重要なポイントを3つお伝えします。",
      "subtitleEffect": {
        "type": "typewriter",
        "durationSeconds": 1.5
      },
      "highlights": [
        { "text": "重要", "color": "#FFD700", "bold": true },
        { "text": "3つ", "color": "#FF6B6B", "bold": true }
      ]
    },
    {
      "id": "002",
      "speaker": "akane",
      "text": "めっちゃ大事やで！",
      "subtitleEffect": {
        "type": "bounce"
      }
    },
    {
      "id": "005",
      "speaker": "aoi",
      "text": "これは絶対に覚えてください！",
      "subtitleEffect": {
        "type": "shake",
        "durationSeconds": 0.5
      },
      "highlights": [
        { "text": "絶対に", "color": "#FF0000", "bold": true, "effect": "glow" }
      ]
    }
  ]
}
```

### 8.5 script.md 形式

```markdown
## 本編

- 葵: 今日は**重要**なポイントを**3つ**お伝えします。 [エフェクト: typewriter]
- 茜: めっちゃ大事やで！ [エフェクト: bounce]
- 葵: これは***絶対に***覚えてください！ [エフェクト: shake]
```

### 8.6 エフェクト実装

```typescript
// src/components/SubtitleText.tsx

interface SubtitleTextProps {
  text: string;
  effect?: SubtitleEffect;
  highlights?: Highlight[];
  frame: number;
  fps: number;
  totalFrames: number;
}

function SubtitleText({ text, effect, highlights, frame, fps, totalFrames }: SubtitleTextProps) {
  // テキストをハイライト部分で分割
  const segments = parseTextWithHighlights(text, highlights);

  // エフェクトに応じたスタイル計算
  const effectStyle = calculateEffectStyle(effect, frame, fps, totalFrames);

  return (
    <span style={effectStyle}>
      {segments.map((segment, i) => (
        <HighlightedText key={i} segment={segment} frame={frame} fps={fps} />
      ))}
    </span>
  );
}

// タイプライターエフェクト
function typewriterEffect(text: string, frame: number, fps: number, duration: number): string {
  const totalChars = text.length;
  const framesPerChar = (duration * fps) / totalChars;
  const visibleChars = Math.floor(frame / framesPerChar);
  return text.slice(0, visibleChars);
}

// シェイクエフェクト
function shakeEffect(frame: number): React.CSSProperties {
  const intensity = 3;
  const x = Math.sin(frame * 0.5) * intensity;
  const y = Math.cos(frame * 0.7) * intensity;
  return { transform: `translate(${x}px, ${y}px)` };
}

// グローエフェクト
function glowEffect(frame: number, fps: number): React.CSSProperties {
  const cycle = Math.sin(frame / fps * Math.PI * 2);
  const glowIntensity = 5 + cycle * 3;
  return {
    textShadow: `0 0 ${glowIntensity}px #FFD700, 0 0 ${glowIntensity * 2}px #FFA500`,
  };
}
```

### 8.7 変更ファイル一覧

| ファイル | 変更内容 |
|---------|---------|
| `src/schema.ts` | SubtitleEffectSchema, HighlightSchema追加 |
| `src/components/SubtitleText.tsx` | 新規作成 |
| `src/EpisodeVideo.tsx` | SubtitleText統合 |
| `src/utils/textEffects.ts` | エフェクト計算関数 |
| `scripts/md-to-episode.ts` | ハイライトパース追加 |

---

## 9. Episode Editor ドラッグ操作

### 9.1 概要

プレビューエリア上でキャラクターや画像の位置をマウスドラッグで直接調整する機能。

### 9.2 ユースケース

- キャラクターの立ち位置を直感的に調整
- 画像の配置を視覚的に確認しながら調整
- 複数要素の相対位置を調整
- レイアウトの微調整

### 9.3 機能詳細

#### 9.3.1 ドラッグ可能な要素

| 要素 | ドラッグ操作 | 更新されるプロパティ |
|------|------------|-------------------|
| キャラクター | 移動 | layout.x, layout.y |
| キャラクター | リサイズ | layout.scale |
| LineImage | 移動 | image.position (custom座標) |
| SceneImage | 移動 | position (custom座標) |

#### 9.3.2 操作モード

```
┌─────────────────────────────────────────────────────────┐
│  [🖱️ 選択] [✋ 移動] [↔️ リサイズ] [🔒 ロック]           │
├─────────────────────────────────────────────────────────┤
│                                                          │
│     ┌───────────┐                                        │
│     │   葵    │◀── ドラッグハンドル                       │
│     │  ┌─┐    │    （角でリサイズ）                       │
│     │  └─┘    │                                          │
│     └───────────┘                                        │
│                      ┌───────────┐                       │
│                      │   茜     │                        │
│                      └───────────┘                       │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

#### 9.3.3 スナップ機能

- グリッドスナップ（10px, 20px, 50px）
- 中心線スナップ
- 他の要素へのスナップ
- スナップガイド表示

### 9.4 実装

```typescript
// apps/episode-editor/src/components/DraggableElement.tsx

interface DraggableElementProps {
  type: 'character' | 'lineImage' | 'sceneImage';
  id: string;
  position: { x: number; y: number };
  scale: number;
  onPositionChange: (position: { x: number; y: number }) => void;
  onScaleChange: (scale: number) => void;
  locked?: boolean;
  snapToGrid?: number;
}

function DraggableElement({
  type,
  id,
  position,
  scale,
  onPositionChange,
  onScaleChange,
  locked,
  snapToGrid,
}: DraggableElementProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const handleMouseDown = (e: React.MouseEvent) => {
    if (locked) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;

    let newX = e.clientX - dragStart.x;
    let newY = e.clientY - dragStart.y;

    // スナップ
    if (snapToGrid) {
      newX = Math.round(newX / snapToGrid) * snapToGrid;
      newY = Math.round(newY / snapToGrid) * snapToGrid;
    }

    onPositionChange({ x: newX, y: newY });
  };

  const handleResizeMouseDown = (e: React.MouseEvent, corner: string) => {
    e.stopPropagation();
    setIsResizing(true);
    // リサイズロジック...
  };

  return (
    <div
      className={`draggable-element ${isDragging ? 'dragging' : ''}`}
      style={{
        transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
        cursor: locked ? 'default' : 'move',
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={() => setIsDragging(false)}
    >
      {/* 要素の内容 */}
      {!locked && (
        <>
          {/* リサイズハンドル */}
          <div className="resize-handle top-left" onMouseDown={(e) => handleResizeMouseDown(e, 'topLeft')} />
          <div className="resize-handle top-right" onMouseDown={(e) => handleResizeMouseDown(e, 'topRight')} />
          <div className="resize-handle bottom-left" onMouseDown={(e) => handleResizeMouseDown(e, 'bottomLeft')} />
          <div className="resize-handle bottom-right" onMouseDown={(e) => handleResizeMouseDown(e, 'bottomRight')} />
        </>
      )}
    </div>
  );
}
```

### 9.5 プレビューエリア統合

```typescript
// apps/episode-editor/src/components/PreviewArea.tsx

function PreviewArea({ episode, selection, onUpdateCharacter, onUpdateImage }) {
  const [editMode, setEditMode] = useState<'select' | 'move' | 'resize' | 'lock'>('select');
  const [snapGrid, setSnapGrid] = useState(10);

  return (
    <div className="preview-area">
      {/* ツールバー */}
      <div className="preview-toolbar">
        <button onClick={() => setEditMode('select')}>選択</button>
        <button onClick={() => setEditMode('move')}>移動</button>
        <button onClick={() => setEditMode('resize')}>リサイズ</button>
        <button onClick={() => setEditMode('lock')}>ロック</button>
        <select value={snapGrid} onChange={(e) => setSnapGrid(Number(e.target.value))}>
          <option value={0}>スナップなし</option>
          <option value={10}>10px</option>
          <option value={20}>20px</option>
          <option value={50}>50px</option>
        </select>
      </div>

      {/* プレビュー領域 */}
      <div className="preview-canvas" style={{ width: episode.resolution.width, height: episode.resolution.height }}>
        {/* 背景 */}
        <div className="preview-background" style={{ backgroundColor: episode.style?.backgroundColor }} />

        {/* キャラクター */}
        {episode.characters?.map((char) => (
          <DraggableElement
            key={char.id}
            type="character"
            id={char.id}
            position={{ x: char.layout?.x ?? 0, y: char.layout?.y ?? 0 }}
            scale={char.layout?.scale ?? 1}
            onPositionChange={(pos) => onUpdateCharacter(char.id, { layout: { ...char.layout, ...pos } })}
            onScaleChange={(scale) => onUpdateCharacter(char.id, { layout: { ...char.layout, scale } })}
            locked={editMode === 'lock'}
            snapToGrid={snapGrid}
          />
        ))}

        {/* グリッドオーバーレイ */}
        {snapGrid > 0 && <GridOverlay gridSize={snapGrid} />}

        {/* スナップガイド */}
        <SnapGuides />
      </div>
    </div>
  );
}
```

### 9.6 変更ファイル一覧

| ファイル | 変更内容 |
|---------|---------|
| `apps/episode-editor/src/components/DraggableElement.tsx` | 新規作成 |
| `apps/episode-editor/src/components/PreviewArea.tsx` | ドラッグ機能統合 |
| `apps/episode-editor/src/components/GridOverlay.tsx` | 新規作成 |
| `apps/episode-editor/src/components/SnapGuides.tsx` | 新規作成 |
| `apps/episode-editor/src/hooks/useDrag.ts` | 新規作成 |

---

## 10. YouTube自動アップロード

### 10.1 概要

レンダリング完了後にYouTube Data APIを使用して動画を自動アップロードする機能。

### 10.2 ユースケース

- レンダリング後の自動アップロード
- メタデータ（タイトル、説明、タグ）の自動設定
- サムネイルの自動設定
- 予約公開

### 10.3 前提条件

1. Google Cloud Console でプロジェクト作成
2. YouTube Data API v3 を有効化
3. OAuth 2.0 認証情報を作成
4. 認証フローを完了

### 10.4 CLI コマンド

```bash
# 認証設定
npm run youtube auth

# アップロード
npm run youtube upload 001

# メタデータを指定してアップロード
npm run youtube upload 001 --title="カスタムタイトル" --description="説明文"

# 予約公開
npm run youtube upload 001 --publish-at="2026-01-25T18:00:00+09:00"

# 非公開でアップロード
npm run youtube upload 001 --privacy=private

# サムネイルも一緒にアップロード
npm run youtube upload 001 --thumbnail

# ドライラン
npm run youtube upload 001 --dry-run
```

### 10.5 設定ファイル

```json
// youtube-config.json
{
  "credentials": "./credentials/youtube-oauth.json",
  "tokenPath": "./credentials/youtube-token.json",
  "defaults": {
    "privacy": "unlisted",
    "category": "28",
    "language": "ja",
    "tags": ["VOICEROID", "解説動画", "AI"]
  },
  "templates": {
    "title": "【琴葉姉妹】{{meta.title}}【解説】",
    "description": "{{meta.title}}\n\n#VOICEROID #琴葉葵 #琴葉茜\n\n{{ending.text}}"
  }
}
```

### 10.6 episode.json へのYouTube設定追加

```json
{
  "meta": {
    "episodeId": "001",
    "title": "AIエージェント入門"
  },
  "youtube": {
    "title": "【琴葉姉妹】AIエージェント入門【解説】",
    "description": "今日はAIエージェントの基本について解説します！\n\n#VOICEROID #琴葉葵 #琴葉茜",
    "tags": ["VOICEROID", "AI", "エージェント", "解説"],
    "category": "28",
    "privacy": "public",
    "publishAt": "2026-01-25T18:00:00+09:00",
    "playlist": "PLxxxxx"
  }
}
```

### 10.7 実装

```typescript
// scripts/youtube-uploader.ts

import { google } from 'googleapis';
import * as fs from 'fs';
import * as path from 'path';

interface YouTubeConfig {
  credentials: string;
  tokenPath: string;
  defaults: {
    privacy: 'public' | 'unlisted' | 'private';
    category: string;
    language: string;
    tags: string[];
  };
}

interface UploadOptions {
  episodeId: string;
  videoPath: string;
  thumbnailPath?: string;
  title: string;
  description: string;
  tags: string[];
  privacy: 'public' | 'unlisted' | 'private';
  publishAt?: string;
  playlistId?: string;
}

async function uploadToYouTube(options: UploadOptions, config: YouTubeConfig): Promise<string> {
  // OAuth2 クライアント作成
  const oauth2Client = await getAuthenticatedClient(config);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  // 動画アップロード
  const videoResponse = await youtube.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: {
        title: options.title,
        description: options.description,
        tags: options.tags,
        categoryId: config.defaults.category,
        defaultLanguage: config.defaults.language,
      },
      status: {
        privacyStatus: options.privacy,
        publishAt: options.publishAt,
        selfDeclaredMadeForKids: false,
      },
    },
    media: {
      body: fs.createReadStream(options.videoPath),
    },
  });

  const videoId = videoResponse.data.id!;

  // サムネイルアップロード
  if (options.thumbnailPath) {
    await youtube.thumbnails.set({
      videoId,
      media: {
        body: fs.createReadStream(options.thumbnailPath),
      },
    });
  }

  // プレイリストに追加
  if (options.playlistId) {
    await youtube.playlistItems.insert({
      part: ['snippet'],
      requestBody: {
        snippet: {
          playlistId: options.playlistId,
          resourceId: {
            kind: 'youtube#video',
            videoId,
          },
        },
      },
    });
  }

  return videoId;
}

async function getAuthenticatedClient(config: YouTubeConfig) {
  const credentials = JSON.parse(fs.readFileSync(config.credentials, 'utf8'));
  const { client_id, client_secret, redirect_uris } = credentials.installed;

  const oauth2Client = new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);

  // 保存済みトークンがあれば使用
  if (fs.existsSync(config.tokenPath)) {
    const token = JSON.parse(fs.readFileSync(config.tokenPath, 'utf8'));
    oauth2Client.setCredentials(token);
    return oauth2Client;
  }

  // なければ認証フロー開始
  throw new Error('認証が必要です。npm run youtube auth を実行してください。');
}
```

### 10.8 認証フロー

```typescript
// scripts/youtube-auth.ts

async function authenticate(config: YouTubeConfig) {
  const credentials = JSON.parse(fs.readFileSync(config.credentials, 'utf8'));
  const { client_id, client_secret, redirect_uris } = credentials.installed;

  const oauth2Client = new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/youtube.upload'],
  });

  console.log('以下のURLをブラウザで開いて認証してください:');
  console.log(authUrl);

  // コールバックを待つ（簡易版: 手動入力）
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const code = await new Promise<string>((resolve) => {
    rl.question('認証コードを入力: ', resolve);
  });
  rl.close();

  const { tokens } = await oauth2Client.getToken(code);
  fs.writeFileSync(config.tokenPath, JSON.stringify(tokens));

  console.log('認証完了！トークンを保存しました。');
}
```

### 10.9 変更ファイル一覧

| ファイル | 変更内容 |
|---------|---------|
| `scripts/youtube-uploader.ts` | 新規作成 |
| `scripts/youtube-auth.ts` | 新規作成 |
| `youtube-config.json` | 新規作成 |
| `src/schema.ts` | YouTubeMetadataSchema追加 |
| `package.json` | youtube コマンド追加 |
| `.gitignore` | credentials/ 追加 |

---

## 11. 自動字幕タイミング調整

### 11.1 概要

音声認識APIを使用して、音声から単語境界を検出し、字幕のタイミングを自動調整する機能。

### 11.2 ユースケース

- 字幕と音声のズレを自動修正
- 単語単位での字幕表示
- 文ごとの自動分割
- カラオケ風字幕のタイミング生成

### 11.3 対応API

| API | 特徴 | コスト |
|-----|------|-------|
| Google Speech-to-Text | 高精度、単語タイムスタンプ | 従量課金 |
| OpenAI Whisper | ローカル実行可能 | 無料（ローカル） |
| Azure Speech | 高精度、リアルタイム対応 | 従量課金 |

### 11.4 CLI コマンド

```bash
# 字幕タイミング解析
npm run subtitle analyze 001

# Whisper（ローカル）を使用
npm run subtitle analyze 001 --engine=whisper

# Google Speech-to-Textを使用
npm run subtitle analyze 001 --engine=google

# 解析結果をepisode.jsonに適用
npm run subtitle apply 001

# 単語単位の字幕データを生成
npm run subtitle word-level 001
```

### 11.5 出力形式

```json
// 解析結果: subtitle-timing-001.json
{
  "episodeId": "001",
  "lines": [
    {
      "id": "001",
      "originalText": "今日はAIエージェントについて解説します。",
      "words": [
        { "word": "今日は", "start": 0.0, "end": 0.5 },
        { "word": "AI", "start": 0.5, "end": 0.8 },
        { "word": "エージェント", "start": 0.8, "end": 1.5 },
        { "word": "について", "start": 1.5, "end": 1.9 },
        { "word": "解説", "start": 1.9, "end": 2.3 },
        { "word": "します", "start": 2.3, "end": 2.8 }
      ],
      "adjustedDuration": 3.0,
      "confidence": 0.95
    }
  ]
}
```

### 11.6 実装（Whisper版）

```typescript
// scripts/subtitle-analyzer.ts

import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

interface WordTiming {
  word: string;
  start: number;
  end: number;
}

interface LineAnalysis {
  lineId: string;
  words: WordTiming[];
  confidence: number;
}

async function analyzeWithWhisper(audioPath: string): Promise<WordTiming[]> {
  // Whisper CLI を使用（事前にインストール必要）
  const outputPath = audioPath.replace('.wav', '.json');

  execSync(`whisper "${audioPath}" --model medium --language ja --output_format json --word_timestamps True --output_dir "${path.dirname(outputPath)}"`);

  const result = JSON.parse(fs.readFileSync(outputPath, 'utf8'));

  return result.segments.flatMap((seg: any) =>
    seg.words.map((w: any) => ({
      word: w.word,
      start: w.start,
      end: w.end,
    }))
  );
}

async function analyzeEpisode(episodeId: string, engine: 'whisper' | 'google'): Promise<LineAnalysis[]> {
  const episodePath = `content/episodes/${episodeId}/episode.json`;
  const episode = JSON.parse(fs.readFileSync(episodePath, 'utf8'));

  const results: LineAnalysis[] = [];

  for (const line of episode.lines) {
    const audioPath = path.join('public', line.audio);

    let words: WordTiming[];
    if (engine === 'whisper') {
      words = await analyzeWithWhisper(audioPath);
    } else {
      words = await analyzeWithGoogle(audioPath);
    }

    results.push({
      lineId: line.id,
      words,
      confidence: calculateConfidence(words, line.text),
    });
  }

  return results;
}

function calculateConfidence(words: WordTiming[], originalText: string): number {
  const recognizedText = words.map(w => w.word).join('');
  // レーベンシュタイン距離で類似度計算
  const distance = levenshteinDistance(recognizedText, originalText);
  return 1 - (distance / Math.max(recognizedText.length, originalText.length));
}
```

### 11.7 カラオケ風字幕対応

```typescript
// 単語ごとにハイライトが進む字幕
interface KaraokeSubtitle {
  lineId: string;
  words: Array<{
    text: string;
    startFrame: number;
    endFrame: number;
  }>;
}

function generateKaraokeData(
  analysis: LineAnalysis,
  lineStartFrame: number,
  fps: number
): KaraokeSubtitle {
  return {
    lineId: analysis.lineId,
    words: analysis.words.map(w => ({
      text: w.word,
      startFrame: lineStartFrame + Math.round(w.start * fps),
      endFrame: lineStartFrame + Math.round(w.end * fps),
    })),
  };
}
```

### 11.8 変更ファイル一覧

| ファイル | 変更内容 |
|---------|---------|
| `scripts/subtitle-analyzer.ts` | 新規作成 |
| `scripts/whisper-wrapper.ts` | 新規作成 |
| `scripts/google-speech-wrapper.ts` | 新規作成 |
| `src/components/KaraokeSubtitle.tsx` | 新規作成（オプション） |
| `package.json` | subtitle コマンド追加 |

---

## 12. マルチトラック対応

### 12.1 概要

音声トラックを分離管理し、ナレーション、BGM、効果音を個別に制御する機能。

### 12.2 ユースケース

- 音声トラックごとの音量調整
- ダッキング（BGMを自動で下げる）
- 個別トラックのミュート/ソロ
- トラックごとのエフェクト適用
- 分離した音声ファイルの書き出し

### 12.3 スキーマ設計

```typescript
// トラック種別
export const TrackTypeSchema = z.enum([
  "narration",  // ナレーション（セリフ）
  "bgm",        // BGM
  "se",         // 効果音
  "ambient",    // 環境音
  "custom",     // カスタム
]);

// トラック定義
export const AudioTrackSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: TrackTypeSchema,
  volume: z.number().min(0).max(2).default(1),      // 音量（0-2）
  pan: z.number().min(-1).max(1).default(0),         // パン（-1: 左, 0: 中央, 1: 右）
  mute: z.boolean().default(false),
  solo: z.boolean().default(false),
  effects: z.array(AudioEffectSchema).optional(),    // エフェクト
});

// オーディオエフェクト
export const AudioEffectSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("compressor"),
    threshold: z.number().default(-24),
    ratio: z.number().default(4),
    attack: z.number().default(0.003),
    release: z.number().default(0.25),
  }),
  z.object({
    type: z.literal("equalizer"),
    low: z.number().min(-12).max(12).default(0),
    mid: z.number().min(-12).max(12).default(0),
    high: z.number().min(-12).max(12).default(0),
  }),
  z.object({
    type: z.literal("reverb"),
    roomSize: z.number().min(0).max(1).default(0.5),
    dampening: z.number().min(0).max(1).default(0.5),
    wet: z.number().min(0).max(1).default(0.3),
  }),
]);

// ダッキング設定
export const DuckingSchema = z.object({
  enabled: z.boolean().default(true),
  triggerTrack: z.string(),        // トリガーとなるトラック（例: "narration"）
  targetTrack: z.string(),         // 下げるトラック（例: "bgm"）
  reduction: z.number().default(0.3), // 下げる量（0-1）
  attackMs: z.number().default(50),
  releaseMs: z.number().default(200),
});

// EpisodePropsSchemaに追加
export const EpisodePropsSchema = z.object({
  // ... 既存フィールド
  audioTracks: z.array(AudioTrackSchema).optional(),
  ducking: z.array(DuckingSchema).optional(),
});
```

### 12.4 episode.json 例

```json
{
  "audioTracks": [
    {
      "id": "narration",
      "name": "ナレーション",
      "type": "narration",
      "volume": 1.0,
      "pan": 0,
      "effects": [
        {
          "type": "compressor",
          "threshold": -20,
          "ratio": 3
        }
      ]
    },
    {
      "id": "bgm",
      "name": "BGM",
      "type": "bgm",
      "volume": 0.3,
      "pan": 0
    },
    {
      "id": "se",
      "name": "効果音",
      "type": "se",
      "volume": 0.8,
      "pan": 0
    }
  ],
  "ducking": [
    {
      "enabled": true,
      "triggerTrack": "narration",
      "targetTrack": "bgm",
      "reduction": 0.4,
      "attackMs": 30,
      "releaseMs": 300
    }
  ],
  "lines": [
    {
      "id": "001",
      "speaker": "aoi",
      "text": "...",
      "audio": "/audio/001/001.wav",
      "track": "narration"
    }
  ],
  "bgm": {
    "src": "/audio/bgm/calm.mp3",
    "track": "bgm"
  }
}
```

### 12.5 ミキサーUI（Episode Editor）

```
┌─────────────────────────────────────────────────────────┐
│                    オーディオミキサー                    │
├─────────────────────────────────────────────────────────┤
│  ナレーション     BGM           効果音                   │
│  ┌───────┐      ┌───────┐      ┌───────┐              │
│  │       │      │       │      │       │              │
│  │  ███  │      │  ██   │      │  ████ │              │
│  │  ███  │      │  ██   │      │  ████ │              │
│  │  ███  │      │  ██   │      │  ████ │              │
│  │  ███  │      │  ██   │      │  ████ │              │
│  └───────┘      └───────┘      └───────┘              │
│    100%           30%            80%                    │
│  [M] [S]        [M] [S]        [M] [S]                 │
│                                                         │
│  ◄────○────────────►  パン                             │
├─────────────────────────────────────────────────────────┤
│  ダッキング: [✓] ナレーション → BGM (-40%)              │
└─────────────────────────────────────────────────────────┘
```

### 12.6 実装

```typescript
// src/components/AudioMixer.tsx

interface AudioMixerProps {
  tracks: AudioTrack[];
  ducking: Ducking[];
  frame: number;
  fps: number;
}

function AudioMixer({ tracks, ducking, frame, fps }: AudioMixerProps) {
  // 各トラックの音量を計算（ダッキング考慮）
  const volumes = useMemo(() => {
    const result: Record<string, number> = {};

    for (const track of tracks) {
      let volume = track.mute ? 0 : track.volume;

      // ダッキング適用
      for (const duck of ducking) {
        if (duck.targetTrack === track.id && duck.enabled) {
          const triggerActive = isTriggerActive(duck.triggerTrack, frame, fps);
          if (triggerActive) {
            volume *= (1 - duck.reduction);
          }
        }
      }

      result[track.id] = volume;
    }

    return result;
  }, [tracks, ducking, frame, fps]);

  return (
    <>
      {tracks.map((track) => (
        <Audio
          key={track.id}
          src={getTrackSource(track)}
          volume={volumes[track.id]}
          // エフェクト適用...
        />
      ))}
    </>
  );
}
```

### 12.7 CLI コマンド

```bash
# トラック分離書き出し
npm run audio export 001 --separate-tracks

# 特定トラックのみ書き出し
npm run audio export 001 --track=narration

# マスター音声書き出し（ミックス済み）
npm run audio export 001 --master
```

### 12.8 変更ファイル一覧

| ファイル | 変更内容 |
|---------|---------|
| `src/schema.ts` | AudioTrackSchema, DuckingSchema追加 |
| `src/components/AudioMixer.tsx` | 新規作成 |
| `src/EpisodeVideo.tsx` | AudioMixer統合 |
| `apps/episode-editor/src/components/MixerPanel.tsx` | 新規作成 |
| `scripts/audio-export.ts` | 新規作成 |

---

## 実装優先度マトリクス

| 機能 | 影響度 | 実装難易度 | 推奨優先度 |
|------|-------|-----------|-----------|
| 1. BGM・効果音 | 高 | 中 | ⭐⭐⭐⭐⭐ |
| 2. トランジション | 中 | 中 | ⭐⭐⭐⭐ |
| 3. 表情差分 | 中 | 中 | ⭐⭐⭐⭐ |
| 4. 音声プレビュー | 中 | 中 | ⭐⭐⭐⭐ |
| 5. テンプレート | 中 | 低 | ⭐⭐⭐⭐⭐ |
| 6. バッチレンダリング | 高 | 低 | ⭐⭐⭐⭐⭐ |
| 7. VOICEVOX連携 | 高 | 中 | ⭐⭐⭐⭐ |
| 8. 字幕エフェクト | 低 | 中 | ⭐⭐⭐ |
| 9. ドラッグ操作 | 低 | 高 | ⭐⭐ |
| 10. YouTube連携 | 中 | 高 | ⭐⭐⭐ |
| 11. 字幕タイミング | 低 | 高 | ⭐⭐ |
| 12. マルチトラック | 低 | 高 | ⭐⭐ |

---

## 推奨実装順序

### Phase 1: 基盤強化（実装難易度: 低〜中）
1. テンプレート機能
2. バッチレンダリング
3. BGM・効果音対応

### Phase 2: 品質向上（実装難易度: 中）
4. トランジション効果
5. キャラクター表情差分
6. Episode Editor 音声プレビュー

### Phase 3: 自動化（実装難易度: 中〜高）
7. VOICEVOX API連携
8. 字幕エフェクト

### Phase 4: 高度な機能（実装難易度: 高）
9. YouTube自動アップロード
10. Episode Editor ドラッグ操作
11. 自動字幕タイミング調整
12. マルチトラック対応

---

*本仕様書は機能追加の設計ガイドとして使用してください。実装時には各機能の詳細仕様を確認し、必要に応じて調整してください。*
