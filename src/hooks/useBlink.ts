/**
 * 目パチ処理フック
 * ランダム間隔での瞬きアニメーションを提供
 */

import { useCurrentFrame, useVideoConfig } from "remotion";
import { BlinkConfig } from "../schema";

export type EyeState = "open" | "half" | "blink";

/**
 * シード値から疑似乱数を生成（再現性のため）
 * @param seed シード文字列
 * @param index インデックス
 * @returns 0-1の疑似乱数
 */
function seededRandom(seed: string, index: number): number {
  // 簡易的なハッシュ関数
  let hash = 0;
  const str = seed + index.toString();
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  // 0-1に正規化
  return Math.abs(hash % 10000) / 10000;
}

/**
 * 瞬きタイミングを事前計算
 * @param seed シード値
 * @param config 目パチ設定
 * @param totalSeconds 動画の総秒数
 * @returns 瞬き開始時刻（秒）の配列
 */
function generateBlinkTimings(
  seed: string,
  config: BlinkConfig,
  totalSeconds: number
): number[] {
  const timings: number[] = [];
  const minInterval = config.intervalMinSec ?? 2.0;
  const maxInterval = config.intervalMaxSec ?? 5.0;

  let currentTime = minInterval; // 最初の瞬きまでの間隔
  let blinkIndex = 0;

  while (currentTime < totalSeconds) {
    timings.push(currentTime);
    // 次の瞬きまでのランダム間隔
    const randomValue = seededRandom(seed, blinkIndex);
    const interval = minInterval + randomValue * (maxInterval - minInterval);
    currentTime += interval;
    blinkIndex++;
  }

  return timings;
}

/**
 * 目パチフック
 * @param seed 再現性のためのシード値
 * @param config 目パチ設定
 * @returns 現在のフレームでの目の状態
 */
export function useBlink(
  seed: string,
  config: BlinkConfig
): EyeState {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // 現在時刻（秒）
  const currentTime = frame / fps;
  const totalSeconds = durationInFrames / fps;

  // 瞬き継続時間（ミリ秒→秒）
  const blinkDurationSec = (config.blinkDurMs ?? 120) / 1000;
  // 半目の時間（瞬き時間の25%）
  const halfDuration = blinkDurationSec * 0.25;

  // 瞬きタイミングを生成
  const blinkTimings = generateBlinkTimings(seed, config, totalSeconds);

  // 現在時刻が瞬き中かどうかを判定
  for (const blinkStart of blinkTimings) {
    const timeSinceBlinkStart = currentTime - blinkStart;

    if (timeSinceBlinkStart >= 0 && timeSinceBlinkStart < blinkDurationSec) {
      // 瞬きの各フェーズを判定
      // 0-25%: 閉じていく（half）
      // 25-75%: 完全に閉じている（blink）
      // 75-100%: 開いていく（half）

      const phase = timeSinceBlinkStart / blinkDurationSec;

      if (phase < 0.25) {
        return "half";
      } else if (phase < 0.75) {
        return "blink";
      } else {
        return "half";
      }
    }
  }

  return "open";
}
