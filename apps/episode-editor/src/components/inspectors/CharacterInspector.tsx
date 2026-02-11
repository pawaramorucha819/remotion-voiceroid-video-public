import { useEpisodeStore } from '../../store/episodeStore'
import { TextField, NumberField, SelectField, FileField, Section, DeferredTextField } from '../ui/FormFields'
import { Character } from '../../types/episode'

interface CharacterInspectorProps {
  characterId: string
}

const ANCHOR_OPTIONS = [
  { value: 'topLeft', label: '左上' },
  { value: 'topRight', label: '右上' },
  { value: 'bottomLeft', label: '左下' },
  { value: 'bottomRight', label: '右下' },
  { value: 'center', label: '中央' },
]

export function CharacterInspector({ characterId }: CharacterInspectorProps) {
  const { episode, updateCharacter, deleteCharacter, setSelection } = useEpisodeStore()

  if (!episode || !episode.characters) return null

  const character = episode.characters.find(c => c.id === characterId)
  if (!character) return <div className="text-[var(--text-secondary)]">キャラクターが見つかりません</div>

  const handleUpdate = (updates: Partial<Character>) => {
    updateCharacter(characterId, updates)
  }

  const handleIdChange = (newId: string) => {
    updateCharacter(characterId, { id: newId })
    // ID変更後、新しいIDで選択を更新
    setSelection({ type: 'character', id: newId })
  }

  const handleLayoutUpdate = (key: string, value: unknown) => {
    handleUpdate({
      layout: { ...character.layout, [key]: value }
    })
  }

  const handleAssetsUpdate = (category: 'base' | 'eyes' | 'mouth', key: string, value: string) => {
    if (category === 'base') {
      handleUpdate({
        assets: { ...character.assets, base: value }
      })
    } else {
      handleUpdate({
        assets: {
          ...character.assets,
          [category]: { ...character.assets[category], [key]: value }
        }
      })
    }
  }

  return (
    <div>
      <Section title="基本情報">
        <DeferredTextField
          label="ID"
          value={character.id}
          onChange={handleIdChange}
          placeholder="speaker_a"
        />
        <TextField
          label="表示名"
          value={character.displayName}
          onChange={(value) => handleUpdate({ displayName: value })}
          placeholder="話者A"
        />
        <TextField
          label="表示色"
          value={character.color || ''}
          onChange={(value) => handleUpdate({ color: value || undefined })}
          placeholder="#4A90D9"
        />
      </Section>

      <Section title="レイアウト">
        <SelectField
          label="アンカー"
          value={character.layout?.anchor || 'bottomLeft'}
          onChange={(value) => handleLayoutUpdate('anchor', value)}
          options={ANCHOR_OPTIONS}
        />
        <NumberField
          label="X座標"
          value={character.layout?.x || 140}
          onChange={(value) => handleLayoutUpdate('x', value)}
          min={-1000}
          max={3000}
          step={10}
        />
        <NumberField
          label="Y座標"
          value={character.layout?.y || 980}
          onChange={(value) => handleLayoutUpdate('y', value)}
          min={-1000}
          max={3000}
          step={10}
        />
        <NumberField
          label="スケール"
          value={character.layout?.scale || 0.9}
          onChange={(value) => handleLayoutUpdate('scale', value)}
          min={0.1}
          max={10}
          step={0.1}
          showSlider
        />
        <NumberField
          label="zIndex"
          value={character.layout?.zIndex || 5}
          onChange={(value) => handleLayoutUpdate('zIndex', value)}
          min={0}
          max={100}
          step={1}
        />
      </Section>

      <Section title="アセット - ベース">
        <FileField
          label="ベース画像"
          value={character.assets.base}
          onChange={(value) => handleAssetsUpdate('base', '', value)}
          accept="image/*"
          placeholder="/characters/speaker_a/base.png"
        />
      </Section>

      <Section title="アセット - 目">
        <FileField
          label="開き"
          value={character.assets.eyes.open}
          onChange={(value) => handleAssetsUpdate('eyes', 'open', value)}
          accept="image/*"
        />
        <FileField
          label="半開き"
          value={character.assets.eyes.half || ''}
          onChange={(value) => handleAssetsUpdate('eyes', 'half', value)}
          accept="image/*"
        />
        <FileField
          label="閉じ"
          value={character.assets.eyes.blink}
          onChange={(value) => handleAssetsUpdate('eyes', 'blink', value)}
          accept="image/*"
        />
      </Section>

      <Section title="アセット - 口">
        <FileField
          label="閉じ"
          value={character.assets.mouth.close}
          onChange={(value) => handleAssetsUpdate('mouth', 'close', value)}
          accept="image/*"
        />
        <FileField
          label="小さく開く"
          value={character.assets.mouth.small || ''}
          onChange={(value) => handleAssetsUpdate('mouth', 'small', value)}
          accept="image/*"
        />
        <FileField
          label="開く"
          value={character.assets.mouth.open}
          onChange={(value) => handleAssetsUpdate('mouth', 'open', value)}
          accept="image/*"
        />
      </Section>

      <Section title="操作">
        <button
          onClick={() => {
            if (confirm('このキャラクターを削除しますか？')) {
              deleteCharacter(characterId)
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
