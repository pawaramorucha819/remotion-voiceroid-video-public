import { useEpisodeStore } from '../../store/episodeStore'
import { TextField, NumberField, SelectField, FileField, Section } from '../ui/FormFields'
import { SoundEffect, SoundEffectTrigger } from '../../types/episode'

interface SoundEffectInspectorProps {
  index: number
}

const TRIGGER_TYPE_OPTIONS = [
  { value: 'lineStart', label: 'セリフ開始時' },
  { value: 'timestamp', label: 'タイムスタンプ' },
  { value: 'sceneImageStart', label: 'シーン画像表示時' },
]

export function SoundEffectInspector({ index }: SoundEffectInspectorProps) {
  const { episode, updateSoundEffect, deleteSoundEffect } = useEpisodeStore()

  if (!episode) return null

  const soundEffect = episode.soundEffects?.[index]
  if (!soundEffect) return <div className="text-[var(--text-secondary)]">効果音が見つかりません</div>

  const lineOptions = episode.lines.map(l => ({
    value: l.id,
    label: `[${l.id}] ${l.text.slice(0, 15)}...`
  }))

  const sceneImageOptions = (episode.sceneImages || []).map((si, i) => ({
    value: String(i),
    label: `[${i}] ${si.startLineId}→${si.endLineId}`
  }))

  const handleUpdate = (updates: Partial<SoundEffect>) => {
    updateSoundEffect(index, updates)
  }

  const handleTriggerTypeChange = (newType: string) => {
    let newTrigger: SoundEffectTrigger

    switch (newType) {
      case 'lineStart':
        newTrigger = {
          type: 'lineStart',
          lineId: episode.lines[0]?.id || ''
        }
        break
      case 'timestamp':
        newTrigger = {
          type: 'timestamp',
          seconds: 0
        }
        break
      case 'sceneImageStart':
        newTrigger = {
          type: 'sceneImageStart',
          sceneImageIndex: 0
        }
        break
      default:
        return
    }

    handleUpdate({ trigger: newTrigger })
  }

  const handleTriggerUpdate = (updates: Partial<SoundEffectTrigger>) => {
    handleUpdate({
      trigger: { ...soundEffect.trigger, ...updates } as SoundEffectTrigger
    })
  }

  return (
    <div>
      <Section title="効果音設定">
        <TextField
          label="ID"
          value={soundEffect.id || ''}
          onChange={(value) => handleUpdate({ id: value || undefined })}
          placeholder="se-001"
        />
        <FileField
          label="音声ファイル"
          value={soundEffect.src}
          onChange={(value) => handleUpdate({ src: value })}
          accept="audio/*"
          placeholder="/audio/se/sound.mp3"
        />
        <NumberField
          label="音量"
          value={soundEffect.volume ?? 0.8}
          onChange={(value) => handleUpdate({ volume: value })}
          min={0}
          max={1}
          step={0.05}
          showSlider
        />
      </Section>

      <Section title="トリガー">
        <SelectField
          label="トリガータイプ"
          value={soundEffect.trigger.type}
          onChange={handleTriggerTypeChange}
          options={TRIGGER_TYPE_OPTIONS}
        />

        {soundEffect.trigger.type === 'lineStart' && (
          <SelectField
            label="対象セリフ"
            value={soundEffect.trigger.lineId}
            onChange={(value) => handleTriggerUpdate({ lineId: value })}
            options={lineOptions}
          />
        )}

        {soundEffect.trigger.type === 'timestamp' && (
          <NumberField
            label="再生時刻 (秒)"
            value={soundEffect.trigger.seconds}
            onChange={(value) => handleTriggerUpdate({ seconds: value })}
            min={0}
            max={3600}
            step={0.1}
          />
        )}

        {soundEffect.trigger.type === 'sceneImageStart' && (
          <SelectField
            label="対象シーン画像"
            value={String(soundEffect.trigger.sceneImageIndex)}
            onChange={(value) => handleTriggerUpdate({ sceneImageIndex: parseInt(value) })}
            options={sceneImageOptions.length > 0 ? sceneImageOptions : [{ value: '0', label: '（シーン画像なし）' }]}
          />
        )}
      </Section>

      <Section title="操作">
        <button
          onClick={() => {
            if (confirm('この効果音を削除しますか？')) {
              deleteSoundEffect(index)
            }
          }}
          className="px-3 py-1.5 text-sm bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded transition-colors"
        >
          削除
        </button>
      </Section>
    </div>
  )
}
