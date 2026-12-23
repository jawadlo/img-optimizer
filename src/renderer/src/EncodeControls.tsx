import type { JSX } from 'react'
import type { BatchFormat } from '../../shared/image'

type FormatProps<T extends BatchFormat> = {
  value: T
  allowSource?: boolean
  onChange: (format: T) => void
}

export function FormatField<T extends BatchFormat>({
  value,
  allowSource,
  onChange
}: FormatProps<T>): JSX.Element {
  return (
    <label>
      Format
      <select value={value} onChange={(event) => onChange(event.target.value as T)}>
        {allowSource ? <option value="source">Same as source</option> : null}
        <option value="jpeg">JPEG</option>
        <option value="png">PNG</option>
        <option value="webp">WebP</option>
      </select>
    </label>
  )
}

type QualityProps = {
  value: number
  format: BatchFormat
  onChange: (quality: number) => void
}

export function QualityField({ value, format, onChange }: QualityProps): JSX.Element {
  return (
    <label>
      <span className="label-row">
        {format === 'png' ? 'Compression' : 'Quality'}
        <output>{value}</output>
      </span>
      <input
        type="range"
        min={10}
        max={100}
        step={5}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {format === 'png' ? <span>PNG is lossless. Higher makes a smaller file.</span> : null}
      {format === 'source' ? (
        <span>For PNG this is lossless compression: higher makes a smaller file.</span>
      ) : null}
    </label>
  )
}

type FlattenProps = { value: string; onChange: (color: string) => void }

export function FlattenField({ value, onChange }: FlattenProps): JSX.Element {
  return (
    <label>
      Flatten color
      <input type="color" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}
