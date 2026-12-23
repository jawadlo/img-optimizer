import { useCallback, useRef, useState } from 'react'
import {
  fileNameOf,
  type ConvertRequest,
  type ConvertResult,
  type ImageSummary
} from '../../shared/image'
import { runPool } from '../../shared/pool'
import { errorMessage } from './errors'

/** Files handled at once. sharp already spreads each one over several threads. */
const PARALLEL = 3

export type BatchSettings = Omit<ConvertRequest, 'sourcePath'>

export type BatchItem = {
  path: string
  name: string
  status: 'reading' | 'unreadable' | 'ready' | 'converting' | 'done' | 'failed'
  summary?: ImageSummary
  result?: ConvertResult
  /** The settings `result` was made with. */
  settings?: BatchSettings
  error?: string
}

export type Batch = {
  items: BatchItem[]
  /** Null when idle. */
  progress: { finished: number; total: number } | null
  add: (paths: string[]) => void
  remove: (path: string) => void
  clear: () => void
  convert: (paths: string[], settings: BatchSettings) => Promise<void>
  stop: () => void
}

export function useBatch(): Batch {
  const [items, setItems] = useState<BatchItem[]>([])
  const [progress, setProgress] = useState<Batch['progress']>(null)
  const known = useRef(new Set<string>())
  const running = useRef<AbortController | null>(null)

  const patch = useCallback((path: string, change: Partial<BatchItem>): void => {
    setItems((current) =>
      current.map((item) => (item.path === path ? { ...item, ...change } : item))
    )
  }, [])

  const add = useCallback(
    (paths: string[]): void => {
      const fresh = [...new Set(paths)].filter((path) => !known.current.has(path))
      for (const path of fresh) known.current.add(path)
      setItems((current) => [
        ...current,
        ...fresh.map((path): BatchItem => ({ path, name: fileNameOf(path), status: 'reading' }))
      ])
      void runPool(fresh, PARALLEL, async (path) => {
        if (!known.current.has(path)) return
        try {
          patch(path, { status: 'ready', summary: await window.api.describeImage(path) })
        } catch (error) {
          patch(path, { status: 'unreadable', error: errorMessage(error) })
        }
      })
    },
    [patch]
  )

  const remove = useCallback((path: string): void => {
    known.current.delete(path)
    setItems((current) => current.filter((item) => item.path !== path))
  }, [])

  const clear = useCallback((): void => {
    known.current.clear()
    setItems([])
  }, [])

  const convert = useCallback(
    async (paths: string[], settings: BatchSettings): Promise<void> => {
      if (running.current) return
      const controller = new AbortController()
      running.current = controller
      setProgress({ finished: 0, total: paths.length })
      await runPool(
        paths,
        PARALLEL,
        async (sourcePath) => {
          patch(sourcePath, { status: 'converting', error: undefined })
          try {
            const result = await window.api.convert({ ...settings, sourcePath })
            patch(sourcePath, { status: 'done', result, settings })
          } catch (error) {
            patch(sourcePath, { status: 'failed', error: errorMessage(error) })
          }
          setProgress((current) => current && { ...current, finished: current.finished + 1 })
        },
        controller.signal
      )
      running.current = null
      setProgress(null)
    },
    [patch]
  )

  const stop = useCallback((): void => running.current?.abort(), [])

  return { items, progress, add, remove, clear, convert, stop }
}
