import { z } from "zod";

/**
 * Episode Spec の Zod スキーマ定義
 * episode.json のバリデーションに使用
 */

// 話者ID
export const SpeakerIdSchema = z.string().min(1);

// 画像設定（図解・画像挿入機能用）
export const ImageSchema = z.object({
  src: z.string().describe("画像ファイルパス（/images/から始まる）"),
  position: z
    .enum(["center", "left", "right", "background"])
    .default("center")
    .describe("画像の表示位置"),
  x: z.number().optional().describe("X軸オフセット（ピクセル、正の値で右へ移動）"),
  y: z.number().optional().describe("Y軸オフセット（ピクセル、正の値で下へ移動）"),
  scale: z.number().min(0.1).max(3).default(1).describe("画像の拡大率"),
  zIndex: z.number().int().min(0).max(100).default(1).describe("重なり順（0-100、大きいほど前面）"),
});

// セリフごとのキャラ演技指示（actor）- LineSchemaより先に定義
// 注: lipSync/blinkの完全なスキーマはCharacter側で定義、ここでは部分的なオーバーライド用
export const ActorLipSyncSchema = z.object({
  mode: z.enum(["amplitude", "track"]).optional(),
  sensitivity: z.number().min(0).max(2).optional(),
  openThreshold: z.number().min(0).max(1).optional(),
  smallThreshold: z.number().min(0).max(1).optional(),
  smoothingFrames: z.number().int().min(1).max(20).optional(),
  trackPath: z.string().optional(),
});

export const ActorBlinkSchema = z.object({
  mode: z.enum(["auto", "track"]).optional(),
  intervalMinSec: z.number().positive().optional(),
  intervalMaxSec: z.number().positive().optional(),
  blinkDurMs: z.number().int().positive().optional(),
  seed: z.string().optional(),
  trackPath: z.string().optional(),
});

export const ActorSchema = z.object({
  characterId: z.string().describe("キャラクターID"),
  expression: z.string().optional().describe("表情（neutral/smile/angry等）"),
  lipSync: ActorLipSyncSchema.optional().describe("口パク設定（オプション）"),
  blink: ActorBlinkSchema.optional().describe("目パチ設定（オプション）"),
});

// トランジション設定の前方参照（後で定義）
const TransitionSchemaForLine = z.object({
  type: z.enum([
    "none", "fadeIn", "fadeOut", "crossDissolve",
    "slideLeft", "slideRight", "slideUp", "slideDown",
    "wipeLeft", "wipeRight", "zoomIn", "zoomOut", "blur",
  ]).default("none"),
  durationSeconds: z.number().min(0.1).max(3).default(0.3),
  easing: z.enum(["linear", "easeIn", "easeOut", "easeInOut"]).optional(),
});

// 字幕セグメント（分割表示用）
export const SubtitleSegmentSchema = z.object({
  text: z.string().min(1).describe("セグメントのテキスト"),
  startSeconds: z.number().min(0).optional().describe("表示開始秒数（省略時は均等分割）"),
});

// 画像セグメント（分割表示用）
export const ImageSegmentSchema = z.object({
  src: z.string().describe("画像ファイルパス"),
  startSeconds: z.number().min(0).optional().describe("表示開始秒数（省略時は均等分割）"),
  position: z.enum(["center", "left", "right", "background"]).optional().describe("表示位置"),
  x: z.number().optional().describe("X軸オフセット"),
  y: z.number().optional().describe("Y軸オフセット"),
  scale: z.number().min(0.1).max(3).optional().describe("拡大率"),
  zIndex: z.number().int().min(0).max(100).optional().describe("重なり順"),
});

// セリフ
export const LineSchema = z.object({
  id: z.string().min(1).describe("セリフID（連番）"),
  speaker: SpeakerIdSchema.describe("話者ID"),
  text: z.string().min(1).describe("セリフテキスト（字幕表示）"),
  subtitleSegments: z.array(SubtitleSegmentSchema).optional().describe("字幕分割表示（指定時はtextより優先）"),
  audio: z.string().optional().describe("音声ファイルパス（/audio/から始まる、未指定可）"),
  durationInSeconds: z.number().positive().describe("セリフの長さ（秒）"),
  pauseAfter: z.number().min(0).optional().describe("セリフ後の無音時間（秒、デフォルト0）"),
  image: ImageSchema.optional().describe("セリフに関連付ける画像（オプション）"),
  imageSegments: z.array(ImageSegmentSchema).optional().describe("画像分割表示（指定時はimageより優先）"),
  actor: ActorSchema.optional().describe("キャラクター演技指示（オプション）"),
  expression: z.record(z.string(), z.string()).optional().describe("キャラクターごとの表情指定（例: { aoi: happy }）"),
  transitionIn: TransitionSchemaForLine.optional().describe("セリフ開始時のトランジション"),
  transitionOut: TransitionSchemaForLine.optional().describe("セリフ終了時のトランジション"),
});

// エピソードメタ情報
export const EpisodeMetaSchema = z.object({
  episodeId: z.string().min(1).describe("エピソードID（例: 001）"),
  title: z.string().min(1).describe("エピソードタイトル"),
});

// 解像度
export const ResolutionSchema = z.object({
  width: z.number().int().positive().describe("横幅（例: 1920）"),
  height: z.number().int().positive().describe("縦幅（例: 1080）"),
});

// タイトル画面設定
export const TitleScreenSchema = z.object({
  enabled: z.boolean().default(true).describe("タイトル画面を表示するか"),
  durationInSeconds: z.number().positive().default(3).describe("表示時間（秒）"),
  subtitle: z.string().optional().describe("サブタイトル（オプション）"),
  backgroundImage: z.string().optional().describe("背景画像パス（オプション）"),
});

// エンディング設定
export const EndingSchema = z.object({
  enabled: z.boolean().default(true).describe("エンディングを表示するか"),
  durationInSeconds: z.number().positive().default(3).describe("表示時間（秒）"),
  text: z.string().default("ご視聴ありがとうございました").describe("エンディングテキスト"),
  backgroundImage: z.string().optional().describe("背景画像パス（オプション）"),
});

// シーン画像（複数セリフ間で継続表示）
export const SceneImageSchema = z.object({
  src: z.string().describe("画像ファイルパス（/images/から始まる）"),
  startLineId: z.string().describe("表示開始するセリフID"),
  endLineId: z.string().describe("表示終了するセリフID（このセリフまで表示）"),
  position: z
    .enum(["center", "left", "right", "background"])
    .default("center")
    .describe("画像の表示位置"),
  x: z.number().optional().describe("X軸オフセット（ピクセル、正の値で右へ移動）"),
  y: z.number().optional().describe("Y軸オフセット（ピクセル、正の値で下へ移動）"),
  scale: z.number().min(0.1).max(3).default(1).describe("画像の拡大率"),
  zIndex: z.number().int().min(0).max(100).default(1).describe("重なり順（0-100、大きいほど前面）"),
  transitionIn: TransitionSchemaForLine.optional().describe("画像表示開始時のトランジション"),
  transitionOut: TransitionSchemaForLine.optional().describe("画像表示終了時のトランジション"),
});

// キャラクター関連スキーマ

// 口パク設定
export const LipSyncConfigSchema = z.object({
  mode: z.enum(["amplitude", "track"]).default("amplitude").describe("口パクモード"),
  sensitivity: z.number().min(0).max(2).default(1.0).describe("感度（amplitude mode）"),
  openThreshold: z.number().min(0).max(1).default(0.6).optional().describe("開くしきい値"),
  smallThreshold: z.number().min(0).max(1).default(0.3).optional().describe("小さい口のしきい値"),
  smoothingFrames: z.number().int().min(1).max(20).default(3).optional().describe("平滑化フレーム数"),
  trackPath: z.string().optional().describe("タイミングファイルパス（track mode）"),
});

// 目パチ設定
export const BlinkConfigSchema = z.object({
  mode: z.enum(["auto", "track"]).default("auto").describe("目パチモード"),
  intervalMinSec: z.number().positive().default(2.0).describe("瞬き最小間隔（秒）"),
  intervalMaxSec: z.number().positive().default(5.0).describe("瞬き最大間隔（秒）"),
  blinkDurMs: z.number().int().positive().default(120).describe("瞬き継続時間（ミリ秒）"),
  seed: z.string().optional().describe("再現性のためのシード値"),
  trackPath: z.string().optional().describe("タイミングファイルパス（track mode）"),
});

// 表情別アセット定義
export const ExpressionAssetsSchema = z.object({
  base: z.string().optional().describe("ベース画像（表情別）"),
  eyes: z.object({
    open: z.string(),
    blink: z.string(),
  }).optional().describe("目の画像セット（表情別）"),
  mouth: z.object({
    close: z.string(),
    open: z.string(),
  }).optional().describe("口の画像セット（表情別）"),
});

// キャラクターアセット定義
export const CharacterAssetsSchema = z.object({
  base: z.string().describe("ベース画像パス（/characters/から始まる）"),
  eyes: z
    .object({
      open: z.string().describe("目開き画像"),
      half: z.string().optional().describe("半目画像（オプション）"),
      blink: z.string().describe("瞬き画像"),
      // 表情別の目（オプション）
      happy: z.string().optional().describe("笑顔の目"),
      sad: z.string().optional().describe("悲しみの目"),
      angry: z.string().optional().describe("怒りの目"),
      surprised: z.string().optional().describe("驚きの目"),
    })
    .describe("目の画像セット"),
  mouth: z
    .object({
      close: z.string().describe("口閉じ画像"),
      small: z.string().optional().describe("小さい口画像（オプション）"),
      open: z.string().describe("口開き画像"),
      // 表情別の口（オプション）
      happy: z.string().optional().describe("笑顔の口"),
      sad: z.string().optional().describe("悲しみの口"),
      angry: z.string().optional().describe("怒りの口"),
    })
    .describe("口の画像セット"),
  // 表情別のアセットセット（オプション、表情ごとに完全に異なる画像セットを使う場合）
  expressions: z.record(z.string(), ExpressionAssetsSchema).optional()
    .describe("表情別のアセットセット（オプション）"),
});

// キャラクターレイアウト設定
export const CharacterLayoutSchema = z.object({
  anchor: z
    .enum(["topLeft", "topRight", "bottomLeft", "bottomRight", "center"])
    .default("bottomLeft")
    .describe("アンカーポイント"),
  x: z.number().default(140).describe("X座標"),
  y: z.number().default(980).describe("Y座標"),
  scale: z.number().min(0.1).max(10).default(0.9).describe("スケール"),
  zIndex: z.number().int().min(0).max(100).default(5).describe("重なり順（0-100、大きいほど前面）"),
});

// キャラクターのデフォルト設定
export const CharacterDefaultsSchema = z.object({
  expression: z.string().default("neutral").describe("デフォルト表情"),
  blink: BlinkConfigSchema.default({ mode: "auto" }).describe("デフォルト目パチ設定"),
  lipSync: LipSyncConfigSchema.default({ mode: "amplitude" }).describe("デフォルト口パク設定"),
});

// キャラクター定義全体
export const CharacterSchema = z.object({
  id: z.string().min(1).describe("キャラクターID（speaker と一致させる）"),
  displayName: z.string().describe("表示名"),
  color: z.string().optional().describe("話者の表示色（CSS色指定、字幕の話者名に使用）"),
  assets: CharacterAssetsSchema.describe("アセット定義"),
  layout: CharacterLayoutSchema.default({}).describe("レイアウト設定"),
  defaults: CharacterDefaultsSchema.default({}).describe("デフォルト設定"),
});

// 字幕設定
export const SubtitleConfigSchema = z.object({
  // 位置設定
  position: z
    .enum(["bottom", "top"])
    .default("bottom")
    .describe("字幕の表示位置（bottom/top）"),
  paddingBottom: z
    .number()
    .min(0)
    .max(500)
    .default(100)
    .describe("下からの距離（px、position=bottomの場合）"),
  paddingTop: z
    .number()
    .min(0)
    .max(500)
    .default(100)
    .describe("上からの距離（px、position=topの場合）"),
  maxWidth: z
    .string()
    .default("80%")
    .describe("字幕ボックスの最大幅（CSSのmax-width、例: 80%, 800px）"),

  // ボックススタイル
  backgroundColor: z
    .string()
    .default("rgba(0, 0, 0, 0.7)")
    .describe("字幕ボックスの背景色"),
  paddingVertical: z
    .number()
    .min(0)
    .max(100)
    .default(20)
    .describe("ボックスの上下パディング（px）"),
  paddingHorizontal: z
    .number()
    .min(0)
    .max(200)
    .default(40)
    .describe("ボックスの左右パディング（px）"),
  borderRadius: z
    .number()
    .min(0)
    .max(50)
    .default(10)
    .describe("ボックスの角丸（px）"),

  // テキストスタイル
  fontFamily: z
    .string()
    .default("'Noto Sans JP', sans-serif")
    .describe("フォントファミリー"),
  fontSize: z
    .number()
    .min(10)
    .max(100)
    .default(36)
    .describe("字幕テキストのフォントサイズ（px）"),
  textColor: z
    .string()
    .default("#FFFFFF")
    .describe("字幕テキストの色"),
  lineHeight: z
    .number()
    .min(1)
    .max(3)
    .default(1.4)
    .describe("行の高さ（倍率）"),

  // 話者名スタイル
  showSpeakerName: z
    .boolean()
    .default(true)
    .describe("話者名を表示するか"),
  speakerFontSize: z
    .number()
    .min(10)
    .max(60)
    .default(24)
    .describe("話者名のフォントサイズ（px）"),
  speakerMarginBottom: z
    .number()
    .min(0)
    .max(50)
    .default(10)
    .describe("話者名と字幕テキストの間隔（px）"),
});

// スタイル設定
export const StyleSchema = z.object({
  backgroundColor: z
    .string()
    .default("#1a1a2e")
    .describe("背景色（CSS色指定、例: #1a1a2e, rgba(0,0,0,0.5)）"),
  backgroundImage: z.string().optional().describe("背景画像パス（オプション）"),
  subtitle: SubtitleConfigSchema.optional().describe("字幕のスタイル設定"),
  characterIdleOpacity: z
    .number()
    .min(0)
    .max(1)
    .optional()
    .describe("喋っていないキャラクターの透明度（0-1、デフォルト0.6、1で常に不透明）"),
});

// ========================================
// BGM・効果音関連スキーマ
// ========================================

// BGM設定
export const BgmSchema = z.object({
  id: z.string().optional().describe("BGM識別子（複数BGM切り替え用）"),
  src: z.string().describe("音声ファイルパス（/audio/bgm/から始まる）"),
  volume: z.number().min(0).max(1).default(0.3).describe("音量（0-1）"),
  loop: z.boolean().default(true).describe("ループ再生"),
  fadeInSeconds: z.number().min(0).default(0).describe("フェードイン秒数"),
  fadeOutSeconds: z.number().min(0).default(0).describe("フェードアウト秒数"),
  startLineId: z.string().optional().describe("開始セリフID（省略時は動画開始から）"),
  endLineId: z.string().optional().describe("終了セリフID（省略時は動画終了まで）"),
});

// 効果音トリガー
export const SoundEffectTriggerSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("lineStart"),
    lineId: z.string().describe("トリガーとなるセリフID"),
    offsetSeconds: z.number().default(0).describe("オフセット（秒）"),
  }),
  z.object({
    type: z.literal("lineEnd"),
    lineId: z.string().describe("トリガーとなるセリフID"),
    offsetSeconds: z.number().default(0).describe("オフセット（秒）"),
  }),
  z.object({
    type: z.literal("timestamp"),
    seconds: z.number().describe("絶対時間（秒）"),
  }),
]);

// 効果音設定
export const SoundEffectSchema = z.object({
  id: z.string().optional().describe("効果音識別子"),
  src: z.string().describe("音声ファイルパス（/audio/se/から始まる）"),
  volume: z.number().min(0).max(1).default(0.8).describe("音量（0-1）"),
  trigger: SoundEffectTriggerSchema.describe("再生トリガー"),
});

// ========================================
// トランジション効果スキーマ
// ========================================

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
]).describe("トランジションの種類");

// トランジション設定
export const TransitionSchema = z.object({
  type: TransitionTypeSchema.default("none").describe("トランジション種別"),
  durationSeconds: z.number().min(0.1).max(3).default(0.3).describe("トランジション時間（秒）"),
  easing: z.enum(["linear", "easeIn", "easeOut", "easeInOut"]).optional().describe("イージング関数"),
});

// グローバルトランジション設定
export const GlobalTransitionsSchema = z.object({
  defaultLine: TransitionSchema.optional().describe("セリフのデフォルトトランジション"),
  defaultSceneImage: TransitionSchema.optional().describe("シーン画像のデフォルトトランジション"),
  titleToContent: TransitionSchema.optional().describe("タイトル→本編のトランジション"),
  contentToEnding: TransitionSchema.optional().describe("本編→エンディングのトランジション"),
});

// ========================================
// 表情関連スキーマ
// ========================================

// 表情定義
export const ExpressionSchema = z.enum([
  "neutral",      // 通常
  "happy",        // 喜び
  "sad",          // 悲しみ
  "angry",        // 怒り
  "surprised",    // 驚き
  "thinking",     // 考え中
  "smug",         // ドヤ顔
  "embarrassed",  // 照れ
]).default("neutral").describe("キャラクターの表情");

// ========================================
// アニメーション関連スキーマ
// ========================================

// イージング関数
export const EasingSchema = z
  .enum(["linear", "easeIn", "easeOut", "easeInOut", "spring"])
  .default("easeOut")
  .describe("アニメーションのイージング関数");

// Spring設定（物理ベースアニメーション用）
export const SpringConfigSchema = z
  .object({
    damping: z
      .number()
      .min(0)
      .max(200)
      .default(100)
      .describe("減衰係数（摩擦）"),
    stiffness: z
      .number()
      .min(0)
      .max(500)
      .default(200)
      .describe("バネの硬さ"),
    mass: z
      .number()
      .min(0.1)
      .max(10)
      .default(1)
      .describe("オブジェクトの質量"),
  })
  .describe("Springアニメーション設定");

// プロパティアニメーション
export const PropertyAnimationSchema = z.object({
  property: z
    .enum(["x", "y", "scale", "opacity", "rotation"])
    .describe("アニメーションするプロパティ"),
  from: z.number().describe("開始値"),
  to: z.number().describe("終了値"),
  easing: EasingSchema.optional().describe("イージング関数（デフォルト: easeOut）"),
  springConfig: SpringConfigSchema.optional().describe(
    "Spring設定（easing=springの場合のみ）"
  ),
});

// アニメーションタイミング（ライン基準）
export const AnimationTimingSchema = z.object({
  startLineId: z.string().describe("アニメーション開始するセリフID"),
  endLineId: z
    .string()
    .optional()
    .describe("アニメーション終了するセリフID（省略時はdurationInSecondsを使用）"),
  startOffset: z
    .number()
    .default(0)
    .describe("開始セリフからのオフセット（秒）"),
  durationInSeconds: z
    .number()
    .positive()
    .optional()
    .describe("アニメーション継続時間（秒、endLineId未指定時に使用）"),
});

// アニメーションターゲット
export const AnimationTargetSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("character"),
    characterId: z.string().describe("アニメーションするキャラクターID"),
  }),
  z.object({
    type: z.literal("sceneImage"),
    sceneImageIndex: z
      .number()
      .int()
      .min(0)
      .describe("アニメーションするシーン画像のインデックス"),
  }),
  z.object({
    type: z.literal("lineImage"),
    lineId: z.string().describe("アニメーションするセリフ画像のセリフID"),
  }),
]);

// 完全なアニメーション定義
export const AnimationSchema = z.object({
  id: z.string().min(1).describe("アニメーションID（一意）"),
  target: AnimationTargetSchema.describe("アニメーション対象"),
  timing: AnimationTimingSchema.describe("アニメーションタイミング"),
  properties: z
    .array(PropertyAnimationSchema)
    .min(1)
    .describe("アニメーションするプロパティの配列"),
});

// Episode Spec 全体
export const EpisodePropsSchema = z.object({
  meta: EpisodeMetaSchema.describe("エピソードのメタ情報"),
  fps: z.number().int().positive().default(30).describe("フレームレート"),
  resolution: ResolutionSchema.describe("解像度設定"),
  lines: z.array(LineSchema).min(1).describe("セリフの配列"),
  sceneImages: z.array(SceneImageSchema).optional().describe("シーン画像（複数セリフ間で継続表示）"),
  titleScreen: TitleScreenSchema.optional().describe("タイトル画面設定（オプション）"),
  ending: EndingSchema.optional().describe("エンディング設定（オプション）"),
  characters: z.array(CharacterSchema).optional().describe("キャラクター定義（配列）"),
  style: StyleSchema.optional().describe("スタイル設定（背景色など）"),
  animations: z.array(AnimationSchema).optional().describe("アニメーション定義（オプション）"),
  bgm: z.union([BgmSchema, z.array(BgmSchema)]).optional().describe("BGM設定（単一または複数）"),
  soundEffects: z.array(SoundEffectSchema).optional().describe("効果音設定"),
  transitions: GlobalTransitionsSchema.optional().describe("グローバルトランジション設定"),
});

// 型のエクスポート（Zodスキーマから自動生成）
export type Image = z.infer<typeof ImageSchema>;
export type SubtitleSegment = z.infer<typeof SubtitleSegmentSchema>;
export type ImageSegment = z.infer<typeof ImageSegmentSchema>;
export type Line = z.infer<typeof LineSchema>;
export type EpisodeMeta = z.infer<typeof EpisodeMetaSchema>;
export type Resolution = z.infer<typeof ResolutionSchema>;
export type TitleScreen = z.infer<typeof TitleScreenSchema>;
export type Ending = z.infer<typeof EndingSchema>;
export type SceneImage = z.infer<typeof SceneImageSchema>;
export type LipSyncConfig = z.infer<typeof LipSyncConfigSchema>;
export type BlinkConfig = z.infer<typeof BlinkConfigSchema>;
export type CharacterAssets = z.infer<typeof CharacterAssetsSchema>;
export type CharacterLayout = z.infer<typeof CharacterLayoutSchema>;
export type CharacterDefaults = z.infer<typeof CharacterDefaultsSchema>;
export type Character = z.infer<typeof CharacterSchema>;
export type Actor = z.infer<typeof ActorSchema>;
export type SubtitleConfig = z.infer<typeof SubtitleConfigSchema>;
export type Style = z.infer<typeof StyleSchema>;
export type Easing = z.infer<typeof EasingSchema>;
export type SpringConfig = z.infer<typeof SpringConfigSchema>;
export type PropertyAnimation = z.infer<typeof PropertyAnimationSchema>;
export type AnimationTiming = z.infer<typeof AnimationTimingSchema>;
export type AnimationTarget = z.infer<typeof AnimationTargetSchema>;
export type Animation = z.infer<typeof AnimationSchema>;
export type Bgm = z.infer<typeof BgmSchema>;
export type SoundEffectTrigger = z.infer<typeof SoundEffectTriggerSchema>;
export type SoundEffect = z.infer<typeof SoundEffectSchema>;
export type TransitionType = z.infer<typeof TransitionTypeSchema>;
export type Transition = z.infer<typeof TransitionSchema>;
export type GlobalTransitions = z.infer<typeof GlobalTransitionsSchema>;
export type Expression = z.infer<typeof ExpressionSchema>;
export type ExpressionAssets = z.infer<typeof ExpressionAssetsSchema>;
export type EpisodeProps = z.infer<typeof EpisodePropsSchema>;

/**
 * episode.json をバリデーションしてパースする
 */
export function parseEpisodeProps(data: unknown): EpisodeProps {
  return EpisodePropsSchema.parse(data);
}

/**
 * episode.json をバリデーション（エラー時はnullを返す）
 */
export function safeParseEpisodeProps(data: unknown): EpisodeProps | null {
  const result = EpisodePropsSchema.safeParse(data);
  if (result.success) {
    return result.data;
  }
  console.error("Episode Spec validation failed:", result.error.format());
  return null;
}
