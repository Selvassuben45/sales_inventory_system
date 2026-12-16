import { useState, useEffect } from 'react'
import './analytics.css'

const states = [
  ['CONFIRMED', 'Confirmed', '#14796b'],
  ['PENDING_APPROVAL', 'Pending', '#eca53a'],
  ['REJECTED', 'Rejected', '#ce5866'],
  ['CANCELLED', 'Cancelled', '#92a2b6'],
]
function paise(value) {
  const [whole, part = ''] = String(value).split('.')
  return BigInt(whole) * 100n + BigInt(part.padEnd(2, '0'))
}
function money(amount) {
  const fraction = amount % 100n
  return (
    '₹' +
    (amount / 100n).toLocaleString('en-IN') +
    (fraction ? '.' + String(fraction).padStart(2, '0') : '')
  )
}
function RevenueChart({ orders, names }) {
  const points = orders.filter((o) => o.status === 'CONFIRMED').reverse()
  const count = points.length
  const [active, setActive] = useState(null)
  const [progress, setProgress] = useState(() =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 1 : 0,
  )
  const duration = Math.min(6000, Math.max(900, (count - 1) * 310))
  const drawing = count > 1 && progress < 1
  useEffect(() => {
    if (!drawing) return
    let start, frame
    function advance(time) {
      start ??= time
      const next = Math.min(1, (time - start) / duration)
      setProgress(next)
      if (next < 1) frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  }, [duration, drawing])
  const position = progress * Math.max(0, count - 1)
  const step = Math.floor(position)
  const focus = drawing
    ? points[step]
    : points.find((o) => o.id === active) || points.at(-1)
  if (!focus) return null
  const values = points.map((o) => paise(o.total_amount))
  const max = values.reduce((a, b) => (a > b ? a : b), 1n)
  const coords = values.map((v, i) => [
    points.length === 1 ? 300 : 20 + (560 * i) / (values.length - 1),
    141 - Number((v * 12100n) / max) / 100,
  ])
  const tip = coords[step].map(
    (v, i) => v + (position - step) * ((coords[step + 1]?.[i] ?? v) - v),
  )
  const visible = drawing ? [...coords.slice(0, step + 1), tip] : coords
  const line = visible.map((p) => p.join(',')).join(' ')
  const caption = (o) =>
    names.get(o.customer_id) + ' · ' + money(paise(o.total_amount))
  return (
    <section className="revenue">
      <div>
        <small>CONFIRMED ORDERS</small>
        <h2>Order value</h2>
        <p>{count} confirmed by placement date · oldest first</p>
        <strong>{money(paise(focus.total_amount))}</strong>
        <b>{names.get(focus.customer_id)}</b>
        <p>{focus.order_number.slice(0, 11)}</p>
        <p>
          {new Date(
            /Z$|[+-]\d\d:?\d\d$/.test(focus.created_at)
              ? focus.created_at
              : focus.created_at + 'Z',
          ).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}{' '}
          · {points.indexOf(focus) + 1} of {count}
        </p>
      </div>
      <div
        className="series"

        data-drawing={drawing}
      >
        <svg
          preserveAspectRatio="none"
          viewBox="0 0 600 150"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="area" x2="0" y2="1">
              <stop stopColor="#65efcf" stopOpacity=".47" />
              <stop offset="1" stopColor="#65efcf" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[20, 60, 100, 140].map((y) => (
            <path
              key={y}
              d={'M0 ' + y + 'h600'}
              stroke="#ffffff2e"
              strokeDasharray="4 5"
            />
          ))}
          <g className="trace">
            <polygon
              points={
                coords[0][0] + ',150 ' + line + ' ' + visible.at(-1)[0] + ',150'
              }
              fill="url(#area)"
            />
            <polyline
              points={line}
              stroke="#7dfbd6"
              strokeWidth="3"
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
            {drawing && <circle cx={tip[0]} cy={tip[1]} r="4" fill="#fff" />}
          </g>
        </svg>
        {points.map((o, i) => (
          <button
            type="button"
            className="plain point"
            title={caption(o)}
            aria-label={caption(o)}
            key={o.id}
            aria-pressed={focus.id === o.id}
            style={{
              visibility: drawing && i > step ? 'hidden' : 'visible',
              left: coords[i][0] / 6 + '%',
              top: coords[i][1] / 1.5 + '%',
            }}
            disabled={drawing}
            onFocus={() => setActive(o.id)}
            onMouseEnter={() => {
              if (!drawing) setActive(o.id)
            }}
            onClick={() => setActive(o.id)}
          />
        ))}
      </div>
    </section>
  )
}
export default function Analytics({ data, review, user }) {
  const { orders, customers, summary, inventory, products } = data
  const counts = {},
    totals = new Map()
  let revenue = 0n,
    waiting = 0n
  for (const o of orders) {
    counts[o.status] = (counts[o.status] || 0) + 1
    const amount = paise(o.total_amount)
    if (o.status === 'CONFIRMED') {
      revenue += amount
      totals.set(o.customer_id, (totals.get(o.customer_id) || 0n) + amount)
    }
    if (o.status === 'PENDING_APPROVAL') waiting += amount
  }
  const top = [...totals]
    .sort((a, b) => (a[1] === b[1] ? 0 : a[1] > b[1] ? -1 : 1))
    .slice(0, 5)
  const names = new Map(customers.map((c) => [c.id, c.name]))
  const catalog = new Map(products.map((p) => [p.id, p.name]))
  const queue = orders.filter((o) => o.status === 'PENDING_APPROVAL')
  const reviewable = data.pending !== undefined
  return (
    <div className="analytics">
      <div className="metrics">
        <section>
          Confirmed sales<strong>{money(revenue)}</strong>
          {counts.CONFIRMED || 0} confirmed
        </section>
        <section>
          Orders placed<strong>{orders.length}</strong>
          {counts.REJECTED || 0} rejected
        </section>
        <section>
          Pending value<strong>{money(waiting)}</strong>
          {counts.PENDING_APPROVAL || 0} awaiting approval
        </section>
        <section>
          Available now<strong>{summary.available} units</strong>
          {summary.reserved} reserved · {summary.on_hand} on hand
        </section>
      </div>
      <RevenueChart orders={orders} names={names} />
      {reviewable && queue.length > 0 && (
        <section className="queue">
          <h2>Needs your review · {queue.length}</h2>
          {queue.slice(0, 4).map((o) => (
            <div key={o.id}>
              <b>{names.get(o.customer_id)}</b>
              <span>{o.order_number.slice(0, 11)}</span>
              <b>{money(paise(o.total_amount))}</b>
              <button onClick={() => review(o)}>
                {user.id === o.created_by ? 'View' : 'Review'}
              </button>
            </div>
          ))}
        </section>
      )}
      <div className="panels">
        <section>
          <h2>Sales by customer</h2>
          <p>Top five by confirmed revenue</p>
          {top.length === 0 && <p>No confirmed sales in this period.</p>}
          {top.map(([id, total]) => (
            <div className="barrow" key={id}>
              <div>
                {names.get(id)}
                <b>{money(total)}</b>
              </div>
              <div className="track">
                <i
                  style={{
                    width:
                      Number((total * 10000n) / (top[0][1] || 1n)) / 100 + '%',
                  }}
                />
              </div>
            </div>
          ))}
        </section>
        <section>
          <h2>Order status</h2>
          <p>Share of orders placed</p>
          <StatusRing counts={counts} total={orders.length} />
        </section>
      </div>
      <section>
        <h2>Stock availability</h2>
        <p>Current units · lowest available first</p>
        <div className="stocklist">
          {[...inventory]
            .sort((a, b) => a.available - b.available)
            .slice(0, 6)
            .map((s) => (
              <div className="barrow" key={s.id}>
                <div>
                  {catalog.get(s.product_id)}
                  <b>
                    {s.available} / {s.quantity_on_hand}
                  </b>
                </div>
                <div className="track">
                  <i
                    style={{
                      width:
                        (100 * s.available) / (s.quantity_on_hand || 1) + '%',
                      background: s.available <= 5 ? '#d6881c' : '#14796b',
                    }}
                  />
                </div>
              </div>
            ))}
        </div>
        {!inventory.length && 'No inventory yet'}
      </section>
    </div>
  )
}

function StatusRing({ counts, total }) {
  const [selected, select] = useState(null)
  const slices = states.map(([status, label, color], i) => {
    const count = counts[status] || 0
    const start = states
      .slice(0, i)
      .reduce((sum, [key]) => sum + (counts[key] || 0), 0)
    return {
      status,
      label,
      color,
      count,
      percent: (100 * count) / (total || 1),
      offset: (100 * start) / (total || 1),
    }
  })
  const active = slices.find((x) => x.status === selected)
  return (
    <div className="split" onMouseLeave={() => select(null)}>
      <div className="ring">
        <svg
          viewBox="0 0 150 150"
          aria-hidden="true"
          onMouseLeave={() => select(null)}
        >
          {slices
            .filter((x) => x.count)
            .map((x) => (
              <circle
                key={x.status}
                cx="75"
                cy="75"
                r="64"
                fill="none"
                pathLength="100"
                stroke={x.color}
                strokeWidth={x === active ? 21 : 17}
                strokeDasharray={x.percent + ' 100'}
                strokeDashoffset={-x.offset}
                style={{
                  '--share': x.percent + ' 100',
                  animationDelay: x.offset * 17 + 'ms',
                  animationDuration: x.percent * 17 + 'ms',
                  opacity: active && active !== x ? 0.45 : 1,
                }}
                onMouseEnter={() => select(x.status)}
                onClick={() => select(x.status)}
              />
            ))}
        </svg>
        <div>
          {active?.count ?? total}
          <small>{active ? active.label : 'ORDERS'}</small>
          {active && <small>{Number(active.percent.toFixed(1))}%</small>}
        </div>
      </div>
      <div className="legend">
        {slices.map((x) => (
          <div
            key={x.status}
            onMouseEnter={() => select(x.status)}
            onMouseLeave={() => select(null)}
          >
            <i style={{ background: x.color }} />
            <button
              type="button"
              className="plain"
              onFocus={() => select(x.status)}
              onBlur={() => select(null)}
              onClick={() => select(x.status)}
              aria-label={x.label + ' ' + x.count + ' orders'}
            >
              {x.label}
            </button>
            <b>{x.count}</b>
          </div>
        ))}
      </div>
    </div>
  )
}
