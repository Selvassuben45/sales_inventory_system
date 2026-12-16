import { complete } from './address'
import RoutePanel from './RoutePanel'
function date(value) {
  return (
    new Date(value).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  )
}
export function Destination({ customer: c }) {
  if (!complete(c))
    return (
      <>
        <p role="alert">
          Edit this customer in Customers to add a phone, building and street,
          city, state and PIN.
        </p>
        {(c?.city || c?.address) && (
          <RoutePanel
            destination={[c.address, c.city, c.state, c.pin_code, 'India']
              .filter(Boolean)
              .join(', ')}
            city={c.city || c.address}
            approximate
          />
        )}
      </>
    )
  const address = [c.address, c.city, c.state, c.pin_code, 'India'].join(', ')
  return (
    <div className="destination">
      <b>
        {c.name} · {c.phone}
      </b>
      <p>{address}</p>
      <RoutePanel key={address} destination={address} city={c.city} />
    </div>
  )
}

export default function Delivery({ order, customer, manager, mutate }) {
  const s = order.shipment
  const c = order.destination || customer
  const confirmed = order.status === 'CONFIRMED'
  const path = 'orders/' + order.id
  return (
    <div className="delivery">
      <h3>
        Delivery ·{' '}
        {s?.stage === 'DELIVERED'
          ? 'Delivered'
          : s
            ? 'Dispatched'
            : confirmed
              ? 'Ready for dispatch'
              : order.status === 'PENDING_APPROVAL'
                ? 'Awaiting approval'
                : 'Closed'}
      </h3>
      {confirmed && (
        <ol>
          {['Confirmed', 'Dispatched', 'Delivered'].map((label, i) => (
            <li
              key={label}
              className={
                i <= (s?.delivered_at ? 2 : s ? 1 : 0) ? 'reached' : ''
              }
            >
              {label}
            </li>
          ))}
        </ol>
      )}
      <Destination customer={c} />
      {s && (
        <>
          <p>
            <b>{s.courier}</b> · Tracking {s.tracking}
          </p>
          <p>Dispatched {date(s.dispatched_at)}</p>
          <p>Expected {date(s.expected_at)}</p>
          {s.delivered_at ? (
            <p>Delivered {date(s.delivered_at)}</p>
          ) : (
            manager && (
              <button
                onClick={() => {
                  if (
                    window.confirm(
                      'Confirm that the customer received this shipment?',
                    )
                  )
                    mutate(path + '/deliver')
                }}
              >
                Mark delivered
              </button>
            )
          )}
        </>
      )}
      {confirmed && !s && (
        <p>Delivery time will appear when the courier is assigned.</p>
      )}
      {confirmed && !s && manager && complete(c) && (
        <details>
          <summary>Dispatch order</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const data = Object.fromEntries(new FormData(e.currentTarget))
              const eta = new Date(data.expected_at + ':00+05:30')
              if (!Number.isFinite(eta.getTime()) || eta <= new Date()) {
                e.currentTarget.elements.expected_at.setCustomValidity(
                  'Enter a future time in IST',
                )
                e.currentTarget.reportValidity()
                return
              }
              mutate(path + '/dispatch', {
                ...data,
                expected_at: eta.toISOString(),
              })
            }}
          >
            <label>
              Courier
              <input required name="courier" maxLength={100} />
            </label>
            <label>
              Tracking number
              <input required name="tracking" maxLength={100} />
            </label>
            <label>
              Expected delivery (IST)
              <input
                type="datetime-local"
                required
                name="expected_at"
                onChange={(e) => e.target.setCustomValidity('')}
              />
            </label>
            <button>Confirm dispatch</button>
          </form>
        </details>
      )}
    </div>
  )
}
