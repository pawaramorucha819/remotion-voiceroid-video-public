import { contextBridge, ipcRenderer, webUtils } from 'electron'

// Expose protected methods that allow the renderer process to use
// ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // File operations
  openFile: () => ipcRenderer.invoke('file:open'),
  saveFileAs: (jsonContent: string) => ipcRenderer.invoke('file:saveAs', jsonContent),
  saveFile: (filePath: string, jsonContent: string) => ipcRenderer.invoke('file:save', filePath, jsonContent),

  // Image operations
  readImage: (imagePath: string, basePath: string) => ipcRenderer.invoke('file:readImage', imagePath, basePath),
  fileExists: (filePath: string) => ipcRenderer.invoke('file:exists', filePath),

  // Audio operations
  getAudioBuffer: (filePath: string) => ipcRenderer.invoke('file:readAudio', filePath),

  // Utility
  getPathForFile: (file: File) => webUtils.getPathForFile(file),

  // App info
  getAppInfo: () => ipcRenderer.invoke('app:getInfo'),
})

// Type definitions for the exposed API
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
  getAudioBuffer: (filePath: string) => Promise<ArrayBuffer>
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
