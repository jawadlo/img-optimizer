import { useEffect, useRef, useState, type DragEvent, type JSX } from 'react'
import { countImages, fileNameOf, shouldAcceptFileDrop, type WorkingFile } from '../../shared/image'
import { BatchView } from './BatchView'
import { Editor } from './Editor'
import { errorMessage } from './errors'
import { useBatch } from './useBatch'

type View =
  { kind: 'empty' } | { kind: 'single'; file: WorkingFile; url: string } | { kind: 'batch' }

type Status = { kind: 'error' | 'success'; text: string; path?: string }

function App(): JSX.Element {
  const [view, setView] = useState<View>({ kind: 'empty' })
  const [status, setStatus] = useState<Status | null>(null)
  const [dragover, setDragover] = useState(false)
  const batch = useBatch()
  const insideAppDrag = useRef(false)
  const latestOpen = useRef(0)

  const showError = (text: string): void => setStatus({ kind: 'error', text })

  const url = view.kind === 'single' ? view.url : null
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [url])

  const openSingle = async (path: string): Promise<void> => {
    const turn = ++latestOpen.current
    try {
      const file = await window.api.loadImage(path)
      if (turn !== latestOpen.current) return
      const blob = new Blob([file.bytes], { type: file.mimeType })
      setView({ kind: 'single', file, url: URL.createObjectURL(blob) })
    } catch (error) {
      if (turn === latestOpen.current) showError(errorMessage(error))
    }
  }

  /** One image opens the editor. Several, or any while a batch is open, go to the batch. */
  const openPaths = async (paths: string[]): Promise<void> => {
    if (paths.length === 0) return
    setStatus(null)
    if (view.kind !== 'batch' && paths.length === 1) {
      await openSingle(paths[0])
      return
    }
    latestOpen.current++
    batch.add(paths)
    setView({ kind: 'batch' })
  }

  const chooseImages = async (): Promise<void> => {
    try {
      await openPaths(await window.api.chooseImages())
    } catch (error) {
      showError(errorMessage(error))
    }
  }

  const clearBatch = (): void => {
    batch.clear()
    setStatus(null)
    setView({ kind: 'empty' })
  }

  useEffect(() => {
    const prevent = (event: Event): void => {
      event.preventDefault()
    }
    const markInside = (): void => {
      insideAppDrag.current = true
    }
    const clearInside = (): void => {
      insideAppDrag.current = false
      setDragover(false)
    }
    window.addEventListener('dragover', prevent)
    window.addEventListener('drop', prevent)
    window.addEventListener('dragstart', markInside)
    window.addEventListener('dragend', clearInside)
    return () => {
      window.removeEventListener('dragover', prevent)
      window.removeEventListener('drop', prevent)
      window.removeEventListener('dragstart', markInside)
      window.removeEventListener('dragend', clearInside)
    }
  }, [])

  const isConverting = batch.progress !== null

  const onDrop = async (event: DragEvent<HTMLElement>): Promise<void> => {
    event.preventDefault()
    setDragover(false)
    const fromInside = insideAppDrag.current
    insideAppDrag.current = false
    const files = Array.from(event.dataTransfer.files)
    if (!shouldAcceptFileDrop(fromInside, files.length)) return
    if (isConverting) {
      showError('Wait for the conversion to finish, or stop it, before adding images.')
      return
    }
    const drops = await Promise.allSettled(files.map((file) => window.api.pathForDrop(file)))
    await openPaths(drops.flatMap((drop) => (drop.status === 'fulfilled' ? [drop.value] : [])))
    const failed = drops.find((drop) => drop.status === 'rejected')
    if (failed) showError(errorMessage(failed.reason))
  }

  return (
    <div
      className={`app ${dragover ? 'dragover' : ''}`}
      onDragOver={(event) => {
        if (insideAppDrag.current) return
        if (event.dataTransfer.types.includes('Files')) setDragover(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragover(false)
      }}
      onDrop={onDrop}
    >
      <header className="topbar">
        <h1 className="brand">Image Optimizer</h1>
        <bdi className="muted file-name">
          {view.kind === 'single' ? fileNameOf(view.file.path) : null}
          {view.kind === 'batch' ? countImages(batch.items.length) : null}
        </bdi>
        <span className="spacer" />
        {view.kind === 'batch' ? (
          <button type="button" className="btn" disabled={isConverting} onClick={clearBatch}>
            Clear all
          </button>
        ) : null}
        {view.kind === 'empty' ? null : (
          <button type="button" className="btn" disabled={isConverting} onClick={chooseImages}>
            {view.kind === 'batch' ? 'Add images' : 'Choose Files'}
          </button>
        )}
      </header>

      <main className="stage">
        {view.kind === 'empty' ? (
          <div className="empty">
            <h2>Drop images here</h2>
            <p>One image opens the editor. Several are converted together.</p>
            <button type="button" className="btn btn-primary" onClick={chooseImages}>
              Choose Files
            </button>
            <p>JPEG, PNG, WebP, BMP, or GIF</p>
          </div>
        ) : null}
        {view.kind === 'single' ? (
          <Editor
            key={view.url}
            file={view.file}
            url={view.url}
            onError={showError}
            onSaved={(saved) => {
              setStatus({
                kind: 'success',
                text: `Saved ${fileNameOf(saved.path)}`,
                path: saved.path
              })
              // The working image on disk is now the export, so show that one.
              if (saved.overwroteSource) void openSingle(saved.path)
            }}
          />
        ) : null}
        {view.kind === 'batch' ? <BatchView batch={batch} onError={showError} /> : null}
      </main>

      <footer className="footer">
        <div className="status" role="status">
          {status ? (
            <bdi className={status.kind === 'error' ? 'error' : undefined}>{status.text}</bdi>
          ) : null}
          {status?.path ? (
            <button
              type="button"
              className="btn-link"
              onClick={() => status.path && void window.api.showInFolder(status.path)}
            >
              Show in folder
            </button>
          ) : null}
        </div>
        <a className="credit" href="https://jawadlo.com" target="_blank" rel="noreferrer">
          Jawad Lotf · jawadlo.com
        </a>
      </footer>
    </div>
  )
}

export default App
