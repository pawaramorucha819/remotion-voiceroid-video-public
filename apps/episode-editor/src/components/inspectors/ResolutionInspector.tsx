import { useEpisodeStore } from '../../store/episodeStore'
import { NumberField, SelectField, Section } from '../ui/FormFields'

const PRESETS = [
  { value: '1920x1080', label: 'Full HD (1920x1080)' },
  { value: '1280x720', label: 'HD (1280x720)' },
  { value: '3840x2160', label: '4K (3840x2160)' },
  { value: '1080x1920', label: 'Shorts/TikTok (1080x1920)' },
]

export function ResolutionInspector() {
  const { episode, updateResolution } = useEpisodeStore()

  if (!episode) return null

  const currentPreset = `${episode.resolution.width}x${episode.resolution.height}`

  const handlePresetChange = (preset: string) => {
    const [width, height] = preset.split('x').map(Number)
    updateResolution({ width, height })
  }

  return (
    <div>
      <Section title="解像度">
        <SelectField
          label="プリセット"
          value={PRESETS.find(p => p.value === currentPreset)?.value || 'custom'}
          onChange={handlePresetChange}
          options={[...PRESETS, { value: 'custom', label: 'カスタム' }]}
        />
        <NumberField
          label="幅 (px)"
          value={episode.resolution.width}
          onChange={(value) => updateResolution({ width: value })}
          min={1}
          max={7680}
          step={1}
        />
        <NumberField
          label="高さ (px)"
          value={episode.resolution.height}
          onChange={(value) => updateResolution({ height: value })}
          min={1}
          max={4320}
          step={1}
        />
      </Section>
    </div>
  )
}
