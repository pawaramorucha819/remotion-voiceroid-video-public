import React from "react";
import {
  Audio,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
  staticFile,
  Sequence,
} from "remotion";
import { Bgm, Line } from "../schema";

interface BgmPlayerProps {
  bgm: Bgm | Bgm[];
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
  return frame; // 見つからない場合は最後のフレーム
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
 * 単一BGMの再生コンポーネント
 */
function SingleBgmPlayer({
  bgm,
  lines,
  fps,
  titleDurationFrames,
  totalDurationFrames,
}: {
  bgm: Bgm;
  lines: Line[];
  fps: number;
  titleDurationFrames: number;
  totalDurationFrames: number;
}): React.ReactElement | null {
  const frame = useCurrentFrame();

  // 開始・終了フレーム計算
  const startFrame = bgm.startLineId
    ? getLineStartFrame(bgm.startLineId, lines, fps, titleDurationFrames)
    : 0;

  const endFrame = bgm.endLineId
    ? getLineEndFrame(bgm.endLineId, lines, fps, titleDurationFrames)
    : totalDurationFrames;

  const duration = endFrame - startFrame;
  if (duration <= 0) return null;

  // フェードイン・フェードアウト計算
  const fadeInFrames = Math.round(bgm.fadeInSeconds * fps);
  const fadeOutFrames = Math.round(bgm.fadeOutSeconds * fps);

  // 現在のフレーム（BGM開始からの相対位置）
  const relativeFrame = frame - startFrame;

  // 音量計算
  let volume = bgm.volume;

  // フェードイン
  if (fadeInFrames > 0 && relativeFrame < fadeInFrames) {
    volume = interpolate(relativeFrame, [0, fadeInFrames], [0, bgm.volume], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }

  // フェードアウト
  if (fadeOutFrames > 0 && relativeFrame > duration - fadeOutFrames) {
    volume = interpolate(
      relativeFrame,
      [duration - fadeOutFrames, duration],
      [bgm.volume, 0],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      }
    );
  }

  // 静的ファイルパスを解決
  const audioSrc = bgm.src.startsWith("/") ? staticFile(bgm.src) : bgm.src;

  return (
    <Sequence from={startFrame} durationInFrames={duration} name={`BGM-${bgm.id || "main"}`}>
      <Audio
        src={audioSrc}
        volume={volume}
        loop={bgm.loop}
      />
    </Sequence>
  );
}

/**
 * BGMプレーヤーコンポーネント
 * 単一または複数のBGMを管理
 */
export function BgmPlayer({
  bgm,
  lines,
  fps,
  titleDurationFrames,
}: BgmPlayerProps): React.ReactElement | null {
  const { durationInFrames: totalDurationFrames } = useVideoConfig();

  if (!bgm) return null;

  // 配列か単一かを判定
  const bgmArray = Array.isArray(bgm) ? bgm : [bgm];

  return (
    <>
      {bgmArray.map((b, index) => (
        <SingleBgmPlayer
          key={b.id || `bgm-${index}`}
          bgm={b}
          lines={lines}
          fps={fps}
          titleDurationFrames={titleDurationFrames}
          totalDurationFrames={totalDurationFrames}
        />
      ))}
    </>
  );
}
