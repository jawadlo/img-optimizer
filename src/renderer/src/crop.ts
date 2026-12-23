import type { CropRect, ResizeSize } from '../../shared/image'

export type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw' | 'move'

type Point = { x: number; y: number }

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)))
}

/** Moves the crop, or the edges `handle` names. The other edges never move. */
export function dragCrop(
  origin: CropRect,
  handle: Handle,
  dx: number,
  dy: number,
  image: ResizeSize
): CropRect {
  if (handle === 'move') {
    return {
      ...origin,
      left: clamp(origin.left + dx, 0, image.width - origin.width),
      top: clamp(origin.top + dy, 0, image.height - origin.height)
    }
  }

  let { left, top } = origin
  let right = origin.left + origin.width
  let bottom = origin.top + origin.height
  if (handle.includes('w')) left = clamp(left + dx, 0, right - 1)
  if (handle.includes('e')) right = clamp(right + dx, left + 1, image.width)
  if (handle.includes('n')) top = clamp(top + dy, 0, bottom - 1)
  if (handle.includes('s')) bottom = clamp(bottom + dy, top + 1, image.height)
  return { left, top, width: right - left, height: bottom - top }
}

/** The rectangle between two points, in any direction, kept inside the image. */
export function drawCrop(from: Point, to: Point, image: ResizeSize): CropRect {
  const left = clamp(Math.min(from.x, to.x), 0, image.width - 1)
  const top = clamp(Math.min(from.y, to.y), 0, image.height - 1)
  return {
    left,
    top,
    width: clamp(Math.max(from.x, to.x), left + 1, image.width) - left,
    height: clamp(Math.max(from.y, to.y), top + 1, image.height) - top
  }
}
