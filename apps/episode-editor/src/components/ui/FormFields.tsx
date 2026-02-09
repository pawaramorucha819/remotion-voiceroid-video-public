import { useCallback, useState, useEffect } from 'react'

interface TextFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  multiline?: boolean
  rows?: number
}

// 確認ボタン付きのテキストフィールド（ID変更などに使用）
interface DeferredTextFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

export function DeferredTextField({ label, value, onChange, placeholder }: DeferredTextFieldProps) {
  const [localValue, setLocalValue] = useState(value)
  const [isDirty, setIsDirty] = useState(false)

  // 外部からの値変更を反映
  useEffect(() => {
    setLocalValue(value)
    setIsDirty(false)
  }, [value])

  const handleChange = (newValue: string) => {
    setLocalValue(newValue)
    setIsDirty(newValue !== value)
  }

  const handleConfirm = () => {
    if (isDirty) {
      onChange(localValue)
      setIsDirty(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleConfirm()
    } else if (e.key === 'Escape') {
      setLocalValue(value)
      setIsDirty(false)
    }
  }

  return (
    <div className="mb-3">
      <label className="block text-xs text-[var(--text-secondary)] mb-1">{label}</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={localValue}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`flex-1 px-2 py-1.5 text-sm bg-[var(--bg-tertiary)] border rounded text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] ${
            isDirty ? 'border-[var(--accent)]' : 'border-[var(--border)]'
          }`}
        />
        <button
          onClick={handleConfirm}
          disabled={!isDirty}
          className={`px-3 py-1.5 text-sm rounded transition-colors ${
            isDirty
              ? 'bg-[var(--accent)] text-white hover:bg-[var(--accent)]/80'
              : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] cursor-not-allowed'
          }`}
        >
          適用
        </button>
      </div>
      {isDirty && (
        <div className="text-xs text-[var(--accent)] mt-1">
          Enterキーまたは「適用」ボタンで確定
        </div>
      )}
    </div>
  )
}

export function TextField({ label, value, onChange, placeholder, multiline, rows = 3 }: TextFieldProps) {
  return (
    <div className="mb-3">
      <label className="block text-xs text-[var(--text-secondary)] mb-1">{label}</label>
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows}
          className="w-full px-2 py-1.5 text-sm bg-[var(--bg-tertiary)] border border-[var(--border)] rounded text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] resize-none"
        />
      ) : (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-2 py-1.5 text-sm bg-[var(--bg-tertiary)] border border-[var(--border)] rounded text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
        />
      )}
    </div>
  )
}

interface NumberFieldProps {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  showSlider?: boolean
}

export function NumberField({ label, value, onChange, min, max, step = 1, showSlider }: NumberFieldProps) {
  const handleChange = useCallback((newValue: number) => {
    if (min !== undefined && newValue < min) newValue = min
    if (max !== undefined && newValue > max) newValue = max
    onChange(newValue)
  }, [onChange, min, max])

  return (
    <div className="mb-3">
      <label className="block text-xs text-[var(--text-secondary)] mb-1">{label}</label>
      <div className="flex gap-2 items-center">
        <input
          type="number"
          value={value}
          onChange={(e) => handleChange(parseFloat(e.target.value) || 0)}
          min={min}
          max={max}
          step={step}
          className="w-20 px-2 py-1.5 text-sm bg-[var(--bg-tertiary)] border border-[var(--border)] rounded text-[var(--text-primary)]"
        />
        {showSlider && min !== undefined && max !== undefined && (
          <input
            type="range"
            value={value}
            onChange={(e) => handleChange(parseFloat(e.target.value))}
            min={min}
            max={max}
            step={step}
            className="flex-1 accent-[var(--accent)]"
          />
        )}
      </div>
    </div>
  )
}

interface SelectFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}

export function SelectField({ label, value, onChange, options }: SelectFieldProps) {
  return (
    <div className="mb-3">
      <label className="block text-xs text-[var(--text-secondary)] mb-1">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2 py-1.5 text-sm bg-[var(--bg-tertiary)] border border-[var(--border)] rounded text-[var(--text-primary)]"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  )
}

interface BooleanFieldProps {
  label: string
  value: boolean
  onChange: (value: boolean) => void
}

export function BooleanField({ label, value, onChange }: BooleanFieldProps) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-[var(--accent)]"
      />
      <label className="text-sm text-[var(--text-primary)]">{label}</label>
    </div>
  )
}

// Alias for BooleanField with different prop names
interface CheckboxFieldProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function CheckboxField({ label, checked, onChange }: CheckboxFieldProps) {
  return <BooleanField label={label} value={checked} onChange={onChange} />
}

interface ColorFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
}

export function ColorField({ label, value, onChange }: ColorFieldProps) {
  return (
    <div className="mb-3">
      <label className="block text-xs text-[var(--text-secondary)] mb-1">{label}</label>
      <div className="flex gap-2 items-center">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-10 h-8 rounded border border-[var(--border)] cursor-pointer"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#000000"
          className="flex-1 px-2 py-1.5 text-sm bg-[var(--bg-tertiary)] border border-[var(--border)] rounded text-[var(--text-primary)]"
        />
      </div>
    </div>
  )
}

interface FileFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  accept?: string
  placeholder?: string
}

export function FileField({ label, value, onChange, accept, placeholder }: FileFieldProps) {
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // ブラウザ版では相対パスを入力してもらう形式
      // 将来的にはファイル選択から相対パスを生成
      onChange(file.name)
    }
  }, [onChange])

  return (
    <div className="mb-3">
      <label className="block text-xs text-[var(--text-secondary)] mb-1">{label}</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder || '/path/to/file'}
          className="flex-1 px-2 py-1.5 text-sm bg-[var(--bg-tertiary)] border border-[var(--border)] rounded text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
        />
        <label className="px-3 py-1.5 text-sm bg-[var(--bg-tertiary)] border border-[var(--border)] rounded text-[var(--text-secondary)] hover:bg-[var(--border)] cursor-pointer transition-colors">
          📁
          <input
            type="file"
            accept={accept}
            onChange={handleFileSelect}
            className="hidden"
          />
        </label>
      </div>
    </div>
  )
}

interface SectionProps {
  title: string
  children: React.ReactNode
  defaultOpen?: boolean
}

export function Section({ title, children }: SectionProps) {
  return (
    <div className="mb-4">
      <h3 className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider mb-2 pb-1 border-b border-[var(--border)]">
        {title}
      </h3>
      {children}
    </div>
  )
}
