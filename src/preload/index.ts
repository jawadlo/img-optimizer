import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type {
  ConvertRequest,
  ConvertResult,
  EncodeRequest,
  EncodeResult,
  ImageSummary,
  SaveRequest,
  SaveResult,
  WorkingFile
} from '../shared/image'

const api = {
  chooseImages: (): Promise<string[]> => ipcRenderer.invoke('image:choose'),
  /** Resolves a dropped file to a path, saving a temporary copy when it has none. */
  pathForDrop: async (file: File): Promise<string> => {
    const path = webUtils.getPathForFile(file)
    if (path) return path
    const bytes = new Uint8Array(await file.arrayBuffer())
    return ipcRenderer.invoke('image:storeDrop', file.name, bytes)
  },
  loadImage: (path: string): Promise<WorkingFile> => ipcRenderer.invoke('image:load', path),
  describeImage: (path: string): Promise<ImageSummary> =>
    ipcRenderer.invoke('image:describe', path),
  encode: (request: EncodeRequest): Promise<EncodeResult> =>
    ipcRenderer.invoke('image:encode', request),
  saveEncoded: (request: SaveRequest): Promise<SaveResult | null> =>
    ipcRenderer.invoke('image:save', request),
  chooseFolder: (): Promise<string | null> => ipcRenderer.invoke('batch:chooseFolder'),
  convert: (request: ConvertRequest): Promise<ConvertResult> =>
    ipcRenderer.invoke('batch:convert', request),
  showInFolder: (path: string): Promise<void> => ipcRenderer.invoke('shell:showInFolder', path)
}

export type AppApi = typeof api

contextBridge.exposeInMainWorld('api', api)
