import { useState, type JSX } from 'react'
import { clampPx, MAX_SIDE } from '../../shared/image'

type Props = {
  label: string
  value: number | null
  placeholder?: string
  onChange: (value: number | null) => void
}

/** A pixel size. What is being typed stays as typed; the stored value shows again on blur. */
export function NumberField({ label, value, placeholder, onChange }: Props): JSX.Element {
  const [draft, setDraft] = useState<string | null>(null)

  return (
    <label>
      {label}
      <input
        type="number"
        min={1}
        max={MAX_SIDE}
        step={1}
        placeholder={placeholder}
        value={draft ?? value ?? ''}
        onChange={(event) => {
          setDraft(event.target.value)
          const typed = Number.parseInt(event.target.value, 10)
          onChange(Number.isFinite(typed) ? clampPx(typed) : null)
        }}
        onBlur={() => setDraft(null)}
      />
    </label>
  )
}
