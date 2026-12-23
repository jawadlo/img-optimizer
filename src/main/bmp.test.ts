import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it, onTestFinished } from 'vitest'
import sharp from 'sharp'
import { decodeBmp } from './bmp'
import { encode, openSource } from './encode'

type Options = {
  width: number
  height: number
  bits: number
  pixels: number[]
  compression?: number
  /** Palette entries or channel masks that sit between the header and the pixels. */
  extra?: number[]
}

function bmp({ width, height, bits, pixels, compression = 0, extra = [] }: Options): Buffer {
  const header = Buffer.alloc(54)
  const start = 54 + extra.length
  header.write('BM')
  header.writeUInt32LE(start + pixels.length, 2)
  header.writeUInt32LE(start, 10)
  header.writeUInt32LE(40, 14)
  header.writeInt32LE(width, 18)
  header.writeInt32LE(height, 22)
  header.writeUInt16LE(1, 26)
  header.writeUInt16LE(bits, 28)
  header.writeUInt32LE(compression, 30)
  return Buffer.concat([header, Buffer.from(extra), Buffer.from(pixels)])
}

const RED = [255, 0, 0]
const GREEN = [0, 255, 0]
const BLUE = [0, 0, 255]
const WHITE = [255, 255, 255]
const PALETTE = [0, 0, 255, 0, 0, 255, 0, 0, 255, 0, 0, 0, 255, 255, 255, 0]

// Every fixture below is red, green on the top row and blue, white on the bottom row.
const EXPECTED = [...RED, ...GREEN, ...BLUE, ...WHITE]
const ROWS_24 = {
  bottom: [255, 0, 0, 255, 255, 255, 0, 0],
  top: [0, 0, 255, 0, 255, 0, 0, 0]
}

describe('decodeBmp', () => {
  it.each([
    [
      '24-bit, bottom-up',
      bmp({ width: 2, height: 2, bits: 24, pixels: [...ROWS_24.bottom, ...ROWS_24.top] })
    ],
    [
      '24-bit, top-down',
      bmp({ width: 2, height: -2, bits: 24, pixels: [...ROWS_24.top, ...ROWS_24.bottom] })
    ],
    [
      '8-bit palette',
      bmp({ width: 2, height: 2, bits: 8, extra: PALETTE, pixels: [2, 3, 0, 0, 0, 1, 0, 0] })
    ],
    [
      '4-bit palette',
      bmp({ width: 2, height: 2, bits: 4, extra: PALETTE, pixels: [0x23, 0, 0, 0, 0x01, 0, 0, 0] })
    ],
    [
      '8-bit RLE',
      bmp({
        width: 2,
        height: 2,
        bits: 8,
        compression: 1,
        extra: PALETTE,
        pixels: [1, 2, 1, 3, 0, 0, 1, 0, 1, 1, 0, 1]
      })
    ],
    [
      '4-bit RLE',
      bmp({
        width: 2,
        height: 2,
        bits: 4,
        compression: 2,
        extra: PALETTE,
        pixels: [2, 0x23, 0, 0, 2, 0x01, 0, 1]
      })
    ],
    [
      '16-bit 565',
      bmp({
        width: 2,
        height: 2,
        bits: 16,
        compression: 3,
        extra: [0, 0xf8, 0, 0, 0xe0, 0x07, 0, 0, 0x1f, 0, 0, 0],
        pixels: [0x1f, 0, 0xff, 0xff, 0, 0xf8, 0xe0, 0x07]
      })
    ],
    [
      '32-bit with an unused alpha byte',
      bmp({
        width: 2,
        height: 2,
        bits: 32,
        pixels: [255, 0, 0, 0, 255, 255, 255, 0, 0, 0, 255, 0, 0, 255, 0, 0]
      })
    ]
  ])('decodes %s', (_name, file) => {
    const image = decodeBmp(file)
    expect(image).toMatchObject({ width: 2, height: 2, channels: 3 })
    expect([...image.data]).toEqual(EXPECTED)
  })

  it('keeps real transparency', () => {
    const image = decodeBmp(
      bmp({
        width: 1,
        height: 1,
        bits: 32,
        compression: 6,
        extra: [0, 0, 255, 0, 0, 255, 0, 0, 255, 0, 0, 0, 0, 0, 0, 255],
        pixels: [10, 20, 30, 128]
      })
    )
    expect(image.channels).toBe(4)
    expect([...image.data]).toEqual([30, 20, 10, 128])
  })

  it('rejects truncated and oversized files instead of reading past the end', () => {
    const file = bmp({ width: 2, height: 2, bits: 24, pixels: [1, 2, 3] })
    expect(() => decodeBmp(file)).toThrow(/damaged/)
    expect(() => decodeBmp(Buffer.from('BM'))).toThrow(/damaged/)
    const huge = bmp({ width: 2 ** 30, height: 2 ** 30, bits: 8, compression: 1, pixels: [] })
    expect(() => decodeBmp(huge)).toThrow(/too large/)
  })
})

describe('BMP files through encode', () => {
  it('opens, crops, and exports like any other source', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'img-optimizer-bmp-'))
    onTestFinished(() => rm(dir, { recursive: true, force: true }))
    const path = join(dir, 'a.bmp')
    await writeFile(
      path,
      bmp({ width: 2, height: 2, bits: 24, pixels: [...ROWS_24.bottom, ...ROWS_24.top] })
    )

    expect((await openSource(path)).info).toEqual({
      width: 2,
      height: 2,
      hasAlpha: false,
      format: 'bmp'
    })
    const result = await encode({
      sourcePath: path,
      crop: { left: 1, top: 0, width: 1, height: 1 },
      format: 'png',
      quality: 80
    })
    expect([...(await sharp(result.bytes).raw().toBuffer())]).toEqual(GREEN)
  })
})
