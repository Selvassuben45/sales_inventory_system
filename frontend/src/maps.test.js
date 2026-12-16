import { it, expect } from 'vitest'
import { locate } from './maps'
it('travels by distance across uneven route segments', () => {
  const distances = [0, 10, 90, 100]
  expect(locate(distances, 0)).toEqual([0, 0])
  expect(locate(distances, 0.5)).toEqual([1, 0.5])
  expect(locate(distances, 1)).toEqual([2, 1])
})
