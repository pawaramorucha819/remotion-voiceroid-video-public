import React from "react";
import { interpolate, useCurrentFrame } from "remotion";

// トランジション設定の型
interface TransitionConfig {
  type:
    | "none"
    | "fadeIn"
    | "fadeOut"
    | "crossDissolve"
    | "slideLeft"
    | "slideRight"
    | "slideUp"
    | "slideDown"
    | "wipeLeft"
    | "wipeRight"
    | "zoomIn"
    | "zoomOut"
    | "blur";
  durationSeconds: number;
  easing?: "linear" | "easeIn" | "easeOut" | "easeInOut";
}

interface TransitionProps {
  children: React.ReactNode;
  transitionIn?: TransitionConfig;
  transitionOut?: TransitionConfig;
  durationInFrames: number;
  fps: number;
}

// イージング関数を取得
function getEasingConfig(easing?: string): {
  easing?: (x: number) => number;
} {
  switch (easing) {
    case "easeIn":
      return { easing: (x: number) => x * x };
    case "easeOut":
      return { easing: (x: number) => 1 - Math.pow(1 - x, 2) };
    case "easeInOut":
      return {
        easing: (x: number) =>
          x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2,
      };
    case "linear":
    default:
      return {};
  }
}

// トランジション効果を計算
function calculateTransitionStyle(
  frame: number,
  transition: TransitionConfig,
  fps: number,
  isIn: boolean,
  totalFrames: number
): React.CSSProperties {
  const transitionFrames = Math.round(transition.durationSeconds * fps);

  // 開始・終了フレームを計算
  let startFrame: number;
  let endFrame: number;

  if (isIn) {
    startFrame = 0;
    endFrame = Math.min(transitionFrames, totalFrames);
  } else {
    startFrame = Math.max(0, totalFrames - transitionFrames);
    endFrame = totalFrames;
  }

  // フレームが範囲外なら効果なし
  if (frame < startFrame || frame > endFrame) {
    if (isIn && frame >= endFrame) {
      return {}; // トランジション完了後は通常表示
    }
    if (!isIn && frame <= startFrame) {
      return {}; // トランジション開始前は通常表示
    }
  }

  const easingConfig = getEasingConfig(transition.easing);

  // 進捗を計算（0〜1）
  let progress: number;
  if (isIn) {
    progress = interpolate(frame, [startFrame, endFrame], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      ...easingConfig,
    });
  } else {
    progress = interpolate(frame, [startFrame, endFrame], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      ...easingConfig,
    });
  }

  // トランジション種別ごとにスタイルを生成
  switch (transition.type) {
    case "none":
      return {};

    case "fadeIn":
    case "fadeOut":
    case "crossDissolve":
      return {
        opacity: progress,
      };

    case "slideLeft":
      return {
        transform: `translateX(${(1 - progress) * 100}%)`,
        opacity: progress,
      };

    case "slideRight":
      return {
        transform: `translateX(${(1 - progress) * -100}%)`,
        opacity: progress,
      };

    case "slideUp":
      return {
        transform: `translateY(${(1 - progress) * 100}%)`,
        opacity: progress,
      };

    case "slideDown":
      return {
        transform: `translateY(${(1 - progress) * -100}%)`,
        opacity: progress,
      };

    case "wipeLeft":
      return {
        clipPath: `inset(0 ${(1 - progress) * 100}% 0 0)`,
      };

    case "wipeRight":
      return {
        clipPath: `inset(0 0 0 ${(1 - progress) * 100}%)`,
      };

    case "zoomIn":
      return {
        transform: `scale(${0.8 + progress * 0.2})`,
        opacity: progress,
      };

    case "zoomOut":
      return {
        transform: `scale(${1.2 - progress * 0.2})`,
        opacity: progress,
      };

    case "blur":
      const blurAmount = (1 - progress) * 10;
      return {
        filter: `blur(${blurAmount}px)`,
        opacity: progress,
      };

    default:
      return {};
  }
}

/**
 * トランジション効果ラッパーコンポーネント
 * 子要素にフェード、スライド、ワイプなどのトランジション効果を適用
 */
export function Transition({
  children,
  transitionIn,
  transitionOut,
  durationInFrames,
  fps,
}: TransitionProps): React.ReactElement {
  const frame = useCurrentFrame();

  // トランジションスタイルを計算
  let style: React.CSSProperties = {};

  // 入場トランジション
  if (transitionIn && transitionIn.type !== "none") {
    const inStyle = calculateTransitionStyle(
      frame,
      transitionIn,
      fps,
      true,
      durationInFrames
    );
    style = { ...style, ...inStyle };
  }

  // 退場トランジション
  if (transitionOut && transitionOut.type !== "none") {
    const outStyle = calculateTransitionStyle(
      frame,
      transitionOut,
      fps,
      false,
      durationInFrames
    );
    // 退場トランジション中は退場スタイルを優先
    const transitionOutFrames = Math.round(transitionOut.durationSeconds * fps);
    if (frame >= durationInFrames - transitionOutFrames) {
      style = { ...style, ...outStyle };
    }
  }

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/**
 * トランジション効果を適用したスタイルを取得するユーティリティ
 */
export function useTransitionStyle(
  transitionIn?: TransitionConfig,
  transitionOut?: TransitionConfig,
  durationInFrames?: number,
  fps?: number
): React.CSSProperties {
  const frame = useCurrentFrame();

  if (!fps || !durationInFrames) {
    return {};
  }

  let style: React.CSSProperties = {};

  if (transitionIn && transitionIn.type !== "none") {
    const inStyle = calculateTransitionStyle(
      frame,
      transitionIn,
      fps,
      true,
      durationInFrames
    );
    style = { ...style, ...inStyle };
  }

  if (transitionOut && transitionOut.type !== "none") {
    const transitionOutFrames = Math.round(transitionOut.durationSeconds * fps);
    if (frame >= durationInFrames - transitionOutFrames) {
      const outStyle = calculateTransitionStyle(
        frame,
        transitionOut,
        fps,
        false,
        durationInFrames
      );
      style = { ...style, ...outStyle };
    }
  }

  return style;
}
