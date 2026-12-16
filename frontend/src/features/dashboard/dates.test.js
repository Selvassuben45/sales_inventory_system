import { expect, it } from 'vitest'
import { bounds, scopeOrders } from './dates'

it('counts calendar days including today across year boundaries', () => {
  expect(bounds('7', '2026-01-04')).toEqual({
    from: '2025-12-29',
    to: '2026-01-04',
  })
  expect(bounds('yesterday', '2024-03-01')).toEqual({
    from: '2024-02-29',
    to: '2024-02-29',
  })
})

it('includes both local endpoints and scopes approvals by order date', () => {
  const start = new Date(2026, 11, 14).getTime()
  const end = new Date(2026, 11, 16).getTime()
  const orders = [start - 1, start, end - 1, end].map((time, id) => ({
    id,
    created_at: new Date(time).toISOString().replace(/Z$/, id === 1 ? '' : 'Z'),
  }))
  const data = {
    orders,
    pending: [{ order_id: 0 }, { order_id: 1 }],
    history: [{ order_id: 2 }, { order_id: 3 }],
  }
  const result = scopeOrders(data, { from: '2026-12-14', to: '2026-12-15' })
  expect(result.orders).toEqual(orders.slice(1, 3))
  expect(result.pending).toEqual([{ order_id: 1 }])
  expect(result.history).toEqual([{ order_id: 2 }])
  expect(scopeOrders(data, {})).toBe(data)
})
