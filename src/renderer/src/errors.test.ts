import { expect, it } from 'vitest'
import { errorMessage } from './errors'

it('shows only the message from the main process', () => {
  const error = new Error("Error invoking remote method 'image:load': Error: The disk is full.")
  expect(errorMessage(error)).toBe('The disk is full.')
  expect(errorMessage(new Error('Plain'))).toBe('Plain')
  expect(errorMessage('odd')).toBe('Something went wrong')
})
