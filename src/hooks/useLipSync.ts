/**
 * 口パク処理フック
 * - frame mode: フレームベースの口パク（話し中は周期的に口を開閉）
 * - amplitude mode: 音声振幅に連動した口パク
 */

import { useCurrentFrame, useVideoConfig } from "remotion";
import { LipSyncConfig } from "../schema";

export type MouthState = "close" | "small" | "open";

/**
 * 振幅値から口の状態を決定
 * @param amplitude 振幅値（0-1）
 * @param config 口パク設定
 * @returns 口の状態
 */
export function amplitudeToMouthState(
  amplitude: number,
  config: LipSyncConfig
): MouthState {
  const openThreshold = config.openThreshold ?? 0.6;
  const smallThreshold = config.smallThreshold ?? 0.3;
  const adjustedAmplitude = amplitude * (config.sensitivity ?? 1.0);

  if (adjustedAmplitude >= openThreshold) {
    return "open";
  } else if (adjustedAmplitude >= smallThreshold) {
    return "small";
  } else {
    return "close";
  }
}

/**
 * 口パクフック
 * @param speaking 話しているかどうか
 * @param config 口パク設定
 * @param amplitude 音声振幅（0-1、オプション）。指定時は振幅ベースで口パク
 * @returns 現在のフレームでの口の状態
 */
export function useLipSync(
  speaking: boolean,
  config: LipSyncConfig,
  amplitude?: number
): MouthState {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // 話していない場合は口を閉じる
  if (!speaking) {
    return "close";
  }

  // 振幅が指定されている場合は振幅ベースで判定
  if (amplitude !== undefined) {
    return amplitudeToMouthState(amplitude, config);
  }

  // フレームベースの口パク（振幅データがない場合のフォールバック）
  // より自然に見えるよう、複数の周期を組み合わせる
  const cycleFrames = Math.max(4, config.smoothingFrames ?? 6);

  // 主周期と副周期を組み合わせて不規則な動きを生成
  const primaryCycle = frame / cycleFrames;
  const secondaryCycle = frame / (cycleFrames * 1.7);
  const tertiaryCycle = frame / (cycleFrames * 0.6);

  // 複数のサイン波を組み合わせ
  const primary = Math.sin(primaryCycle * Math.PI * 2) * 0.5;
  const secondary = Math.sin(secondaryCycle * Math.PI * 2) * 0.3;
  const tertiary = Math.sin(tertiaryCycle * Math.PI * 2) * 0.2;

  // 合成して0-1に正規化
  const combined = (primary + secondary + tertiary + 1) / 2;
  const openAmount = Math.max(0, Math.min(1, combined));

  // 感度を適用
  const adjustedAmount = openAmount * (config.sensitivity ?? 1.0);

  // しきい値で状態を決定
  const openThreshold = config.openThreshold ?? 0.6;
  const smallThreshold = config.smallThreshold ?? 0.3;

  if (adjustedAmount >= openThreshold) {
    return "open";
  } else if (adjustedAmount >= smallThreshold) {
    return "small";
  } else {
    return "close";
  }
}
