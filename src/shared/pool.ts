/**
 * Runs `task` over `items`, at most `limit` at a time, in order.
 * Stops picking up new items once `signal` aborts; running tasks finish.
 * `task` must handle its own errors: a rejection rejects the whole run.
 */
export async function runPool<T>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<void>,
  signal?: AbortSignal
): Promise<void> {
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < items.length && !signal?.aborted) {
      await task(items[next++])
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
}
