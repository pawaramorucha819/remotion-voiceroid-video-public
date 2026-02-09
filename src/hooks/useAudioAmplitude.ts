/**
 * 音声振幅取得フック
 * 音声ファイルから現在フレームの振幅を計算
 */

import { useCallback, useEffect, useState } from "react";
import {
  useCurrentFrame,
  useVideoConfig,
  staticFile,
  continueRender,
  delayRender,
} from "remotion";
import { getAudioData } from "@remotion/media-utils";
import { calculateRMS } from "../utils/audioAnalysis";

interface AudioData {
  channelWaveforms: Float32Array[];
  sampleRate: number;
  durationInSeconds: number;
}

/**
 * 音声振幅を取得するフック
 * @param audioPath 音声ファイルパス（/audio/... 形式）
 * @param enabled 有効フラグ
 * @param windowSize RMS計算のウィンドウサイズ（フレーム数）
 * @returns 現在フレームの振幅値（0-1）
 */
export function useAudioAmplitude(
  audioPath: string,
  enabled: boolean = true,
  windowSize: number = 3
): number {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [audioData, setAudioData] = useState<AudioData | null>(null);
  const [handle] = useState(() => (enabled ? delayRender() : null));

  useEffect(() => {
    if (!enabled) return;

    const loadAudio = async () => {
      try {
        const audioUrl = staticFile(audioPath);
        const data = await getAudioData(audioUrl);
        setAudioData(data);
      } catch (error) {
        console.error(`Failed to load audio: ${audioPath}`, error);
      } finally {
        if (handle) {
          continueRender(handle);
        }
      }
    };

    loadAudio();
  }, [audioPath, enabled, handle]);

  // 音声データがロードされていない場合は0を返す
  if (!audioData || !enabled) {
    return 0;
  }

  // 現在フレームのRMSを計算
  const rms = calculateRMS(audioData, frame, fps, windowSize);

  // RMS値を0-1に正規化（RMSは通常0-0.5程度なので2倍して調整）
  const normalizedAmplitude = Math.min(1, rms * 2);

  return normalizedAmplitude;
}
