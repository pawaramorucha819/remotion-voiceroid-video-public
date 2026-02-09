import { useEpisodeStore } from '../../store/episodeStore'
import { TextField, NumberField, SelectField, FileField, Section, CheckboxField } from '../ui/FormFields'
import { Bgm } from '../../types/episode'

interface BgmInspectorProps {
  index: number
}

export function BgmInspector({ index }: BgmInspectorProps) {
  const { episode, updateBgm, deleteBgm } = useEpisodeStore()

  if (!episode) return null

  // bgmを配列として取得
  const bgmArray = episode.bgm
    ? (Array.isArray(episode.bgm) ? episode.bgm : [episode.bgm])
    : []

  const bgm = bgmArray[index]
  if (!bgm) return <div className="text-[var(--text-secondary)]">BGMが見つかりません</div>

  const lineOptions = [
    { value: '', label: '（動画開始から）' },
    ...episode.lines.map(l => ({
      value: l.id,
      label: `[${l.id}] ${l.text.slice(0, 15)}...`
    }))
  ]

  const endLineOptions = [
    { value: '', label: '（動画終了まで）' },
    ...episode.lines.map(l => ({
      value: l.id,
      label: `[${l.id}] ${l.text.slice(0, 15)}...`
    }))
  ]

  const handleUpdate = (updates: Partial<Bgm>) => {
    updateBgm(index, updates)
  }

  return (
    <div>
      <Section title="BGM設定">
        <TextField
          label="ID"
          value={bgm.id || ''}
          onChange={(value) => handleUpdate({ id: value || undefined })}
          placeholder="main-bgm"
        />
        <FileField
          label="音声ファイル"
          value={bgm.src}
          onChange={(value) => handleUpdate({ src: value })}
          accept="audio/*"
          placeholder="/audio/bgm/music.mp3"
        />
        <NumberField
          label="音量"
          value={bgm.volume ?? 0.3}
          onChange={(value) => handleUpdate({ volume: value })}
          min={0}
          max={1}
          step={0.05}
          showSlider
        />
        <CheckboxField
          label="ループ再生"
          checked={bgm.loop ?? true}
          onChange={(checked) => handleUpdate({ loop: checked })}
        />
      </Section>

      <Section title="フェード">
        <NumberField
          label="フェードイン (秒)"
          value={bgm.fadeInSeconds ?? 0}
          onChange={(value) => handleUpdate({ fadeInSeconds: value })}
          min={0}
          max={10}
          step={0.1}
          showSlider
        />
        <NumberField
          label="フェードアウト (秒)"
          value={bgm.fadeOutSeconds ?? 0}
          onChange={(value) => handleUpdate({ fadeOutSeconds: value })}
          min={0}
          max={10}
          step={0.1}
          showSlider
        />
      </Section>

      <Section title="再生範囲">
        <SelectField
          label="開始セリフ"
          value={bgm.startLineId || ''}
          onChange={(value) => handleUpdate({ startLineId: value || undefined })}
          options={lineOptions}
        />
        <SelectField
          label="終了セリフ"
          value={bgm.endLineId || ''}
          onChange={(value) => handleUpdate({ endLineId: value || undefined })}
          options={endLineOptions}
        />
      </Section>

      <Section title="操作">
        <button
          onClick={() => {
            if (confirm('このBGMを削除しますか？')) {
              deleteBgm(index)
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
