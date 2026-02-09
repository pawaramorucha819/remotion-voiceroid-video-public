import { useEpisodeStore } from '../../store/episodeStore'
import { ColorField, FileField, Section, TextField, NumberField, SelectField, BooleanField } from '../ui/FormFields'
import { SubtitleConfig } from '../../types/episode'

// 字幕設定のデフォルト値
const DEFAULT_SUBTITLE: Required<SubtitleConfig> = {
  position: 'bottom',
  paddingBottom: 100,
  paddingTop: 100,
  maxWidth: '80%',
  backgroundColor: 'rgba(0, 0, 0, 0.7)',
  paddingVertical: 20,
  paddingHorizontal: 40,
  borderRadius: 10,
  fontFamily: "'Noto Sans JP', sans-serif",
  fontSize: 36,
  textColor: '#FFFFFF',
  lineHeight: 1.4,
  showSpeakerName: true,
  speakerFontSize: 24,
  speakerMarginBottom: 10,
}

export function StyleInspector() {
  const { episode, updateStyle } = useEpisodeStore()

  if (!episode) return null

  const style = episode.style || { backgroundColor: '#1a1a2e' }
  const subtitle = { ...DEFAULT_SUBTITLE, ...style.subtitle }

  const updateSubtitle = (updates: Partial<SubtitleConfig>) => {
    updateStyle({
      subtitle: { ...subtitle, ...updates }
    })
  }

  return (
    <div>
      <Section title="背景設定">
        <ColorField
          label="背景色"
          value={style.backgroundColor || '#1a1a2e'}
          onChange={(value) => updateStyle({ backgroundColor: value })}
        />
        <FileField
          label="背景画像"
          value={style.backgroundImage || ''}
          onChange={(value) => updateStyle({ backgroundImage: value || undefined })}
          accept="image/*"
          placeholder="/images/background.png"
        />
      </Section>

      <Section title="字幕 - 位置">
        <SelectField
          label="表示位置"
          value={subtitle.position}
          onChange={(value) => updateSubtitle({ position: value as 'bottom' | 'top' })}
          options={[
            { value: 'bottom', label: '下' },
            { value: 'top', label: '上' },
          ]}
        />
        <NumberField
          label="下余白 (px)"
          value={subtitle.paddingBottom}
          onChange={(value) => updateSubtitle({ paddingBottom: value })}
          min={0}
          max={500}
          showSlider
        />
        <NumberField
          label="上余白 (px)"
          value={subtitle.paddingTop}
          onChange={(value) => updateSubtitle({ paddingTop: value })}
          min={0}
          max={500}
          showSlider
        />
        <TextField
          label="最大幅"
          value={subtitle.maxWidth}
          onChange={(value) => updateSubtitle({ maxWidth: value })}
          placeholder="80%"
        />
      </Section>

      <Section title="字幕 - ボックス">
        <TextField
          label="背景色"
          value={subtitle.backgroundColor}
          onChange={(value) => updateSubtitle({ backgroundColor: value })}
          placeholder="rgba(0, 0, 0, 0.7)"
        />
        <NumberField
          label="上下パディング (px)"
          value={subtitle.paddingVertical}
          onChange={(value) => updateSubtitle({ paddingVertical: value })}
          min={0}
          max={100}
          showSlider
        />
        <NumberField
          label="左右パディング (px)"
          value={subtitle.paddingHorizontal}
          onChange={(value) => updateSubtitle({ paddingHorizontal: value })}
          min={0}
          max={200}
          showSlider
        />
        <NumberField
          label="角丸 (px)"
          value={subtitle.borderRadius}
          onChange={(value) => updateSubtitle({ borderRadius: value })}
          min={0}
          max={50}
          showSlider
        />
      </Section>

      <Section title="字幕 - テキスト">
        <TextField
          label="フォント"
          value={subtitle.fontFamily}
          onChange={(value) => updateSubtitle({ fontFamily: value })}
          placeholder="'Noto Sans JP', sans-serif"
        />
        <NumberField
          label="文字サイズ (px)"
          value={subtitle.fontSize}
          onChange={(value) => updateSubtitle({ fontSize: value })}
          min={10}
          max={100}
          showSlider
        />
        <ColorField
          label="文字色"
          value={subtitle.textColor}
          onChange={(value) => updateSubtitle({ textColor: value })}
        />
        <NumberField
          label="行の高さ"
          value={subtitle.lineHeight}
          onChange={(value) => updateSubtitle({ lineHeight: value })}
          min={1}
          max={3}
          step={0.1}
          showSlider
        />
      </Section>

      <Section title="字幕 - 話者名">
        <BooleanField
          label="話者名を表示"
          value={subtitle.showSpeakerName}
          onChange={(value) => updateSubtitle({ showSpeakerName: value })}
        />
        <NumberField
          label="話者名サイズ (px)"
          value={subtitle.speakerFontSize}
          onChange={(value) => updateSubtitle({ speakerFontSize: value })}
          min={10}
          max={60}
          showSlider
        />
        <NumberField
          label="話者名と字幕の間隔 (px)"
          value={subtitle.speakerMarginBottom}
          onChange={(value) => updateSubtitle({ speakerMarginBottom: value })}
          min={0}
          max={50}
          showSlider
        />
      </Section>
    </div>
  )
}
