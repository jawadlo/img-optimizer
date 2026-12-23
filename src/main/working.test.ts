import { existsSync } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it, beforeAll } from 'vitest'
import sharp from 'sharp'
import {
  describeImage,
  isSamePath,
  loadImage,
  outputFolderFor,
  removeDrops,
  safeFileName,
  storeDrop
} from './working'

const fixtures = join(tmpdir(), 'img-optimizer-working-fixtures')
const png = join(fixtures, 'rgb-400x200.png')

beforeAll(async () => {
  await mkdir(fixtures, { recursive: true })
  await sharp({
    create: { width: 400, height: 200, channels: 3, background: { r: 255, g: 0, b: 0 } }
  })
    .png()
    .toFile(png)
})

describe('loadImage', () => {
  it('loads a working image from a real path', async () => {
    const working = await loadImage(png)
    expect(working.info).toMatchObject({ width: 400, height: 200 })
    expect(working.mimeType).toBe('image/png')
    expect(working.bytes.byteLength).toBe((await readFile(png)).byteLength)
  })
})

describe('describeImage', () => {
  it('returns the source facts and a small thumbnail', async () => {
    const summary = await describeImage(png)
    const thumbnail = await sharp(Buffer.from(summary.thumbnail.split(',')[1], 'base64')).metadata()

    expect(summary.info).toMatchObject({ width: 400, height: 200, hasAlpha: false })
    expect(summary.byteLength).toBe((await readFile(png)).byteLength)
    expect([thumbnail.width, thumbnail.height]).toEqual([96, 48])
  })
})

describe('storeDrop', () => {
  it('keeps the original name, sends output to the fallback folder, and cleans up', async () => {
    const path = await storeDrop('صورة العطلة.png', await readFile(png))

    expect(basename(path)).toBe('صورة العطلة.png')
    expect((await loadImage(path)).info.width).toBe(400)
    expect(outputFolderFor(path, '/downloads')).toBe('/downloads')

    removeDrops()
    expect(existsSync(path)).toBe(false)
  })

  it('rejects an empty file', async () => {
    await expect(storeDrop('a.png', new Uint8Array())).rejects.toThrow(/could not read/i)
  })
})

describe('safeFileName', () => {
  it('cannot leave its folder or use characters the file system rejects', () => {
    expect(safeFileName('..\\..\\evil.png')).toBe('evil.png')
    expect(safeFileName('../../evil.png')).toBe('evil.png')
    expect(safeFileName('a:b?.png')).toBe('a_b_.png')
    expect(safeFileName('..')).toBe('image')
  })
})

describe('outputFolderFor', () => {
  it('uses the folder of a real source', () => {
    expect(outputFolderFor(png, '/downloads')).toBe(fixtures)
  })
})

describe('isSamePath', () => {
  it('spots a save over the source', () => {
    expect(isSamePath(png, join(fixtures, '.', 'rgb-400x200.png'))).toBe(true)
    expect(isSamePath(png, join(fixtures, 'other.png'))).toBe(false)
  })
})
