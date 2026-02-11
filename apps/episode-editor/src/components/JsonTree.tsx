import { useState } from 'react'
import { useEpisodeStore, SelectionType } from '../store/episodeStore'
import { Line, SceneImage, Character, Bgm, SoundEffect } from '../types/episode'

interface TreeItemProps {
  label: string
  icon?: string
  isSelected?: boolean
  onClick?: () => void
  children?: React.ReactNode
  defaultOpen?: boolean
  badge?: string | number
  onAdd?: () => void
}

function TreeItem({ label, icon, isSelected, onClick, children, defaultOpen = false, badge, onAdd }: TreeItemProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const hasChildren = !!children

  return (
    <div>
      <div
        className={`
          flex items-center gap-2 px-3 py-1.5 cursor-pointer text-sm
          ${isSelected
            ? 'bg-[var(--accent)]/20 text-[var(--accent)]'
            : 'text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
          }
        `}
        onClick={() => {
          if (hasChildren) setIsOpen(!isOpen)
          onClick?.()
        }}
      >
        {hasChildren && (
          <span className={`text-xs transition-transform ${isOpen ? 'rotate-90' : ''}`}>
            ▶
          </span>
        )}
        {!hasChildren && <span className="w-3" />}
        {icon && <span>{icon}</span>}
        <span className="flex-1 truncate">{label}</span>
        {badge !== undefined && (
          <span className="text-xs bg-[var(--bg-tertiary)] px-1.5 py-0.5 rounded">
            {badge}
          </span>
        )}
        {onAdd && (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onAdd()
            }}
            className="w-5 h-5 flex items-center justify-center text-xs bg-[var(--accent)]/20 hover:bg-[var(--accent)]/40 text-[var(--accent)] rounded transition-colors"
            title="追加"
          >
            +
          </button>
        )}
      </div>
      {hasChildren && isOpen && (
        <div className="ml-4">
          {children}
        </div>
      )}
    </div>
  )
}

// デフォルト値を生成するヘルパー関数
function generateLineId(existingIds: string[]): string {
  let maxNum = 0
  existingIds.forEach(id => {
    const match = id.match(/^(\d+)$/)
    if (match) {
      maxNum = Math.max(maxNum, parseInt(match[1], 10))
    }
  })
  return String(maxNum + 1).padStart(3, '0')
}

function createDefaultLine(episode: { lines: Line[]; characters?: Character[] }): Line {
  const newId = generateLineId(episode.lines.map(l => l.id))
  return {
    id: newId,
    speaker: episode.characters?.[0]?.id || 'speaker_a',
    text: '新しいセリフ',
    audio: `/audio/${newId}.wav`,
    durationInSeconds: 2,
  }
}

function createDefaultSceneImage(episode: { lines: Line[] }): SceneImage {
  const firstLineId = episode.lines[0]?.id || '001'
  const lastLineId = episode.lines[episode.lines.length - 1]?.id || '001'
  return {
    src: '/images/new-image.png',
    startLineId: firstLineId,
    endLineId: lastLineId,
    position: 'center',
    scale: 1,
    zIndex: 1,
  }
}

function createDefaultCharacter(): Character {
  const timestamp = Date.now()
  return {
    id: `char_${timestamp}`,
    displayName: '新しいキャラクター',
    assets: {
      base: '/characters/new/base.png',
      eyes: {
        open: '/characters/new/eyes_open.png',
        blink: '/characters/new/eyes_blink.png',
      },
      mouth: {
        close: '/characters/new/mouth_close.png',
        open: '/characters/new/mouth_open.png',
      },
    },
    layout: {
      anchor: 'bottomLeft',
      x: 140,
      y: 980,
      scale: 0.9,
      zIndex: 5,
    },
    defaults: {
      expression: 'neutral',
      blink: {
        mode: 'auto',
        intervalMinSec: 2.0,
        intervalMaxSec: 5.0,
        blinkDurMs: 120,
      },
      lipSync: {
        mode: 'amplitude',
        sensitivity: 1.0,
      },
    },
  }
}

function createDefaultBgm(): Bgm {
  return {
    id: `bgm_${Date.now()}`,
    src: '/audio/bgm/music.mp3',
    volume: 0.3,
    loop: true,
    fadeInSeconds: 1,
    fadeOutSeconds: 1,
  }
}

function createDefaultSoundEffect(episode: { lines: Line[] }): SoundEffect {
  return {
    id: `se_${Date.now()}`,
    src: '/audio/se/sound.mp3',
    volume: 0.8,
    trigger: {
      type: 'lineStart',
      lineId: episode.lines[0]?.id || '001',
    },
  }
}

export function JsonTree() {
  const { episode, selection, setSelection, addLine, addSceneImage, addCharacter, addBgm, addSoundEffect } = useEpisodeStore()
  const [lineFilter, setLineFilter] = useState('')

  if (!episode) return null

  // BGMを配列として取得
  const bgmArray = episode.bgm
    ? (Array.isArray(episode.bgm) ? episode.bgm : [episode.bgm])
    : []

  const isSelected = (type: SelectionType) => {
    if (!selection || !type) return false
    if (selection.type !== type.type) return false
    if ('id' in selection && 'id' in type) return selection.id === type.id
    if ('index' in selection && 'index' in type) return selection.index === type.index
    return true
  }

  const filteredLines = episode.lines.filter(line =>
    !lineFilter ||
    line.text.toLowerCase().includes(lineFilter.toLowerCase()) ||
    line.speaker.toLowerCase().includes(lineFilter.toLowerCase()) ||
    line.id.includes(lineFilter)
  )

  const handleAddLine = () => {
    const newLine = createDefaultLine(episode)
    addLine(newLine)
    setSelection({ type: 'line', id: newLine.id })
  }

  const handleAddSceneImage = () => {
    const newSceneImage = createDefaultSceneImage(episode)
    addSceneImage(newSceneImage)
    const newIndex = (episode.sceneImages?.length ?? 0)
    setSelection({ type: 'sceneImage', index: newIndex })
  }

  const handleAddCharacter = () => {
    const newCharacter = createDefaultCharacter()
    addCharacter(newCharacter)
    setSelection({ type: 'character', id: newCharacter.id })
  }

  const handleAddBgm = () => {
    const newBgm = createDefaultBgm()
    addBgm(newBgm)
    const newIndex = bgmArray.length
    setSelection({ type: 'bgm', index: newIndex })
  }

  const handleAddSoundEffect = () => {
    const newSoundEffect = createDefaultSoundEffect(episode)
    addSoundEffect(newSoundEffect)
    const newIndex = episode.soundEffects?.length ?? 0
    setSelection({ type: 'soundEffect', index: newIndex })
  }

  return (
    <div className="h-full flex flex-col">
      {/* ヘッダー */}
      <div className="p-3 border-b border-[var(--border)]">
        <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-2">
          構造
        </h2>
        <input
          type="text"
          placeholder="セリフを検索..."
          value={lineFilter}
          onChange={(e) => setLineFilter(e.target.value)}
          className="w-full px-2 py-1 text-sm bg-[var(--bg-tertiary)] border border-[var(--border)] rounded text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
        />
      </div>

      {/* ツリー */}
      <div className="flex-1 overflow-auto py-2">
        {/* Meta */}
        <TreeItem
          label="meta"
          icon="📋"
          isSelected={isSelected({ type: 'meta' })}
          onClick={() => setSelection({ type: 'meta' })}
        />

        {/* FPS & Resolution */}
        <TreeItem
          label={`fps: ${episode.fps}`}
          icon="🎬"
        />
        <TreeItem
          label="resolution"
          icon="📐"
          isSelected={isSelected({ type: 'resolution' })}
          onClick={() => setSelection({ type: 'resolution' })}
        />

        {/* Style */}
        <TreeItem
          label="style"
          icon="🎨"
          isSelected={isSelected({ type: 'style' })}
          onClick={() => setSelection({ type: 'style' })}
        />

        {/* Title Screen */}
        {episode.titleScreen && (
          <TreeItem
            label="titleScreen"
            icon="🎞️"
            isSelected={isSelected({ type: 'titleScreen' })}
            onClick={() => setSelection({ type: 'titleScreen' })}
          />
        )}

        {/* Lines */}
        <TreeItem
          label="lines"
          icon="💬"
          badge={episode.lines.length}
          defaultOpen={true}
          onAdd={handleAddLine}
        >
          {filteredLines.map((line) => (
            <TreeItem
              key={line.id}
              label={`[${line.id}] ${line.speaker}: ${line.text.slice(0, 20)}${line.text.length > 20 ? '...' : ''}`}
              isSelected={isSelected({ type: 'line', id: line.id })}
              onClick={() => setSelection({ type: 'line', id: line.id })}
            />
          ))}
        </TreeItem>

        {/* Scene Images */}
        <TreeItem
          label="sceneImages"
          icon="🖼️"
          badge={episode.sceneImages?.length ?? 0}
          defaultOpen={true}
          onAdd={handleAddSceneImage}
        >
          {episode.sceneImages?.map((si, index) => (
            <TreeItem
              key={index}
              label={`${si.startLineId}→${si.endLineId}`}
              isSelected={isSelected({ type: 'sceneImage', index })}
              onClick={() => setSelection({ type: 'sceneImage', index })}
            />
          ))}
        </TreeItem>

        {/* Characters */}
        <TreeItem
          label="characters"
          icon="👤"
          badge={episode.characters?.length ?? 0}
          defaultOpen={true}
          onAdd={handleAddCharacter}
        >
          {episode.characters?.map((char) => (
            <TreeItem
              key={char.id}
              label={char.displayName}
              isSelected={isSelected({ type: 'character', id: char.id })}
              onClick={() => setSelection({ type: 'character', id: char.id })}
            />
          ))}
        </TreeItem>

        {/* BGM */}
        <TreeItem
          label="bgm"
          icon="🎵"
          badge={bgmArray.length}
          defaultOpen={true}
          onAdd={handleAddBgm}
        >
          {bgmArray.map((bgm, index) => (
            <TreeItem
              key={index}
              label={bgm.id || `BGM ${index + 1}`}
              isSelected={isSelected({ type: 'bgm', index })}
              onClick={() => setSelection({ type: 'bgm', index })}
            />
          ))}
        </TreeItem>

        {/* Sound Effects */}
        <TreeItem
          label="soundEffects"
          icon="🔊"
          badge={episode.soundEffects?.length ?? 0}
          defaultOpen={true}
          onAdd={handleAddSoundEffect}
        >
          {episode.soundEffects?.map((se, index) => (
            <TreeItem
              key={index}
              label={se.id || `SE ${index + 1}`}
              isSelected={isSelected({ type: 'soundEffect', index })}
              onClick={() => setSelection({ type: 'soundEffect', index })}
            />
          ))}
        </TreeItem>

        {/* Transitions */}
        <TreeItem
          label="transitions"
          icon="✨"
          isSelected={isSelected({ type: 'transitions' })}
          onClick={() => setSelection({ type: 'transitions' })}
        />

        {/* Ending */}
        {episode.ending && (
          <TreeItem
            label="ending"
            icon="🔚"
            isSelected={isSelected({ type: 'ending' })}
            onClick={() => setSelection({ type: 'ending' })}
          />
        )}
      </div>
    </div>
  )
}
