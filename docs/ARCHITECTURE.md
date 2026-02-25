# コード設計ドキュメント

**バージョン:** 1.0.0
**最終更新日:** 2026-02-25

本ドキュメントは、VOICEROID動画自動生成システムの内部アーキテクチャ、コンポーネント設計、設計パターンを解説します。
データモデルやCLIの使い方は [SPECIFICATION.md](./SPECIFICATION.md) を参照してください。

---

## 目次

1. [システム全体像](#1-システム全体像)
2. [レンダリングパイプライン](#2-レンダリングパイプライン)
3. [Zodスキーマ駆動設計](#3-zodスキーマ駆動設計)
4. [Remotionコンポーネント設計](#4-remotionコンポーネント設計)
5. [フック設計](#5-フック設計)
6. [音声解析パイプライン](#6-音声解析パイプライン)
7. [台本変換スクリプト設計](#7-台本変換スクリプト設計)
8. [テンプレートシステム設計](#8-テンプレートシステム設計)
9. [Episode Editor設計](#9-episode-editor設計)
10. [ユーティリティスクリプト設計](#10-ユーティリティスクリプト設計)
11. [設計判断と制約](#11-設計判断と制約)

---

## 1. システム全体像

### 1.1 レイヤー構成

```
┌───────────────────────────────────────────────────────────┐
│                    ユーザー入力層                          │
│  script.md (台本)  │  *.wav (音声)  │  画像アセット        │
└──────────┬─────────┴───────┬────────┴──────────────────────┘
           │                 │
           ▼                 │
┌───────────────────────┐    │
│   変換層 (scripts/)   │    │
│  md-to-episode.ts     │    │
│  apply-expressions.js │    │
│  sync-episode.js      │    │
└──────────┬────────────┘    │
           │                 │
           ▼                 │
┌───────────────────────────────────────────────────────────┐
│              データ層: episode.json (Episode Spec)         │
│  Zodスキーマで型保証 (src/schema.ts)                       │
└──────────┬────────────────────────────────────────────────┘
           │
           ▼
┌───────────────────────────────────────────────────────────┐
│            レンダリング層 (src/)                            │
│  Root.tsx → EpisodeVideo.tsx → Components + Hooks          │
│  Remotion の Composition / Sequence で構造化                │
└──────────┬────────────────────────────────────────────────┘
           │
           ▼
┌───────────────────────────────────────────────────────────┐
│                   出力層                                   │
│  *.mp4 (動画)  │  *.png (サムネイル)                       │
└───────────────────────────────────────────────────────────┘
```

### 1.2 モジュール依存関係

```
schema.ts  ←── 全コンポーネント・フック・スクリプトが依存
    │
    ├── Root.tsx (エントリ、バリデーション、Composition定義)
    │     └── EpisodeVideo.tsx (メインコンポーネント)
    │           ├── components/CharacterSprite.tsx
    │           ├── components/Transition.tsx
    │           ├── components/BgmPlayer.tsx
    │           ├── components/SoundEffectPlayer.tsx
    │           ├── hooks/useCharacterState.ts (統合フック)
    │           │     ├── hooks/useLipSync.ts
    │           │     ├── hooks/useBlink.ts
    │           │     └── hooks/useAudioAmplitude.ts
    │           ├── hooks/useAnimation.ts
    │           └── utils/audioAnalysis.ts
    │
    ├── scripts/md-to-episode.ts (台本変換)
    ├── scripts/episode-cli.ts (CLI)
    ├── scripts/template-cli.ts (テンプレート管理)
    ├── scripts/batch-render.ts (バッチレンダリング)
    └── apps/episode-editor/ (GUI編集ツール)
```

---

## 2. レンダリングパイプライン

### 2.1 フレーム計算

`Root.tsx` が episode.json を受け取り、動画全体の尺をフレーム数で計算します。

```
totalDurationInFrames =
    titleDuration                    // タイトル画面 (秒 × fps)
  + Σ(line.durationInSeconds × fps)  // 全セリフの長さ
  + Σ(line.pauseAfter × fps)         // セリフ間の無音
  + endingDuration                   // エンディング (秒 × fps)
```

各値は `Math.floor()` で整数化されます。Remotion の `Composition` に `durationInFrames` として渡されます。

### 2.2 タイムライン構造

`EpisodeVideo.tsx` は `Sequence` コンポーネントで時間軸を構築します。

```
Frame 0                                                   Frame N
├──────────┬──────┬────────┬──────┬────────┬──────┬────────┤
│  Title   │Line 1│Pause 1 │Line 2│Pause 2 │ ...  │ Ending │
│ Sequence │ Seq  │(空)    │ Seq  │(空)    │      │ Seq    │
└──────────┴──────┴────────┴──────┴────────┴──────┴────────┘
```

- **Title Sequence**: `from=0`, `durationInFrames=titleDuration`
- **Line Sequences**: 累積フレーム位置で `from` を計算、各 `durationInFrames = line.durationInSeconds * fps`
- **Pause**: `pauseAfter` による空白期間（Sequence なし、カーソルだけ進む）
- **Ending Sequence**: 最後に配置

### 2.3 レイヤー重ね順（Z軸）

`EpisodeVideo.tsx` は `AbsoluteFill` と `zIndex` でレイヤーを管理します。

```
zIndex 10: 字幕 (Subtitle)           ← 常に最前面
zIndex  5: キャラクター (Character)   ← デフォルト
zIndex  1: 画像 (LineImage/SceneImage) ← デフォルト
zIndex  0: 背景画像 (background position)
zIndex -1: style.backgroundImage     ← 最背面
```

各要素の `zIndex` は episode.json で個別にオーバーライド可能です。

### 2.4 セリフ内の時間分割

1行のセリフ（Line）内で、字幕や画像を分割表示する仕組みがあります。

```
Line (durationInSeconds = 9.0)
├─ subtitleSegments: 3分割 → 各3秒ずつ字幕切り替え
├─ imageSegments:    3分割 → 各3秒ずつ画像切り替え
└─ 明示的 startSeconds 指定も可能
```

均等分割と明示的タイミングの2モードがあり、`EpisodeVideo.tsx` 内の `LineImageWithSegments` と `SubtitleWithSegments` コンポーネントが処理します。

---

## 3. Zodスキーマ駆動設計

### 3.1 スキーマファイルの役割

`src/schema.ts` はシステムの**中心ファイル**です。すべての型定義とバリデーションロジックがここに集約されています。

```typescript
// スキーマ定義（実行時バリデーション）
export const LineSchema = z.object({ ... });

// 型エクスポート（コンパイル時の型チェック）
export type Line = z.infer<typeof LineSchema>;

// バリデーション関数
export function parseEpisodeProps(data: unknown): EpisodeProps;
export function safeParseEpisodeProps(data: unknown): EpisodeProps | null;
```

### 3.2 スキーマ → 型 の一方向フロー

```
Zodスキーマ定義 (schema.ts)
    │
    ├── z.infer<typeof Schema> で TypeScript 型を自動生成
    │   → EpisodeProps, Line, Character, Animation 等
    │
    ├── parseEpisodeProps() で実行時バリデーション
    │   → Root.tsx が Composition 構築前に実行
    │
    └── Episode Editor の Zustand ストアでもバリデーションに使用
```

**設計意図**: 型定義とバリデーションを一箇所に集約することで、データモデルの変更が自動的にすべてのコンポーネントに伝播します。手動で型を定義する代わりに `z.infer<>` を使うことで、スキーマと型の不整合を防いでいます。

### 3.3 discriminatedUnion の活用

アニメーションターゲットや効果音トリガーなど、型によって構造が変わるデータには `z.discriminatedUnion` を使用しています。

```typescript
// target.type によって追加フィールドが変わる
export const AnimationTargetSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("character"), characterId: z.string() }),
  z.object({ type: z.literal("sceneImage"), sceneImageIndex: z.number() }),
  z.object({ type: z.literal("lineImage"), lineId: z.string() }),
]);
```

これにより、TypeScript の型推論で `target.type` に応じて安全にフィールドにアクセスできます。

---

## 4. Remotionコンポーネント設計

### 4.1 コンポーネント階層

```
Root.tsx
  └── Composition (id="Episode")
        └── EpisodeVideo (メインコンポーネント)
              │
              ├── BackgroundLayer
              │     └── Img (style.backgroundImage)
              │
              ├── Sequence (Title)
              │     └── TitleScreenComponent
              │
              ├── Sequence[] (SceneImages) ← セリフ範囲に応じた from/duration
              │     └── Transition → LineImage
              │
              ├── Sequence[] (Characters) ← 全セリフ期間通して表示
              │     └── CharacterDisplay
              │           └── CharacterSprite
              │                 ├── Img (base)
              │                 ├── Img (eyes)
              │                 └── Img (mouth)
              │
              ├── Sequence[] (Lines) ← 各セリフの from/duration
              │     ├── Audio (音声)
              │     ├── LineImageWithSegments (画像)
              │     └── SubtitleWithSegments (字幕)
              │
              ├── BgmPlayer (BGM)
              ├── SoundEffectPlayer (効果音)
              │
              └── Sequence (Ending)
                    └── EndingComponent
```

### 4.2 EpisodeVideo.tsx の責務

`EpisodeVideo.tsx` は約800行の大きなファイルですが、以下の明確な責務を持ちます。

1. **タイムライン計算**: セリフの累積フレーム位置を計算
2. **Sequence配置**: 各要素を正しいフレーム位置に配置
3. **インライン子コンポーネント定義**: TitleScreen, Ending, LineImage, Subtitle 等
4. **状態の受け渡し**: Line データをフック・コンポーネントに分配

**設計判断**: 小さなコンポーネント（TitleScreen, Ending, Subtitle等）は `EpisodeVideo.tsx` 内にインラインで定義しています。これは Remotion の `useCurrentFrame()` / `useVideoConfig()` が `Sequence` 内でローカルフレームを返す特性を活かすためです。

### 4.3 CharacterSprite のレイヤー合成

`CharacterSprite.tsx` は3枚のPNG画像（base + eyes + mouth）を `position: absolute` で重ね合わせます。

```
CharacterSprite コンテナ (div, position: absolute)
  ├── Img (base.png)       ← 体のベース
  ├── Img (eyes_*.png)     ← 目の状態に応じて切り替え
  └── Img (mouth_*.png)    ← 口の状態に応じて切り替え
```

**表情システム**: `getExpressionAssets()` 関数が表情名に基づいてアセットを探索します。

```
探索優先順位:
1. character.assets.expressions[expression] (完全な表情セット)
2. character.assets.eyes[expression] / mouth[expression] (個別パーツ)
3. デフォルト (eyes.open, mouth.close)
```

### 4.4 Transition コンポーネント

`Transition.tsx` はフェード、スライド、ワイプなど12種類のトランジション効果を提供します。

```typescript
// コンポーネントとして使用
<Transition transitionIn={...} transitionOut={...} durationInFrames={...} fps={...}>
  {children}
</Transition>

// フックとして使用（スタイルオブジェクトを返す）
const style = useTransitionStyle(transitionIn, transitionOut, durationInFrames, fps);
```

トランジションの進捗は Remotion の `interpolate()` で計算され、CSS プロパティ（opacity, transform, clipPath, filter）に変換されます。

### 4.5 音声コンポーネント

#### BgmPlayer

`BgmPlayer.tsx` は BGM の再生を管理します。

```
BgmPlayer
  └── SingleBgmPlayer[] (複数BGM対応)
        └── Sequence (from=startFrame, duration=endFrame-startFrame)
              └── Audio (volume=動的計算, loop=bgm.loop)
```

音量はフレームごとに `interpolate()` で計算され、フェードイン/アウトを実現します。

#### SoundEffectPlayer

`SoundEffectPlayer.tsx` はセリフ連動の効果音を管理します。

```
SoundEffectPlayer
  └── SingleSoundEffect[] (各SE)
        └── Sequence (from=triggerFrame)
              └── Audio
```

トリガーフレームは `lineStart` / `lineEnd` / `timestamp` の3モードから計算されます。

---

## 5. フック設計

### 5.1 フック合成パターン

キャラクターの状態管理は**フック合成**パターンで設計されています。各フックは単一責務を持ち、`useCharacterState` が統合します。

```
useCharacterState (統合フック)
  ├── useLipSync      → MouthState ("close" | "small" | "open")
  ├── useBlink        → EyeState  ("open" | "half" | "blink")
  └── useAudioAmplitude → number (0-1)
```

```typescript
// hooks/useCharacterState.ts
export function useCharacterState({
  character, actor, line, speaking
}: UseCharacterStateOptions): CharacterState {
  // 設定マージ: actor > character.defaults
  const lipSyncConfig = { ...character.defaults.lipSync, ...actor?.lipSync };
  const blinkConfig   = { ...character.defaults.blink, ...actor?.blink };

  // 各フックを呼び出し
  const amplitude  = useAudioAmplitude(line.audio, useAmplitude);
  const mouthState = useLipSync(speaking, lipSyncConfig, amplitude);
  const eyeState   = useBlink(blinkSeed, blinkConfig);
  const intensity  = /* interpolate による強度計算 */;

  return { eyeState, mouthState, intensity };
}
```

### 5.2 useLipSync - 口パクフック

`useLipSync.ts` は2つのモードを提供します。

**amplitude モード** (推奨):
- `useAudioAmplitude` から取得した振幅値をしきい値で3段階に分類
- `openThreshold` (デフォルト 0.6) 以上 → "open"
- `smallThreshold` (デフォルト 0.3) 以上 → "small"
- それ以下 → "close"

**フレームベースフォールバック**:
- 音声データがない場合に使用
- 3つのサイン波を異なる周期で合成して不規則な動きを生成
- `primaryCycle + secondaryCycle + tertiaryCycle` → 正規化 → しきい値判定

### 5.3 useBlink - 目パチフック

`useBlink.ts` はシードベースの疑似乱数で再現可能な瞬きを生成します。

```
瞬きサイクル (blinkDurMs, デフォルト120ms):
  0-25%:  "half" (閉じ始め)
  25-75%: "blink" (完全に閉じている)
  75-100%: "half" (開き始め)

瞬き間隔: intervalMinSec〜intervalMaxSec のランダム間隔
```

**再現性**: `seededRandom()` 関数により、同じシード値なら同じフレームで同じ瞬きが発生します。これはレンダリングの冪等性を保証するために重要です。

### 5.4 useAnimation - アニメーションフック

`useAnimation.ts` はセリフベースのタイミングでプロパティアニメーションを計算します。

```typescript
function useAnimations(
  animations: Animation[],      // アニメーション定義
  context: AnimationContext,    // { lineFrames, fps }
  baseValues: AnimatedValues,   // ベース値
  globalFrameOffset: number     // Sequence→グローバルフレーム変換
): AnimatedValues
```

**フレーム変換**: Remotion の `Sequence` 内では `useCurrentFrame()` がローカルフレームを返すため、`globalFrameOffset` を加算してグローバルフレームに変換する必要があります。

**イージング**: 5種類のイージング関数をサポート
- `linear`, `easeIn`, `easeOut`, `easeInOut`: Remotion の `Easing` モジュールを使用
- `spring`: Remotion の `spring()` 関数を使用（物理ベースアニメーション）

### 5.5 useAudioAmplitude - 音声振幅フック

`useAudioAmplitude.ts` は `@remotion/media-utils` の `getAudioData()` を使用して音声波形データをロードし、現在のフレームのRMS（二乗平均平方根）を計算します。

```
delayRender() ──────────────────────────────────── continueRender()
     │                                                  │
     └── getAudioData(audioUrl) ── setAudioData() ──────┘
                                        │
                                        ▼
                              calculateRMS(audioData, frame, fps)
                                        │
                                        ▼
                              normalizedAmplitude (0-1)
```

**注意**: `delayRender()` / `continueRender()` の呼び出しにより、音声データのロードが完了するまでレンダリングが待機します。

---

## 6. 音声解析パイプライン

### 6.1 RMS計算

`utils/audioAnalysis.ts` の `calculateRMS()` は以下のアルゴリズムで音声振幅を計算します。

```
1. currentTime = frame / fps
2. sampleIndex = floor(currentTime × sampleRate)
3. windowSamples = floor((windowSize / fps) × sampleRate)
4. startSample〜endSample の範囲でRMSを計算
5. RMS = sqrt( Σ(sample²) / sampleCount )
6. 0-1 に正規化 (min(1.0, rms))
```

- `windowSize`（デフォルト3フレーム）で平滑化を制御
- 全チャンネルの波形データを合算して計算

### 6.2 口パクへの変換フロー

```
WAVファイル
  → getAudioData() (Remotion API)
    → calculateRMS() (RMS計算)
      → normalizedAmplitude (× 2 で0-1に拡大)
        → amplitudeToMouthState() (しきい値判定)
          → MouthState ("close" | "small" | "open")
            → CharacterSprite (口画像切り替え)
```

---

## 7. 台本変換スクリプト設計

### 7.1 md-to-episode.ts の処理フロー

`scripts/md-to-episode.ts` は約1300行のスクリプトで、以下の処理を行います。

```
script.md ────┐
              ├──→ parseMarkdown() ──→ ParsedEpisode
*.wav files ──┘              │
                             ▼
                     matchAudioFiles()
                             │
                             ▼
                     buildEpisodeJson()
                             │
                             ▼
                      episode.json
```

### 7.2 Markdown解析

`parseMarkdown()` はセクションごとに異なるパーサーを呼び出します。

```
## 設定         → parseSettings()     → resolution, fps, backgroundColor
## 字幕設定     → parseSubtitleSettings() → SubtitleConfig
## タイトル画面 → parseTitleScreen()   → TitleScreen
## エンディング → parseEnding()        → Ending
## 本編/イントロ → parseDialogueSection() → Line[]
## アニメーション → parseAnimations()  → Animation[]
```

### 7.3 セリフ解析パターン

4種類の書式に対応するための正規表現マッチング:

```typescript
// パターン1: 箇条書き+コロン「- 葵: セリフ」
/^[-*]\s+(.+?)[:：]\s*(.+)$/

// パターン2: コロンのみ「茜: セリフ」
/^(.+?)[:：]\s*(.+)$/

// パターン3: カギ括弧「葵「セリフ」」
/^(.+?)「(.+?)」$/

// パターン4: 二重カギ括弧「茜『セリフ』」
/^(.+?)『(.+?)』$/
```

### 7.4 話者名の正規化

日本語話者名を内部IDに変換するマッピング:

```
"葵" | "琴葉葵" | "琴葉 葵" → "aoi"
"茜" | "琴葉茜" | "琴葉 茜" → "akane"
"ずんだもん"                 → "zundamon"
"四国めたん" | "めたん"      → "metan"
```

AI.VOICE2 のファイル名からは `(NV)_*` パターンを除去してから話者名を抽出します。

### 7.5 音声ファイルマッチング

台本のセリフと音声ファイルのマッチングはスコアリングベースで行います。

```
1. WAVファイル名から話者IDとテキストを抽出
2. 各セリフに対して:
   a. 話者IDが一致するファイルをフィルタ
   b. テキスト先頭一致でスコアリング
   c. 最高スコアのファイルを選択
3. マッチしなかった場合は "MISSING_*" パスを設定
```

### 7.6 WAV長さ取得

`getWavDuration()` は WAV ファイルのバイナリヘッダーを直接解析します。

```
RIFF ヘッダー (12 bytes)
  └── fmt チャンク → byteRate を取得
  └── data チャンク → dataSize を取得
  └── duration = dataSize / byteRate (秒)
```

外部ライブラリ（ffprobe等）に依存せず、Node.js の `fs.readFileSync()` のみで動作します。

---

## 8. テンプレートシステム設計

### 8.1 テンプレートの種類

```
templates/
  ├── styles/           # スタイル設定のみ
  │   └── default.json  → { style, titleScreen, ending }
  │
  ├── characters/       # キャラクター定義のみ
  │   └── aoi-akane.json → { characters[] }
  │
  ├── animations/       # アニメーション定義のみ（変数付き）
  │   └── slide-in.json → { animations[], variables{} }
  │
  └── full/             # すべてを含む完全テンプレート
      └── voiceroid-standard.json → { 全フィールド }
```

### 8.2 テンプレート変数

アニメーションテンプレートは `{{variableName}}` 形式の変数をサポートします。

```json
{
  "variables": {
    "leftCharacterId": "左側キャラクターのID",
    "rightCharacterId": "右側キャラクターのID"
  },
  "animations": [{
    "target": {
      "type": "character",
      "characterId": "{{leftCharacterId}}"
    }
  }]
}
```

`template-cli.ts` の `apply` コマンド実行時に変数が実際の値に置換されます。

### 8.3 テンプレート適用のマージ戦略

テンプレートの各パートは独立して適用でき、episode.json の対応フィールドをマージ（上書き）します。

```
episode.json (既存)
  + --style=tech-channel     → style, titleScreen, ending を上書き
  + --characters=aoi-akane   → characters[] を上書き
  + --animations=slide-in    → animations[] を追加
```

---

## 9. Episode Editor設計

### 9.1 技術スタック

```
React 19 + Vite + Tailwind CSS (Web)
  └── Zustand + Immer (状態管理)
        └── Zodスキーマ (バリデーション、メインプロジェクトと共有)

Electron (デスクトップラッパー、オプション)
```

### 9.2 状態管理 (Zustand + Immer)

`apps/episode-editor/src/store/episodeStore.ts` は Zustand ストアで以下を管理します。

```typescript
interface EpisodeStore {
  // データ
  episode: EpisodeProps | null;     // 編集中のエピソードデータ
  rawData: Record<string, unknown>; // 元のJSONデータ（未編集フィールド保持用）

  // UI状態
  selectedPath: string | null;      // ツリーで選択中のパス
  isLoaded: boolean;                // ファイルが読み込まれたか

  // Undo/Redo
  history: EpisodeProps[];          // Undo履歴 (最大50件)
  historyIndex: number;             // 現在位置
  canUndo: boolean;
  canRedo: boolean;

  // アクション
  loadEpisode(json: string): ValidationResult;
  updateLine(lineId: string, updates: Partial<Line>): void;
  addLine(afterId?: string): void;
  deleteLine(lineId: string): void;
  // ... 他のCRUD操作
}
```

**rawData の役割**: Zodスキーマが認識しないカスタムフィールド（将来的な拡張など）を保持するために、パース前の生データを `rawData` に保存しています。エクスポート時に `rawData` と編集済みデータをマージすることで、未知のフィールドが失われることを防ぎます。

### 9.3 Undo/Redo 設計

```
history: [state0, state1, state2, state3, ...]
                                    ↑
                            historyIndex = 3

Undo: historyIndex-- → state2 を復元
Redo: historyIndex++ → state3 を復元

最大50件の履歴を保持、超過分は先頭から削除
```

状態変更はすべて Immer の `produce()` を通じて行われ、イミュータブルな更新を保証します。

### 9.4 UI構成

```
┌──────────────────────────────────────────────────┐
│                    Toolbar                        │
├──────────┬───────────────────────┬────────────────┤
│          │                       │                │
│  JSON    │      Preview          │   Inspector    │
│  Tree    │                       │                │
│  (280px) │                       │   (320px)      │
│          │                       │                │
│          ├───────────────────────┤                │
│          │  AudioPlayer          │                │
│          │  Timeline (h=128px)   │                │
└──────────┴───────────────────────┴────────────────┘
```

---

## 10. ユーティリティスクリプト設計

### 10.1 sync-episode.js

既存の episode.json を音声ファイルと同期するスクリプト。

```
処理フロー:
1. 各Line.audio のWAVファイルが存在するか確認
2. 存在する場合 → ffprobe で正確な長さを取得し durationInSeconds を更新
3. 付随する .txt ファイルがあれば字幕テキストを更新
4. Line.image/sceneImages の画像が存在しない場合は参照を削除
```

### 10.2 apply-expressions.js

セリフテキストの日本語キーワードから表情を自動推定するスクリプト。

```
キーワードマッピング:
  "やった" "すごい" "嬉しい" → happy
  "えっ" "マジ" "！？"      → surprised
  "なるほど" "考え"          → thinking
  "ドヤ" "当然"             → smug
```

### 10.3 batch-render.ts

```
バッチレンダリングフロー:
1. エピソードIDリストを解析 (範囲展開: "001-005" → ["001","002",...,"005"])
2. episode.json の存在チェック
3. 並列キュー (デフォルト2並列) でレンダリング実行
4. 進捗バー表示
5. batch-report.json に結果を出力
```

### 10.4 generate-dummy-characters.js

テスト用のダミーキャラクター画像を**純粋なNode.jsのみ**で生成するスクリプト。

```
外部ライブラリ不要のPNG生成:
1. RGBAピクセルデータを直接構築
2. zlib で圧縮
3. PNGチャンク (IHDR, IDAT, IEND) を手動構築
4. CRC32チェックサムを計算
```

顔パーツの描画（目の形、口の形、髪型等）はピクセル単位のアルファ合成で行います。

---

## 11. 設計判断と制約

### 11.1 なぜスキーマを1ファイルに集約したか

- **理由**: Episode Spec が1つの JSON ファイルであるため、スキーマも1ファイルで管理するのが自然
- **利点**: 型の定義場所が明確、循環依存を防止、`z.infer<>` による型生成が容易
- **トレードオフ**: ファイルが大きくなりやすい（現在約600行）

### 11.2 なぜインラインコンポーネントを使うか

`EpisodeVideo.tsx` 内に TitleScreen, Ending, Subtitle 等をインライン定義している理由:
- Remotion の `useCurrentFrame()` が `Sequence` 内でローカルフレームを返すため、コンポーネントの配置位置と密結合
- props の受け渡しが最小限で済む
- 外部ファイルにすると `Sequence` の from/duration との関係が分かりにくくなる

### 11.3 なぜ疑似乱数にシード値を使うか

- Remotion は各フレームを独立してレンダリングするため、`Math.random()` では再現性がない
- シードベースの疑似乱数により、同じフレーム番号なら常に同じ結果を返す
- 瞬きのタイミングが安定し、レンダリング結果が冪等になる

### 11.4 WAV解析を自作した理由

- `ffprobe` 等の外部ツールへの依存を減らすため
- RIFFフォーマットは単純で、ヘッダー解析だけなら数十行で実装可能
- Node.js の `fs.readFileSync()` のみで動作し、インストール不要

### 11.5 Remotion固有の制約

- **Windowsでの `--props` 指定**: JSON文字列直書きが崩れるため、ファイルパス指定が必須
- **`staticFile()` の制約**: `public/` ディレクトリからの相対パスのみ対応。音声・画像はすべて `public/` 配下に配置
- **`getAudioDurationInSeconds()` の非推奨化**: 将来的には `parseMedia()` へ移行推奨（公式ドキュメント）
- **フレーム単位のレンダリング**: 各フレームが独立してレンダリングされるため、状態はフレーム番号から決定的に計算する必要がある

### 11.6 Episode Editor の独立性

Episode Editor は `apps/episode-editor/` として独立したパッケージで管理されています。
- **理由**: Remotion プロジェクトと npm 依存が異なる（Zustand, Immer, Electron等）
- **共有**: `src/schema.ts` のZodスキーマをコンセプトレベルで共有（コピーではなく同じスキーマ定義を参照）
- **トレードオフ**: スキーマの変更時に両方を更新する必要がある

---

*本ドキュメントはコードの現在の設計を反映しています。設計変更時は本書も更新してください。*
