import React from "react";
import { Audio, Sequence, staticFile } from "remotion";
import { SoundEffect, Line } from "../schema";

interface SoundEffectPlayerProps {
  soundEffects: SoundEffect[];
  lines: Line[];
  fps: number;
  titleDurationFrames: number;
}

/**
 * セリフIDから開始フレームを計算
 */
function getLineStartFrame(
  lineId: string,
  lines: Line[],
  fps: number,
  titleDurationFrames: number
): number {
  let frame = titleDurationFrames;
  for (const line of lines) {
    if (line.id === lineId) {
      return frame;
    }
    frame += Math.round(line.durationInSeconds * fps);
    frame += Math.round((line.pauseAfter || 0) * fps);
  }
  return frame;
}

/**
 * セリフIDから終了フレームを計算
 */
function getLineEndFrame(
  lineId: string,
  lines: Line[],
  fps: number,
  titleDurationFrames: number
): number {
  let frame = titleDurationFrames;
  for (const line of lines) {
    frame += Math.round(line.durationInSeconds * fps);
    if (line.id === lineId) {
      return frame;
    }
    frame += Math.round((line.pauseAfter || 0) * fps);
  }
  return frame;
}

/**
 * トリガーからフレーム位置を計算
 */
function getTriggerFrame(
  trigger: SoundEffect["trigger"],
  lines: Line[],
  fps: number,
  titleDurationFrames: number
): number {
  switch (trigger.type) {
    case "lineStart": {
      const startFrame = getLineStartFrame(
        trigger.lineId,
        lines,
        fps,
        titleDurationFrames
      );
      return startFrame + Math.round((trigger.offsetSeconds || 0) * fps);
    }
    case "lineEnd": {
      const endFrame = getLineEndFrame(
        trigger.lineId,
        lines,
        fps,
        titleDurationFrames
      );
      return endFrame + Math.round((trigger.offsetSeconds || 0) * fps);
    }
    case "timestamp": {
      return Math.round(trigger.seconds * fps);
    }
    default:
      return 0;
  }
}

/**
 * 単一効果音の再生コンポーネント
 */
function SingleSoundEffect({
  se,
  lines,
  fps,
  titleDurationFrames,
}: {
  se: SoundEffect;
  lines: Line[];
  fps: number;
  titleDurationFrames: number;
}): React.ReactElement | null {
  // トリガーフレームを計算
  const triggerFrame = getTriggerFrame(
    se.trigger,
    lines,
    fps,
    titleDurationFrames
  );

  if (triggerFrame < 0) return null;

  // 静的ファイルパスを解決
  const audioSrc = se.src.startsWith("/") ? staticFile(se.src) : se.src;

  // 効果音の長さ（デフォルトで十分な長さを確保）
  // 実際の音声ファイルの長さに依存するので、余裕を持った値を設定
  const seDuration = fps * 30; // 最大30秒

  return (
    <Sequence
      from={triggerFrame}
      durationInFrames={seDuration}
      name={`SE-${se.id || se.src}`}
    >
      <Audio src={audioSrc} volume={se.volume} />
    </Sequence>
  );
}

/**
 * 効果音プレーヤーコンポーネント
 * 複数の効果音を管理
 */
export function SoundEffectPlayer({
  soundEffects,
  lines,
  fps,
  titleDurationFrames,
}: SoundEffectPlayerProps): React.ReactElement | null {
  if (!soundEffects || soundEffects.length === 0) return null;

  return (
    <>
      {soundEffects.map((se, index) => (
        <SingleSoundEffect
          key={se.id || `se-${index}`}
          se={se}
          lines={lines}
          fps={fps}
          titleDurationFrames={titleDurationFrames}
        />
      ))}
    </>
  );
}
