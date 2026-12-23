import { useMemo, useState, type JSX } from 'react'
import {
  DEFAULT_QUALITY,
  countImages,
  describeSaving,
  fileNameOf,
  formatBytes,
  type BatchFormat
} from '../../shared/image'
import { FlattenField, FormatField, QualityField } from './EncodeControls'
import { errorMessage } from './errors'
import { NumberField } from './NumberField'
import type { Batch, BatchItem, BatchSettings } from './useBatch'

type Props = {
  batch: Batch
  onError: (message: string) => void
}

function Outcome({ item, isCurrent }: { item: BatchItem; isCurrent: boolean }): JSX.Element {
  if (item.status === 'reading') return <span className="muted">Reading…</span>
  if (item.status === 'converting') return <span className="busy">Converting…</span>
  if (item.error) return <span className="error">{item.error}</span>
  if (item.status !== 'done' || !item.result || !item.summary || !isCurrent) {
    return <span className="muted">Ready</span>
  }
  const before = item.summary.byteLength
  const after = item.result.byteLength
  return (
    <>
      <span className="numeric">{formatBytes(after)}</span>
      <span className={`numeric ${after > before ? 'larger' : 'smaller'}`}>
        {describeSaving(before, after)}
      </span>
    </>
  )
}

/** Many images, one set of settings, saved straight to disk without a dialog per file. */
export function BatchView({ batch, onError }: Props): JSX.Element {
  const { items, progress } = batch
  const [format, setFormat] = useState<BatchFormat>('source')
  const [quality, setQuality] = useState(DEFAULT_QUALITY)
  const [maxSide, setMaxSide] = useState<number | null>(null)
  const [flattenColor, setFlattenColor] = useState('#ffffff')
  const [outputDir, setOutputDir] = useState<string | null>(null)

  const settings = useMemo<BatchSettings>(
    () => ({ format, quality, maxSide, flattenColor, outputDir }),
    [format, quality, maxSide, flattenColor, outputDir]
  )

  const readable = items.filter((item) => item.summary)
  const isCurrent = (item: BatchItem): boolean =>
    item.status === 'done' && JSON.stringify(item.settings) === JSON.stringify(settings)
  const finished = readable.filter(isCurrent)
  const pending = readable.filter((item) => !isCurrent(item))
  const isReading = items.some((item) => item.status === 'reading')
  const canFlatten = format === 'jpeg' && items.some((item) => item.summary?.info.hasAlpha)

  const sum = (list: BatchItem[], size: (item: BatchItem) => number): number =>
    list.reduce((total, item) => total + size(item), 0)
  const before = sum(finished, (item) => item.summary?.byteLength ?? 0)
  const after = sum(finished, (item) => item.result?.byteLength ?? 0)

  const chooseFolder = async (): Promise<void> => {
    try {
      const folder = await window.api.chooseFolder()
      if (folder) setOutputDir(folder)
    } catch (error) {
      onError(errorMessage(error))
    }
  }

  return (
    <div className="batch">
      <ul className="batch-list" aria-label="Images">
        {items.map((item) => (
          <li key={item.path} className="batch-item">
            <div className="thumb">
              {item.summary ? <img src={item.summary.thumbnail} alt="" draggable={false} /> : null}
            </div>
            <div className="batch-name">
              <bdi title={item.path}>{item.name}</bdi>
              <span className="muted numeric">
                {item.summary
                  ? `${item.summary.info.width} × ${item.summary.info.height}, ${formatBytes(item.summary.byteLength)}`
                  : ' '}
              </span>
            </div>
            <div className="batch-outcome">
              <Outcome item={item} isCurrent={isCurrent(item)} />
            </div>
            {item.result && isCurrent(item) ? (
              <button
                type="button"
                className="btn btn-small"
                aria-label={`Show ${fileNameOf(item.result.path)} in folder`}
                onClick={() => item.result && void window.api.showInFolder(item.result.path)}
              >
                Show
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-small"
              aria-label={`Remove ${item.name}`}
              disabled={progress !== null}
              onClick={() => batch.remove(item.path)}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <aside className="controls">
        <fieldset disabled={progress !== null}>
          <FormatField value={format} allowSource onChange={setFormat} />
          <QualityField value={quality} format={format} onChange={setQuality} />
          {canFlatten ? <FlattenField value={flattenColor} onChange={setFlattenColor} /> : null}
          <NumberField
            label="Longest side"
            value={maxSide}
            placeholder="Keep original size"
            onChange={setMaxSide}
          />
          <div className="destination">
            <div className="muted">Save to</div>
            <bdi title={outputDir ?? undefined}>
              {outputDir ? fileNameOf(outputDir) || outputDir : 'Same folder as each image'}
            </bdi>
            <div className="destination-actions">
              <button type="button" className="btn" onClick={chooseFolder}>
                Choose folder
              </button>
              {outputDir ? (
                <button type="button" className="btn-link" onClick={() => setOutputDir(null)}>
                  Use same folder
                </button>
              ) : null}
            </div>
          </div>
        </fieldset>
        {finished.length > 0 ? (
          <div>
            <div className="muted">{countImages(finished.length)} converted</div>
            <div className="size">{formatBytes(after)}</div>
            <div className="muted numeric">
              {`from ${formatBytes(before)}, ${describeSaving(before, after).toLowerCase()}`}
            </div>
          </div>
        ) : null}
        {progress ? (
          <>
            <label>
              <span className="label-row">
                Converting
                <output>
                  {progress.finished} of {progress.total}
                </output>
              </span>
              <progress value={progress.finished} max={progress.total} />
            </label>
            <button type="button" className="btn" onClick={batch.stop}>
              Stop
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            disabled={isReading || pending.length === 0}
            onClick={() =>
              void batch.convert(
                pending.map((item) => item.path),
                settings
              )
            }
          >
            {pending.length === 0 && finished.length > 0
              ? 'All converted'
              : `Convert ${countImages(pending.length)}`}
          </button>
        )}
      </aside>
    </div>
  )
}
