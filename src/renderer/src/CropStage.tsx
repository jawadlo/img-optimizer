import { useRef, type JSX, type KeyboardEvent, type PointerEvent } from 'react'
import { isFullCrop, type CropRect, type ResizeSize } from '../../shared/image'
import { dragCrop, drawCrop, type Handle } from './crop'
import { fitStyle } from './fit'

type Props = {
  src: string
  image: ResizeSize
  crop: CropRect
  onChange: (crop: CropRect) => void
}

type Drag = {
  handle: Handle | 'draw'
  startX: number
  startY: number
  origin: CropRect
}

const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

/** Pointer travel, in screen pixels, that tells drawing a new crop from a plain click. */
const DRAW_THRESHOLD = 4

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1]
}

export function CropStage({ src, image, crop, onChange }: Props): JSX.Element {
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return
    const target = event.target as HTMLElement
    const handle = target.dataset.handle as Handle | undefined
    target.setPointerCapture(event.pointerId)
    drag.current = {
      // A crop that fills the image has nowhere to move, so dragging it draws a new one.
      handle:
        !handle || (handle === 'move' && isFullCrop(crop, image.width, image.height))
          ? 'draw'
          : handle,
      startX: event.clientX,
      startY: event.clientY,
      origin: crop
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!drag.current || !frame.current) return
    const { handle, startX, startY, origin } = drag.current
    const box = frame.current.getBoundingClientRect()
    const scale = box.width / image.width
    const dx = event.clientX - startX
    const dy = event.clientY - startY

    if (handle !== 'draw') {
      onChange(dragCrop(origin, handle, dx / scale, dy / scale, image))
      return
    }
    if (Math.hypot(dx, dy) < DRAW_THRESHOLD) return
    const from = { x: (startX - box.left) / scale, y: (startY - box.top) / scale }
    onChange(drawCrop(from, { x: from.x + dx / scale, y: from.y + dy / scale }, image))
  }

  const endDrag = (): void => {
    drag.current = null
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const arrow = ARROWS[event.key]
    if (!arrow) return
    event.preventDefault()
    const step = event.ctrlKey || event.metaKey ? 10 : 1
    const handle = event.shiftKey ? 'se' : 'move'
    onChange(dragCrop(crop, handle, arrow[0] * step, arrow[1] * step, image))
  }

  const percent = (value: number, total: number): string => `${(value / total) * 100}%`

  return (
    <div className="crop-stage">
      <div
        ref={frame}
        className="crop-frame"
        style={fitStyle(image)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <img src={src} alt="Working image" draggable={false} />
        <div
          className="crop-box"
          data-handle="move"
          tabIndex={0}
          role="group"
          aria-label={`Crop area, ${crop.width} by ${crop.height} pixels. Arrow keys move it, Shift with arrow keys resizes it, Ctrl takes larger steps.`}
          onKeyDown={onKeyDown}
          style={{
            left: percent(crop.left, image.width),
            top: percent(crop.top, image.height),
            width: percent(crop.width, image.width),
            height: percent(crop.height, image.height)
          }}
        >
          {HANDLES.map((handle) => (
            <div key={handle} className={`handle ${handle}`} data-handle={handle} />
          ))}
        </div>
      </div>
    </div>
  )
}
