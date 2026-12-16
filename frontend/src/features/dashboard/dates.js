export function localDay(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-')
}

export function bounds(period, today, custom) {
  if (period === 'all') return {}
  if (period === 'custom') return custom
  const start = new Date(today + 'T12:00:00')
  start.setDate(
    start.getDate() - (period === 'yesterday' ? 1 : Number(period) - 1),
  )
  const from = localDay(start)
  return { from, to: period === 'yesterday' ? from : today }
}

export function scopeOrders(data, { from, to }) {
  if (!from && !to) return data
  const orders = data.orders.filter(({ created_at }) => {
    // The API also returns UTC timestamps without an offset.
    const date = new Date(
      /Z$|[+-]\d\d:?\d\d$/i.test(created_at) ? created_at : created_at + 'Z',
    )
    const day = localDay(date)
    return day >= from && day <= to
  })
  const ids = new Set(orders.map((o) => o.id))
  const matches = (a) => ids.has(a.order_id)
  return {
    ...data,
    orders,
    pending: data.pending?.filter(matches),
    history: data.history?.filter(matches),
  }
}
