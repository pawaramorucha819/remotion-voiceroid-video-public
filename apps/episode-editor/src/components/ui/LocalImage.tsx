import { useState, useEffect } from 'react'
import { isElectron, readImageAsDataUrl } from '../../utils/electron'
import { useEpisodeStore } from '../../store/episodeStore'

interface LocalImageProps {
  src: string
  alt?: string
  className?: string
  style?: React.CSSProperties
  placeholder?: React.ReactNode
  onLoad?: () => void
  onError?: () => void
}

/**
 * LocalImage component that loads images from local filesystem in Electron
 * or shows a placeholder in web mode
 */
export function LocalImage({
  src,
  alt = '',
  className = '',
  style,
  placeholder,
  onLoad,
  onError,
}: LocalImageProps) {
  const { projectBasePath } = useEpisodeStore()
  const [imageSrc, setImageSrc] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadImage() {
      setLoading(true)
      setError(false)
      setImageSrc(null)

      // If running in Electron and we have a project base path, load the image
      if (isElectron() && projectBasePath && src) {
        const dataUrl = await readImageAsDataUrl(src, projectBasePath)
        if (!cancelled) {
          if (dataUrl) {
            setImageSrc(dataUrl)
            setLoading(false)
            onLoad?.()
          } else {
            setError(true)
            setLoading(false)
            onError?.()
          }
        }
      } else {
        // In web mode or no base path, show placeholder
        setLoading(false)
        setError(true)
      }
    }

    loadImage()

    return () => {
      cancelled = true
    }
  }, [src, projectBasePath, onLoad, onError])

  // Show placeholder while loading or on error
  if (loading || error || !imageSrc) {
    if (placeholder) {
      return <>{placeholder}</>
    }

    // Default placeholder
    return (
      <div
        className={`flex items-center justify-center bg-gray-700/50 ${className}`}
        style={style}
      >
        {loading ? (
          <div className="text-gray-400 text-xs animate-pulse">読み込み中...</div>
        ) : (
          <div className="text-center p-2">
            <div className="text-gray-400 text-xs">
              {isElectron() ? '画像が見つかりません' : 'プレビュー不可'}
            </div>
            <div className="text-gray-500 text-[10px] mt-1 truncate max-w-[100px]">
              {src}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <img
      src={imageSrc}
      alt={alt}
      className={className}
      style={style}
    />
  )
}

/**
 * Smaller placeholder for character images
 */
export function CharacterImage({
  src,
  displayName,
  className = '',
  style,
}: {
  src: string
  displayName: string
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <LocalImage
      src={src}
      alt={displayName}
      className={className}
      style={style}
      placeholder={
        <div
          className={`flex items-center justify-center bg-purple-500/30 border border-purple-500 rounded ${className}`}
          style={style}
        >
          <div className="text-white text-xs p-2 text-center">
            <div>👤 {displayName}</div>
          </div>
        </div>
      }
    />
  )
}

/**
 * Scene image placeholder
 */
export function SceneImagePreview({
  src,
  scale = 1,
  className = '',
  style,
}: {
  src: string
  scale?: number
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <LocalImage
      src={src}
      className={className}
      style={{
        ...style,
        transform: `scale(${scale})`,
        maxWidth: '100%',
        maxHeight: '100%',
        objectFit: 'contain',
      }}
      placeholder={
        <div
          className={`flex items-center justify-center bg-blue-500/30 border-2 border-blue-500 rounded p-4 ${className}`}
          style={{ transform: `scale(${scale})` }}
        >
          <div className="text-white text-xs text-center">
            <div>🖼️ SceneImage</div>
            <div className="truncate max-w-[150px] text-[10px] mt-1">{src}</div>
          </div>
        </div>
      }
    />
  )
}
