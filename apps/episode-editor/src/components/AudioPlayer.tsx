import { useAudioPlayer } from '../hooks/useAudioPlayer'
import { useEpisodeStore } from '../store/episodeStore'
import { useMemo } from 'react'

/**
 * オーディオプレーヤーコンポーネント
 * タイムライン上部に配置して、音声の再生制御を行う
 */
export function AudioPlayer() {
  const [state, actions] = useAudioPlayer()
  const { episode } = useEpisodeStore()

  // 総時間を計算
  const totalDuration = useMemo(() => {
    if (!episode) return 0
    const titleDuration = episode.titleScreen?.enabled !== false
      ? (episode.titleScreen?.durationInSeconds ?? 3)
      : 0
    const endingDuration = episode.ending?.enabled !== false
      ? (episode.ending?.durationInSeconds ?? 3)
      : 0
    let currentTime = titleDuration
    for (const line of episode.lines) {
      currentTime += (line.durationInSeconds ?? 2) + (line.pauseAfter || 0)
    }
    return currentTime + endingDuration
  }, [episode])

  // 現在のセリフを取得
  const currentLine = useMemo(() => {
    if (!state.currentLineId || !episode) return null
    return episode.lines.find(l => l.id === state.currentLineId)
  }, [state.currentLineId, episode])

  // 時間をフォーマット
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  if (!episode) return null

  return (
    <div className="flex items-center gap-3 px-3 py-2 bg-[var(--bg-secondary)] border-b border-[var(--border)]">
      {/* 再生コントロール */}
      <div className="flex items-center gap-1">
        {/* 停止 */}
        <button
          onClick={actions.stop}
          className="w-8 h-8 flex items-center justify-center rounded hover:bg-[var(--hover)] text-[var(--text-secondary)]"
          title="停止"
        >
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <rect x="6" y="6" width="12" height="12" />
          </svg>
        </button>

        {/* 再生/一時停止 */}
        <button
          onClick={actions.togglePlay}
          className="w-10 h-10 flex items-center justify-center rounded-full bg-blue-500 hover:bg-blue-600 text-white"
          title={state.isPlaying ? '一時停止' : '再生'}
        >
          {state.isPlaying ? (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="4" width="4" height="16" />
              <rect x="14" y="4" width="4" height="16" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>
      </div>

      {/* 時間表示 */}
      <div className="flex items-center gap-2 text-sm">
        <span className="text-[var(--text-secondary)] font-mono">
          {formatTime(state.currentTime)}
        </span>
        <span className="text-[var(--text-secondary)]">/</span>
        <span className="text-[var(--text-secondary)] font-mono">
          {formatTime(totalDuration)}
        </span>
      </div>

      {/* シークバー */}
      <div className="flex-1 mx-2">
        <input
          type="range"
          min={0}
          max={totalDuration}
          step={0.1}
          value={state.currentTime}
          onChange={(e) => actions.seek(parseFloat(e.target.value))}
          className="w-full h-1 bg-[var(--border)] rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:rounded-full"
        />
      </div>

      {/* 現在再生中のセリフ */}
      {currentLine && (
        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span className="px-1.5 py-0.5 bg-[var(--hover)] rounded">
            {currentLine.speaker}
          </span>
          <span className="max-w-[200px] truncate">
            {currentLine.text}
          </span>
        </div>
      )}

      {/* 音量 */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => actions.setVolume(state.volume === 0 ? 0.8 : 0)}
          className="w-6 h-6 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text)]"
          title={state.volume === 0 ? 'ミュート解除' : 'ミュート'}
        >
          {state.volume === 0 ? (
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M3.63 3.63a.996.996 0 000 1.41L7.29 8.7 7 9H4c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1h3l3.29 3.29c.63.63 1.71.18 1.71-.71v-4.17l4.18 4.18c-.49.37-1.02.68-1.6.91-.36.15-.58.53-.58.92 0 .72.73 1.18 1.39.91.8-.33 1.55-.77 2.22-1.31l1.34 1.34a.996.996 0 101.41-1.41L5.05 3.63c-.39-.39-1.02-.39-1.42 0zM12 4L9.91 6.09 12 8.18V4zm7 8c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0021 12c0-4.28-2.99-7.86-7-8.77-.61-.14-1.24-.23-1.89-.23 0 0-.01 0-.01.01L13.91 4.8A7.001 7.001 0 0119 12z"/>
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
            </svg>
          )}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.1}
          value={state.volume}
          onChange={(e) => actions.setVolume(parseFloat(e.target.value))}
          className="w-16 h-1 bg-[var(--border)] rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2 [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:bg-[var(--text-secondary)] [&::-webkit-slider-thumb]:rounded-full"
        />
      </div>
    </div>
  )
}

/**
 * 個別セリフ再生ボタン
 * LineItem等で使用
 */
interface LinePlayButtonProps {
  lineId: string
  className?: string
}

export function LinePlayButton({ lineId, className = '' }: LinePlayButtonProps) {
  const [state, actions] = useAudioPlayer()
  const isPlaying = state.isPlaying && state.currentLineId === lineId

  return (
    <button
      onClick={(e) => {
        e.stopPropagation()
        if (isPlaying) {
          actions.stop()
        } else {
          actions.playLine(lineId)
        }
      }}
      className={`w-6 h-6 flex items-center justify-center rounded hover:bg-[var(--hover)] ${className}`}
      title={isPlaying ? '停止' : '再生'}
    >
      {isPlaying ? (
        <svg className="w-3 h-3 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
          <rect x="6" y="4" width="4" height="16" />
          <rect x="14" y="4" width="4" height="16" />
        </svg>
      ) : (
        <svg className="w-3 h-3 text-[var(--text-secondary)]" fill="currentColor" viewBox="0 0 24 24">
          <path d="M8 5v14l11-7z" />
        </svg>
      )}
    </button>
  )
}
