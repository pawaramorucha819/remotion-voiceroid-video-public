import { SelectField, NumberField } from './FormFields'
import { Transition, TransitionType } from '../../types/episode'

const TRANSITION_TYPE_OPTIONS: { value: TransitionType; label: string }[] = [
  { value: 'none', label: 'なし' },
  { value: 'fadeIn', label: 'フェードイン' },
  { value: 'fadeOut', label: 'フェードアウト' },
  { value: 'crossDissolve', label: 'クロスディゾルブ' },
  { value: 'slideLeft', label: 'スライド（左）' },
  { value: 'slideRight', label: 'スライド（右）' },
  { value: 'slideUp', label: 'スライド（上）' },
  { value: 'slideDown', label: 'スライド（下）' },
  { value: 'wipeLeft', label: 'ワイプ（左）' },
  { value: 'wipeRight', label: 'ワイプ（右）' },
  { value: 'zoomIn', label: 'ズームイン' },
  { value: 'zoomOut', label: 'ズームアウト' },
  { value: 'blur', label: 'ブラー' },
]

const EASING_OPTIONS = [
  { value: '', label: 'デフォルト' },
  { value: 'linear', label: 'リニア' },
  { value: 'easeIn', label: 'イーズイン' },
  { value: 'easeOut', label: 'イーズアウト' },
  { value: 'easeInOut', label: 'イーズインアウト' },
]

interface TransitionEditorProps {
  label: string
  value: Transition | undefined
  onChange: (value: Transition | undefined) => void
  showClear?: boolean
}

export function TransitionEditor({ label, value, onChange, showClear = true }: TransitionEditorProps) {
  const handleUpdate = (key: keyof Transition, val: unknown) => {
    const current = value || { type: 'none' as const, durationSeconds: 0.3 }
    onChange({ ...current, [key]: val })
  }

  const handleClear = () => {
    onChange(undefined)
  }

  const isEnabled = value && value.type !== 'none'

  return (
    <div className="space-y-2 p-2 bg-[var(--bg-tertiary)]/50 rounded">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
        {showClear && value && (
          <button
            onClick={handleClear}
            className="text-xs text-red-400 hover:text-red-300"
          >
            クリア
          </button>
        )}
      </div>
      <SelectField
        label="タイプ"
        value={value?.type || 'none'}
        onChange={(val) => handleUpdate('type', val)}
        options={TRANSITION_TYPE_OPTIONS}
      />
      {isEnabled && (
        <>
          <NumberField
            label="時間 (秒)"
            value={value?.durationSeconds || 0.3}
            onChange={(val) => handleUpdate('durationSeconds', val)}
            min={0.1}
            max={3}
            step={0.1}
            showSlider
          />
          <SelectField
            label="イージング"
            value={value?.easing || ''}
            onChange={(val) => handleUpdate('easing', val || undefined)}
            options={EASING_OPTIONS}
          />
        </>
      )}
    </div>
  )
}
