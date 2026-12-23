import { open, readFile, stat } from 'node:fs/promises'
import sharp, { type Sharp } from 'sharp'
import {
  MAX_SIDE,
  type CropRect,
  type EncodeRequest,
  type ResizeSize,
  type SourceInfo
} from '../shared/image'
import { decodeBmp, isBmp } from './bmp'

export type Encoded = {
  bytes: Buffer
  byteLength: number
  width: number
  height: number
}

export type OpenedSource = {
  /** Upright pixels: EXIF orientation is already applied. */
  image: Sharp
  info: SourceInfo
  byteLength: number
}

const ALLOWED_INPUT = new Set(['jpeg', 'png', 'webp', 'gif'])
const OUTPUT_FORMATS = new Set(['jpeg', 'png', 'webp'])

// The cache keeps files open and serves old pixels after a file changes on disk.
sharp.cache(false)

function clampQuality(quality: number): number {
  return Math.min(100, Math.max(1, Math.round(quality)))
}

function integerCrop(crop: CropRect, imageWidth: number, imageHeight: number): CropRect | null {
  const left = Math.max(0, Math.min(Math.round(crop.left), imageWidth - 1))
  const top = Math.max(0, Math.min(Math.round(crop.top), imageHeight - 1))
  const width = Math.max(1, Math.min(Math.round(crop.width), imageWidth - left))
  const height = Math.max(1, Math.min(Math.round(crop.height), imageHeight - top))

  if (left === 0 && top === 0 && width === imageWidth && height === imageHeight) {
    return null
  }

  return { left, top, width, height }
}

function integerSize(size: ResizeSize): ResizeSize {
  return {
    width: Math.max(1, Math.round(size.width) || 1),
    height: Math.max(1, Math.round(size.height) || 1)
  }
}

function pngCompressionLevel(quality: number): number {
  return Math.round((clampQuality(quality) / 100) * 9)
}

async function readHead(path: string): Promise<Buffer> {
  const file = await open(path)
  try {
    const head = Buffer.alloc(2)
    await file.read(head, 0, 2, 0)
    return head
  } finally {
    await file.close()
  }
}

export async function openSource(sourcePath: string): Promise<OpenedSource> {
  if (typeof sourcePath !== 'string' || !sourcePath.trim()) {
    throw new Error('Could not read that file. Use Choose Files or drop from File Explorer.')
  }

  const stats = await stat(sourcePath).catch(() => {
    throw new Error('Could not read that file. It may have been moved or deleted.')
  })
  if (stats.isDirectory()) {
    throw new Error('Folders are not supported. Drop the images inside it instead.')
  }

  if (isBmp(await readHead(sourcePath))) {
    const { data, width, height, channels } = decodeBmp(await readFile(sourcePath))
    return {
      image: sharp(data, { raw: { width, height, channels } }),
      info: { width, height, hasAlpha: channels === 4, format: 'bmp' },
      byteLength: stats.size
    }
  }

  const image = sharp(sourcePath, { failOn: 'error' }).autoOrient()
  const meta = await image.metadata().catch(() => {
    throw new Error('Unsupported or damaged image. Use JPEG, PNG, WebP, BMP, or GIF.')
  })
  if (!ALLOWED_INPUT.has(meta.format)) {
    throw new Error(`Unsupported input type: ${meta.format}`)
  }
  return {
    image,
    info: {
      width: meta.autoOrient.width,
      height: meta.autoOrient.height,
      hasAlpha: meta.hasAlpha,
      format: meta.format
    },
    byteLength: stats.size
  }
}

export async function encodeSource(
  source: OpenedSource,
  request: Omit<EncodeRequest, 'sourcePath'>
): Promise<Encoded> {
  if (!OUTPUT_FORMATS.has(request.format)) {
    throw new Error(`Unsupported output type: ${request.format}`)
  }

  const { info } = source
  const quality = clampQuality(request.quality)
  let pipeline = source.image
  const crop = request.crop ? integerCrop(request.crop, info.width, info.height) : null
  if (crop) {
    pipeline = pipeline.extract(crop)
  }

  const from = crop ?? info
  const to = request.resize ? integerSize(request.resize) : from
  const longest = Math.max(to.width, to.height)
  if (longest > MAX_SIDE && (request.resize || request.format === 'webp')) {
    throw new Error(`Output is limited to ${MAX_SIDE} pixels per side.`)
  }
  if (to.width !== from.width || to.height !== from.height) {
    pipeline = pipeline.resize(to.width, to.height, { fit: 'fill' })
  }

  if (request.format === 'jpeg') {
    if (info.hasAlpha) {
      pipeline = pipeline.flatten({ background: request.flattenColor ?? '#ffffff' })
    }
    pipeline = pipeline.jpeg({ quality, mozjpeg: true })
  } else if (request.format === 'png') {
    pipeline = pipeline.png({ compressionLevel: pngCompressionLevel(quality) })
  } else {
    pipeline = pipeline.webp({ quality })
  }

  const { data, info: out } = await pipeline.toBuffer({ resolveWithObject: true })
  return { bytes: data, byteLength: data.length, width: out.width, height: out.height }
}

export async function encode(request: EncodeRequest): Promise<Encoded> {
  return encodeSource(await openSource(request.sourcePath), request)
}
