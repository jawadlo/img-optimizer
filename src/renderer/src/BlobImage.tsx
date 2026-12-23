import { useEffect, useRef, type JSX } from 'react'
import type { ResizeSize } from '../../shared/image'
import { fitStyle } from './fit'

type Props = {
  bytes: Uint8Array<ArrayBuffer>
  type: string
  size: ResizeSize
  alt: string
}

/** Shows encoded bytes, freeing the object URL when they change. */
export function BlobImage({ bytes, type, size, alt }: Props): JSX.Element {
  const ref = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const url = URL.createObjectURL(new Blob([bytes], { type }))
    if (ref.current) ref.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [bytes, type])

  return <img ref={ref} className="fit" style={fitStyle(size)} alt={alt} draggable={false} />
}
