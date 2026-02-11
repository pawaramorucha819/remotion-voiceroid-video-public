import { useState, useCallback, useRef, useEffect } from 'react'
import { useEpisodeStore } from '../store/episodeStore'

interface AudioPlayerState {
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  currentLineId: string | null
}

interface AudioPlayerActions {
  play: () => Promise<void>
  pause: () => void
  stop: () => void
  seek: (time: number) => void
  playLine: (lineId: string) => Promise<void>
  setVolume: (volume: number) => void
  togglePlay: () => Promise<void>
}

/**
 * 音声プレーヤーフック
 * Episode Editorのタイムライン上で音声を再生
 */
export function useAudioPlayer(): [AudioPlayerState, AudioPlayerActions] {
  const { episode, projectBasePath } = useEpisodeStore()

  const [state, setState] = useState<AudioPlayerState>({
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 0.8,
    currentLineId: null,
  })

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const playQueueRef = useRef<Array<{ lineId: string; audio: string; start: number; end: number }>>([])
  const playIndexRef = useRef<number>(0)
  const animationFrameRef = useRef<number | null>(null)

  // タイムライン計算
  const getTimelineData = useCallback(() => {
    if (!episode) return { titleDuration: 0, lines: [], totalDuration: 0 }

    const titleDuration = episode.titleScreen?.enabled !== false
      ? (episode.titleScreen?.durationInSeconds ?? 3)
      : 0
    const endingDuration = episode.ending?.enabled !== false
      ? (episode.ending?.durationInSeconds ?? 3)
      : 0

    let currentTime = titleDuration
    const lines = episode.lines.map((line) => {
      const start = currentTime
      const end = start + (line.durationInSeconds ?? 2)
      currentTime = end + (line.pauseAfter || 0)
      return { lineId: line.id, audio: line.audio || '', start, end }
    })

    return { titleDuration, lines, totalDuration: currentTime + endingDuration }
  }, [episode])

  // HTMLAudioElementを使用した再生（シンプルで確実）
  const playWithAudioElement = useCallback(async (audioPath: string) => {
    // 既存の再生を停止
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }

    const fullPath = projectBasePath
      ? `${projectBasePath}/public${audioPath.startsWith('/') ? '' : '/'}${audioPath}`
      : audioPath

    return new Promise<void>((resolve, reject) => {
      const audio = new Audio()
      audio.volume = state.volume
      audio.src = fullPath
      audioRef.current = audio

      audio.onended = () => {
        resolve()
      }

      audio.onerror = (e) => {
        console.error('Audio playback error:', e)
        reject(e)
      }

      audio.play().catch(reject)
    })
  }, [projectBasePath, state.volume])

  // 単一セリフを再生
  const playLine = useCallback(async (lineId: string) => {
    const line = episode?.lines.find(l => l.id === lineId)
    if (!line || !line.audio) return

    setState(prev => ({
      ...prev,
      isPlaying: true,
      currentLineId: lineId,
    }))

    try {
      await playWithAudioElement(line.audio)
    } catch (err) {
      console.error('Failed to play line:', err)
    } finally {
      setState(prev => ({
        ...prev,
        isPlaying: false,
        currentLineId: null,
      }))
    }
  }, [episode, playWithAudioElement])

  // 全体再生
  const play = useCallback(async () => {
    if (!episode) return

    const { lines, totalDuration } = getTimelineData()
    playQueueRef.current = lines
    playIndexRef.current = 0

    setState(prev => ({
      ...prev,
      isPlaying: true,
      duration: totalDuration,
    }))

    // 順番に再生
    const playNext = async () => {
      while (playIndexRef.current < playQueueRef.current.length) {
        const line = playQueueRef.current[playIndexRef.current]

        setState(prev => ({
          ...prev,
          currentLineId: line.lineId,
          currentTime: line.start,
        }))

        try {
          if (line.audio) {
            await playWithAudioElement(line.audio)
          }
        } catch (err) {
          console.error('Playback error:', err)
        }

        playIndexRef.current++
      }

      // 再生完了
      setState(prev => ({
        ...prev,
        isPlaying: false,
        currentLineId: null,
      }))
    }

    playNext()
  }, [episode, getTimelineData, playWithAudioElement])

  // 一時停止
  const pause = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
    }
    setState(prev => ({ ...prev, isPlaying: false }))
  }, [])

  // 停止
  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
    playQueueRef.current = []
    playIndexRef.current = 0
    setState(prev => ({
      ...prev,
      isPlaying: false,
      currentTime: 0,
      currentLineId: null,
    }))
  }, [])

  // シーク
  const seek = useCallback((time: number) => {
    const { lines } = getTimelineData()

    // 指定時間に対応するセリフを探す
    const lineIndex = lines.findIndex(l => time >= l.start && time < l.end)
    if (lineIndex !== -1) {
      playIndexRef.current = lineIndex
    }

    setState(prev => ({ ...prev, currentTime: time }))
  }, [getTimelineData])

  // 音量設定
  const setVolume = useCallback((volume: number) => {
    if (audioRef.current) {
      audioRef.current.volume = volume
    }
    setState(prev => ({ ...prev, volume }))
  }, [])

  // トグル再生
  const togglePlay = useCallback(async () => {
    if (state.isPlaying) {
      pause()
    } else {
      await play()
    }
  }, [state.isPlaying, play, pause])

  // クリーンアップ
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause()
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [])

  return [
    state,
    {
      play,
      pause,
      stop,
      seek,
      playLine,
      setVolume,
      togglePlay,
    },
  ]
}
