import { app, shell, BrowserWindow, ipcMain, dialog, type IpcMainInvokeEvent } from 'electron'
import { join } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import iconPng from '../../resources/icon.png?asset'
import iconIco from '../../resources/icon.ico?asset'
import {
  extensionFor,
  suggestedExportName,
  type ConvertRequest,
  type ConvertResult,
  type EncodeRequest,
  type EncodeResult,
  type SaveRequest,
  type SaveResult
} from '../shared/image'
import { convertFile } from './convert'
import { encode } from './encode'
import {
  describeImage,
  isSamePath,
  loadImage,
  outputFolderFor,
  removeDrops,
  storeDrop
} from './working'

const OPEN_FILTERS = [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'] }]

function isAllowedExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'jawadlo.com' || parsed.hostname === 'www.jawadlo.com')
    )
  } catch {
    return false
  }
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 880,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    title: 'Image Optimizer',
    backgroundColor: '#161410',
    ...(process.platform !== 'darwin'
      ? { icon: process.platform === 'win32' ? iconIco : iconPng }
      : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    if (isAllowedExternalUrl(details.url)) {
      void shell.openExternal(details.url)
    }
    return { action: 'deny' }
  })

  // The app is one page: anything else would run with access to window.api.
  mainWindow.webContents.on('will-navigate', (event) => {
    if (event.url !== mainWindow.webContents.getURL()) event.preventDefault()
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function windowOf(event: IpcMainInvokeEvent): BrowserWindow {
  const window = BrowserWindow.fromWebContents(event.sender)
  if (!window) throw new Error('The window is closed.')
  return window
}

function registerIpc(): void {
  ipcMain.handle('image:choose', async (event): Promise<string[]> => {
    const result = await dialog.showOpenDialog(windowOf(event), {
      properties: ['openFile', 'multiSelections'],
      filters: OPEN_FILTERS
    })
    return result.canceled ? [] : result.filePaths
  })

  ipcMain.handle('image:storeDrop', (_event, name: string, bytes: Uint8Array) =>
    storeDrop(name, bytes)
  )

  ipcMain.handle('image:load', (_event, path: string) => loadImage(path))

  ipcMain.handle('image:describe', (_event, path: string) => describeImage(path))

  ipcMain.handle('image:encode', async (_event, request: EncodeRequest): Promise<EncodeResult> => {
    const result = await encode(request)
    return { ...result, bytes: new Uint8Array(result.bytes) }
  })

  ipcMain.handle('image:save', async (event, request: SaveRequest): Promise<SaveResult | null> => {
    const { sourcePath, bytes, format } = request
    const result = await dialog.showSaveDialog(windowOf(event), {
      defaultPath: join(
        outputFolderFor(sourcePath, app.getPath('downloads')),
        suggestedExportName(sourcePath, format)
      ),
      filters: [{ name: format.toUpperCase(), extensions: [extensionFor(format)] }]
    })
    if (result.canceled || !result.filePath) return null
    await writeFile(result.filePath, bytes)
    return { path: result.filePath, overwroteSource: isSamePath(result.filePath, sourcePath) }
  })

  ipcMain.handle('batch:chooseFolder', async (event): Promise<string | null> => {
    const result = await dialog.showOpenDialog(windowOf(event), {
      properties: ['openDirectory', 'createDirectory']
    })
    return result.canceled ? null : (result.filePaths[0] ?? null)
  })

  ipcMain.handle('batch:convert', (_event, request: ConvertRequest): Promise<ConvertResult> => {
    return convertFile(request, app.getPath('downloads'))
  })

  ipcMain.handle('shell:showInFolder', (_event, path: string) => shell.showItemInFolder(path))
}

void app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.imgoptimizer.app')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerIpc()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('will-quit', removeDrops)
