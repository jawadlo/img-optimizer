/** sharp's prebuilt libvips has no BMP loader, so BMP files are decoded to raw pixels here. */

export type RawImage = {
  data: Buffer
  width: number
  height: number
  channels: 3 | 4
}

const MAX_PIXELS = 0x3fff * 0x3fff

const RGB = 0
const RLE8 = 1
const RLE4 = 2
const BITFIELDS = 3
const ALPHA_BITFIELDS = 6

type Channel = { mask: number; shift: number; max: number }

export function isBmp(head: Uint8Array): boolean {
  return head[0] === 0x42 && head[1] === 0x4d
}

function damaged(): Error {
  return new Error('This BMP file is damaged.')
}

function channelFrom(mask: number): Channel {
  if (mask === 0) return { mask: 0, shift: 0, max: 0 }
  const shift = 31 - Math.clz32(mask & -mask)
  return { mask, shift, max: mask >>> shift }
}

function sample(pixel: number, { mask, shift, max }: Channel): number {
  return max === 0 ? 0 : Math.round((((pixel & mask) >>> shift) * 255) / max)
}

/** Expands RLE4/RLE8 into one palette index per pixel, bottom row first. */
function expandRle(
  file: Buffer,
  start: number,
  width: number,
  height: number,
  nibbles: boolean
): Buffer {
  const out = Buffer.alloc(width * height)
  let x = 0
  let y = 0
  let i = start
  const put = (value: number): void => {
    if (x < width && y < height) out[y * width + x] = value
    x++
  }
  while (y < height && i + 1 < file.length) {
    const count = file[i++]
    const value = file[i++]
    if (count > 0) {
      for (let n = 0; n < count; n++) {
        put(nibbles ? (n % 2 === 0 ? value >> 4 : value & 15) : value)
      }
    } else if (value === 0) {
      x = 0
      y++
    } else if (value === 1) {
      break
    } else if (value === 2) {
      if (i + 1 >= file.length) break
      x += file[i++]
      y += file[i++]
    } else {
      const byteCount = nibbles ? Math.ceil(value / 2) : value
      if (i + byteCount > file.length) break
      for (let n = 0; n < value; n++) {
        const byte = file[i + (nibbles ? n >> 1 : n)]
        put(nibbles ? (n % 2 === 0 ? byte >> 4 : byte & 15) : byte)
      }
      i += byteCount + (byteCount % 2)
    }
  }
  return out
}

export function decodeBmp(file: Buffer): RawImage {
  if (!isBmp(file) || file.length < 26) throw damaged()

  const pixelStart = file.readUInt32LE(10)
  const headerSize = file.readUInt32LE(14)
  const isCore = headerSize === 12
  if (!isCore && (headerSize < 40 || file.length < 54)) throw damaged()

  const width = isCore ? file.readUInt16LE(18) : file.readInt32LE(18)
  const signedHeight = isCore ? file.readUInt16LE(20) : file.readInt32LE(22)
  const height = Math.abs(signedHeight)
  const topDown = signedHeight < 0
  const bits = file.readUInt16LE(isCore ? 24 : 28)
  const compression = isCore ? RGB : file.readUInt32LE(30)
  if (width < 1 || height < 1) throw damaged()
  if (width * height > MAX_PIXELS) throw new Error('This BMP image is too large.')

  const hasMasks = compression === BITFIELDS || compression === ALPHA_BITFIELDS
  const isRle = (compression === RLE8 && bits === 8) || (compression === RLE4 && bits === 4)
  const isSupported =
    isRle ||
    (compression === RGB && [1, 4, 8, 16, 24, 32].includes(bits)) ||
    (hasMasks && (bits === 16 || bits === 32))
  if (!isSupported) throw new Error('Unsupported BMP variant.')

  const rowBytes = Math.ceil((width * bits) / 8)
  const stride = Math.ceil(rowBytes / 4) * 4
  if (!isRle && pixelStart + stride * (height - 1) + rowBytes > file.length) throw damaged()

  const rowStart = (y: number): number => (topDown ? y : height - 1 - y) * stride + pixelStart

  if (bits <= 8) {
    const entrySize = isCore ? 3 : 4
    const paletteStart = 14 + headerSize
    const indexes = isRle ? expandRle(file, pixelStart, width, height, bits === 4) : null
    const data = Buffer.alloc(width * height * 3)
    const perByte = 8 / bits
    const indexMask = (1 << bits) - 1
    for (let y = 0, o = 0; y < height; y++) {
      const row = rowStart(y)
      for (let x = 0; x < width; x++, o += 3) {
        const index = indexes
          ? indexes[(height - 1 - y) * width + x]
          : (file[row + Math.floor(x / perByte)] >> (8 - bits - (x % perByte) * bits)) & indexMask
        const entry = paletteStart + index * entrySize
        // A colour index past the palette reads as black, like other viewers do.
        if (entry + 2 >= Math.min(pixelStart, file.length)) continue
        data[o] = file[entry + 2]
        data[o + 1] = file[entry + 1]
        data[o + 2] = file[entry]
      }
    }
    return { data, width, height, channels: 3 }
  }

  if (bits === 24) {
    const data = Buffer.alloc(width * height * 3)
    for (let y = 0, o = 0; y < height; y++) {
      for (let x = 0, i = rowStart(y); x < width; x++, i += 3, o += 3) {
        data[o] = file[i + 2]
        data[o + 1] = file[i + 1]
        data[o + 2] = file[i]
      }
    }
    return { data, width, height, channels: 3 }
  }

  let masks = bits === 16 ? [0x7c00, 0x3e0, 0x1f, 0] : [0xff0000, 0xff00, 0xff, 0]
  if (hasMasks) {
    const hasAlphaMask = headerSize >= 56 || compression === ALPHA_BITFIELDS
    if (file.length < 70) throw damaged()
    masks = [54, 58, 62].map((at) => file.readUInt32LE(at))
    masks.push(hasAlphaMask ? file.readUInt32LE(66) : 0)
  }
  const [red, green, blue, alpha] = masks.map(channelFrom)
  const data = Buffer.alloc(width * height * 4)
  let anyAlpha = false
  for (let y = 0, o = 0; y < height; y++) {
    const row = rowStart(y)
    for (let x = 0; x < width; x++, o += 4) {
      const pixel = bits === 16 ? file.readUInt16LE(row + x * 2) : file.readUInt32LE(row + x * 4)
      data[o] = sample(pixel, red)
      data[o + 1] = sample(pixel, green)
      data[o + 2] = sample(pixel, blue)
      data[o + 3] = sample(pixel, alpha)
      if (data[o + 3] !== 0) anyAlpha = true
    }
  }
  // Many writers leave the alpha channel at zero and mean "opaque".
  if (!anyAlpha) for (let o = 3; o < data.length; o += 4) data[o] = 255
  if (alpha.max > 0 && anyAlpha) return { data, width, height, channels: 4 }

  const opaque = Buffer.alloc(width * height * 3)
  for (let i = 0, o = 0; o < opaque.length; i += 4, o += 3) data.copy(opaque, o, i, i + 3)
  return { data: opaque, width, height, channels: 3 }
}
