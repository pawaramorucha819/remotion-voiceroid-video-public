import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import { enableMapSet } from 'immer'
import { EpisodeProps, safeParseEpisodeProps, Line, SceneImage, Character, TitleScreen, Ending, Style, Bgm, SoundEffect, GlobalTransitions } from '../types/episode'
import { deriveProjectBasePath } from '../utils/electron'

enableMapSet()

// 選択状態の型
export type SelectionType =
  | { type: 'meta' }
  | { type: 'resolution' }
  | { type: 'titleScreen' }
  | { type: 'ending' }
  | { type: 'style' }
  | { type: 'line'; id: string }
  | { type: 'sceneImage'; index: number }
  | { type: 'character'; id: string }
  | { type: 'bgm'; index: number }
  | { type: 'soundEffect'; index: number }
  | { type: 'transitions' }
  | null

// 履歴エントリ
interface HistoryEntry {
  episode: EpisodeProps
  timestamp: number
}

interface EpisodeState {
  // データ
  episode: EpisodeProps | null
  rawData: Record<string, unknown> | null  // 元のJSONデータ（未編集フィールド保持用）
  isLoaded: boolean
  fileName: string | null
  filePath: string | null  // フルパス（Electron用）
  projectBasePath: string | null  // プロジェクトルート（画像読み込み用）
  isDirty: boolean

  // 選択状態
  selection: SelectionType

  // 履歴
  history: HistoryEntry[]
  historyIndex: number

  // バリデーションエラー
  validationErrors: string[]

  // アクション
  loadEpisode: (data: unknown, fileName?: string, filePath?: string) => boolean
  setFilePath: (filePath: string | null) => void
  markAsSaved: () => void
  saveToHistory: () => void
  undo: () => void
  redo: () => void

  // 選択
  setSelection: (selection: SelectionType) => void

  // 更新アクション
  updateMeta: (meta: Partial<EpisodeProps['meta']>) => void
  updateResolution: (resolution: Partial<EpisodeProps['resolution']>) => void
  updateFps: (fps: number) => void
  updateTitleScreen: (titleScreen: Partial<TitleScreen>) => void
  updateEnding: (ending: Partial<Ending>) => void
  updateStyle: (style: Partial<Style>) => void

  // Lines
  updateLine: (id: string, updates: Partial<Line>) => void
  addLine: (line: Line, afterId?: string) => void
  deleteLine: (id: string) => void
  moveLine: (id: string, direction: 'up' | 'down') => void
  duplicateLine: (id: string) => void

  // SceneImages
  updateSceneImage: (index: number, updates: Partial<SceneImage>) => void
  addSceneImage: (sceneImage: SceneImage) => void
  deleteSceneImage: (index: number) => void

  // Characters
  updateCharacter: (id: string, updates: Partial<Character>) => void
  addCharacter: (character: Character) => void
  deleteCharacter: (id: string) => void

  // BGM
  updateBgm: (index: number, updates: Partial<Bgm>) => void
  addBgm: (bgm: Bgm) => void
  deleteBgm: (index: number) => void

  // Sound Effects
  updateSoundEffect: (index: number, updates: Partial<SoundEffect>) => void
  addSoundEffect: (soundEffect: SoundEffect) => void
  deleteSoundEffect: (index: number) => void

  // Global Transitions
  updateTransitions: (transitions: Partial<GlobalTransitions>) => void

  // エクスポート
  exportJson: () => string
  reset: () => void
}

const MAX_HISTORY = 50

export const useEpisodeStore = create<EpisodeState>()(
  immer((set, get) => ({
    episode: null,
    rawData: null,
    isLoaded: false,
    fileName: null,
    filePath: null,
    projectBasePath: null,
    isDirty: false,
    selection: null,
    history: [],
    historyIndex: -1,
    validationErrors: [],

    loadEpisode: (data, fileName, filePath) => {
      const result = safeParseEpisodeProps(data)
      if (result.success) {
        const basePath = filePath ? deriveProjectBasePath(filePath) : null
        // 元のJSONデータを保持（未編集フィールド保持用）
        const rawData = typeof data === 'object' && data !== null
          ? JSON.parse(JSON.stringify(data)) as Record<string, unknown>
          : null
        set((state) => {
          state.episode = result.data
          state.rawData = rawData
          state.isLoaded = true
          state.fileName = fileName ?? null
          state.filePath = filePath ?? null
          state.projectBasePath = basePath
          state.isDirty = false
          state.selection = null
          state.history = [{ episode: result.data, timestamp: Date.now() }]
          state.historyIndex = 0
          state.validationErrors = []
        })
        return true
      } else {
        set((state) => {
          state.validationErrors = result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`)
        })
        return false
      }
    },

    setFilePath: (filePath) => {
      set((state) => {
        state.filePath = filePath
        state.projectBasePath = filePath ? deriveProjectBasePath(filePath) : null
        if (filePath) {
          // Extract filename from path
          const parts = filePath.replace(/\\/g, '/').split('/')
          state.fileName = parts[parts.length - 1]
        }
      })
    },

    markAsSaved: () => {
      set((state) => {
        state.isDirty = false
      })
    },

    saveToHistory: () => {
      const { episode, historyIndex } = get()
      if (!episode) return

      set((state) => {
        // 現在位置より後の履歴を削除
        state.history = state.history.slice(0, historyIndex + 1)
        // 新しいエントリを追加
        state.history.push({ episode: JSON.parse(JSON.stringify(episode)), timestamp: Date.now() })
        // 最大履歴数を超えた場合、古いものを削除
        if (state.history.length > MAX_HISTORY) {
          state.history.shift()
        } else {
          state.historyIndex++
        }
        state.isDirty = true
      })
    },

    undo: () => {
      const { historyIndex } = get()
      if (historyIndex > 0) {
        set((state) => {
          state.historyIndex--
          state.episode = JSON.parse(JSON.stringify(state.history[state.historyIndex].episode))
        })
      }
    },

    redo: () => {
      const { history, historyIndex } = get()
      if (historyIndex < history.length - 1) {
        set((state) => {
          state.historyIndex++
          state.episode = JSON.parse(JSON.stringify(state.history[state.historyIndex].episode))
        })
      }
    },

    setSelection: (selection) => {
      set((state) => {
        state.selection = selection
      })
    },

    updateMeta: (meta) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          state.episode.meta = { ...state.episode.meta, ...meta }
        }
      })
    },

    updateResolution: (resolution) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          state.episode.resolution = { ...state.episode.resolution, ...resolution }
        }
      })
    },

    updateFps: (fps) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          state.episode.fps = fps
        }
      })
    },

    updateTitleScreen: (titleScreen) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          state.episode.titleScreen = { ...state.episode.titleScreen, ...titleScreen } as TitleScreen
        }
      })
    },

    updateEnding: (ending) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          state.episode.ending = { ...state.episode.ending, ...ending } as Ending
        }
      })
    },

    updateStyle: (style) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          const currentStyle = state.episode.style || { backgroundColor: '#1a1a2e' }
          state.episode.style = { ...currentStyle, ...style }
        }
      })
    },

    updateLine: (id, updates) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          const index = state.episode.lines.findIndex(l => l.id === id)
          if (index !== -1) {
            // Immerのドラフトを直接変更（スプレッドではなくObject.assignを使用）
            // これによりProxyの問題を回避し、expressionなどの動的プロパティを保持
            Object.assign(state.episode.lines[index], updates)
          }
        }
      })
    },

    addLine: (line, afterId) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          if (afterId) {
            const index = state.episode.lines.findIndex(l => l.id === afterId)
            state.episode.lines.splice(index + 1, 0, line)
          } else {
            state.episode.lines.push(line)
          }
        }
      })
    },

    deleteLine: (id) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          state.episode.lines = state.episode.lines.filter(l => l.id !== id)
        }
      })
    },

    moveLine: (id, direction) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          const index = state.episode.lines.findIndex(l => l.id === id)
          if (index === -1) return

          const newIndex = direction === 'up' ? index - 1 : index + 1
          if (newIndex < 0 || newIndex >= state.episode.lines.length) return

          const [line] = state.episode.lines.splice(index, 1)
          state.episode.lines.splice(newIndex, 0, line)
        }
      })
    },

    duplicateLine: (id) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          const index = state.episode.lines.findIndex(l => l.id === id)
          if (index !== -1) {
            const line = state.episode.lines[index]
            const newLine = {
              ...JSON.parse(JSON.stringify(line)),
              id: `${line.id}_copy_${Date.now()}`
            }
            state.episode.lines.splice(index + 1, 0, newLine)
          }
        }
      })
    },

    updateSceneImage: (index, updates) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode?.sceneImages && state.episode.sceneImages[index]) {
          // Immerのドラフトを直接変更
          Object.assign(state.episode.sceneImages[index], updates)
        }
      })
    },

    addSceneImage: (sceneImage) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          if (!state.episode.sceneImages) {
            state.episode.sceneImages = []
          }
          state.episode.sceneImages.push(sceneImage)
        }
      })
    },

    deleteSceneImage: (index) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode?.sceneImages) {
          state.episode.sceneImages.splice(index, 1)
        }
      })
    },

    updateCharacter: (id, updates) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode?.characters) {
          const index = state.episode.characters.findIndex(c => c.id === id)
          if (index !== -1) {
            // Immerのドラフトを直接変更
            Object.assign(state.episode.characters[index], updates)
          }
        }
      })
    },

    addCharacter: (character) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          if (!state.episode.characters) {
            state.episode.characters = []
          }
          state.episode.characters.push(character)
        }
      })
    },

    deleteCharacter: (id) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode?.characters) {
          state.episode.characters = state.episode.characters.filter(c => c.id !== id)
        }
      })
    },

    // BGM
    updateBgm: (index, updates) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          // bgmを配列として取得
          const bgmArray = state.episode.bgm
            ? (Array.isArray(state.episode.bgm) ? state.episode.bgm : [state.episode.bgm])
            : []
          if (bgmArray[index]) {
            bgmArray[index] = { ...bgmArray[index], ...updates }
            state.episode.bgm = bgmArray.length === 1 ? bgmArray[0] : bgmArray
          }
        }
      })
    },

    addBgm: (bgm) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          const bgmArray = state.episode.bgm
            ? (Array.isArray(state.episode.bgm) ? state.episode.bgm : [state.episode.bgm])
            : []
          bgmArray.push(bgm)
          state.episode.bgm = bgmArray.length === 1 ? bgmArray[0] : bgmArray
        }
      })
    },

    deleteBgm: (index) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          const bgmArray = state.episode.bgm
            ? (Array.isArray(state.episode.bgm) ? state.episode.bgm : [state.episode.bgm])
            : []
          bgmArray.splice(index, 1)
          state.episode.bgm = bgmArray.length === 0 ? undefined : (bgmArray.length === 1 ? bgmArray[0] : bgmArray)
        }
      })
    },

    // Sound Effects
    updateSoundEffect: (index, updates) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode?.soundEffects && state.episode.soundEffects[index]) {
          state.episode.soundEffects[index] = { ...state.episode.soundEffects[index], ...updates }
        }
      })
    },

    addSoundEffect: (soundEffect) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          if (!state.episode.soundEffects) {
            state.episode.soundEffects = []
          }
          state.episode.soundEffects.push(soundEffect)
        }
      })
    },

    deleteSoundEffect: (index) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode?.soundEffects) {
          state.episode.soundEffects.splice(index, 1)
          if (state.episode.soundEffects.length === 0) {
            state.episode.soundEffects = undefined
          }
        }
      })
    },

    // Global Transitions
    updateTransitions: (transitions) => {
      get().saveToHistory()
      set((state) => {
        if (state.episode) {
          state.episode.transitions = { ...state.episode.transitions, ...transitions }
        }
      })
    },

    exportJson: () => {
      const { episode, rawData } = get()
      if (!episode) return '{}'

      // ImmerのproxyをプレーンなJSONオブジェクトに変換
      const plainEpisode = JSON.parse(JSON.stringify(episode))

      // rawDataがある場合は、編集されたフィールドをマージして未編集フィールドを保持
      if (rawData) {
        const merged = {
          ...rawData,  // 元データ（animations等の未編集フィールドを含む）
          ...plainEpisode,  // 編集されたフィールドで上書き
        }
        return JSON.stringify(merged, null, 2)
      }

      return JSON.stringify(plainEpisode, null, 2)
    },

    reset: () => {
      set((state) => {
        state.episode = null
        state.rawData = null
        state.isLoaded = false
        state.fileName = null
        state.filePath = null
        state.projectBasePath = null
        state.isDirty = false
        state.selection = null
        state.history = []
        state.historyIndex = -1
        state.validationErrors = []
      })
    },
  }))
)
