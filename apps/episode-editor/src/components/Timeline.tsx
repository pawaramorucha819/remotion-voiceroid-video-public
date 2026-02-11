import { useMemo } from 'react'
import { useEpisodeStore } from '../store/episodeStore'
import { useAudioPlayer } from '../hooks/useAudioPlayer'

function getSpeakerColor(speaker: string, characters?: { id: string; color?: string }[]): string {
  const character = characters?.find(c => c.id === speaker)
  return character?.color || '#888888'
}

export function Timeline() {
  const { episode, selection, setSelection } = useEpisodeStore()
  const [audioState] = useAudioPlayer()

  if (!episode) return null

  // タイムライン計算
  const timelineData = useMemo(() => {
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
      return {
        line,
        start,
        end,
        pauseAfter: line.pauseAfter || 0,
      }
    })

    const totalDuration = currentTime + endingDuration

    return {
      titleDuration,
      endingDuration,
      lines,
      totalDuration,
    }
  }, [episode])

  const { titleDuration, endingDuration, lines, totalDuration } = timelineData

  // タイムラインの幅を計算（1秒 = 20px）
  const pixelsPerSecond = 20
  const timelineWidth = totalDuration * pixelsPerSecond

  return (
    <div className="h-full flex flex-col bg-[var(--bg-secondary)]">
      {/* ヘッダー */}
      <div className="flex items-center justify-between px-3 py-1 border-b border-[var(--border)]">
        <span className="text-xs text-[var(--text-secondary)]">
          タイムライン
        </span>
        <span className="text-xs text-[var(--text-secondary)]">
          合計: {totalDuration.toFixed(1)}秒
        </span>
      </div>

      {/* タイムライン */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden">
        <div className="h-full min-w-full" style={{ width: Math.max(timelineWidth, 800) }}>
          {/* 時間軸 */}
          <div className="h-5 border-b border-[var(--border)] relative">
            {Array.from({ length: Math.ceil(totalDuration) + 1 }).map((_, i) => (
              <div
                key={i}
                className="absolute top-0 h-full border-l border-[var(--border)]"
                style={{ left: i * pixelsPerSecond }}
              >
                <span className="text-[10px] text-[var(--text-secondary)] ml-1">
                  {i}s
                </span>
              </div>
            ))}
          </div>

          {/* トラック */}
          <div className="relative h-[calc(100%-20px)] py-2 px-1">
            {/* タイトル */}
            {titleDuration > 0 && (
              <div
                className="absolute h-8 bg-yellow-500/30 border border-yellow-500 rounded flex items-center px-2 text-xs text-white cursor-pointer hover:bg-yellow-500/40"
                style={{
                  left: 0,
                  width: titleDuration * pixelsPerSecond - 2,
                  top: 8,
                }}
                onClick={() => setSelection({ type: 'titleScreen' })}
              >
                <span className="truncate">🎬 Title</span>
              </div>
            )}

            {/* セリフ */}
            {lines.map(({ line, start, end, pauseAfter }) => {
              const isSelected = selection?.type === 'line' && selection.id === line.id
              const isPlaying = audioState.currentLineId === line.id
              const color = getSpeakerColor(line.speaker, episode.characters)

              return (
                <div key={line.id}>
                  {/* セリフバー */}
                  <div
                    className={`absolute h-8 rounded flex items-center px-2 text-xs text-white cursor-pointer transition-all ${
                      isSelected ? 'ring-2 ring-white' : ''
                    } ${isPlaying ? 'ring-2 ring-blue-400 animate-pulse' : ''}`}
                    style={{
                      left: start * pixelsPerSecond,
                      width: (end - start) * pixelsPerSecond - 2,
                      top: 8,
                      backgroundColor: isPlaying ? `${color}` : `${color}80`,
                      borderLeft: `3px solid ${color}`,
                    }}
                    onClick={() => setSelection({ type: 'line', id: line.id })}
                    title={`[${line.id}] ${line.speaker}: ${line.text}`}
                  >
                    {isPlaying && (
                      <span className="mr-1">▶</span>
                    )}
                    <span className="truncate">
                      {line.speaker}: {line.text.slice(0, 15)}
                    </span>
                  </div>

                  {/* pauseAfter表示 */}
                  {pauseAfter > 0 && (
                    <div
                      className="absolute h-8 bg-gray-500/20 border-l border-dashed border-gray-500 flex items-center justify-center text-[10px] text-gray-400"
                      style={{
                        left: end * pixelsPerSecond,
                        width: pauseAfter * pixelsPerSecond - 2,
                        top: 8,
                      }}
                      title={`無音: ${pauseAfter}秒`}
                    >
                      ⏸ {pauseAfter}s
                    </div>
                  )}
                </div>
              )
            })}

            {/* エンディング */}
            {endingDuration > 0 && (
              <div
                className="absolute h-8 bg-purple-500/30 border border-purple-500 rounded flex items-center px-2 text-xs text-white cursor-pointer hover:bg-purple-500/40"
                style={{
                  left: (totalDuration - endingDuration) * pixelsPerSecond,
                  width: endingDuration * pixelsPerSecond - 2,
                  top: 8,
                }}
                onClick={() => setSelection({ type: 'ending' })}
              >
                <span className="truncate">🔚 Ending</span>
              </div>
            )}

            {/* シーン画像 */}
            {episode.sceneImages?.map((si, index) => {
              const startLine = lines.find(l => l.line.id === si.startLineId)
              const endLine = lines.find(l => l.line.id === si.endLineId)
              if (!startLine || !endLine) return null

              const isSelected = selection?.type === 'sceneImage' && selection.index === index

              return (
                <div
                  key={index}
                  className={`absolute h-4 bg-blue-500/50 rounded cursor-pointer ${
                    isSelected ? 'ring-2 ring-white' : ''
                  }`}
                  style={{
                    left: startLine.start * pixelsPerSecond,
                    width: (endLine.end - startLine.start) * pixelsPerSecond - 2,
                    top: 44,
                  }}
                  onClick={() => setSelection({ type: 'sceneImage', index })}
                  title={`SceneImage: ${si.src}`}
                />
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
