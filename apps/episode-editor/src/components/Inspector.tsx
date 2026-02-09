import { useEpisodeStore } from '../store/episodeStore'
import { MetaInspector } from './inspectors/MetaInspector'
import { ResolutionInspector } from './inspectors/ResolutionInspector'
import { StyleInspector } from './inspectors/StyleInspector'
import { TitleScreenInspector } from './inspectors/TitleScreenInspector'
import { EndingInspector } from './inspectors/EndingInspector'
import { LineInspector } from './inspectors/LineInspector'
import { SceneImageInspector } from './inspectors/SceneImageInspector'
import { CharacterInspector } from './inspectors/CharacterInspector'
import { BgmInspector } from './inspectors/BgmInspector'
import { SoundEffectInspector } from './inspectors/SoundEffectInspector'
import { TransitionsInspector } from './inspectors/TransitionsInspector'

export function Inspector() {
  const { selection, episode } = useEpisodeStore()

  if (!episode) return null

  if (!selection) {
    return (
      <div className="p-4 text-center text-[var(--text-secondary)]">
        <p className="text-sm">左のツリーから項目を選択してください</p>
      </div>
    )
  }

  const renderInspector = () => {
    switch (selection.type) {
      case 'meta':
        return <MetaInspector />
      case 'resolution':
        return <ResolutionInspector />
      case 'style':
        return <StyleInspector />
      case 'titleScreen':
        return <TitleScreenInspector />
      case 'ending':
        return <EndingInspector />
      case 'line':
        return <LineInspector lineId={selection.id} />
      case 'sceneImage':
        return <SceneImageInspector index={selection.index} />
      case 'character':
        return <CharacterInspector characterId={selection.id} />
      case 'bgm':
        return <BgmInspector index={selection.index} />
      case 'soundEffect':
        return <SoundEffectInspector index={selection.index} />
      case 'transitions':
        return <TransitionsInspector />
      default:
        return null
    }
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-[var(--border)]">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          プロパティ
        </h2>
      </div>
      <div className="flex-1 overflow-auto p-3">
        {renderInspector()}
      </div>
    </div>
  )
}
