// Zodスキーマから型を再エクスポート
export type {
  Image,
  Line,
  EpisodeMeta,
  Resolution,
  TitleScreen,
  Ending,
  SceneImage,
  LipSyncConfig,
  BlinkConfig,
  CharacterAssets,
  CharacterLayout,
  CharacterDefaults,
  Character,
  Actor,
  Style,
  EpisodeProps,
} from "./schema";

// 話者IDの型定義
export type SpeakerId =
  // AI.VOICE2系
  | "aoi"
  | "akane"
  | "yukari"
  // VOICEBOX系
  | "zundamon"
  | "metan"
  | "tsumugi"
  | "ankomon"
  | "zunko"
  // その他（拡張用）
  | string;
