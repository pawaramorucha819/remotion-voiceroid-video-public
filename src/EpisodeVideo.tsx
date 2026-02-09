import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import { EpisodeProps, Line, TitleScreen, Ending, Image, ImageSegment, SceneImage, Character, Style, SubtitleConfig, Animation, Bgm, SoundEffect, GlobalTransitions, Transition } from "./schema";
import { Transition as TransitionComponent, useTransitionStyle } from "./components/Transition";
import { CharacterSprite } from "./components/CharacterSprite";
import { useCharacterState } from "./hooks/useCharacterState";
import { useAnimations, filterAnimationsByTarget, AnimationContext, LineFrame } from "./hooks/useAnimation";
import { BgmPlayer } from "./components/BgmPlayer";
import { SoundEffectPlayer } from "./components/SoundEffectPlayer";

const SPEAKER_COLORS: Record<string, string> = {
  // AI.VOICE2系
  aoi: "#4A90D9",
  akane: "#D94A4A",
  yukari: "#E8A0C8",
  // VOICEBOX系
  zundamon: "#7ED957",
  metan: "#E85DA8",
  tsumugi: "#F5A623",
  ankomon: "#8B4513",
  zunko: "#7ED957",
};

const SPEAKER_NAMES: Record<string, string> = {
  // AI.VOICE2系
  aoi: "琴葉 葵",
  akane: "琴葉 茜",
  yukari: "結月ゆかり",
  // VOICEBOX系
  zundamon: "ずんだもん",
  metan: "四国めたん",
  tsumugi: "春日部つむぎ",
  ankomon: "あんこもん",
  zunko: "東北ずん子",
};

// タイトル画面コンポーネント（トランジション対応）
interface TitleScreenProps {
  title: string;
  subtitle?: string;
  backgroundImage?: string;
  transitionOut?: Transition;
}

const TitleScreenComponent: React.FC<TitleScreenProps> = ({
  title,
  subtitle,
  backgroundImage,
  transitionOut,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // デフォルトのフェード（トランジション指定がない場合）
  const defaultOpacity = interpolate(frame, [0, 15, durationInFrames - 15, durationInFrames], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // トランジションスタイル（終了時のみ）
  const transitionStyle = useTransitionStyle(
    undefined,
    transitionOut ? {
      type: transitionOut.type as "none" | "fadeIn" | "fadeOut" | "crossDissolve" | "slideLeft" | "slideRight" | "slideUp" | "slideDown" | "wipeLeft" | "wipeRight" | "zoomIn" | "zoomOut" | "blur",
      durationSeconds: transitionOut.durationSeconds,
      easing: transitionOut.easing as "linear" | "easeIn" | "easeOut" | "easeInOut" | undefined,
    } : undefined,
    durationInFrames,
    fps
  );

  const titleScale = spring({
    frame,
    fps,
    config: { damping: 100, stiffness: 200, mass: 0.5 },
  });

  // トランジションがある場合はトランジションスタイルのopacityを使用、ない場合はデフォルト
  const hasTransition = transitionOut && transitionOut.type !== "none";
  const fadeInOpacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#1a1a2e",
        justifyContent: "center",
        alignItems: "center",
        ...transitionStyle,
      }}
    >
      {backgroundImage && (
        <AbsoluteFill>
          <Img
            src={staticFile(backgroundImage)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: 0.3,
            }}
          />
        </AbsoluteFill>
      )}
      <div
        style={{
          opacity: hasTransition ? fadeInOpacity : defaultOpacity,
          transform: `scale(${titleScale})`,
          textAlign: "center",
        }}
      >
        <h1
          style={{
            color: "#FFFFFF",
            fontSize: 72,
            fontWeight: "bold",
            textShadow: "0 4px 20px rgba(0, 0, 0, 0.5)",
            margin: 0,
          }}
        >
          {title}
        </h1>
        {subtitle && (
          <p
            style={{
              color: "#CCCCCC",
              fontSize: 32,
              marginTop: 20,
            }}
          >
            {subtitle}
          </p>
        )}
      </div>
    </AbsoluteFill>
  );
};

// エンディングコンポーネント（トランジション対応）
interface EndingProps {
  text: string;
  backgroundImage?: string;
  transitionIn?: Transition;
}

const EndingComponent: React.FC<EndingProps> = ({ text, backgroundImage, transitionIn }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // デフォルトのフェード
  const defaultOpacity = interpolate(frame, [0, 20, durationInFrames - 20, durationInFrames], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // トランジションスタイル（開始時のみ）
  const transitionStyle = useTransitionStyle(
    transitionIn ? {
      type: transitionIn.type as "none" | "fadeIn" | "fadeOut" | "crossDissolve" | "slideLeft" | "slideRight" | "slideUp" | "slideDown" | "wipeLeft" | "wipeRight" | "zoomIn" | "zoomOut" | "blur",
      durationSeconds: transitionIn.durationSeconds,
      easing: transitionIn.easing as "linear" | "easeIn" | "easeOut" | "easeInOut" | undefined,
    } : undefined,
    undefined,
    durationInFrames,
    fps
  );

  // トランジションがある場合はトランジションスタイルのopacityを使用
  const hasTransition = transitionIn && transitionIn.type !== "none";
  const fadeOutOpacity = interpolate(frame, [durationInFrames - 20, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#1a1a2e",
        justifyContent: "center",
        alignItems: "center",
        ...transitionStyle,
      }}
    >
      {backgroundImage && (
        <AbsoluteFill>
          <Img
            src={staticFile(backgroundImage)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: 0.3,
            }}
          />
        </AbsoluteFill>
      )}
      <div
        style={{
          opacity: hasTransition ? fadeOutOpacity : defaultOpacity,
          textAlign: "center",
        }}
      >
        <p
          style={{
            color: "#FFFFFF",
            fontSize: 48,
            textShadow: "0 2px 10px rgba(0, 0, 0, 0.5)",
          }}
        >
          {text}
        </p>
      </div>
    </AbsoluteFill>
  );
};

// 画像表示コンポーネント（トランジション対応）
interface LineImageProps {
  image: Image & {
    transitionIn?: Transition;
    transitionOut?: Transition;
  };
  fps: number;
}

const LineImage: React.FC<LineImageProps> = ({ image, fps }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  // 画像が無い場合は何も表示しない
  if (!image.src) return null;

  // トランジションスタイルを計算
  const transitionStyle = useTransitionStyle(
    image.transitionIn ? {
      type: image.transitionIn.type as "none" | "fadeIn" | "fadeOut" | "crossDissolve" | "slideLeft" | "slideRight" | "slideUp" | "slideDown" | "wipeLeft" | "wipeRight" | "zoomIn" | "zoomOut" | "blur",
      durationSeconds: image.transitionIn.durationSeconds,
      easing: image.transitionIn.easing as "linear" | "easeIn" | "easeOut" | "easeInOut" | undefined,
    } : undefined,
    image.transitionOut ? {
      type: image.transitionOut.type as "none" | "fadeIn" | "fadeOut" | "crossDissolve" | "slideLeft" | "slideRight" | "slideUp" | "slideDown" | "wipeLeft" | "wipeRight" | "zoomIn" | "zoomOut" | "blur",
      durationSeconds: image.transitionOut.durationSeconds,
      easing: image.transitionOut.easing as "linear" | "easeIn" | "easeOut" | "easeInOut" | undefined,
    } : undefined,
    durationInFrames,
    fps
  );

  // デフォルトのフェード（トランジション指定がない場合）
  const defaultOpacity = (image.transitionIn || image.transitionOut)
    ? 1
    : interpolate(frame, [0, 10, durationInFrames - 10, durationInFrames], [0, 1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  const positionStyles: Record<string, React.CSSProperties> = {
    center: {
      justifyContent: "center",
      alignItems: "center",
    },
    left: {
      justifyContent: "center",
      alignItems: "flex-start",
      paddingLeft: 100,
    },
    right: {
      justifyContent: "center",
      alignItems: "flex-end",
      paddingRight: 100,
    },
    background: {
      justifyContent: "center",
      alignItems: "center",
    },
  };

  const isBackground = image.position === "background";

  return (
    <AbsoluteFill
      style={{
        ...positionStyles[image.position || "center"],
        zIndex: image.zIndex ?? (isBackground ? 0 : 1),
        ...transitionStyle,
      }}
    >
      <Img
        src={staticFile(image.src)}
        style={{
          maxWidth: isBackground ? "100%" : "60%",
          maxHeight: isBackground ? "100%" : "50%",
          objectFit: isBackground ? "cover" : "contain",
          transform: [
            image.x || image.y ? `translate(${image.x || 0}px, ${image.y || 0}px)` : null,
            `scale(${image.scale || 1})`,
          ].filter(Boolean).join(" "),
          opacity: isBackground ? 0.5 * defaultOpacity : defaultOpacity,
        }}
      />
    </AbsoluteFill>
  );
};

// 画像セグメント表示コンポーネント（分割表示対応）
interface LineImageWithSegmentsProps {
  line: Line;
  fps: number;
}

const LineImageWithSegments: React.FC<LineImageWithSegmentsProps> = ({ line, fps }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  // 現在表示する画像を決定
  const getCurrentImage = (): (Image & { transitionIn?: Transition; transitionOut?: Transition }) | null => {
    const segments = line.imageSegments;

    // imageSegmentsがある場合はそちらを優先
    if (segments && segments.length > 0) {
      const currentSeconds = frame / fps;
      const lineDuration = line.durationInSeconds;

      // startSecondsが指定されているかチェック
      const hasExplicitTiming = segments.some(s => s.startSeconds !== undefined);

      let currentSegment: ImageSegment;

      if (hasExplicitTiming) {
        // 明示的なタイミング指定がある場合
        const sortedSegments = [...segments].sort((a, b) => (a.startSeconds ?? 0) - (b.startSeconds ?? 0));
        currentSegment = sortedSegments[0];
        for (const segment of sortedSegments) {
          if ((segment.startSeconds ?? 0) <= currentSeconds) {
            currentSegment = segment;
          } else {
            break;
          }
        }
      } else {
        // 均等分割
        const segmentDuration = lineDuration / segments.length;
        const segmentIndex = Math.min(
          Math.floor(currentSeconds / segmentDuration),
          segments.length - 1
        );
        currentSegment = segments[segmentIndex];
      }

      // セグメントからImage形式に変換
      // セグメントで指定されていない項目はline.imageから継承
      const baseImage = line.image;
      return {
        src: currentSegment.src,
        position: currentSegment.position ?? baseImage?.position ?? "center",
        x: currentSegment.x ?? baseImage?.x,
        y: currentSegment.y ?? baseImage?.y,
        scale: currentSegment.scale ?? baseImage?.scale ?? 1,
        zIndex: currentSegment.zIndex ?? baseImage?.zIndex ?? 1,
      };
    }

    // imageSegmentsがない場合はline.imageを使用
    if (line.image) {
      return line.image;
    }

    return null;
  };

  const currentImage = getCurrentImage();

  if (!currentImage) return null;

  return <LineImage image={currentImage} fps={fps} />;
};

// 字幕コンポーネント
interface SubtitleProps {
  line: Line;
  config?: SubtitleConfig;
  transitionIn?: Transition;
  transitionOut?: Transition;
  durationInFrames: number;
  fps: number;
}

// 字幕設定のデフォルト値
const DEFAULT_SUBTITLE_CONFIG: Required<SubtitleConfig> = {
  position: "bottom",
  paddingBottom: 100,
  paddingTop: 100,
  maxWidth: "80%",
  backgroundColor: "rgba(0, 0, 0, 0.7)",
  paddingVertical: 20,
  paddingHorizontal: 40,
  borderRadius: 10,
  fontFamily: "'Noto Sans JP', sans-serif",
  fontSize: 36,
  textColor: "#FFFFFF",
  lineHeight: 1.4,
  showSpeakerName: true,
  speakerFontSize: 24,
  speakerMarginBottom: 10,
};

const Subtitle: React.FC<SubtitleProps> = ({ line, config, transitionIn, transitionOut, durationInFrames, fps }) => {
  const frame = useCurrentFrame();

  // 設定をマージ（デフォルト値と渡された設定）
  const c = { ...DEFAULT_SUBTITLE_CONFIG, ...config };

  // 字幕セグメントから現在表示するテキストを決定
  const getCurrentSubtitleText = (): string => {
    const segments = line.subtitleSegments;
    if (!segments || segments.length === 0) {
      return line.text;
    }

    const currentSeconds = frame / fps;
    const lineDuration = line.durationInSeconds;

    // startSecondsが指定されているかチェック
    const hasExplicitTiming = segments.some(s => s.startSeconds !== undefined);

    if (hasExplicitTiming) {
      // 明示的なタイミング指定がある場合
      // startSecondsでソートして、現在時刻以前で最も遅いセグメントを選択
      const sortedSegments = [...segments].sort((a, b) => (a.startSeconds ?? 0) - (b.startSeconds ?? 0));
      let currentSegment = sortedSegments[0];
      for (const segment of sortedSegments) {
        if ((segment.startSeconds ?? 0) <= currentSeconds) {
          currentSegment = segment;
        } else {
          break;
        }
      }
      return currentSegment.text;
    } else {
      // 均等分割
      const segmentDuration = lineDuration / segments.length;
      const segmentIndex = Math.min(
        Math.floor(currentSeconds / segmentDuration),
        segments.length - 1
      );
      return segments[segmentIndex].text;
    }
  };

  const subtitleText = getCurrentSubtitleText();

  // 位置スタイル
  const positionStyle: React.CSSProperties =
    c.position === "top"
      ? {
          justifyContent: "flex-start",
          alignItems: "center",
          paddingTop: c.paddingTop,
        }
      : {
          justifyContent: "flex-end",
          alignItems: "center",
          paddingBottom: c.paddingBottom,
        };

  // トランジションスタイル
  const transitionStyle = useTransitionStyle(
    transitionIn ? {
      type: transitionIn.type as "none" | "fadeIn" | "fadeOut" | "crossDissolve" | "slideLeft" | "slideRight" | "slideUp" | "slideDown" | "wipeLeft" | "wipeRight" | "zoomIn" | "zoomOut" | "blur",
      durationSeconds: transitionIn.durationSeconds,
      easing: transitionIn.easing as "linear" | "easeIn" | "easeOut" | "easeInOut" | undefined,
    } : undefined,
    transitionOut ? {
      type: transitionOut.type as "none" | "fadeIn" | "fadeOut" | "crossDissolve" | "slideLeft" | "slideRight" | "slideUp" | "slideDown" | "wipeLeft" | "wipeRight" | "zoomIn" | "zoomOut" | "blur",
      durationSeconds: transitionOut.durationSeconds,
      easing: transitionOut.easing as "linear" | "easeIn" | "easeOut" | "easeInOut" | undefined,
    } : undefined,
    durationInFrames,
    fps
  );

  // デフォルトのフェード（トランジション指定がない場合）
  const defaultOpacity = (transitionIn || transitionOut)
    ? 1
    : Math.min(1, frame / 10) * Math.min(1, (durationInFrames - frame) / 10 + 1);

  return (
    <AbsoluteFill
      style={{
        ...positionStyle,
        zIndex: 10,
        ...transitionStyle,
      }}
    >
      <div
        style={{
          backgroundColor: c.backgroundColor,
          padding: `${c.paddingVertical}px ${c.paddingHorizontal}px`,
          borderRadius: c.borderRadius,
          maxWidth: c.maxWidth,
          fontFamily: c.fontFamily,
          opacity: defaultOpacity,
        }}
      >
        {c.showSpeakerName && (
          <div
            style={{
              color: SPEAKER_COLORS[line.speaker] || c.textColor,
              fontSize: c.speakerFontSize,
              fontWeight: "bold",
              marginBottom: c.speakerMarginBottom,
            }}
          >
            {SPEAKER_NAMES[line.speaker] || line.speaker}
          </div>
        )}
        <div
          style={{
            color: c.textColor,
            fontSize: c.fontSize,
            lineHeight: c.lineHeight,
            whiteSpace: "pre-line",
          }}
        >
          {subtitleText}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// シーン画像コンポーネント（複数セリフ間で継続表示）
interface SceneImageDisplayProps {
  sceneImage: SceneImage;
  sceneImageIndex: number;
  animations?: Animation[];
  animationContext?: AnimationContext;
  globalFrameOffset?: number; // Sequence開始フレーム（グローバルフレーム計算用）
  transitionIn?: Transition;
  transitionOut?: Transition;
  fps: number;
}

const SceneImageDisplay: React.FC<SceneImageDisplayProps> = ({
  sceneImage,
  sceneImageIndex,
  animations,
  animationContext,
  globalFrameOffset = 0,
  transitionIn,
  transitionOut,
  fps,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  // トランジションスタイル
  const transitionStyle = useTransitionStyle(
    transitionIn ? {
      type: transitionIn.type as "none" | "fadeIn" | "fadeOut" | "crossDissolve" | "slideLeft" | "slideRight" | "slideUp" | "slideDown" | "wipeLeft" | "wipeRight" | "zoomIn" | "zoomOut" | "blur",
      durationSeconds: transitionIn.durationSeconds,
      easing: transitionIn.easing as "linear" | "easeIn" | "easeOut" | "easeInOut" | undefined,
    } : undefined,
    transitionOut ? {
      type: transitionOut.type as "none" | "fadeIn" | "fadeOut" | "crossDissolve" | "slideLeft" | "slideRight" | "slideUp" | "slideDown" | "wipeLeft" | "wipeRight" | "zoomIn" | "zoomOut" | "blur",
      durationSeconds: transitionOut.durationSeconds,
      easing: transitionOut.easing as "linear" | "easeIn" | "easeOut" | "easeInOut" | undefined,
    } : undefined,
    durationInFrames,
    fps
  );

  // 基本の透明度（フェードイン/アウト）- トランジション指定がない場合のデフォルト
  const baseOpacity = (transitionIn || transitionOut)
    ? 1
    : interpolate(frame, [0, 15, durationInFrames - 15, durationInFrames], [0, 1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  // アニメーション適用
  const sceneImageAnimations = animations
    ? filterAnimationsByTarget(animations, "sceneImage", sceneImageIndex)
    : [];

  const baseValues = {
    x: sceneImage.x || 0,
    y: sceneImage.y || 0,
    scale: sceneImage.scale || 1,
    opacity: 1,
    rotation: 0,
  };

  const animatedValues = animationContext && sceneImageAnimations.length > 0
    ? useAnimations(sceneImageAnimations, animationContext, baseValues, globalFrameOffset)
    : baseValues;

  const positionStyles: Record<string, React.CSSProperties> = {
    center: {
      justifyContent: "center",
      alignItems: "center",
    },
    left: {
      justifyContent: "center",
      alignItems: "flex-start",
      paddingLeft: 100,
    },
    right: {
      justifyContent: "center",
      alignItems: "flex-end",
      paddingRight: 100,
    },
    background: {
      justifyContent: "center",
      alignItems: "center",
    },
  };

  const isBackground = sceneImage.position === "background";

  // アニメーションによる透明度とベースの透明度を掛け合わせる
  const finalOpacity = baseOpacity * (animatedValues.opacity ?? 1);

  // transformを構築
  const transforms: string[] = [];
  if (animatedValues.x !== 0 || animatedValues.y !== 0) {
    transforms.push(`translate(${animatedValues.x ?? 0}px, ${animatedValues.y ?? 0}px)`);
  }
  transforms.push(`scale(${animatedValues.scale ?? sceneImage.scale ?? 1})`);
  if (animatedValues.rotation) {
    transforms.push(`rotate(${animatedValues.rotation}deg)`);
  }

  return (
    <AbsoluteFill
      style={{
        ...positionStyles[sceneImage.position || "center"],
        opacity: finalOpacity,
        zIndex: sceneImage.zIndex ?? (isBackground ? 0 : 1),
        ...transitionStyle,
      }}
    >
      <Img
        src={staticFile(sceneImage.src)}
        style={{
          maxWidth: isBackground ? "100%" : "60%",
          maxHeight: isBackground ? "100%" : "50%",
          objectFit: isBackground ? "cover" : "contain",
          transform: transforms.join(" "),
          opacity: isBackground ? 0.5 : 1,
        }}
      />
    </AbsoluteFill>
  );
};

// キャラクター表示コンポーネント（各セリフ用）
interface CharacterDisplayProps {
  character: Character;
  line: Line;
  speaking: boolean;
  animations?: Animation[];
  animationContext?: AnimationContext;
  globalFrameOffset?: number; // Sequence開始フレーム（グローバルフレーム計算用）
  expression?: string; // 表情（line.expressionから取得）
  idleOpacity?: number; // 喋っていない時の透明度
}

const CharacterDisplay: React.FC<CharacterDisplayProps> = ({
  character,
  line,
  speaking,
  animations,
  animationContext,
  globalFrameOffset = 0,
  expression,
  idleOpacity,
}) => {
  const characterState = useCharacterState({
    character,
    actor: line.actor,
    line,
    speaking,
  });

  // アニメーション適用
  const characterAnimations = animations
    ? filterAnimationsByTarget(animations, "character", character.id)
    : [];

  const baseValues = {
    x: character.layout?.x ?? 140,
    y: character.layout?.y ?? 980,
    scale: character.layout?.scale ?? 0.9,
    opacity: 1,
    rotation: 0,
  };

  const animatedValues = animationContext && characterAnimations.length > 0
    ? useAnimations(characterAnimations, animationContext, baseValues, globalFrameOffset)
    : baseValues;

  // アニメーション適用後のキャラクターレイアウト
  const animatedCharacter: Character = {
    ...character,
    layout: {
      ...character.layout,
      x: animatedValues.x ?? baseValues.x,
      y: animatedValues.y ?? baseValues.y,
      scale: animatedValues.scale ?? baseValues.scale,
    },
  };

  return (
    <div
      style={{
        opacity: animatedValues.opacity ?? 1,
        transform: animatedValues.rotation ? `rotate(${animatedValues.rotation}deg)` : undefined,
      }}
    >
      <CharacterSprite
        character={animatedCharacter}
        eyeState={characterState.eyeState}
        mouthState={characterState.mouthState}
        speaking={speaking}
        intensity={characterState.intensity}
        expression={expression}
        idleOpacity={idleOpacity}
      />
    </div>
  );
};

// メインコンポーネント
export const EpisodeVideo: React.FC<EpisodeProps> = ({
  meta,
  fps,
  lines,
  sceneImages,
  titleScreen,
  ending,
  characters,
  style,
  animations,
  bgm,
  soundEffects,
  transitions,
}) => {
  // スタイル設定のデフォルト値
  const styleConfig: Style = {
    backgroundColor: style?.backgroundColor ?? "#1a1a2e",
    backgroundImage: style?.backgroundImage,
    subtitle: style?.subtitle,
    characterIdleOpacity: style?.characterIdleOpacity,
  };

  // 字幕設定（style.subtitleから取得）
  const subtitleConfig = style?.subtitle;
  // デフォルト値の設定
  const titleConfig: TitleScreen = {
    enabled: titleScreen?.enabled ?? true,
    durationInSeconds: titleScreen?.durationInSeconds ?? 3,
    subtitle: titleScreen?.subtitle,
    backgroundImage: titleScreen?.backgroundImage,
  };

  const endingConfig: Ending = {
    enabled: ending?.enabled ?? true,
    durationInSeconds: ending?.durationInSeconds ?? 3,
    text: ending?.text ?? "ご視聴ありがとうございました",
    backgroundImage: ending?.backgroundImage,
  };

  const titleDurationInFrames = titleConfig.enabled
    ? Math.floor(titleConfig.durationInSeconds * fps)
    : 0;
  const endingDurationInFrames = endingConfig.enabled
    ? Math.floor(endingConfig.durationInSeconds * fps)
    : 0;

  // 各セリフの開始・終了フレームを計算（pauseAfterを考慮）
  const lineFrames: Array<{ line: Line; startFrame: number; endFrame: number }> = [];
  let currentFrame = titleDurationInFrames;
  for (const line of lines) {
    const durationInFrames = Math.floor(line.durationInSeconds * fps);
    const pauseFrames = Math.floor((line.pauseAfter ?? 0) * fps);
    lineFrames.push({
      line,
      startFrame: currentFrame,
      endFrame: currentFrame + durationInFrames,
    });
    // セリフの長さ + 無音時間を加算して次のセリフの開始位置を決定
    currentFrame += durationInFrames + pauseFrames;
  }

  // シーン画像の開始・終了フレームを計算
  const sceneImageFrames: Array<{ sceneImage: SceneImage; startFrame: number; durationInFrames: number }> = [];
  if (sceneImages) {
    for (const sceneImage of sceneImages) {
      const startLineFrame = lineFrames.find((lf) => lf.line.id === sceneImage.startLineId);
      const endLineFrame = lineFrames.find((lf) => lf.line.id === sceneImage.endLineId);

      if (startLineFrame && endLineFrame) {
        sceneImageFrames.push({
          sceneImage,
          startFrame: startLineFrame.startFrame,
          durationInFrames: endLineFrame.endFrame - startLineFrame.startFrame,
        });
      }
    }
  }

  const totalLinesEndFrame = currentFrame;

  // アニメーションコンテキスト
  const animationContext: AnimationContext = {
    lineFrames,
    fps,
  };

  // 現在話しているセリフを判定するためのヘルパー
  const getCurrentSpeakingLineId = (frame: number): string | null => {
    const currentLine = lineFrames.find(
      (lf) => frame >= lf.startFrame && frame < lf.endFrame
    );
    return currentLine ? currentLine.line.id : null;
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: styleConfig.backgroundColor,
        fontFamily: "'Noto Sans JP', sans-serif",
      }}
    >
      {/* 背景画像（指定がある場合） */}
      {styleConfig.backgroundImage && (
        <AbsoluteFill style={{ zIndex: -1 }}>
          <Img
            src={staticFile(styleConfig.backgroundImage)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        </AbsoluteFill>
      )}
      {/* タイトル画面 */}
      {titleConfig.enabled && (
        <Sequence from={0} durationInFrames={titleDurationInFrames}>
          <TitleScreenComponent
            title={meta.title}
            subtitle={titleConfig.subtitle}
            backgroundImage={titleConfig.backgroundImage}
            transitionOut={transitions?.titleToContent}
          />
        </Sequence>
      )}

      {/* キャラクター表示（characters定義がある場合） */}
      {/* 各セリフごとに全キャラクターを表示し、話者に応じてspeakingを切り替える */}
      {characters &&
        lineFrames.map(({ line, startFrame, endFrame }) => {
          const durationInFrames = endFrame - startFrame;
          return characters.map((character) => {
            const isSpeaking = line.speaker === character.id;
            // セリフごとの表情を取得（line.expression[characterId]）
            const characterExpression = line.expression?.[character.id];
            return (
              <Sequence
                key={`character-${character.id}-${line.id}`}
                from={startFrame}
                durationInFrames={durationInFrames}
              >
                <CharacterDisplay
                  character={character}
                  line={line}
                  speaking={isSpeaking}
                  animations={animations}
                  animationContext={animationContext}
                  globalFrameOffset={startFrame}
                  expression={characterExpression}
                  idleOpacity={styleConfig.characterIdleOpacity}
                />
              </Sequence>
            );
          });
        })}

      {/* シーン画像（複数セリフ間で継続表示） */}
      {sceneImageFrames.map((sif, index) => {
        // トランジション設定を取得（個別 > グローバルデフォルト）
        const imgTransitionIn = sif.sceneImage.transitionIn || transitions?.defaultSceneImage;
        const imgTransitionOut = sif.sceneImage.transitionOut;
        return (
          <Sequence
            key={`scene-image-${index}`}
            from={sif.startFrame}
            durationInFrames={sif.durationInFrames}
          >
            <SceneImageDisplay
              sceneImage={sif.sceneImage}
              sceneImageIndex={index}
              animations={animations}
              animationContext={animationContext}
              globalFrameOffset={sif.startFrame}
              transitionIn={imgTransitionIn}
              transitionOut={imgTransitionOut}
              fps={fps}
            />
          </Sequence>
        );
      })}

      {/* セリフ部分 */}
      {lineFrames.map(({ line, startFrame, endFrame }) => {
        const durationInFrames = endFrame - startFrame;
        // トランジション設定を取得（セリフ個別 > グローバルデフォルト）
        const lineTransitionIn = line.transitionIn || transitions?.defaultLine;
        const lineTransitionOut = line.transitionOut;
        return (
          <Sequence key={line.id} from={startFrame} durationInFrames={durationInFrames}>
            {/* 個別セリフの画像（存在する場合、セグメント対応） */}
            {(line.image || line.imageSegments) && <LineImageWithSegments line={line} fps={fps} />}
            {/* 音声 */}
            {line.audio && <Audio src={staticFile(line.audio)} />}
            {/* 字幕 */}
            <Subtitle
              line={line}
              config={subtitleConfig}
              transitionIn={lineTransitionIn}
              transitionOut={lineTransitionOut}
              durationInFrames={durationInFrames}
              fps={fps}
            />
          </Sequence>
        );
      })}

      {/* エンディング */}
      {endingConfig.enabled && (
        <Sequence from={totalLinesEndFrame} durationInFrames={endingDurationInFrames}>
          <EndingComponent
            text={endingConfig.text}
            backgroundImage={endingConfig.backgroundImage}
            transitionIn={transitions?.contentToEnding}
          />
        </Sequence>
      )}

      {/* BGM */}
      {bgm && (
        <BgmPlayer
          bgm={bgm}
          lines={lines}
          fps={fps}
          titleDurationFrames={titleDurationInFrames}
        />
      )}

      {/* 効果音 */}
      {soundEffects && soundEffects.length > 0 && (
        <SoundEffectPlayer
          soundEffects={soundEffects}
          lines={lines}
          fps={fps}
          titleDurationFrames={titleDurationInFrames}
        />
      )}
    </AbsoluteFill>
  );
};
