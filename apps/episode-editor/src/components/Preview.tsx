import { useMemo } from 'react'
import { useEpisodeStore } from '../store/episodeStore'
import { LocalImage } from './ui/LocalImage'
import { SubtitleConfig } from '../types/episode'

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

export function Preview() {
  const { episode, selection } = useEpisodeStore()

  if (!episode) return null

  const { width, height } = episode.resolution
  const aspectRatio = width / height

  // 選択中のセリフ
  const selectedLine = useMemo(() => {
    if (selection?.type === 'line') {
      return episode.lines.find(l => l.id === selection.id)
    }
    return null
  }, [episode.lines, selection])

  // 選択中のシーン画像
  const selectedSceneImage = useMemo(() => {
    if (selection?.type === 'sceneImage' && episode.sceneImages) {
      return episode.sceneImages[selection.index]
    }
    return null
  }, [episode.sceneImages, selection])

  // スタイル
  const style = episode.style || { backgroundColor: '#1a1a2e' }

  // 字幕設定（デフォルト値とマージ）
  const subtitle = { ...DEFAULT_SUBTITLE, ...style.subtitle }

  return (
    <div className="h-full flex flex-col items-center justify-center">
      {/* プレビューエリア */}
      <div
        className="relative bg-black shadow-2xl overflow-hidden"
        style={{
          width: '100%',
          maxWidth: '800px',
          aspectRatio: aspectRatio,
        }}
      >
        {/* 背景 */}
        <div
          className="absolute inset-0"
          style={{ backgroundColor: style.backgroundColor }}
        />

        {/* 背景画像 */}
        {style.backgroundImage && (
          <div className="absolute inset-0">
            <LocalImage
              src={style.backgroundImage}
              className="w-full h-full object-cover"
              placeholder={
                <div className="w-full h-full bg-gray-600/50 flex items-center justify-center text-white text-sm">
                  {style.backgroundImage}
                </div>
              }
            />
          </div>
        )}

        {/* シーン画像 - Remotionと同じレイアウト */}
        {selectedSceneImage && (() => {
          const scaleRatio = 800 / width
          const transforms = [
            selectedSceneImage.x || selectedSceneImage.y
              ? `translate(${(selectedSceneImage.x || 0) * scaleRatio}px, ${(selectedSceneImage.y || 0) * scaleRatio}px)`
              : null,
            `scale(${selectedSceneImage.scale || 1})`,
          ].filter(Boolean).join(' ')
          return (
          <div
            className="absolute inset-0"
            style={{
              ...getImagePositionStyle(selectedSceneImage.position || 'center', scaleRatio),
              zIndex: selectedSceneImage.zIndex ?? (selectedSceneImage.position === 'background' ? 0 : 1),
            }}
          >
            <LocalImage
              src={selectedSceneImage.src}
              style={{
                maxWidth: selectedSceneImage.position === 'background' ? '100%' : '60%',
                maxHeight: selectedSceneImage.position === 'background' ? '100%' : '50%',
                objectFit: selectedSceneImage.position === 'background' ? 'cover' : 'contain',
                transform: transforms,
                opacity: selectedSceneImage.position === 'background' ? 0.5 : 1,
              }}
              placeholder={
                <div className="bg-blue-500/30 border-2 border-blue-500 rounded p-4 text-white text-xs">
                  <div>🖼️ SceneImage</div>
                  <div className="truncate max-w-[150px]">{selectedSceneImage.src}</div>
                </div>
              }
            />
          </div>
          )
        })()}

        {/* 選択中のセリフの画像 - Remotionと同じflexboxレイアウト */}
        {selectedLine?.image && (() => {
          const scaleRatio = 800 / width
          const image = selectedLine.image
          const transforms = [
            image.x || image.y
              ? `translate(${(image.x || 0) * scaleRatio}px, ${(image.y || 0) * scaleRatio}px)`
              : null,
            `scale(${image.scale || 1})`,
          ].filter(Boolean).join(' ')
          return (
          <div
            className="absolute inset-0"
            style={{
              ...getImagePositionStyle(image.position || 'center', scaleRatio),
              zIndex: image.zIndex || 1,
            }}
          >
            <LocalImage
              src={image.src}
              style={{
                maxWidth: image.position === 'background' ? '100%' : '60%',
                maxHeight: image.position === 'background' ? '100%' : '50%',
                objectFit: image.position === 'background' ? 'cover' : 'contain',
                transform: transforms,
                opacity: image.position === 'background' ? 0.5 : 1,
              }}
              placeholder={
                <div
                  className="bg-green-500/30 border-2 border-green-500 rounded p-4 text-white text-xs"
                  style={{ transform: transforms }}
                >
                  <div>🖼️ LineImage</div>
                  <div className="truncate max-w-[150px]">{image.src}</div>
                </div>
              }
            />
          </div>
          )
        })()}

        {/* キャラクター */}
        {episode.characters?.map((char) => {
          const charScale = char.layout?.scale || 0.9
          const scaleRatio = 800 / width // プレビューサイズへのスケール比
          // Remotionと同じ: 300px * scale がキャラサイズ
          const charSize = 300 * charScale * scaleRatio

          return (
            <div
              key={char.id}
              className={`absolute ${selection?.type === 'character' && selection.id === char.id ? 'ring-2 ring-[var(--accent)]' : ''}`}
              style={{
                ...getCharacterPositionStyle(char.layout, width, scaleRatio),
                width: charSize,
                height: charSize,
                zIndex: char.layout?.zIndex || 5,
              }}
            >
              <LocalImage
                src={char.assets.base}
                alt={char.displayName}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                }}
                placeholder={
                  <div className="bg-purple-500/30 border border-purple-500 rounded p-2 text-white text-xs w-full h-full flex flex-col items-center justify-center">
                    <div>👤 {char.displayName}</div>
                    <div className="text-[10px] opacity-70">
                      scale: {charScale}
                    </div>
                  </div>
                }
              />
            </div>
          )
        })}

        {/* 字幕プレビュー - Remotionと同じレイアウト */}
        {/* CSSスケーリングで全体を縮小（Remotionと同じ動作） */}
        {selectedLine && (() => {
          const scaleRatio = 800 / width
          // 位置に応じたスタイル
          const positionStyle: React.CSSProperties =
            subtitle.position === 'top'
              ? { justifyContent: 'flex-start', alignItems: 'center', paddingTop: subtitle.paddingTop }
              : { justifyContent: 'flex-end', alignItems: 'center', paddingBottom: subtitle.paddingBottom }

          return (
            <div
              className="absolute inset-0"
              style={{
                // 元の解像度でレンダリングしてからスケーリング
                width: width,
                height: height,
                transform: `scale(${scaleRatio})`,
                transformOrigin: 'top left',
                zIndex: 10,
                pointerEvents: 'none',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  fontFamily: subtitle.fontFamily,
                  ...positionStyle,
                }}
              >
                <div
                  style={{
                    backgroundColor: subtitle.backgroundColor,
                    padding: `${subtitle.paddingVertical}px ${subtitle.paddingHorizontal}px`,
                    borderRadius: subtitle.borderRadius,
                    maxWidth: subtitle.maxWidth,
                  }}
                >
                  {subtitle.showSpeakerName && (
                    <div
                      style={{
                        color: getSpeakerColor(selectedLine.speaker),
                        fontSize: subtitle.speakerFontSize,
                        fontWeight: 'bold',
                        marginBottom: subtitle.speakerMarginBottom,
                      }}
                    >
                      {getSpeakerName(selectedLine.speaker)}
                    </div>
                  )}
                  <div
                    style={{
                      color: subtitle.textColor,
                      fontSize: subtitle.fontSize,
                      lineHeight: subtitle.lineHeight,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {selectedLine.text}
                  </div>
                </div>
              </div>
            </div>
          )
        })()}

        {/* 解像度表示 */}
        <div className="absolute top-2 right-2 text-white/50 text-xs bg-black/50 px-2 py-1 rounded">
          {width} x {height}
        </div>
      </div>

      {/* 選択情報 */}
      <div className="mt-4 text-[var(--text-secondary)] text-sm">
        {selection ? (
          <span>
            選択中: {getSelectionLabel(selection)}
          </span>
        ) : (
          <span>左のツリーから項目を選択</span>
        )}
      </div>
    </div>
  )
}

// Remotionと同じflexboxベースの画像配置
// 注意: RemotionのAbsoluteFillはflex-direction: columnを使用
// そのため justifyContent=垂直, alignItems=水平 になる
function getImagePositionStyle(position: string, scaleRatio: number): React.CSSProperties {
  const paddingValue = 100 * scaleRatio

  switch (position) {
    case 'left':
      return {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',  // 垂直中央
        alignItems: 'flex-start',  // 水平左寄せ
        paddingLeft: paddingValue,
      }
    case 'right':
      return {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',  // 垂直中央
        alignItems: 'flex-end',    // 水平右寄せ
        paddingRight: paddingValue,
      }
    case 'background':
      return {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
      }
    default: // center
      return {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
      }
  }
}

function getCharacterPositionStyle(
  layout: { anchor?: string; x?: number; y?: number; scale?: number } | undefined,
  _width: number,
  scaleRatio: number
): React.CSSProperties {
  const anchor = layout?.anchor || 'bottomLeft'
  const x = layout?.x ?? 140
  const y = layout?.y ?? 980

  // Remotionと同じ配置ロジック
  // x, y はピクセル値で、プレビューサイズに合わせてスケール
  switch (anchor) {
    case 'topLeft':
      return { left: x * scaleRatio, top: y * scaleRatio }
    case 'topRight':
      return { right: x * scaleRatio, top: y * scaleRatio }
    case 'bottomLeft':
      return { left: x * scaleRatio, bottom: y * scaleRatio }
    case 'bottomRight':
      return { right: x * scaleRatio, bottom: y * scaleRatio }
    case 'center':
      // center の場合は x, y がオフセット
      return {
        left: `calc(50% + ${x * scaleRatio}px)`,
        top: `calc(50% + ${y * scaleRatio}px)`,
        transform: 'translate(-50%, -50%)'
      }
    default:
      return { left: x * scaleRatio, bottom: y * scaleRatio }
  }
}

function getSpeakerName(speaker: string): string {
  const names: Record<string, string> = {
    aoi: '琴葉 葵',
    akane: '琴葉 茜',
    yukari: '結月ゆかり',
    zundamon: 'ずんだもん',
    metan: '四国めたん',
    tsumugi: '春日部つむぎ',
    ankomon: 'あんこもん',
    zunko: '東北ずん子',
  }
  return names[speaker] || speaker
}

function getSpeakerColor(speaker: string): string {
  const colors: Record<string, string> = {
    aoi: '#4A90D9',
    akane: '#D94A4A',
    yukari: '#E8A0C8',
    zundamon: '#7ED957',
    metan: '#E85DA8',
    tsumugi: '#F5A623',
    ankomon: '#8B4513',
    zunko: '#7ED957',
  }
  return colors[speaker] || '#FFFFFF'
}

function getSelectionLabel(selection: { type: string; id?: string; index?: number }): string {
  switch (selection.type) {
    case 'meta':
      return 'メタ情報'
    case 'resolution':
      return '解像度'
    case 'style':
      return 'スタイル'
    case 'titleScreen':
      return 'タイトル画面'
    case 'ending':
      return 'エンディング'
    case 'line':
      return `セリフ [${selection.id}]`
    case 'sceneImage':
      return `シーン画像 #${(selection.index ?? 0) + 1}`
    case 'character':
      return `キャラクター [${selection.id}]`
    default:
      return '不明'
  }
}
