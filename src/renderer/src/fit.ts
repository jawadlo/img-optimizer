import type { CSSProperties } from 'react'
import type { ResizeSize } from '../../shared/image'

/** Feeds the `.fit` styles, which show media whole inside its container without upscaling. */
export function fitStyle({ width, height }: ResizeSize): CSSProperties {
  return { '--fit-width': `${width}px`, '--fit-ratio': width / height } as CSSProperties
}
