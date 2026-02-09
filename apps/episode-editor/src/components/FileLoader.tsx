import { useCallback, useState } from 'react'
import { useEpisodeStore } from '../store/episodeStore'
import { getFilePathFromFile } from '../utils/electron'

export function FileLoader() {
  const { loadEpisode, validationErrors } = useEpisodeStore()
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = useCallback(async (file: File) => {
    setError(null)
    try {
      const text = await file.text()
      const data = JSON.parse(text)
      // Electronでは webUtils.getPathForFile() でファイルパスを取得
      const filePath = getFilePathFromFile(file)
      const success = loadEpisode(data, file.name, filePath)
      if (!success) {
        setError('バリデーションエラー: JSONスキーマに適合しません')
      }
    } catch (e) {
      setError(`ファイル読み込みエラー: ${e instanceof Error ? e.message : '不明なエラー'}`)
    }
  }, [loadEpisode])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)

    const file = e.dataTransfer.files[0]
    if (file && file.name.endsWith('.json')) {
      handleFile(file)
    } else {
      setError('JSONファイルをドロップしてください')
    }
  }, [handleFile])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleFile(file)
    }
  }, [handleFile])

  return (
    <div className="h-screen flex items-center justify-center bg-[var(--bg-primary)]">
      <div className="text-center max-w-lg w-full px-8">
        <h1 className="text-3xl font-bold mb-2 text-[var(--text-primary)]">
          Episode Editor
        </h1>
        <p className="text-[var(--text-secondary)] mb-8">
          episode.json を視覚的に編集
        </p>

        <div
          className={`
            border-2 border-dashed rounded-xl p-12 mb-6 transition-all cursor-pointer
            ${isDragging
              ? 'border-[var(--accent)] bg-[var(--accent)]/10'
              : 'border-[var(--border)] hover:border-[var(--accent)]/50'
            }
          `}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => document.getElementById('file-input')?.click()}
        >
          <div className="text-5xl mb-4">📁</div>
          <p className="text-[var(--text-primary)] mb-2">
            episode.json をドロップ
          </p>
          <p className="text-[var(--text-secondary)] text-sm">
            またはクリックしてファイルを選択
          </p>
          <input
            id="file-input"
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleFileSelect}
          />
        </div>

        {error && (
          <div className="bg-red-500/20 border border-red-500 rounded-lg p-4 mb-4 text-left">
            <p className="text-red-400 font-semibold mb-2">{error}</p>
            {validationErrors.length > 0 && (
              <ul className="text-red-300 text-sm list-disc list-inside">
                {validationErrors.slice(0, 5).map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
                {validationErrors.length > 5 && (
                  <li>...他 {validationErrors.length - 5} 件のエラー</li>
                )}
              </ul>
            )}
          </div>
        )}

        <p className="text-[var(--text-secondary)] text-xs">
          対応フォーマット: Episode Spec JSON (v2.2.0)
        </p>
      </div>
    </div>
  )
}
