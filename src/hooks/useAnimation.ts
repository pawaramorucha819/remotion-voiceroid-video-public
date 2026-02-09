import { useCurrentFrame, useVideoConfig, interpolate, spring, Easing } from "remotion";
import {
  Animation,
  PropertyAnimation,
  Easing as EasingType,
  SpringConfig,
  Line,
} from "../schema";

/**
 * ラインフレーム情報
 */
export interface LineFrame {
  line: Line;
  startFrame: number;
  endFrame: number;
}

/**
 * アニメーションコンテキスト
 */
export interface AnimationContext {
  lineFrames: LineFrame[];
  fps: number;
}

/**
 * アニメーション計算結果
 */
export interface AnimatedValues {
  x?: number;
  y?: number;
  scale?: number;
  opacity?: number;
  rotation?: number;
}

/**
 * イージング名をRemotionのEasing関数に変換
 */
function getEasingFunction(easing: EasingType | undefined): ((t: number) => number) | undefined {
  switch (easing) {
    case "linear":
      return Easing.linear;
    case "easeIn":
      return Easing.in(Easing.ease);
    case "easeOut":
      return Easing.out(Easing.ease);
    case "easeInOut":
      return Easing.inOut(Easing.ease);
    case "spring":
      return undefined; // Springは別途処理
    default:
      return Easing.out(Easing.ease); // デフォルトはeaseOut
  }
}

/**
 * アニメーションのフレーム範囲を計算
 */
function calculateAnimationFrames(
  timing: Animation["timing"],
  context: AnimationContext
): { startFrame: number; endFrame: number } {
  const { lineFrames, fps } = context;

  // 開始ラインを検索
  const startLineFrame = lineFrames.find((lf) => lf.line.id === timing.startLineId);
  if (!startLineFrame) {
    // 開始ラインが見つからない場合は無効なフレーム範囲を返す
    return { startFrame: -1, endFrame: -1 };
  }

  // 開始フレーム = 開始ラインの開始フレーム + オフセット
  const startOffset = timing.startOffset ?? 0;
  const startFrame = startLineFrame.startFrame + Math.floor(startOffset * fps);

  let endFrame: number;

  if (timing.endLineId) {
    // 終了ラインが指定されている場合
    const endLineFrame = lineFrames.find((lf) => lf.line.id === timing.endLineId);
    if (endLineFrame) {
      endFrame = endLineFrame.endFrame;
    } else {
      // 終了ラインが見つからない場合はdurationInSecondsを使用
      const duration = timing.durationInSeconds ?? 1;
      endFrame = startFrame + Math.floor(duration * fps);
    }
  } else if (timing.durationInSeconds) {
    // durationInSecondsが指定されている場合
    endFrame = startFrame + Math.floor(timing.durationInSeconds * fps);
  } else {
    // デフォルト: 開始ラインの終了まで
    endFrame = startLineFrame.endFrame;
  }

  return { startFrame, endFrame };
}

/**
 * 単一プロパティのアニメーション値を計算
 */
function animateProperty(
  prop: PropertyAnimation,
  localFrame: number,
  durationInFrames: number,
  fps: number
): number {
  const easing = prop.easing ?? "easeOut";

  if (easing === "spring") {
    // Springアニメーション
    const config: SpringConfig = prop.springConfig ?? {
      damping: 100,
      stiffness: 200,
      mass: 1,
    };

    const progress = spring({
      frame: localFrame,
      fps,
      config: {
        damping: config.damping ?? 100,
        stiffness: config.stiffness ?? 200,
        mass: config.mass ?? 1,
      },
      durationInFrames,
    });

    // from から to へ線形補間
    return prop.from + (prop.to - prop.from) * progress;
  }

  // 通常のイージング
  const easingFn = getEasingFunction(easing);

  return interpolate(localFrame, [0, durationInFrames], [prop.from, prop.to], {
    easing: easingFn,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

/**
 * アニメーションを計算するフック
 *
 * @param animations - 適用するアニメーションの配列
 * @param context - アニメーションコンテキスト（lineFrames, fps）
 * @param baseValues - ベースとなる値（アニメーションがない場合の値）
 * @param globalFrameOffset - Sequence内のローカルフレームをグローバルフレームに変換するためのオフセット
 * @returns アニメーション適用後の値
 */
export function useAnimations(
  animations: Animation[],
  context: AnimationContext,
  baseValues: AnimatedValues,
  globalFrameOffset: number = 0
): AnimatedValues {
  const localFrame = useCurrentFrame();
  const frame = localFrame + globalFrameOffset; // グローバルフレームに変換
  const { fps } = useVideoConfig();

  // ベース値をコピー
  let result: AnimatedValues = { ...baseValues };

  // 各アニメーションを適用
  for (const animation of animations) {
    const { startFrame, endFrame } = calculateAnimationFrames(animation.timing, context);

    // 無効なフレーム範囲はスキップ
    if (startFrame < 0 || endFrame < 0) {
      continue;
    }

    // アニメーションがアクティブかチェック
    if (frame < startFrame || frame > endFrame) {
      continue;
    }

    const localFrame = frame - startFrame;
    const durationInFrames = endFrame - startFrame;

    // 各プロパティをアニメーション
    for (const prop of animation.properties) {
      const animatedValue = animateProperty(prop, localFrame, durationInFrames, fps);

      switch (prop.property) {
        case "x":
          result.x = animatedValue;
          break;
        case "y":
          result.y = animatedValue;
          break;
        case "scale":
          result.scale = animatedValue;
          break;
        case "opacity":
          result.opacity = animatedValue;
          break;
        case "rotation":
          result.rotation = animatedValue;
          break;
      }
    }
  }

  return result;
}

/**
 * 特定ターゲットタイプのアニメーションをフィルタリング
 */
export function filterAnimationsByTarget(
  animations: Animation[] | undefined,
  type: "character",
  characterId: string
): Animation[];
export function filterAnimationsByTarget(
  animations: Animation[] | undefined,
  type: "sceneImage",
  sceneImageIndex: number
): Animation[];
export function filterAnimationsByTarget(
  animations: Animation[] | undefined,
  type: "lineImage",
  lineId: string
): Animation[];
export function filterAnimationsByTarget(
  animations: Animation[] | undefined,
  type: "character" | "sceneImage" | "lineImage",
  id: string | number
): Animation[] {
  if (!animations) return [];

  return animations.filter((a) => {
    if (a.target.type !== type) return false;

    switch (a.target.type) {
      case "character":
        return a.target.characterId === id;
      case "sceneImage":
        return a.target.sceneImageIndex === id;
      case "lineImage":
        return a.target.lineId === id;
      default:
        return false;
    }
  });
}
