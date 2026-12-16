import { useState, useEffect } from 'react'
import Analytics from './Analytics'
import RoleOverview from './RoleOverview'
import { bounds, localDay, scopeOrders } from './dates'

const periods = [
  ['1', 'Today'],
  ['yesterday', 'Yesterday'],
  ['7', '7 days'],
  ['30', '30 days'],
  ['90', '90 days'],
  ['all', 'All time'],
  ['custom', 'Custom'],
]
const format = (day) =>
  new Date(day + 'T12:00:00').toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

export default function Dashboard({ data, user, review, orderTable, replay }) {
  const [today, setToday] = useState(() => localDay(new Date()))
  useEffect(() => {
    const timer = setInterval(() => setToday(localDay(new Date())), 30000)
    return () => clearInterval(timer)
  }, [])
  const [period, setPeriod] = useState('all')
  const [custom, setCustom] = useState({ from: today, to: today })
  const range = bounds(period, today, custom)
  const { from, to } = range
  const invalid =
    period === 'custom' &&
    (!from || !to || from > to || from.length !== 10 || to.length !== 10)
  const filtered = invalid ? null : scopeOrders(data, range)
  // Imported orders can have newer IDs than orders placed today.
  const scoped = filtered && {
    ...filtered,
    orders: [...filtered.orders].sort(
      (a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id,
    ),
  }
  return (
    <>
      <section className="period">
        <b>{data.pending ? 'Team orders' : 'Your orders'} · Date placed</b>
        <div role="group" aria-label="Order date">
          {periods.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={period === key}
              onClick={() => setPeriod(key)}
            >
              {label}
            </button>
          ))}
        </div>
        {period === 'custom' && (
          <div className="dates">
            <label>
              From
              <input
                type="date"
                value={from}
                onChange={(e) => setCustom({ ...custom, from: e.target.value })}
              />
            </label>
            <label>
              To
              <input
                type="date"
                value={to}
                onChange={(e) => setCustom({ ...custom, to: e.target.value })}
              />
            </label>
          </div>
        )}
        {invalid ? (
          <span role="alert">
            Choose both dates with the end on or after the start.
          </span>
        ) : (
          <span role="status">
            {from
              ? format(from) + (to !== from ? ' – ' + format(to) : '')
              : 'All dates'}{' '}
            · {scoped.orders.length} of {data.orders.length} orders ·{' '}
            {Intl.DateTimeFormat().resolvedOptions().timeZone}
            {!scoped.orders.length && (
              <strong> · No orders in this period</strong>
            )}
          </span>
        )}
      </section>
      {scoped && (
        <>
          <Analytics
            key={[replay, period, from, to].join('/')}
            data={scoped}
            user={user}
            review={review}
          />
          <RoleOverview data={scoped} user={user} />
          <section>
            <h2>Recent orders</h2>
            {orderTable(scoped.orders.slice(0, 8))}
          </section>
        </>
      )}
    </>
  )
}
