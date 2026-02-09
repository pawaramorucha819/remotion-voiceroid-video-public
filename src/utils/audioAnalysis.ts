/**
 * 音声解析ユーティリティ
 * RMS（音量）計算など
 */

import { getAudioData } from "@remotion/media-utils";

/**
 * 音声データからRMS（音量）を計算
 * @param audioData 音声データ（getAudioDataの結果）
 * @param frame 現在のフレーム
 * @param fps フレームレート
 * @param windowSize ウィンドウサイズ（フレーム数、平滑化用）
 * @returns RMS値（0-1に正規化）
 */
export function calculateRMS(
  audioData: {
    channelWaveforms: Float32Array[];
    sampleRate: number;
    durationInSeconds: number;
  },
  frame: number,
  fps: number,
  windowSize: number = 3
): number {
  const { channelWaveforms, sampleRate } = audioData;

  if (channelWaveforms.length === 0) {
    return 0;
  }

  // 現在のフレームに対応するサンプル位置を計算
  const currentTime = frame / fps;
  const sampleIndex = Math.floor(currentTime * sampleRate);

  // ウィンドウサイズに応じたサンプル範囲を計算
  const windowSamples = Math.floor((windowSize / fps) * sampleRate);
  const startSample = Math.max(0, sampleIndex - Math.floor(windowSamples / 2));
  const endSample = Math.min(
    channelWaveforms[0].length,
    sampleIndex + Math.floor(windowSamples / 2)
  );

  // 全チャンネルのRMSを計算
  let sumSquared = 0;
  let sampleCount = 0;

  for (const waveform of channelWaveforms) {
    for (let i = startSample; i < endSample; i++) {
      const sample = waveform[i];
      sumSquared += sample * sample;
      sampleCount++;
    }
  }

  if (sampleCount === 0) {
    return 0;
  }

  // RMS計算
  const rms = Math.sqrt(sumSquared / sampleCount);

  // 0-1に正規化（最大値は1.0と仮定）
  return Math.min(1.0, rms);
}

/**
 * RMS値の移動平均を計算（平滑化）
 * @param rmsValues RMS値の配列
 * @param windowSize ウィンドウサイズ
 * @returns 平滑化されたRMS値の配列
 */
export function smoothRMS(rmsValues: number[], windowSize: number = 3): number[] {
  if (rmsValues.length === 0) {
    return [];
  }

  const smoothed: number[] = [];
  const halfWindow = Math.floor(windowSize / 2);

  for (let i = 0; i < rmsValues.length; i++) {
    const start = Math.max(0, i - halfWindow);
    const end = Math.min(rmsValues.length, i + halfWindow + 1);
    const window = rmsValues.slice(start, end);
    const average = window.reduce((sum, val) => sum + val, 0) / window.length;
    smoothed.push(average);
  }

  return smoothed;
}

/**
 * RMS値から口の状態を決定（ヒステリシス付き）
 * @param rms RMS値（0-1）
 * @param openThreshold 開くしきい値
 * @param smallThreshold 小さい口のしきい値
 * @param previousState 前の状態（ヒステリシス用）
 * @returns 口の状態: "close" | "small" | "open"
 */
export function rmsToMouthState(
  rms: number,
  openThreshold: number = 0.6,
  smallThreshold: number = 0.3,
  previousState?: "close" | "small" | "open"
): "close" | "small" | "open" {
  // ヒステリシス: 前の状態に応じてしきい値を調整
  let effectiveOpenThreshold = openThreshold;
  let effectiveSmallThreshold = smallThreshold;

  if (previousState === "open") {
    // 開いている状態から閉じるには、より低い値が必要
    effectiveOpenThreshold *= 0.8;
  } else if (previousState === "close") {
    // 閉じている状態から開くには、より高い値が必要
    effectiveOpenThreshold *= 1.2;
  }

  if (rms >= effectiveOpenThreshold) {
    return "open";
  } else if (rms >= effectiveSmallThreshold) {
    return "small";
  } else {
    return "close";
  }
}
