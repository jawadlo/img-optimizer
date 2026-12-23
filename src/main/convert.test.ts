import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { convertFile, writeNew } from './convert'

let dir: string
let photo: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'img-optimizer-convert-'))
  photo = join(dir, 'رحلة.png')
  await sharp({ create: { width: 300, height: 100, channels: 3, background: 'teal' } })
    .png()
    .toFile(photo)
})

afterEach(() => rm(dir, { recursive: true, force: true }))

describe('convertFile', () => {
  it('converts and saves next to the source', async () => {
    const result = await convertFile({ sourcePath: photo, format: 'webp', quality: 80 }, '/none')

    expect(dirname(result.path)).toBe(dir)
    expect(basename(result.path)).toBe('رحلة-optimized.webp')
    const saved = await readFile(result.path)
    expect(saved.byteLength).toBe(result.byteLength)
    expect((await sharp(saved).metadata()).format).toBe('webp')
  })

  it('saves in the chosen folder and shrinks to the longest side', async () => {
    const outputDir = join(dir, 'out')
    await mkdir(outputDir)
    const result = await convertFile(
      { sourcePath: photo, format: 'jpeg', quality: 80, maxSide: 150, outputDir },
      '/none'
    )
    expect(dirname(result.path)).toBe(outputDir)
    expect([result.width, result.height]).toEqual([150, 50])
  })

  it('keeps each source format when asked, with BMP and GIF becoming PNG', async () => {
    const gif = join(dir, 'a.gif')
    await sharp(photo).gif().toFile(gif)
    const results = await Promise.all(
      [photo, gif].map((sourcePath) =>
        convertFile({ sourcePath, format: 'source', quality: 80 }, '/none')
      )
    )
    expect(results.map((result) => basename(result.path))).toEqual([
      'رحلة-optimized.png',
      'a-optimized.png'
    ])
  })

  it('never replaces a file, even when sources with the same name run together', async () => {
    const jpg = join(dir, 'رحلة.jpg')
    await sharp(photo).jpeg().toFile(jpg)
    await writeFile(join(dir, 'رحلة-optimized.webp'), 'mine')

    const results = await Promise.all(
      [photo, jpg].map((sourcePath) =>
        convertFile({ sourcePath, format: 'webp', quality: 80 }, '/none')
      )
    )

    expect(results.map((result) => basename(result.path)).sort()).toEqual([
      'رحلة-optimized (2).webp',
      'رحلة-optimized (3).webp'
    ])
    expect(await readFile(join(dir, 'رحلة-optimized.webp'), 'utf8')).toBe('mine')
  })

  it('leaves nothing behind when the source is not an image', async () => {
    const bad = join(dir, 'bad.png')
    await writeFile(bad, 'nope')
    await expect(
      convertFile({ sourcePath: bad, format: 'webp', quality: 80 }, '/none')
    ).rejects.toThrow(/unsupported or damaged/i)
    expect((await readdir(dir)).filter((name) => name.includes('optimized'))).toEqual([])
  })
})

describe('writeNew', () => {
  it('explains a folder that disappeared', async () => {
    await expect(writeNew(join(dir, 'gone'), 'a.png', Buffer.from('x'))).rejects.toThrow(
      /no longer exists/
    )
  })
})
