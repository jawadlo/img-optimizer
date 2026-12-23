import { describe, expect, it } from 'vitest'
import {
  clampPx,
  describeSaving,
  fitWithin,
  scaleResizeFromHeight,
  scaleResizeFromWidth,
  shouldAcceptFileDrop,
  suggestedExportName
} from './image'

describe('scaleResizeFromWidth', () => {
  it('scales height by the same percentage as width against the source', () => {
    expect(scaleResizeFromWidth(300, { width: 600, height: 300 })).toEqual({
      width: 300,
      height: 150
    })
  })

  it('keeps at least 1px on both sides for extreme ratios', () => {
    expect(scaleResizeFromWidth(1, { width: 100, height: 1 })).toEqual({ width: 1, height: 1 })
  })
})

describe('scaleResizeFromHeight', () => {
  it('scales width by the same percentage as height against the source', () => {
    expect(scaleResizeFromHeight(150, { width: 600, height: 300 })).toEqual({
      width: 300,
      height: 150
    })
  })
})

describe('clampPx', () => {
  it('keeps sizes inside what every output format can store', () => {
    expect(clampPx(0)).toBe(1)
    expect(clampPx(12.6)).toBe(13)
    expect(clampPx(999999)).toBe(16383)
  })
})

describe('fitWithin', () => {
  it('shrinks the longest side to the limit and keeps the ratio', () => {
    expect(fitWithin({ width: 4000, height: 3000 }, 2000)).toEqual({ width: 2000, height: 1500 })
    expect(fitWithin({ width: 3000, height: 4000 }, 2000)).toEqual({ width: 1500, height: 2000 })
  })

  it('never enlarges a smaller image', () => {
    expect(fitWithin({ width: 800, height: 600 }, 2000)).toBeNull()
  })
})

describe('suggestedExportName', () => {
  it('keeps the stem, including non-Latin names and inner dots', () => {
    expect(suggestedExportName('C:\\صور\\رحلة 1.v2.png', 'jpeg')).toBe('رحلة 1.v2-optimized.jpg')
    expect(suggestedExportName('/home/me/photo', 'webp')).toBe('photo-optimized.webp')
  })
})

describe('describeSaving', () => {
  it('says plainly when the output shrank or grew', () => {
    expect(describeSaving(1000, 250)).toBe('75% smaller')
    expect(describeSaving(1000, 1200)).toBe('20% larger')
    expect(describeSaving(1000, 1001)).toBe('Same size')
  })
})

describe('shouldAcceptFileDrop', () => {
  it('rejects drops that started inside the app', () => {
    expect(shouldAcceptFileDrop(true, 1)).toBe(false)
  })

  it('accepts an OS file drop with at least one file', () => {
    expect(shouldAcceptFileDrop(false, 1)).toBe(true)
  })
})
