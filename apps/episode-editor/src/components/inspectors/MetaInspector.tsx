import { useEpisodeStore } from '../../store/episodeStore'
import { TextField, NumberField, Section } from '../ui/FormFields'

export function MetaInspector() {
  const { episode, updateMeta, updateFps } = useEpisodeStore()

  if (!episode) return null

  return (
    <div>
      <Section title="メタ情報">
        <TextField
          label="エピソードID"
          value={episode.meta.episodeId}
          onChange={(value) => updateMeta({ episodeId: value })}
          placeholder="001"
        />
        <TextField
          label="タイトル"
          value={episode.meta.title}
          onChange={(value) => updateMeta({ title: value })}
          placeholder="エピソードタイトル"
        />
      </Section>

      <Section title="動画設定">
        <NumberField
          label="FPS"
          value={episode.fps}
          onChange={updateFps}
          min={1}
          max={120}
          step={1}
        />
      </Section>
    </div>
  )
}
