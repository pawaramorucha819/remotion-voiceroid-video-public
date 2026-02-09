// Electron API utilities

export interface ElectronAPI {
  openFile: () => Promise<{
    canceled: boolean
    filePath?: string
    data?: unknown
    error?: string
  }>
  saveFileAs: (jsonContent: string) => Promise<{
    canceled: boolean
    filePath?: string
    error?: string
  }>
  saveFile: (filePath: string, jsonContent: string) => Promise<{
    success: boolean
    filePath?: string
    error?: string
  }>
  readImage: (imagePath: string, basePath: string) => Promise<{
    success: boolean
    dataUrl?: string
    error?: string
  }>
  fileExists: (filePath: string) => Promise<boolean>
  getPathForFile: (file: File) => string
  getAppInfo: () => Promise<{
    isElectron: boolean
    platform: string
    version: string
  }>
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI
  }
}

/**
 * Check if running in Electron environment
 */
export function isElectron(): boolean {
  return typeof window !== 'undefined' && !!window.electronAPI
}

/**
 * Get the Electron API (returns undefined if not in Electron)
 */
export function getElectronAPI(): ElectronAPI | undefined {
  return window.electronAPI
}

/**
 * Open file using native dialog (Electron only)
 */
export async function openFileNative(): Promise<{
  success: boolean
  filePath?: string
  data?: unknown
  error?: string
}> {
  const api = getElectronAPI()
  if (!api) {
    return { success: false, error: 'Not running in Electron' }
  }

  const result = await api.openFile()
  if (result.canceled) {
    return { success: false }
  }
  if (result.error) {
    return { success: false, error: result.error }
  }
  return { success: true, filePath: result.filePath, data: result.data }
}

/**
 * Save file using native dialog (Electron only)
 */
export async function saveFileNative(
  jsonContent: string,
  existingPath?: string | null
): Promise<{
  success: boolean
  filePath?: string
  error?: string
}> {
  const api = getElectronAPI()
  if (!api) {
    return { success: false, error: 'Not running in Electron' }
  }

  // If we have an existing path, save directly to it
  if (existingPath) {
    const result = await api.saveFile(existingPath, jsonContent)
    return result
  }

  // Otherwise, show save dialog
  const result = await api.saveFileAs(jsonContent)
  if (result.canceled) {
    return { success: false }
  }
  if (result.error) {
    return { success: false, error: result.error }
  }
  return { success: true, filePath: result.filePath }
}

/**
 * Get file path from File object (Electron only)
 */
export function getFilePathFromFile(file: File): string | undefined {
  const api = getElectronAPI()
  if (!api) {
    return undefined
  }
  try {
    return api.getPathForFile(file)
  } catch {
    return undefined
  }
}

/**
 * Derive project base path from episode.json file path
 * Assumes structure: {projectRoot}/content/episodes/{episodeId}/episode.json
 */
export function deriveProjectBasePath(filePath: string): string | null {
  // Normalize path separators
  const normalized = filePath.replace(/\\/g, '/')

  // Look for /content/episodes/ pattern
  const contentIndex = normalized.indexOf('/content/episodes/')
  if (contentIndex !== -1) {
    return normalized.substring(0, contentIndex)
  }

  // Fallback: go up 3 directories from the file
  const parts = normalized.split('/')
  if (parts.length >= 4) {
    return parts.slice(0, -3).join('/')
  }

  return null
}

/**
 * Read image as data URL (Electron only)
 */
export async function readImageAsDataUrl(
  imagePath: string,
  basePath: string
): Promise<string | null> {
  const api = getElectronAPI()
  if (!api) {
    return null
  }

  try {
    const result = await api.readImage(imagePath, basePath)
    if (result.success && result.dataUrl) {
      return result.dataUrl
    }
    return null
  } catch {
    return null
  }
}
