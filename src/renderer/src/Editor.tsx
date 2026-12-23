import { useEffect, useMemo, useState, type JSX } from 'react'
import {
  DEFAULT_QUALITY,
  defaultOutputFormat,
  describeSaving,
  formatBytes,
  fullCrop,
  isFullCrop,
  scaleResizeFromHeight,
  scaleResizeFromWidth,
  type CropRect,
  type EncodeRequest,
  type EncodeResult,
  type OutputFormat,
  type ResizeSize,
  type SaveResult,
  type WorkingFile
} from '../../shared/image'
import { BlobImage } from './BlobImage'
import { CropStage } from './CropStage'
import { FlattenField, FormatField, QualityField } from './EncodeControls'
import { errorMessage } from './errors'
import { fitStyle } from './fit'
import { NumberField } from './NumberField'

type Props = {
  file: WorkingFile
  url: string
  onSaved: (result: SaveResult) => void
  onError: (message: string) => void
}

type Preview = { request: EncodeRequest } & (
  { result: EncodeResult; error?: undefined } | { result?: undefined; error: string }
)

/** Crop and Compare for one working image. Mount it with a new key for each image. */
export function Editor({ file, url, onSaved, onError }: Props): JSX.Element {
  const { info } = file
  const [mode, setMode] = useState<'crop' | 'compare'>('compare')
  const [crop, setCrop] = useState<CropRect>(() => fullCrop(info.width, info.height))
  /** Null while the output simply follows the crop. */
  const [resize, setResize] = useState<ResizeSize | null>(null)
  const [lockAspect, setLockAspect] = useState(true)
  const [format, setFormat] = useState<OutputFormat>(() => defaultOutputFormat(info.format))
  const [quality, setQuality] = useState(DEFAULT_QUALITY)
  const [flattenColor, setFlattenColor] = useState('#ffffff')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [saving, setSaving] = useState(false)

  const cropped = !isFullCrop(crop, info.width, info.height)
  const size: ResizeSize = resize ?? { width: crop.width, height: crop.height }
  const isResized = size.width !== crop.width || size.height !== crop.height
  const canFlatten = info.hasAlpha && format === 'jpeg'

  const request = useMemo<EncodeRequest>(
    () => ({
      sourcePath: file.path,
      crop: isFullCrop(crop, info.width, info.height) ? null : crop,
      resize,
      format,
      quality,
      flattenColor
    }),
    [file.path, info.width, info.height, crop, resize, format, quality, flattenColor]
  )

  useEffect(() => {
    if (mode !== 'compare') return
    let current = true
    const timer = window.setTimeout(async () => {
      let next: Preview
      try {
        next = { request, result: await window.api.encode(request) }
      } catch (error) {
        next = { request, error: errorMessage(error) }
      }
      if (current) setPreview(next)
    }, 200)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [request, mode])

  // An older preview stays on screen while the next one encodes, but it cannot be exported.
  const upToDate = preview?.request === request
  const result = preview?.result

  const changeCrop = (next: CropRect): void => {
    setCrop(next)
    if (resize && lockAspect) setResize(scaleResizeFromWidth(resize.width, next))
  }

  const changeSize = (next: ResizeSize): void => {
    setResize(next.width === crop.width && next.height === crop.height ? null : next)
  }

  const exportFile = async (): Promise<void> => {
    if (!upToDate || !result) return
    setSaving(true)
    try {
      const saved = await window.api.saveEncoded({
        sourcePath: file.path,
        bytes: result.bytes,
        format: preview.request.format
      })
      if (saved) onSaved(saved)
    } catch (error) {
      onError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  if (mode === 'crop') {
    return (
      <div className="crop-mode">
        <CropStage src={url} image={info} crop={crop} onChange={changeCrop} />
        <div className="toolbar">
          <button
            type="button"
            className="btn"
            disabled={!cropped}
            onClick={() => changeCrop(fullCrop(info.width, info.height))}
          >
            Reset crop
          </button>
          <span className="muted numeric">
            {crop.width} × {crop.height}
          </span>
          <span className="spacer" />
          <button type="button" className="btn btn-primary" onClick={() => setMode('compare')}>
            Done
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="compare">
      <section className="pane">
        <header>{cropped ? 'Original, cropped' : 'Original'}</header>
        <div className="body">
          <div className="fit clip" style={fitStyle(crop)}>
            <img
              src={url}
              alt="Original"
              draggable={false}
              style={{
                width: `${(info.width / crop.width) * 100}%`,
                height: `${(info.height / crop.height) * 100}%`,
                left: `${(-crop.left / crop.width) * 100}%`,
                top: `${(-crop.top / crop.height) * 100}%`
              }}
            />
          </div>
        </div>
      </section>
      <section className="pane" aria-busy={!upToDate}>
        <header>
          After export
          {upToDate ? null : <span className="busy">Encoding…</span>}
        </header>
        <div className="body">
          {preview?.error ? <p className="error">{preview.error}</p> : null}
          {result ? (
            <BlobImage
              bytes={result.bytes}
              type={`image/${preview.request.format}`}
              size={result}
              alt="After export"
            />
          ) : null}
        </div>
      </section>
      <aside className="controls">
        <FormatField value={format} onChange={setFormat} />
        <QualityField value={quality} format={format} onChange={setQuality} />
        {canFlatten ? <FlattenField value={flattenColor} onChange={setFlattenColor} /> : null}
        <div className="resize">
          <div className="resize-fields">
            <NumberField
              label="Width"
              value={size.width}
              onChange={(width) => {
                if (width === null) return
                changeSize(lockAspect ? scaleResizeFromWidth(width, crop) : { ...size, width })
              }}
            />
            <span className="resize-mul" aria-hidden="true">
              ×
            </span>
            <NumberField
              label="Height"
              value={size.height}
              onChange={(height) => {
                if (height === null) return
                changeSize(lockAspect ? scaleResizeFromHeight(height, crop) : { ...size, height })
              }}
            />
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={lockAspect}
              onChange={(event) => {
                setLockAspect(event.target.checked)
                if (event.target.checked) changeSize(scaleResizeFromWidth(size.width, crop))
              }}
            />
            Lock aspect ratio
          </label>
          {isResized ? (
            <button type="button" className="btn-link" onClick={() => setResize(null)}>
              Reset to {crop.width} × {crop.height}
            </button>
          ) : null}
        </div>
        <div>
          <div className="muted">Original size</div>
          <div className="size">{formatBytes(file.bytes.byteLength)}</div>
          <div className="muted numeric">
            {info.width} × {info.height}
          </div>
        </div>
        <div>
          <div className="muted">After export</div>
          <div className="size">{result ? formatBytes(result.byteLength) : '—'}</div>
          <div className="muted numeric">
            {result
              ? `${result.width} × ${result.height}, ${describeSaving(file.bytes.byteLength, result.byteLength).toLowerCase()}`
              : '—'}
          </div>
        </div>
        <button type="button" className="btn" onClick={() => setMode('crop')}>
          {cropped ? 'Edit crop' : 'Crop'}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!upToDate || !result || saving}
          onClick={exportFile}
        >
          Export
        </button>
      </aside>
    </div>
  )
}
