import { describe, expect, it } from 'vitest'
import { dragCrop, drawCrop } from './crop'

const image = { width: 100, height: 80 }
const crop = { left: 20, top: 10, width: 40, height: 30 }

describe('dragCrop', () => {
  it('keeps its size when moved past an edge of the image', () => {
    expect(dragCrop(crop, 'move', 500, 500, image)).toEqual({ ...crop, left: 60, top: 50 })
    expect(dragCrop(crop, 'move', -500, -500, image)).toEqual({ ...crop, left: 0, top: 0 })
  })

  it('leaves the opposite edges alone when a handle goes past the image', () => {
    expect(dragCrop(crop, 'nw', -500, -500, image)).toEqual({
      left: 0,
      top: 0,
      width: 60,
      height: 40
    })
    expect(dragCrop(crop, 'se', 500, 500, image)).toEqual({
      left: 20,
      top: 10,
      width: 80,
      height: 70
    })
  })

  it('stops at one pixel when a handle crosses the opposite edge', () => {
    expect(dragCrop(crop, 'w', 500, 0, image)).toEqual({ ...crop, left: 59, width: 1 })
    expect(dragCrop(crop, 'n', 0, 500, image)).toEqual({ ...crop, top: 39, height: 1 })
    expect(dragCrop(crop, 'e', -500, 0, image)).toEqual({ ...crop, width: 1 })
  })

  it('changes only the edge that is dragged', () => {
    expect(dragCrop(crop, 'e', 5, 99, image)).toEqual({ ...crop, width: 45 })
  })
})

describe('drawCrop', () => {
  it('works in any direction and stays inside the image', () => {
    expect(drawCrop({ x: 50, y: 60 }, { x: 10, y: 20 }, image)).toEqual({
      left: 10,
      top: 20,
      width: 40,
      height: 40
    })
    expect(drawCrop({ x: 90, y: 70 }, { x: 400, y: 400 }, image)).toEqual({
      left: 90,
      top: 70,
      width: 10,
      height: 10
    })
  })
})
