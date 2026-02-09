import { useEpisodeStore } from '../../store/episodeStore'
import { TextField, NumberField, BooleanField, FileField, Section } from '../ui/FormFields'

export function EndingInspector() {
  const { episode, updateEnding } = useEpisodeStore()

  if (!episode) return null

  const ending = episode.ending || { enabled: true, durationInSeconds: 3, text: 'ご視聴ありがとうございました' }

  return (
    <div>
      <Section title="エンディング">
        <BooleanField
          label="有効"
          value={ending.enabled ?? true}
          onChange={(value) => updateEnding({ enabled: value })}
        />
        <NumberField
          label="表示時間 (秒)"
          value={ending.durationInSeconds ?? 3}
          onChange={(value) => updateEnding({ durationInSeconds: value })}
          min={0}
          max={30}
          step={0.5}
          showSlider
        />
        <TextField
          label="テキスト"
          value={ending.text || ''}
          onChange={(value) => updateEnding({ text: value })}
          placeholder="ご視聴ありがとうございました"
        />
        <FileField
          label="背景画像"
          value={ending.backgroundImage || ''}
          onChange={(value) => updateEnding({ backgroundImage: value || undefined })}
          accept="image/*"
          placeholder="/images/ending_bg.png"
        />
      </Section>
    </div>
  )
}
