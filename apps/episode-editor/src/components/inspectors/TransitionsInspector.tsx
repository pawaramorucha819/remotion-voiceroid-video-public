import { useEpisodeStore } from '../../store/episodeStore'
import { Section } from '../ui/FormFields'
import { TransitionEditor } from '../ui/TransitionEditor'
import { Transition } from '../../types/episode'

export function TransitionsInspector() {
  const { episode, updateTransitions } = useEpisodeStore()

  if (!episode) return null

  const transitions = episode.transitions || {}

  const handleUpdate = (key: string, value: Transition | undefined) => {
    updateTransitions({ [key]: value })
  }

  return (
    <div>
      <Section title="デフォルトトランジション">
        <p className="text-xs text-[var(--text-secondary)] mb-3">
          個別設定がない場合に適用されるデフォルトのトランジション効果
        </p>
        <TransitionEditor
          label="セリフ（デフォルト）"
          value={transitions.defaultLine}
          onChange={(val) => handleUpdate('defaultLine', val)}
        />
        <TransitionEditor
          label="シーン画像（デフォルト）"
          value={transitions.defaultSceneImage}
          onChange={(val) => handleUpdate('defaultSceneImage', val)}
        />
      </Section>

      <Section title="画面遷移トランジション">
        <p className="text-xs text-[var(--text-secondary)] mb-3">
          タイトル画面やエンディングとの切り替え時のトランジション
        </p>
        <TransitionEditor
          label="タイトル → コンテンツ"
          value={transitions.titleToContent}
          onChange={(val) => handleUpdate('titleToContent', val)}
        />
        <TransitionEditor
          label="コンテンツ → エンディング"
          value={transitions.contentToEnding}
          onChange={(val) => handleUpdate('contentToEnding', val)}
        />
      </Section>
    </div>
  )
}
