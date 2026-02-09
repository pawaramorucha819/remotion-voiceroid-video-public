import { useEpisodeStore } from '../../store/episodeStore'
import { NumberField, SelectField, FileField, Section } from '../ui/FormFields'
import { TransitionEditor } from '../ui/TransitionEditor'
import { SceneImage, Transition } from '../../types/episode'

interface SceneImageInspectorProps {
  index: number
}

const POSITION_OPTIONS = [
  { value: 'center', label: '中央' },
  { value: 'left', label: '左' },
  { value: 'right', label: '右' },
  { value: 'background', label: '背景' },
]

export function SceneImageInspector({ index }: SceneImageInspectorProps) {
  const { episode, updateSceneImage, deleteSceneImage } = useEpisodeStore()

  if (!episode || !episode.sceneImages) return null

  const sceneImage = episode.sceneImages[index]
  if (!sceneImage) return <div className="text-[var(--text-secondary)]">シーン画像が見つかりません</div>

  const lineOptions = episode.lines.map(l => ({
    value: l.id,
    label: `[${l.id}] ${l.text.slice(0, 15)}...`
  }))

  const handleUpdate = (updates: Partial<SceneImage>) => {
    updateSceneImage(index, updates)
  }

  const handleTransitionUpdate = (type: 'transitionIn' | 'transitionOut', value: Transition | undefined) => {
    handleUpdate({ [type]: value })
  }

  return (
    <div>
      <Section title="シーン画像">
        <FileField
          label="画像ファイル"
          value={sceneImage.src}
          onChange={(value) => handleUpdate({ src: value })}
          accept="image/*"
          placeholder="/images/001/diagram.png"
        />
        <SelectField
          label="開始セリフ"
          value={sceneImage.startLineId}
          onChange={(value) => handleUpdate({ startLineId: value })}
          options={lineOptions}
        />
        <SelectField
          label="終了セリフ"
          value={sceneImage.endLineId}
          onChange={(value) => handleUpdate({ endLineId: value })}
          options={lineOptions}
        />
      </Section>

      <Section title="表示設定">
        <SelectField
          label="位置"
          value={sceneImage.position || 'center'}
          onChange={(value) => handleUpdate({ position: value as SceneImage['position'] })}
          options={POSITION_OPTIONS}
        />
        <NumberField
          label="X オフセット (px)"
          value={sceneImage.x || 0}
          onChange={(value) => handleUpdate({ x: value || undefined })}
          min={-1000}
          max={1000}
          step={10}
        />
        <NumberField
          label="Y オフセット (px)"
          value={sceneImage.y || 0}
          onChange={(value) => handleUpdate({ y: value || undefined })}
          min={-1000}
          max={1000}
          step={10}
        />
        <NumberField
          label="スケール"
          value={sceneImage.scale || 1}
          onChange={(value) => handleUpdate({ scale: value })}
          min={0.1}
          max={3}
          step={0.05}
          showSlider
        />
        <NumberField
          label="zIndex"
          value={sceneImage.zIndex || 1}
          onChange={(value) => handleUpdate({ zIndex: value })}
          min={0}
          max={100}
          step={1}
        />
      </Section>

      <Section title="トランジション">
        <TransitionEditor
          label="入りトランジション"
          value={sceneImage.transitionIn}
          onChange={(val) => handleTransitionUpdate('transitionIn', val)}
        />
        <TransitionEditor
          label="出トランジション"
          value={sceneImage.transitionOut}
          onChange={(val) => handleTransitionUpdate('transitionOut', val)}
        />
      </Section>

      <Section title="操作">
        <button
          onClick={() => {
            if (confirm('このシーン画像を削除しますか？')) {
              deleteSceneImage(index)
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
