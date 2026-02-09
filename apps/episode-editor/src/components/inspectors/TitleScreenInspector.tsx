import { useEpisodeStore } from '../../store/episodeStore'
import { TextField, NumberField, BooleanField, FileField, Section } from '../ui/FormFields'

export function TitleScreenInspector() {
  const { episode, updateTitleScreen } = useEpisodeStore()

  if (!episode) return null

  const titleScreen = episode.titleScreen || { enabled: true, durationInSeconds: 3 }

  return (
    <div>
      <Section title="タイトル画面">
        <BooleanField
          label="有効"
          value={titleScreen.enabled ?? true}
          onChange={(value) => updateTitleScreen({ enabled: value })}
        />
        <NumberField
          label="表示時間 (秒)"
          value={titleScreen.durationInSeconds ?? 3}
          onChange={(value) => updateTitleScreen({ durationInSeconds: value })}
          min={0}
          max={30}
          step={0.5}
          showSlider
        />
        <TextField
          label="サブタイトル"
          value={titleScreen.subtitle || ''}
          onChange={(value) => updateTitleScreen({ subtitle: value || undefined })}
          placeholder="サブタイトル（オプション）"
        />
        <FileField
          label="背景画像"
          value={titleScreen.backgroundImage || ''}
          onChange={(value) => updateTitleScreen({ backgroundImage: value || undefined })}
          accept="image/*"
          placeholder="/images/title_bg.png"
        />
      </Section>
    </div>
  )
}
