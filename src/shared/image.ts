export type OutputFormat = 'jpeg' | 'png' | 'webp'

/** What a batch exports to: one format for every file, or each file's own. */
export type BatchFormat = OutputFormat | 'source'

export type CropRect = {
  left: number
  top: number
  width: number
  height: number
}

export type ResizeSize = {
  width: number
  height: number
}

export type SourceInfo = {
  width: number
  height: number
  hasAlpha: boolean
  format: string
}

export type WorkingFile = {
  path: string
  bytes: Uint8Array<ArrayBuffer>
  mimeType: string
  info: SourceInfo
}

export type EncodeRequest = {
  sourcePath: string
  crop?: CropRect | null
  resize?: ResizeSize | null
  format: OutputFormat
  quality: number
  flattenColor?: string
}

export type EncodeResult = {
  bytes: Uint8Array<ArrayBuffer>
  byteLength: number
  width: number
  height: number
}

export type SaveRequest = {
  sourcePath: string
  bytes: Uint8Array
  format: OutputFormat
}

export type SaveResult = { path: string; overwroteSource: boolean }

export type ImageSummary = {
  byteLength: number
  /** Small WebP data URL. */
  thumbnail: string
  info: SourceInfo
}

export type ConvertRequest = {
  sourcePath: string
  format: BatchFormat
  quality: number
  flattenColor?: string
  /** Longest side in pixels. Smaller images are never enlarged. */
  maxSide?: number | null
  /** Null saves next to the source file. */
  outputDir?: string | null
}

export type ConvertResult = {
  path: string
  byteLength: number
  width: number
  height: number
}

/** WebP cannot store a longer side than this. */
export const MAX_SIDE = 16383

export const DEFAULT_QUALITY = 80

export function defaultOutputFormat(sourceFormat: string): OutputFormat {
  if (sourceFormat === 'jpeg') return 'jpeg'
  if (sourceFormat === 'webp') return 'webp'
  return 'png'
}

export function extensionFor(format: OutputFormat): string {
  return format === 'jpeg' ? 'jpg' : format
}

export function fileNameOf(path: string): string {
  return path.split(/[/\\]/).pop() ?? ''
}

export function suggestedExportName(sourcePath: string, format: OutputFormat): string {
  const stem = fileNameOf(sourcePath).replace(/\.[^.]+$/, '') || 'image'
  return `${stem}-optimized.${extensionFor(format)}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/** How the output size compares with the source, e.g. "72% smaller". */
export function describeSaving(before: number, after: number): string {
  if (before <= 0) return ''
  const percent = Math.round((1 - after / before) * 100)
  if (percent === 0) return 'Same size'
  return percent > 0 ? `${percent}% smaller` : `${-percent}% larger`
}

export function fullCrop(width: number, height: number): CropRect {
  return { left: 0, top: 0, width, height }
}

export function isFullCrop(crop: CropRect, width: number, height: number): boolean {
  return crop.left === 0 && crop.top === 0 && crop.width === width && crop.height === height
}

export function shouldAcceptFileDrop(fromInsideApp: boolean, fileCount: number): boolean {
  return !fromInsideApp && fileCount > 0
}

export function clampPx(value: number): number {
  return Math.min(MAX_SIDE, Math.max(1, Math.round(value) || 1))
}

export function scaleResizeFromWidth(width: number, source: ResizeSize): ResizeSize {
  const nextWidth = clampPx(width)
  return { width: nextWidth, height: clampPx(source.height * (nextWidth / source.width)) }
}

export function scaleResizeFromHeight(height: number, source: ResizeSize): ResizeSize {
  const nextHeight = clampPx(height)
  return { width: clampPx(source.width * (nextHeight / source.height)), height: nextHeight }
}

/** Shrinks a size so its longest side fits, keeping the aspect ratio. Null when it already fits. */
export function fitWithin(source: ResizeSize, maxSide: number): ResizeSize | null {
  const longest = Math.max(source.width, source.height)
  if (longest <= maxSide) return null
  const scale = maxSide / longest
  return { width: clampPx(source.width * scale), height: clampPx(source.height * scale) }
}

export function countImages(count: number): string {
  return `${count} ${count === 1 ? 'image' : 'images'}`
}
