import { useEffect, useState, useRef } from 'react'
import { api } from './api'
import Brand from './Brand'
import Appearance from './Appearance'
import { Artwork, Specs } from './features/catalog/Studio'
import Delivery from './Delivery'
import { Form } from './Forms'
import './shop.css'

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})
const money = (value) => currency.format(value)
const pretty = (s) => s.replaceAll('_', ' ').toLowerCase()
const date = (s) =>
  new Date(s + 'Z').toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
const fields = {
  name: 'text',
  phone: 'tel',
  address: 'text',
  city: 'text',
  state: 'text',
  pin_code: 'text',
}

function Receipt({ order }) {
  return (
    <div className="receipt">
      Subtotal {money(order.subtotal)} · GST {money(order.tax_amount)}
      <strong>Total {money(order.total_amount)}</strong>
      {order.requires_approval && 'Your order will need store approval.'}
    </div>
  )
}

function Checkout({ user, cart, change, placed }) {
  const [quote, setQuote] = useState(null)
  const [error, fail] = useState('')
  const [busy, setBusy] = useState(false)
  const retry = useRef({})
  useEffect(() => {
    let active = true
    const items = cart.map(({ id, quantity }) => ({ product_id: id, quantity }))
    const timer = setTimeout(
      () =>
        api('shop/preview', 'POST', { items })
          .then((data) => {
            if (active) setQuote({ ...data, cart, items })
          })
          .catch((e) => {
            if (active) setQuote({ error: e.message, cart })
          }),
      150,
    )
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [cart])
  async function submit(delivery) {
    if (busy || quote?.cart !== cart || quote.error) return
    const body = { items: quote.items, delivery }
    const signature = JSON.stringify(body)
    if (retry.current.signature !== signature)
      retry.current = { signature, key: crypto.randomUUID() }
    setBusy(true)
    fail('')
    try {
      placed(await api('shop/orders', 'POST', body, retry.current.key))
    } catch (e) {
      fail(e.message)
      setBusy(false)
    }
  }
  return (
    <div className="basket">
      <section>
        <h2>Your basket</h2>
        {cart.map((p) => (
          <div className="shopLine shopRow" key={p.id}>
            <div>
              <b>{p.name}</b>
              <small>
                {money(p.unit_price)} each · {Number(p.tax_rate)}% GST
              </small>
            </div>
            <div className="shopRow">
              <button
                className="plain"
                disabled={busy || p.quantity <= 1}
                aria-label={'Decrease ' + p.name}
                onClick={() => change(p, -1)}
              >
                −
              </button>
              <b>{p.quantity}</b>
              <button
                className="plain"
                disabled={busy}
                aria-label={'Increase ' + p.name}
                onClick={() => change(p, 1)}
              >
                +
              </button>
              <button
                className="plain"
                disabled={busy}
                onClick={() => change(p, -p.quantity)}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        {quote?.cart === cart &&
          (quote.error ? (
            <p role="alert">{quote.error}</p>
          ) : (
            <Receipt order={quote} />
          ))}
      </section>
      <section>
        <h2>Delivery address</h2>
        <p>Dispatch from Chennai · India</p>
        <fieldset
          disabled={busy || quote?.cart !== cart || Boolean(quote?.error)}
        >
          <Form
            fields={fields}
            initial={{ name: user.full_name }}
            save={submit}
            label={busy ? 'Placing order…' : 'Place order'}
          />
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
  )
}

function MyOrders({ orders, refresh }) {
  const [detail, set] = useState(null)
  const [error, fail] = useState('')
  async function open(id) {
    try {
      fail('')
      set(await api('shop/orders/' + id))
    } catch (e) {
      fail(e.message)
    }
  }
  return (
    <section>
      <div className="shopRow">
        <h2>My orders</h2>
        <button
          className="plain"
          onClick={() => {
            refresh()
            if (detail) open(detail.id)
          }}
        >
          Refresh tracking
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!orders.length && <p>No orders yet. Explore products to get started.</p>}
      {orders.map((o) => (
        <div key={o.id} className="shopLine">
          <div className="shopRow">
            <div>
              <b>
                {o.order_number.slice(0, 11)} · {money(o.total_amount)}
              </b>
              <small>
                {date(o.created_at)} · {pretty(o.shipment?.stage || o.status)}
              </small>
            </div>
            <button
              className="plain"
              aria-expanded={detail?.id === o.id}
              onClick={() => (detail?.id === o.id ? set(null) : open(o.id))}
            >
              {detail?.id === o.id ? 'Hide details' : 'Track order'}
            </button>
          </div>
          {detail?.id === o.id && (
            <>
              {detail.items.map((line, i) => (
                <p key={i}>
                  {line.name} × {line.quantity} · {money(line.line_total)}{' '}
                  including {Number(line.tax_rate)}% GST
                </p>
              ))}
              <Receipt order={detail} />
              <Delivery order={detail} />
              <h3>Order timeline</h3>
              {detail.history.map((h, i) => (
                <p key={i}>
                  {date(h.time)} · {pretty(h.status)}
                </p>
              ))}
            </>
          )}
        </div>
      ))}
    </section>
  )
}

export default function Shop({ user, logout }) {
  const [page, show] = useState('Shop')
  const [data, set] = useState(null)
  const [error, fail] = useState('')
  const [message, notify] = useState('')
  const [cart, update] = useState([])
  const [search, filter] = useState('')
  const [category, choose] = useState('')
  const [version, reload] = useState(0)
  function refresh() {
    reload((v) => v + 1)
  }
  useEffect(() => {
    let active = true
    Promise.all([api('shop/products'), api('shop/orders')])
      .then(([products, orders]) => {
        if (active) {
          set({ products, orders })
          fail('')
        }
      })
      .catch((e) => {
        if (active) fail(e.message)
      })
    return () => {
      active = false
    }
  }, [version])
  function change(p, delta) {
    update((old) =>
      old.some((x) => x.id === p.id)
        ? old
            .map((x) =>
              x.id === p.id ? { ...x, quantity: x.quantity + delta } : x,
            )
            .filter((x) => x.quantity > 0)
        : [...old, { ...p, quantity: 1 }],
    )
  }
  function placed(order) {
    update([])
    notify(
      'Order ' +
        order.order_number.slice(0, 11) +
        ' placed · ' +
        pretty(order.status),
    )
    set((old) => ({ ...old, orders: [order, ...old.orders] }))
    show('My orders')
    refresh()
  }
  const count = cart.reduce((sum, p) => sum + p.quantity, 0)
  const matches = data?.products.filter(
    (p) =>
      (!category || category === p.category) &&
      [p.name, p.sku, p.specifications]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  )
  return (
    <main className="shop">
      <div className="shopBar">
        <Brand />
        <div className="shopRow">
          {['Shop', 'Basket', 'My orders'].map((tab) => (
            <button
              key={tab}
              aria-pressed={page === tab}
              className={page === tab ? '' : 'plain'}
              onClick={() => {
                show(tab)
                notify('')
                if (tab === 'My orders') refresh()
              }}
            >
              {tab}
              {tab === 'Basket' ? ' · ' + count : ''}
            </button>
          ))}
        </div>
        <Appearance />
        <button className="plain" onClick={logout}>
          Sign out
        </button>
      </div>
      {error && (
        <p role="alert">
          {error} <button onClick={refresh}>Retry</button>
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {data && page === 'Shop' && (
        <>
          <div className="shopHero">
            <b>STOCKROOM / SHOP</b>
            <h1>Welcome, {user.full_name.split(' ')[0]}</h1>
            <p>
              {data.products.length} products · {data.orders.length} orders ·{' '}
              {
                data.orders.filter((o) => o.shipment?.stage === 'DISPATCHED')
                  .length
              }{' '}
              on the way
            </p>
            <button onClick={() => show('My orders')}>View my orders →</button>
          </div>
          <div className="shopRow">
            <input
              aria-label="Search products"
              placeholder="Search by product, SKU or specification"
              type="search"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
            <select
              aria-label="Category"
              value={category}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">All categories</option>
              {[...new Set(data.products.map((p) => p.category))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          {!matches.length && <p>No matching products.</p>}
          <div className="shopGrid">
            {matches.map((p) => (
              <section key={p.id}>
                <Artwork product={p} />
                <small>
                  {p.category} · {p.sku}
                </small>
                <h2>{p.name}</h2>
                <Specs product={p} />
                <div className="shopRow">
                  <div>
                    <strong>{money(p.unit_price)}</strong>
                    <small>+ {Number(p.tax_rate)}% GST</small>
                  </div>
                  <button disabled={!p.in_stock} onClick={() => change(p, 1)}>
                    {p.in_stock ? 'Add to basket' : 'Sold out'}
                  </button>
                </div>
              </section>
            ))}
          </div>
        </>
      )}
      {page === 'Basket' &&
        (count ? (
          <Checkout user={user} cart={cart} change={change} placed={placed} />
        ) : (
          <section>
            Your basket is empty.{' '}
            <button className="plain" onClick={() => show('Shop')}>
              Browse products
            </button>
          </section>
        ))}
      {page === 'My orders' && data && (
        <MyOrders orders={data.orders} refresh={refresh} />
      )}
    </main>
  )
}
