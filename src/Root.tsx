import React from "react";
import { Composition, getInputProps } from "remotion";
import { EpisodeVideo } from "./EpisodeVideo";
import { EpisodeProps, EpisodePropsSchema } from "./schema";

// Default props for Studio preview (used when no --props file is provided)
const defaultProps: EpisodeProps = {
  meta: {
    episodeId: "001",
    title: "サンプルエピソード",
  },
  fps: 30,
  resolution: {
    width: 1920,
    height: 1080,
  },
  characters: [
    {
      id: "speaker_a",
      displayName: "話者A",
      color: "#4A90D9",
      assets: {
        base: "/characters/speaker_a/base.png",
        eyes: {
          open: "/characters/speaker_a/eyes_open.png",
          blink: "/characters/speaker_a/eyes_blink.png",
        },
        mouth: {
          close: "/characters/speaker_a/mouth_close.png",
          open: "/characters/speaker_a/mouth_open.png",
        },
      },
      layout: { anchor: "bottomLeft", x: 140, y: 50, scale: 0.9, zIndex: 5 },
      defaults: {
        expression: "neutral",
        blink: { mode: "auto" },
        lipSync: { mode: "amplitude" },
      },
    },
    {
      id: "speaker_b",
      displayName: "話者B",
      color: "#D94A4A",
      assets: {
        base: "/characters/speaker_b/base.png",
        eyes: {
          open: "/characters/speaker_b/eyes_open.png",
          blink: "/characters/speaker_b/eyes_blink.png",
        },
        mouth: {
          close: "/characters/speaker_b/mouth_close.png",
          open: "/characters/speaker_b/mouth_open.png",
        },
      },
      layout: { anchor: "bottomRight", x: 140, y: 50, scale: 0.9, zIndex: 5 },
      defaults: {
        expression: "neutral",
        blink: { mode: "auto" },
        lipSync: { mode: "amplitude" },
      },
    },
  ],
  lines: [
    {
      id: "001",
      speaker: "speaker_a",
      text: "サンプルテキストです。",
      durationInSeconds: 3.0,
    },
    {
      id: "002",
      speaker: "speaker_b",
      text: "テスト動作確認用のセリフです。",
      durationInSeconds: 3.0,
    },
  ],
  titleScreen: {
    enabled: true,
    durationInSeconds: 3,
  },
  ending: {
    enabled: true,
    durationInSeconds: 3,
    text: "ご視聴ありがとうございました",
  },
};

export const RemotionRoot: React.FC = () => {
  const inputProps = getInputProps() as EpisodeProps | Record<string, never>;

  // Use input props if provided, otherwise use defaults
  let props: EpisodeProps;
  if (Object.keys(inputProps).length > 0) {
    const result = EpisodePropsSchema.safeParse(inputProps);
    if (result.success) {
      props = result.data;
    } else {
      console.error("Invalid episode props:", JSON.stringify(result.error.format(), null, 2));
      props = defaultProps;
    }
  } else {
    props = defaultProps;
  }

  // Calculate total duration from lines + title + ending (including pauseAfter)
  const linesDuration = props.lines.reduce(
    (acc, line) => acc + Math.floor((line.durationInSeconds + (line.pauseAfter ?? 0)) * props.fps),
    0
  );

  const titleDuration =
    props.titleScreen?.enabled !== false
      ? Math.floor((props.titleScreen?.durationInSeconds ?? 3) * props.fps)
      : 0;

  const endingDuration =
    props.ending?.enabled !== false
      ? Math.floor((props.ending?.durationInSeconds ?? 3) * props.fps)
      : 0;

  const totalDurationInFrames = titleDuration + linesDuration + endingDuration;

  return (
    <Composition
      id="Episode"
      component={EpisodeVideo}
      durationInFrames={totalDurationInFrames || 300}
      fps={props.fps}
      width={props.resolution.width}
      height={props.resolution.height}
      defaultProps={props}
    />
  );
};
