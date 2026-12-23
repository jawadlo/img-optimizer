import { randomUUID } from 'node:crypto'
import { rmSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import type { ImageSummary, WorkingFile } from '../shared/image'
import { openSource } from './encode'

const MIME: Record<string, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp'
}

const THUMBNAIL_SIDE = 96

/** Holds images dropped from other apps, which arrive as bytes with no path. One per run. */
const dropsDir = join(tmpdir(), 'img-optimizer-drops', randomUUID())

/** Keeps letters of any script; only characters a file system rejects are replaced. */
export function safeFileName(fileName: string): string {
  const base = (fileName.split(/[/\\]/).pop() ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '_')
    .replace(/^\.+/, '')
    .replace(/[. ]+$/, '')
    .slice(-120)
    .trim()
  return base || 'image'
}

export async function loadImage(path: string): Promise<WorkingFile> {
  const { info } = await openSource(path)
  const bytes = new Uint8Array(await readFile(path))
  return { path, bytes, mimeType: MIME[info.format] ?? 'application/octet-stream', info }
}

export async function describeImage(path: string): Promise<ImageSummary> {
  const { image, info, byteLength } = await openSource(path)
  const thumbnail = await image
    .resize(THUMBNAIL_SIDE, THUMBNAIL_SIDE, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 75 })
    .toBuffer()
  return { byteLength, thumbnail: `data:image/webp;base64,${thumbnail.toString('base64')}`, info }
}

export async function storeDrop(fileName: string, bytes: Uint8Array): Promise<string> {
  if (bytes.byteLength < 1) {
    throw new Error('Could not read that file. Use Choose Files or drop from File Explorer.')
  }
  const dir = join(dropsDir, randomUUID())
  await mkdir(dir, { recursive: true })
  const path = join(dir, safeFileName(fileName))
  await writeFile(path, bytes)
  return path
}

/** The source's own folder, or `fallback` when the source is only a temporary copy. */
export function outputFolderFor(sourcePath: string, fallback: string): string {
  return sourcePath.startsWith(dropsDir) ? fallback : dirname(sourcePath)
}

/** Follows the platform's rules, so case differences do not matter on Windows. */
export function isSamePath(a: string, b: string): boolean {
  return relative(a, b) === ''
}

export function removeDrops(): void {
  rmSync(dropsDir, { recursive: true, force: true })
}
