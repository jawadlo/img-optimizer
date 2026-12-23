import { describe, expect, it } from 'vitest'
import { runPool } from './pool'

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 1))

describe('runPool', () => {
  it('handles every item once without exceeding the limit', async () => {
    const seen: number[] = []
    let running = 0
    let peak = 0
    await runPool([1, 2, 3, 4, 5, 6, 7], 3, async (item) => {
      peak = Math.max(peak, ++running)
      await tick()
      running--
      seen.push(item)
    })
    expect(seen.sort()).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(peak).toBe(3)
  })

  it('stops starting new items after an abort', async () => {
    const controller = new AbortController()
    const seen: number[] = []
    await runPool(
      [1, 2, 3, 4],
      1,
      async (item) => {
        seen.push(item)
        if (item === 2) controller.abort()
      },
      controller.signal
    )
    expect(seen).toEqual([1, 2])
  })

  it('finishes at once for an empty list', async () => {
    await expect(runPool([], 3, async () => {})).resolves.toBeUndefined()
  })
})
