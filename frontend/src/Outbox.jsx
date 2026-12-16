import { useState } from 'react'
import './outbox.css'

const waiting = ['PENDING', 'SENDING', 'RETRY']
const statuses = ['SENT', ...waiting, 'FAILED', 'PREVIEW']
const localDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' })
const time = (value) =>
  new Date(value + 'Z').toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  })
const initial = { from: '', to: '', status: '', search: '' }

export default function Outbox({ rows, show, retry }) {
  const [filters, setFilters] = useState(initial)
  const [page, setPage] = useState(0)
  const { from, to, status, search } = filters
  function update(next) {
    setFilters(next)
    setPage(0)
  }
  const field = (key) => ({
    value: filters[key],
    onChange: (e) => update({ ...filters, [key]: e.target.value }),
  })
  const matches = rows.filter((m) => {
    const day = localDay.format(new Date(m.created_at + 'Z'))
    return (
      (!from || day >= from) &&
      (!to || day <= to) &&
      [m.subject, m.recipient, m.order_number]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase().trim())
    )
  })
  const visible = matches.filter((m) =>
    status === 'WAITING'
      ? waiting.includes(m.status)
      : !status || m.status === status,
  )
  const last = Math.max(0, Math.ceil(visible.length / 20) - 1)
  const current = Math.min(page, last)
  function preview(m, confirm = false) {
    show({
      heading: confirm ? 'Retry this email?' : 'Email preview',
      body: (
        <div className="mailPreview">
          <strong>{m.subject}</strong>
          <p>To {m.recipient}</p>
          <p>
            {m.order_number} · {m.status} · {m.attempts} attempts
          </p>
          <pre>{m.message}</pre>
          {m.last_error && <p>Last error · {m.last_error}</p>}
          {confirm && (
            <>
              <p>
                This queues one delivery attempt to the original recipient.
                Check for a previous delivery before retrying.
              </p>
              <button onClick={() => retry(m.id)}>Queue one retry</button>
            </>
          )}
        </div>
      ),
    })
  }
  return (
    <>
      <div className="mailMetrics">
        {[
          ['Total emails', '', matches.length],
          ['Sent', 'SENT', matches.filter((m) => m.status === 'SENT').length],
          [
            'Pending',
            'WAITING',
            matches.filter((m) => waiting.includes(m.status)).length,
          ],
          [
            'Failed',
            'FAILED',
            matches.filter((m) => m.status === 'FAILED').length,
          ],
          [
            'Preview',
            'PREVIEW',
            matches.filter((m) => m.status === 'PREVIEW').length,
          ],
        ].map(([label, key, count]) => (
          <button
            key={label}
            className="plain"
            aria-pressed={status === key}
            onClick={() => update({ ...filters, status: key })}
          >
            {label}
            <strong>{count}</strong>
          </button>
        ))}
      </div>
      <section>
        <h2>Delivery history</h2>
        <p>
          Pending includes queued, sending and retrying messages. Preview emails
          were saved locally. All times are IST.
        </p>
        <div className="mailFilters">
          <label>
            Search
            <input
              type="search"
              placeholder="Recipient, subject or order"
              {...field('search')}
            />
          </label>
          <label>
            Created from
            <input type="date" max={to} {...field('from')} />
          </label>
          <label>
            Through
            <input type="date" min={from} {...field('to')} />
          </label>
          <label>
            Status
            <select {...field('status')}>
              <option value="">All statuses</option>
              <option value="WAITING">All pending</option>
              {statuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <button className="plain" onClick={() => update(initial)}>
            Reset
          </button>
        </div>
        {from && to && from > to ? (
          <p role="alert">Choose an end date on or after the start date.</p>
        ) : (
          <>
            <p role="status">{visible.length} messages</p>
            {visible.length > 0 && (
              <div className="scroll">
                <table className="mailTable">
                  <thead>
                    <tr>
                      {[
                        'Recipient / Subject',
                        'Order',
                        'Status',
                        'Retries',
                        'Created',
                        'Actions',
                      ].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.slice(current * 20, current * 20 + 20).map((m) => (
                      <tr key={m.id}>
                        <td>
                          <b>{m.recipient}</b>
                          <div>{m.subject}</div>
                        </td>
                        <td>{m.order_number?.slice(0, 11) || '—'}</td>
                        <td>
                          <span className={'mail' + m.status}>{m.status}</span>
                          {m.sent_at && <div>Sent {time(m.sent_at)}</div>}
                          {m.next_attempt_at && (
                            <div>Due {time(m.next_attempt_at)}</div>
                          )}
                          {(m.last_error ||
                            ['FAILED', 'RETRY'].includes(m.status)) && (
                            <div>{m.last_error || 'Reason unavailable'}</div>
                          )}
                        </td>
                        <td>{Math.max(0, m.attempts - 1)}</td>
                        <td>{time(m.created_at)}</td>
                        <td>
                          <button className="plain" onClick={() => preview(m)}>
                            Preview
                          </button>
                          {m.status === 'FAILED' && (
                            <button onClick={() => preview(m, true)}>
                              Retry
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {last > 0 && (
              <div className="mailFilters">
                <button
                  disabled={!current}
                  onClick={() => setPage(current - 1)}
                >
                  Previous
                </button>{' '}
                Page {current + 1} of {last + 1}{' '}
                <button
                  disabled={current === last}
                  onClick={() => setPage(current + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}
