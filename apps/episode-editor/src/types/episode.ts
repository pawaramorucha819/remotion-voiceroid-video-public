import { z } from 'zod'

/**
 * Episode Spec の Zod スキーマ定義
 * 親プロジェクト (src/schema.ts) と同期を保つこと
 */

// 話者ID
export const SpeakerIdSchema = z.string().min(1)

// ========================================
// トランジション（他のスキーマで使用するため先に定義）
// ========================================

export const TransitionTypeSchema = z.enum([
  'none', 'fadeIn', 'fadeOut', 'crossDissolve',
  'slideLeft', 'slideRight', 'slideUp', 'slideDown',
  'wipeLeft', 'wipeRight', 'zoomIn', 'zoomOut', 'blur',
])

export const TransitionSchema = z.object({
  type: TransitionTypeSchema.default('none'),
  durationSeconds: z.number().min(0.1).max(3).default(0.3),
  easing: z.enum(['linear', 'easeIn', 'easeOut', 'easeInOut']).optional(),
})

export const GlobalTransitionsSchema = z.object({
  defaultLine: TransitionSchema.optional(),
  defaultSceneImage: TransitionSchema.optional(),
  titleToContent: TransitionSchema.optional(),
  contentToEnding: TransitionSchema.optional(),
})

// ========================================
// 基本スキーマ
// ========================================

// 画像設定
export const ImageSchema = z.object({
  src: z.string(),
  position: z.enum(['center', 'left', 'right', 'background']).default('center'),
  x: z.number().optional(),
  y: z.number().optional(),
  scale: z.number().min(0.1).max(3).default(1),
  zIndex: z.number().int().min(0).max(100).default(1),
})

// 口パク設定（Actor用）
export const ActorLipSyncSchema = z.object({
  mode: z.enum(['amplitude', 'track']).optional(),
  sensitivity: z.number().min(0).max(2).optional(),
  openThreshold: z.number().min(0).max(1).optional(),
  smallThreshold: z.number().min(0).max(1).optional(),
  smoothingFrames: z.number().int().min(1).max(20).optional(),
  trackPath: z.string().optional(),
})

// 目パチ設定（Actor用）
export const ActorBlinkSchema = z.object({
  mode: z.enum(['auto', 'track']).optional(),
  intervalMinSec: z.number().positive().optional(),
  intervalMaxSec: z.number().positive().optional(),
  blinkDurMs: z.number().int().positive().optional(),
  seed: z.string().optional(),
  trackPath: z.string().optional(),
})

// キャラ演技指示
export const ActorSchema = z.object({
  characterId: z.string(),
  expression: z.string().optional(),
  lipSync: ActorLipSyncSchema.optional(),
  blink: ActorBlinkSchema.optional(),
})

// 画像設定（トランジション付き）
export const ImageWithTransitionSchema = ImageSchema.extend({
  transitionIn: TransitionSchema.optional(),
  transitionOut: TransitionSchema.optional(),
})

// 字幕セグメント（分割表示用）
export const SubtitleSegmentSchema = z.object({
  text: z.string().min(1),
  startSeconds: z.number().min(0).optional(),
})

// 画像セグメント（分割表示用）
export const ImageSegmentSchema = z.object({
  src: z.string(),
  startSeconds: z.number().min(0).optional(),
  position: z.enum(['center', 'left', 'right', 'background']).optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  scale: z.number().min(0.1).max(3).optional(),
  zIndex: z.number().int().min(0).max(100).optional(),
})

// セリフ
export const LineSchema = z.object({
  id: z.string().min(1),
  speaker: SpeakerIdSchema,
  text: z.string().min(1),
  subtitleSegments: z.array(SubtitleSegmentSchema).optional(),
  audio: z.string().optional(),
  durationInSeconds: z.number().positive().optional(),
  pauseAfter: z.number().min(0).optional(),
  image: ImageWithTransitionSchema.optional(),
  imageSegments: z.array(ImageSegmentSchema).optional(),
  actor: ActorSchema.optional(),
  expression: z.record(z.string(), z.string()).optional(),
  transitionIn: TransitionSchema.optional(),
  transitionOut: TransitionSchema.optional(),
})

// エピソードメタ情報
export const EpisodeMetaSchema = z.object({
  episodeId: z.string().min(1),
  title: z.string().min(1),
})

// 解像度
export const ResolutionSchema = z.object({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
})

// タイトル画面設定
export const TitleScreenSchema = z.object({
  enabled: z.boolean().default(true),
  durationInSeconds: z.number().positive().default(3),
  subtitle: z.string().optional(),
  backgroundImage: z.string().optional(),
})

// エンディング設定
export const EndingSchema = z.object({
  enabled: z.boolean().default(true),
  durationInSeconds: z.number().positive().default(3),
  text: z.string().default('ご視聴ありがとうございました'),
  backgroundImage: z.string().optional(),
})

// シーン画像
export const SceneImageSchema = z.object({
  src: z.string(),
  startLineId: z.string(),
  endLineId: z.string(),
  position: z.enum(['center', 'left', 'right', 'background']).default('center'),
  x: z.number().optional(),
  y: z.number().optional(),
  scale: z.number().min(0.1).max(3).default(1),
  zIndex: z.number().int().min(0).max(100).default(1),
  transitionIn: TransitionSchema.optional(),
  transitionOut: TransitionSchema.optional(),
})

// 口パク設定
export const LipSyncConfigSchema = z.object({
  mode: z.enum(['amplitude', 'track']).default('amplitude'),
  sensitivity: z.number().min(0).max(2).default(1.0),
  openThreshold: z.number().min(0).max(1).default(0.6).optional(),
  smallThreshold: z.number().min(0).max(1).default(0.3).optional(),
  smoothingFrames: z.number().int().min(1).max(20).default(3).optional(),
  trackPath: z.string().optional(),
})

// 目パチ設定
export const BlinkConfigSchema = z.object({
  mode: z.enum(['auto', 'track']).default('auto'),
  intervalMinSec: z.number().positive().default(2.0),
  intervalMaxSec: z.number().positive().default(5.0),
  blinkDurMs: z.number().int().positive().default(120),
  seed: z.string().optional(),
  trackPath: z.string().optional(),
})

// 表情別アセット定義
export const ExpressionAssetsSchema = z.object({
  base: z.string().optional(),
  eyes: z.object({
    open: z.string(),
    blink: z.string(),
  }).optional(),
  mouth: z.object({
    close: z.string(),
    open: z.string(),
  }).optional(),
})

// キャラクターアセット
export const CharacterAssetsSchema = z.object({
  base: z.string(),
  eyes: z.object({
    open: z.string(),
    half: z.string().optional(),
    blink: z.string(),
    // 表情別の目（オプション）
    happy: z.string().optional(),
    sad: z.string().optional(),
    angry: z.string().optional(),
    surprised: z.string().optional(),
  }),
  mouth: z.object({
    close: z.string(),
    small: z.string().optional(),
    open: z.string(),
    // 表情別の口（オプション）
    happy: z.string().optional(),
    sad: z.string().optional(),
    angry: z.string().optional(),
  }),
  // 表情別のアセットセット（オプション）
  expressions: z.record(z.string(), ExpressionAssetsSchema).optional(),
})

// キャラクターレイアウト
export const CharacterLayoutSchema = z.object({
  anchor: z.enum(['topLeft', 'topRight', 'bottomLeft', 'bottomRight', 'center']).default('bottomLeft'),
  x: z.number().default(140),
  y: z.number().default(980),
  scale: z.number().min(0.1).max(10).default(0.9),
  zIndex: z.number().int().min(0).max(100).default(5),
})

// キャラクターデフォルト設定
export const CharacterDefaultsSchema = z.object({
  expression: z.string().default('neutral'),
  blink: BlinkConfigSchema.default({ mode: 'auto' }),
  lipSync: LipSyncConfigSchema.default({ mode: 'amplitude' }),
})

// キャラクター定義
export const CharacterSchema = z.object({
  id: z.string().min(1),
  displayName: z.string(),
  color: z.string().optional(),
  assets: CharacterAssetsSchema,
  layout: CharacterLayoutSchema.default({}),
  defaults: CharacterDefaultsSchema.default({}),
})

// ========================================
// BGM・効果音
// ========================================

export const BgmSchema = z.object({
  id: z.string().optional(),
  src: z.string(),
  volume: z.number().min(0).max(1).default(0.3),
  loop: z.boolean().default(true),
  fadeInSeconds: z.number().min(0).default(0),
  fadeOutSeconds: z.number().min(0).default(0),
  startLineId: z.string().optional(),
  endLineId: z.string().optional(),
})

export const SoundEffectTriggerSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('lineStart'),
    lineId: z.string(),
  }),
  z.object({
    type: z.literal('timestamp'),
    seconds: z.number().min(0),
  }),
  z.object({
    type: z.literal('sceneImageStart'),
    sceneImageIndex: z.number().int().min(0),
  }),
])

export const SoundEffectSchema = z.object({
  id: z.string().optional(),
  src: z.string(),
  volume: z.number().min(0).max(1).default(0.8),
  trigger: SoundEffectTriggerSchema,
})

// ========================================
// 表情
// ========================================

export const ExpressionSchema = z.enum([
  'neutral', 'happy', 'sad', 'angry', 'surprised',
  'thinking', 'smug', 'embarrassed',
]).default('neutral')

// ========================================
// 字幕設定
// ========================================

// 字幕設定
export const SubtitleConfigSchema = z.object({
  // 位置設定
  position: z.enum(['bottom', 'top']).default('bottom'),
  paddingBottom: z.number().min(0).max(500).default(100),
  paddingTop: z.number().min(0).max(500).default(100),
  maxWidth: z.string().default('80%'),
  // ボックススタイル
  backgroundColor: z.string().default('rgba(0, 0, 0, 0.7)'),
  paddingVertical: z.number().min(0).max(100).default(20),
  paddingHorizontal: z.number().min(0).max(200).default(40),
  borderRadius: z.number().min(0).max(50).default(10),
  // テキストスタイル
  fontFamily: z.string().default("'Noto Sans JP', sans-serif"),
  fontSize: z.number().min(10).max(100).default(36),
  textColor: z.string().default('#FFFFFF'),
  lineHeight: z.number().min(1).max(3).default(1.4),
  // 話者名スタイル
  showSpeakerName: z.boolean().default(true),
  speakerFontSize: z.number().min(10).max(60).default(24),
  speakerMarginBottom: z.number().min(0).max(50).default(10),
})

// スタイル設定
export const StyleSchema = z.object({
  backgroundColor: z.string().default('#1a1a2e'),
  backgroundImage: z.string().optional(),
  subtitle: SubtitleConfigSchema.optional(),
  characterIdleOpacity: z.number().min(0).max(1).optional().describe('喋っていないキャラクターの透明度（0-1、デフォルト0.6、1で常に不透明）'),
})

// Episode Spec 全体
export const EpisodePropsSchema = z.object({
  meta: EpisodeMetaSchema,
  fps: z.number().int().positive().default(30),
  resolution: ResolutionSchema,
  lines: z.array(LineSchema).min(1),
  sceneImages: z.array(SceneImageSchema).optional(),
  titleScreen: TitleScreenSchema.optional(),
  ending: EndingSchema.optional(),
  characters: z.array(CharacterSchema).optional(),
  style: StyleSchema.optional(),
  bgm: z.union([BgmSchema, z.array(BgmSchema)]).optional(),
  soundEffects: z.array(SoundEffectSchema).optional(),
  transitions: GlobalTransitionsSchema.optional(),
})

// 型のエクスポート
export type Image = z.infer<typeof ImageSchema>
export type ImageWithTransition = z.infer<typeof ImageWithTransitionSchema>
export type SubtitleSegment = z.infer<typeof SubtitleSegmentSchema>
export type ImageSegment = z.infer<typeof ImageSegmentSchema>
export type Line = z.infer<typeof LineSchema>
export type EpisodeMeta = z.infer<typeof EpisodeMetaSchema>
export type Resolution = z.infer<typeof ResolutionSchema>
export type TitleScreen = z.infer<typeof TitleScreenSchema>
export type Ending = z.infer<typeof EndingSchema>
export type SceneImage = z.infer<typeof SceneImageSchema>
export type LipSyncConfig = z.infer<typeof LipSyncConfigSchema>
export type BlinkConfig = z.infer<typeof BlinkConfigSchema>
export type ExpressionAssets = z.infer<typeof ExpressionAssetsSchema>
export type CharacterAssets = z.infer<typeof CharacterAssetsSchema>
export type CharacterLayout = z.infer<typeof CharacterLayoutSchema>
export type CharacterDefaults = z.infer<typeof CharacterDefaultsSchema>
export type Character = z.infer<typeof CharacterSchema>
export type Actor = z.infer<typeof ActorSchema>
export type SubtitleConfig = z.infer<typeof SubtitleConfigSchema>
export type Style = z.infer<typeof StyleSchema>
export type TransitionType = z.infer<typeof TransitionTypeSchema>
export type Transition = z.infer<typeof TransitionSchema>
export type GlobalTransitions = z.infer<typeof GlobalTransitionsSchema>
export type Bgm = z.infer<typeof BgmSchema>
export type SoundEffectTrigger = z.infer<typeof SoundEffectTriggerSchema>
export type SoundEffect = z.infer<typeof SoundEffectSchema>
export type Expression = z.infer<typeof ExpressionSchema>
export type EpisodeProps = z.infer<typeof EpisodePropsSchema>

/**
 * episode.json をバリデーションしてパースする
 */
export function parseEpisodeProps(data: unknown): EpisodeProps {
  return EpisodePropsSchema.parse(data)
}

/**
 * episode.json をバリデーション（エラー時はnullを返す）
 */
export function safeParseEpisodeProps(data: unknown): { success: true; data: EpisodeProps } | { success: false; error: z.ZodError } {
  return EpisodePropsSchema.safeParse(data)
}
