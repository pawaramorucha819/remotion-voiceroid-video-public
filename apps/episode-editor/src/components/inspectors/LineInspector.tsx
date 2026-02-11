import { useEpisodeStore } from '../../store/episodeStore'
import { TextField, NumberField, SelectField, FileField, Section, DeferredTextField } from '../ui/FormFields'
import { TransitionEditor } from '../ui/TransitionEditor'
import { Line, Transition, ImageWithTransition } from '../../types/episode'

interface LineInspectorProps {
  lineId: string
}

const POSITION_OPTIONS = [
  { value: 'center', label: '中央' },
  { value: 'left', label: '左' },
  { value: 'right', label: '右' },
  { value: 'background', label: '背景' },
]

// デフォルトの表情オプション（ExpressionSchemaに基づく）
const DEFAULT_EXPRESSION_OPTIONS = [
  { value: '', label: 'デフォルト' },
  { value: 'neutral', label: '普通' },
  { value: 'happy', label: '喜び' },
  { value: 'sad', label: '悲しみ' },
  { value: 'angry', label: '怒り' },
  { value: 'surprised', label: '驚き' },
  { value: 'thinking', label: '考え中' },
  { value: 'smug', label: 'ドヤ顔' },
  { value: 'embarrassed', label: '照れ' },
]

// キャラクターから利用可能な表情オプションを取得
function getExpressionOptionsForCharacter(character: { assets?: { expressions?: Record<string, unknown> } } | undefined) {
  const options = [{ value: '', label: 'デフォルト' }]

  // キャラクターのassets.expressionsが定義されていればそのキーを使用
  if (character?.assets?.expressions) {
    const expressionKeys = Object.keys(character.assets.expressions)
    expressionKeys.forEach(key => {
      // ラベルを日本語に変換（定義されていれば）
      const labelMap: Record<string, string> = {
        'neutral': '普通',
        'happy': '喜び',
        'sad': '悲しみ',
        'angry': '怒り',
        'surprised': '驚き',
        'thinking': '考え中',
        'smug': 'ドヤ顔',
        'embarrassed': '照れ',
      }
      options.push({ value: key, label: labelMap[key] || key })
    })
    return options
  }

  // デフォルトのオプションを返す
  return DEFAULT_EXPRESSION_OPTIONS
}

export function LineInspector({ lineId }: LineInspectorProps) {
  const { episode, updateLine, deleteLine, moveLine, duplicateLine, setSelection } = useEpisodeStore()

  if (!episode) return null

  const line = episode.lines.find(l => l.id === lineId)
  if (!line) return <div className="text-[var(--text-secondary)]">セリフが見つかりません</div>

  const lineIndex = episode.lines.findIndex(l => l.id === lineId)
  const canMoveUp = lineIndex > 0
  const canMoveDown = lineIndex < episode.lines.length - 1

  const handleUpdate = (updates: Partial<Line>) => {
    updateLine(lineId, updates)
  }

  const handleIdChange = (newId: string) => {
    updateLine(lineId, { id: newId })
    // ID変更後、新しいIDで選択を更新
    setSelection({ type: 'line', id: newId })
  }

  const handleImageUpdate = (key: string, value: unknown) => {
    const currentImage: ImageWithTransition = line.image || { src: '', position: 'center' as const, scale: 1, zIndex: 1 }
    handleUpdate({
      image: { ...currentImage, [key]: value }
    })
  }

  const handleExpressionUpdate = (characterId: string, expression: string) => {
    // Immer proxyを避けるためにdeep cloneする
    const currentExpression = line.expression
      ? JSON.parse(JSON.stringify(line.expression)) as Record<string, string>
      : {}

    if (expression) {
      // 新しい表情を設定
      const newExpression = { ...currentExpression, [characterId]: expression }
      console.log('Updating expression:', { characterId, expression, newExpression })
      handleUpdate({ expression: newExpression })
    } else {
      // 表情を削除
      delete currentExpression[characterId]
      const newExpression = Object.keys(currentExpression).length > 0 ? currentExpression : undefined
      console.log('Removing expression:', { characterId, newExpression })
      handleUpdate({ expression: newExpression })
    }
  }

  const handleTransitionUpdate = (type: 'transitionIn' | 'transitionOut', value: Transition | undefined) => {
    handleUpdate({ [type]: value })
  }

  const handleImageTransitionUpdate = (type: 'transitionIn' | 'transitionOut', value: Transition | undefined) => {
    if (line.image) {
      handleUpdate({
        image: { ...line.image, [type]: value }
      })
    }
  }

  // 話者キャラクターと他のキャラクターを取得
  const speakerCharacter = episode.characters?.find(c => c.id === line.speaker)
  const allCharacters = episode.characters || []

  return (
    <div>
      <Section title="セリフ情報">
        <DeferredTextField
          label="ID"
          value={line.id}
          onChange={handleIdChange}
          placeholder="001"
        />
        <TextField
          label="話者"
          value={line.speaker}
          onChange={(value) => handleUpdate({ speaker: value })}
          placeholder="speaker_a"
        />
        <TextField
          label="テキスト"
          value={line.text}
          onChange={(value) => handleUpdate({ text: value })}
          placeholder="セリフを入力..."
          multiline
          rows={4}
        />
      </Section>

      <Section title="字幕分割（オプション）">
        <div className="text-xs text-[var(--text-secondary)] mb-2">
          字幕を複数のセグメントに分割して表示できます。
          設定すると上の「テキスト」より優先されます。
        </div>
        {(line.subtitleSegments || []).map((segment, index) => (
          <div key={index} className="mb-3 p-2 bg-[var(--bg-tertiary)] rounded border border-[var(--border)]">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs text-[var(--text-secondary)]">セグメント {index + 1}</span>
              <button
                onClick={() => {
                  const newSegments = [...(line.subtitleSegments || [])]
                  newSegments.splice(index, 1)
                  handleUpdate({ subtitleSegments: newSegments.length > 0 ? newSegments : undefined })
                }}
                className="text-xs px-2 py-0.5 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded"
              >
                削除
              </button>
            </div>
            <TextField
              label="テキスト"
              value={segment.text}
              onChange={(value) => {
                const newSegments = [...(line.subtitleSegments || [])]
                newSegments[index] = { ...newSegments[index], text: value }
                handleUpdate({ subtitleSegments: newSegments })
              }}
              placeholder="セグメントのテキスト"
              multiline
              rows={2}
            />
            <NumberField
              label="開始秒数（空欄で均等分割）"
              value={segment.startSeconds ?? 0}
              onChange={(value) => {
                const newSegments = [...(line.subtitleSegments || [])]
                newSegments[index] = { ...newSegments[index], startSeconds: value || undefined }
                handleUpdate({ subtitleSegments: newSegments })
              }}
              min={0}
              max={line.durationInSeconds ?? 2}
              step={0.1}
            />
          </div>
        ))}
        <button
          onClick={() => {
            const newSegments = [...(line.subtitleSegments || []), { text: '' }]
            handleUpdate({ subtitleSegments: newSegments })
          }}
          className="w-full px-3 py-1.5 text-sm bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--border)] rounded transition-colors border border-dashed border-[var(--border)]"
        >
          + セグメント追加
        </button>
      </Section>

      <Section title="音声">
        <FileField
          label="音声ファイル"
          value={line.audio || ''}
          onChange={(value) => handleUpdate({ audio: value || undefined })}
          accept="audio/*"
          placeholder="/audio/001/xxx.wav"
        />
        <NumberField
          label="長さ (秒)"
          value={line.durationInSeconds ?? 2}
          onChange={(value) => handleUpdate({ durationInSeconds: value })}
          min={0}
          max={300}
          step={0.1}
          showSlider
        />
        <NumberField
          label="後の無音 (秒)"
          value={line.pauseAfter || 0}
          onChange={(value) => handleUpdate({ pauseAfter: value || undefined })}
          min={0}
          max={10}
          step={0.1}
          showSlider
        />
      </Section>

      <Section title="画像（オプション）">
        <FileField
          label="画像ファイル"
          value={line.image?.src || ''}
          onChange={(value) => {
            if (value) {
              handleImageUpdate('src', value)
            } else {
              handleUpdate({ image: undefined })
            }
          }}
          accept="image/*"
          placeholder="/images/001/image.png"
        />
        {line.image && (
          <>
            <SelectField
              label="位置"
              value={line.image.position || 'center'}
              onChange={(value) => handleImageUpdate('position', value)}
              options={POSITION_OPTIONS}
            />
            <NumberField
              label="X オフセット (px)"
              value={line.image.x || 0}
              onChange={(value) => handleImageUpdate('x', value || undefined)}
              min={-1000}
              max={1000}
              step={10}
            />
            <NumberField
              label="Y オフセット (px)"
              value={line.image.y || 0}
              onChange={(value) => handleImageUpdate('y', value || undefined)}
              min={-1000}
              max={1000}
              step={10}
            />
            <NumberField
              label="スケール"
              value={line.image.scale || 1}
              onChange={(value) => handleImageUpdate('scale', value)}
              min={0.1}
              max={3}
              step={0.05}
              showSlider
            />
            <NumberField
              label="zIndex"
              value={line.image.zIndex || 1}
              onChange={(value) => handleImageUpdate('zIndex', value)}
              min={0}
              max={100}
              step={1}
            />
            <div className="mt-3 space-y-2">
              <TransitionEditor
                label="画像トランジション（入り）"
                value={line.image.transitionIn}
                onChange={(val) => handleImageTransitionUpdate('transitionIn', val)}
              />
              <TransitionEditor
                label="画像トランジション（出）"
                value={line.image.transitionOut}
                onChange={(val) => handleImageTransitionUpdate('transitionOut', val)}
              />
            </div>
          </>
        )}
      </Section>

      <Section title="画像分割（オプション）">
        <div className="text-xs text-[var(--text-secondary)] mb-2">
          画像を複数のセグメントに分割して切り替えられます。
          設定すると上の「画像」より優先されます。
        </div>
        {(line.imageSegments || []).map((segment, index) => (
          <div key={index} className="mb-3 p-2 bg-[var(--bg-tertiary)] rounded border border-[var(--border)]">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs text-[var(--text-secondary)]">画像セグメント {index + 1}</span>
              <button
                onClick={() => {
                  const newSegments = [...(line.imageSegments || [])]
                  newSegments.splice(index, 1)
                  handleUpdate({ imageSegments: newSegments.length > 0 ? newSegments : undefined })
                }}
                className="text-xs px-2 py-0.5 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded"
              >
                削除
              </button>
            </div>
            <FileField
              label="画像ファイル"
              value={segment.src}
              onChange={(value) => {
                const newSegments = [...(line.imageSegments || [])]
                newSegments[index] = { ...newSegments[index], src: value }
                handleUpdate({ imageSegments: newSegments })
              }}
              accept="image/*"
              placeholder="/images/001/image.png"
            />
            <NumberField
              label="開始秒数（空欄で均等分割）"
              value={segment.startSeconds ?? 0}
              onChange={(value) => {
                const newSegments = [...(line.imageSegments || [])]
                newSegments[index] = { ...newSegments[index], startSeconds: value || undefined }
                handleUpdate({ imageSegments: newSegments })
              }}
              min={0}
              max={line.durationInSeconds ?? 2}
              step={0.1}
            />
            <SelectField
              label="位置"
              value={segment.position || ''}
              onChange={(value) => {
                const newSegments = [...(line.imageSegments || [])]
                const positionValue = value as 'center' | 'left' | 'right' | 'background' | undefined
                newSegments[index] = { ...newSegments[index], position: positionValue || undefined }
                handleUpdate({ imageSegments: newSegments })
              }}
              options={[{ value: '', label: '継承' }, ...POSITION_OPTIONS]}
            />
            <NumberField
              label="スケール"
              value={segment.scale || 0}
              onChange={(value) => {
                const newSegments = [...(line.imageSegments || [])]
                newSegments[index] = { ...newSegments[index], scale: value || undefined }
                handleUpdate({ imageSegments: newSegments })
              }}
              min={0}
              max={3}
              step={0.05}
            />
          </div>
        ))}
        <button
          onClick={() => {
            const newSegments = [...(line.imageSegments || []), { src: '' }]
            handleUpdate({ imageSegments: newSegments })
          }}
          className="w-full px-3 py-1.5 text-sm bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--border)] rounded transition-colors border border-dashed border-[var(--border)]"
        >
          + 画像セグメント追加
        </button>
      </Section>

      {/* 表情設定 */}
      {allCharacters.length > 0 && (
        <Section title="キャラクター表情">
          {speakerCharacter && (
            <SelectField
              label={`${speakerCharacter.displayName}（話者）`}
              value={line.expression?.[speakerCharacter.id] || ''}
              onChange={(val) => handleExpressionUpdate(speakerCharacter.id, val)}
              options={getExpressionOptionsForCharacter(speakerCharacter)}
            />
          )}
          {allCharacters
            .filter(c => c.id !== line.speaker)
            .map(char => (
              <SelectField
                key={char.id}
                label={char.displayName}
                value={line.expression?.[char.id] || ''}
                onChange={(val) => handleExpressionUpdate(char.id, val)}
                options={getExpressionOptionsForCharacter(char)}
              />
            ))
          }
        </Section>
      )}

      {/* トランジション設定 */}
      <Section title="字幕トランジション">
        <TransitionEditor
          label="入りトランジション"
          value={line.transitionIn}
          onChange={(val) => handleTransitionUpdate('transitionIn', val)}
        />
        <TransitionEditor
          label="出トランジション"
          value={line.transitionOut}
          onChange={(val) => handleTransitionUpdate('transitionOut', val)}
        />
      </Section>

      <Section title="操作">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => moveLine(lineId, 'up')}
            disabled={!canMoveUp}
            className={`px-3 py-1.5 text-sm rounded transition-colors ${
              canMoveUp
                ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--border)]'
                : 'bg-[var(--bg-tertiary)]/50 text-[var(--text-secondary)]/50 cursor-not-allowed'
            }`}
          >
            ↑ 上へ
          </button>
          <button
            onClick={() => moveLine(lineId, 'down')}
            disabled={!canMoveDown}
            className={`px-3 py-1.5 text-sm rounded transition-colors ${
              canMoveDown
                ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--border)]'
                : 'bg-[var(--bg-tertiary)]/50 text-[var(--text-secondary)]/50 cursor-not-allowed'
            }`}
          >
            ↓ 下へ
          </button>
          <button
            onClick={() => duplicateLine(lineId)}
            className="px-3 py-1.5 text-sm bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--border)] rounded transition-colors"
          >
            複製
          </button>
          <button
            onClick={() => {
              if (confirm('このセリフを削除しますか？')) {
                deleteLine(lineId)
              }
            }}
            className="px-3 py-1.5 text-sm bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded transition-colors"
          >
            削除
          </button>
        </div>
      </Section>
    </div>
  )
}
