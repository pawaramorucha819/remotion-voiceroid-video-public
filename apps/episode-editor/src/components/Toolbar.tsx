import { useCallback, useEffect, useState } from 'react'
import { useEpisodeStore } from '../store/episodeStore'
import { isElectron, openFileNative, saveFileNative } from '../utils/electron'

export function Toolbar() {
  const {
    episode,
    fileName,
    filePath,
    isDirty,
    undo,
    redo,
    historyIndex,
    history,
    exportJson,
    reset,
    loadEpisode,
    setFilePath,
    markAsSaved,
  } = useEpisodeStore()

  const [isElectronApp, setIsElectronApp] = useState(false)

  useEffect(() => {
    setIsElectronApp(isElectron())
  }, [])

  // Web版: ダウンロードで保存
  const handleSaveWeb = useCallback(() => {
    const json = exportJson()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName || 'episode.json'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, [exportJson, fileName])

  // Electron版: ネイティブダイアログで保存
  const handleSaveElectron = useCallback(async () => {
    const json = exportJson()
    const result = await saveFileNative(json, filePath)
    if (result.success) {
      if (result.filePath) {
        setFilePath(result.filePath)
      }
      markAsSaved()
    } else if (result.error) {
      alert(`保存エラー: ${result.error}`)
    }
  }, [exportJson, filePath, setFilePath, markAsSaved])

  // Electron版: 名前を付けて保存
  const handleSaveAsElectron = useCallback(async () => {
    const json = exportJson()
    const result = await saveFileNative(json, null) // Always show dialog
    if (result.success) {
      if (result.filePath) {
        setFilePath(result.filePath)
      }
      markAsSaved()
    } else if (result.error) {
      alert(`保存エラー: ${result.error}`)
    }
  }, [exportJson, setFilePath, markAsSaved])

  // 保存処理
  const handleSave = useCallback(() => {
    if (isElectronApp) {
      handleSaveElectron()
    } else {
      handleSaveWeb()
    }
  }, [isElectronApp, handleSaveElectron, handleSaveWeb])

  // Web版: リセットして新規
  const handleNewWeb = useCallback(() => {
    if (isDirty) {
      if (!confirm('保存されていない変更があります。新しいファイルを開きますか？')) {
        return
      }
    }
    reset()
  }, [isDirty, reset])

  // Electron版: ファイルを開く
  const handleOpenElectron = useCallback(async () => {
    if (isDirty) {
      if (!confirm('保存されていない変更があります。新しいファイルを開きますか？')) {
        return
      }
    }

    const result = await openFileNative()
    if (result.success && result.data) {
      // Extract filename from path
      const parts = (result.filePath || '').replace(/\\/g, '/').split('/')
      const name = parts[parts.length - 1]
      loadEpisode(result.data, name, result.filePath)
    } else if (result.error) {
      alert(`ファイルを開けませんでした: ${result.error}`)
    }
  }, [isDirty, loadEpisode])

  // ファイルを開く処理
  const handleOpen = useCallback(() => {
    if (isElectronApp) {
      handleOpenElectron()
    } else {
      handleNewWeb()
    }
  }, [isElectronApp, handleOpenElectron, handleNewWeb])

  const canUndo = historyIndex > 0
  const canRedo = historyIndex < history.length - 1

  return (
    <div className="h-12 bg-[var(--bg-secondary)] border-b border-[var(--border)] flex items-center px-4 gap-2">
      {/* ファイル名 */}
      <div className="flex items-center gap-2">
        <span className="text-[var(--text-primary)] font-medium">
          {fileName || 'Untitled'}
        </span>
        {isDirty && (
          <span className="text-[var(--accent)] text-sm">●</span>
        )}
        {isElectronApp && (
          <span className="text-[10px] text-[var(--text-secondary)] bg-[var(--bg-tertiary)] px-1 rounded">
            Desktop
          </span>
        )}
      </div>

      <div className="flex-1" />

      {/* アクションボタン */}
      <div className="flex items-center gap-1">
        <button
          onClick={handleOpen}
          className="px-3 py-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] rounded transition-colors"
          title={isElectronApp ? 'ファイルを開く' : '新しいファイルを開く'}
        >
          📂 開く
        </button>

        <button
          onClick={handleSave}
          className="px-3 py-1.5 text-sm bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded transition-colors"
          title={isElectronApp ? '保存 (Ctrl+S)' : '保存（ダウンロード）'}
        >
          💾 保存
        </button>

        {isElectronApp && (
          <button
            onClick={handleSaveAsElectron}
            className="px-3 py-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] rounded transition-colors"
            title="名前を付けて保存"
          >
            📄 別名保存
          </button>
        )}

        <div className="w-px h-6 bg-[var(--border)] mx-2" />

        <button
          onClick={undo}
          disabled={!canUndo}
          className={`px-2 py-1.5 text-sm rounded transition-colors ${
            canUndo
              ? 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
              : 'text-[var(--text-secondary)]/30 cursor-not-allowed'
          }`}
          title="元に戻す (Ctrl+Z)"
        >
          ↩️
        </button>

        <button
          onClick={redo}
          disabled={!canRedo}
          className={`px-2 py-1.5 text-sm rounded transition-colors ${
            canRedo
              ? 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
              : 'text-[var(--text-secondary)]/30 cursor-not-allowed'
          }`}
          title="やり直し (Ctrl+Y)"
        >
          ↪️
        </button>
      </div>

      <div className="w-px h-6 bg-[var(--border)] mx-2" />

      {/* エピソード情報 */}
      {episode && (
        <div className="text-[var(--text-secondary)] text-sm">
          {episode.meta.episodeId}: {episode.meta.title}
        </div>
      )}
    </div>
  )
}
