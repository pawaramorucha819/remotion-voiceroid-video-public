/**
 * キャラクター状態統合フック
 * 口パクと目パチの状態を統合して管理
 */

import { useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { Character, Actor, Line, LipSyncConfig, BlinkConfig } from "../schema";
import { useLipSync, MouthState } from "./useLipSync";
import { useBlink, EyeState } from "./useBlink";
import { useAudioAmplitude } from "./useAudioAmplitude";

interface UseCharacterStateOptions {
  character: Character;
  actor?: Actor;
  line: Line;
  speaking: boolean;
}

interface CharacterState {
  eyeState: EyeState;
  mouthState: MouthState;
  intensity: number;
}

/**
 * キャラクター状態を統合するフック
 */
export function useCharacterState({
  character,
  actor,
  line,
  speaking,
}: UseCharacterStateOptions): CharacterState {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // 設定をマージ（優先順位: actor > character.defaults）
  const lipSyncConfig: LipSyncConfig = {
    ...character.defaults.lipSync,
    ...actor?.lipSync,
    mode: actor?.lipSync?.mode ?? character.defaults.lipSync.mode,
  };

  const blinkConfig: BlinkConfig = {
    ...character.defaults.blink,
    ...actor?.blink,
    mode: actor?.blink?.mode ?? character.defaults.blink.mode,
  };

  // シード値の生成（キャラクターIDのみ - セリフ間で一貫した瞬きタイミングにする）
  const blinkSeed = blinkConfig.seed ?? character.id;

  // 音声振幅を取得（amplitudeモードかつ音声ファイルがある場合のみ）
  const useAmplitude = lipSyncConfig.mode === "amplitude" && speaking && !!line.audio;
  const amplitude = useAudioAmplitude(line.audio ?? "", useAmplitude, lipSyncConfig.smoothingFrames ?? 3);

  // 口パク状態を取得（speakingに応じて口を開閉）
  const mouthState = useLipSync(speaking, lipSyncConfig, useAmplitude ? amplitude : undefined);

  // 目パチ状態を取得（常に瞬きする）
  const eyeState = useBlink(blinkSeed, blinkConfig);

  // 話している強度（0-1）- フェードイン/アウト付き
  const durationInFrames = Math.floor(line.durationInSeconds * fps);
  const fadeFrames = Math.min(5, Math.floor(durationInFrames / 4));

  const intensity = speaking
    ? interpolate(
        frame,
        [0, fadeFrames, durationInFrames - fadeFrames, durationInFrames],
        [0.3, 1.0, 1.0, 0.3],
        {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }
      )
    : 0.0;

  return {
    eyeState,
    mouthState,
    intensity,
  };
}
