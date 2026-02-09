import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import * as path from 'path'
import * as fs from 'fs'

let mainWindow: BrowserWindow | null = null

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'Episode Editor',
    // macOS specific
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
  })

  // In development, load from Vite dev server
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
    mainWindow.webContents.openDevTools()
  } else {
    // In production, load from built files
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// This method will be called when Electron has finished initialization
app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    // On macOS re-create a window when dock icon is clicked
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

// Quit when all windows are closed, except on macOS
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// IPC Handlers for file operations

// Open file dialog and read JSON
ipcMain.handle('file:open', async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ['openFile'],
    filters: [
      { name: 'JSON Files', extensions: ['json'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  })

  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true }
  }

  const filePath = result.filePaths[0]
  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    const data = JSON.parse(content)
    return { canceled: false, filePath, data }
  } catch (error) {
    return { canceled: false, error: (error as Error).message }
  }
})

// Save file dialog and write JSON
ipcMain.handle('file:saveAs', async (_event, jsonContent: string) => {
  const result = await dialog.showSaveDialog(mainWindow!, {
    filters: [
      { name: 'JSON Files', extensions: ['json'] },
    ],
    defaultPath: 'episode.json',
  })

  if (result.canceled || !result.filePath) {
    return { canceled: true }
  }

  try {
    fs.writeFileSync(result.filePath, jsonContent, 'utf-8')
    return { canceled: false, filePath: result.filePath }
  } catch (error) {
    return { canceled: false, error: (error as Error).message }
  }
})

// Save to existing file path
ipcMain.handle('file:save', async (_event, filePath: string, jsonContent: string) => {
  try {
    fs.writeFileSync(filePath, jsonContent, 'utf-8')
    return { success: true, filePath }
  } catch (error) {
    return { success: false, error: (error as Error).message }
  }
})

// Get app info
ipcMain.handle('app:getInfo', () => {
  return {
    isElectron: true,
    platform: process.platform,
    version: app.getVersion(),
  }
})

// Read image file as data URL
ipcMain.handle('file:readImage', async (_event, imagePath: string, basePath: string) => {
  try {
    // imagePath is like "/characters/aoi/base.png"
    // basePath is the project root (where public/ folder is)
    const fullPath = path.join(basePath, 'public', imagePath.replace(/^\//, ''))

    if (!fs.existsSync(fullPath)) {
      return { success: false, error: `File not found: ${fullPath}` }
    }

    const buffer = fs.readFileSync(fullPath)
    const ext = path.extname(fullPath).toLowerCase()
    const mimeTypes: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml',
    }
    const mimeType = mimeTypes[ext] || 'image/png'
    const dataUrl = `data:${mimeType};base64,${buffer.toString('base64')}`

    return { success: true, dataUrl }
  } catch (error) {
    return { success: false, error: (error as Error).message }
  }
})

// Check if file exists
ipcMain.handle('file:exists', async (_event, filePath: string) => {
  return fs.existsSync(filePath)
})

// Read audio file as ArrayBuffer
ipcMain.handle('file:readAudio', async (_event, filePath: string) => {
  try {
    if (!fs.existsSync(filePath)) {
      throw new Error(`Audio file not found: ${filePath}`)
    }

    const buffer = fs.readFileSync(filePath)
    // Convert Buffer to ArrayBuffer
    return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
  } catch (error) {
    console.error('Failed to read audio file:', error)
    throw error
  }
})
