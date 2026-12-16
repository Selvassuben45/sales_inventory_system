import { useEffect, useState } from 'react'
import { api } from './api'
import Appearance from './Appearance'
import GoogleButton from './GoogleButton'
import Brand from './Brand'
import { complete } from './address'
import { Destination } from './Delivery'
import { ImageChoice, ProductPicker } from './features/catalog/Studio'
export function Login({ onLogin, customer = false }) {
  const [visible, reveal] = useState(false)
  const [signup, toggle] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { email, password, full_name } = Object.fromEntries(
      new FormData(e.target),
    )
    try {
      if (signup)
        await api('auth/signup', 'POST', { email, password, full_name })
      onLogin(
        await api(customer ? 'auth/customer/login' : 'auth/login', 'POST', {
          email,
          password,
        }),
      )
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="auth">
      <div className="authPhoto">
        <Brand />
        <div>
          <small>{customer ? 'STOCKROOM SHOP' : 'SALES & INVENTORY'}</small>
          <h2>
            {customer ? 'Make room for better gear.' : 'From shelf to sale.'}
          </h2>
          <p>
            {customer
              ? 'Browse products, place orders and follow your deliveries.'
              : 'Track products, orders and approvals in one place.'}
          </p>
        </div>
      </div>
      <section>
        <Appearance />
        <Brand />
        <h1>
          {signup
            ? 'Create customer account'
            : customer
              ? 'Customer sign in'
              : 'Staff sign in'}
        </h1>
        <p>
          {customer
            ? 'Shop and track your own orders.'
            : 'Sign in to your workspace.'}
        </p>
        <form onSubmit={submit}>
          {signup && (
            <label>
              Full name
              <input
                name="full_name"
                autoComplete="name"
                required
                maxLength={120}
                pattern=".*\S.*"
                title="Enter a name, not just spaces"
              />
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              name="email"
              autoComplete="username"
              placeholder="name@company.com"
              maxLength={254}
              required
            />
          </label>
          <label htmlFor="login-password">Password</label>
          <div className="passwordBox">
            <input
              type={visible ? 'text' : 'password'}
              id="login-password"
              autoComplete={signup ? 'new-password' : 'current-password'}
              placeholder={
                signup ? 'At least 10 characters' : 'Enter your password'
              }
              name="password"
              minLength={10}
              maxLength={128}
              pattern={signup ? '.*\\S.*' : undefined}
              required
            />
            <button
              className="plain"
              type="button"
              onClick={() => reveal(!visible)}
            >
              {visible ? 'Hide' : 'Show'}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>
            {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <GoogleButton
          customer={customer}
          onLogin={onLogin}
          onError={setError}
        />
        {customer && (
          <button
            className="plain"
            onClick={() => {
              toggle(!signup)
              reveal(false)
              setError('')
            }}
          >
            {signup ? 'Back to sign in' : 'Create customer account'}
          </button>
        )}
        <a className="portalSwitch" href={customer ? '/' : '/shop'}>
          {customer ? 'Staff sign in →' : 'Customer sign in or register →'}
        </a>
      </section>
    </main>
  )
}
const limits = {
  name: 120,
  full_name: 120,
  sku: 64,
  phone: 32,
  city: 120,
  state: 120,
  pin_code: 6,
  email: 254,
  password: 128,
}
export function Form({ fields, save, initial = {}, label = 'Save' }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const values = Object.fromEntries(new FormData(e.target))
        save(
          Object.fromEntries(
            Object.entries(values)
              .map(([k, v]) => [k, v === '' && initial[k] != null ? null : v])
              .filter(([, v]) => v !== ''),
          ),
        )
      }}
    >
      {fields.sku && <ImageChoice initial={initial.image_key} />}
      {Object.entries(fields).map(([name, type]) => (
        <label key={name}>
          {{
            address: 'Building, street and locality',
            pin_code: 'PIN code',
            tax_rate: 'GST rate (%)',
          }[name] || name.replaceAll('_', ' ')}
          {Array.isArray(type) ? (
            <select name={name} defaultValue={initial[name]} required>
              <option value="">Select</option>
              {type.map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          ) : (
            <input
              defaultValue={initial[name] ?? ''}
              placeholder={
                name === 'phone'
                  ? '10 digits, optional +91'
                  : name === 'address'
                    ? 'Flat or building, road, neighbourhood'
                    : name === 'specifications'
                      ? 'Example: Wireless | RGB | Mechanical switches'
                      : undefined
              }
              type={type.replace('?', '')}
              name={name}
              maxLength={limits[name] || 500}
              min={
                type === 'number'
                  ? name === 'quantity'
                    ? -2147483647
                    : 0
                  : undefined
              }
              max={
                type === 'number'
                  ? name === 'quantity'
                    ? 2147483647
                    : name === 'tax_rate'
                      ? 99999.9999
                      : 9999999999.99
                  : undefined
              }
              pattern={
                name === 'pin_code'
                  ? '[1-9][0-9]{5}'
                  : name === 'phone'
                    ? '(?:\\+91[ \\-]?)?[1-9][0-9]{9}'
                    : type.startsWith('text') || type === 'password'
                      ? '.*\\S.*'
                      : undefined
              }
              onChange={(e) => {
                const input = e.currentTarget
                let message = ''
                if (
                  name === 'quantity' &&
                  input.value !== '' &&
                  Number(input.value) === 0
                )
                  message = 'Enter a positive receipt or negative reduction.'
                if (
                  name === 'phone' &&
                  input.value &&
                  (!/^\+?[\d ().-]+$/.test(input.value) ||
                    !/[0-9]/.test(input.value))
                )
                  message =
                    'Use digits, spaces, parentheses, +, dots or hyphens.'
                if (
                  type.startsWith('text') &&
                  input.value &&
                  !input.value.trim()
                )
                  message = 'Enter a value other than spaces.'
                input.setCustomValidity(message)
              }}
              step={
                name === 'tax_rate'
                  ? '0.0001'
                  : name === 'quantity'
                    ? 1
                    : '0.01'
              }
              required={!type.includes('?')}
              minLength={
                name === 'address'
                  ? 8
                  : ['city', 'state'].includes(name)
                    ? 2
                    : type === 'password'
                      ? 10
                      : 1
              }
            />
          )}
        </label>
      ))}
      <button>{label}</button>
    </form>
  )
}
export function OrderForm({ data, save }) {
  const [lines, set] = useState([{ product_id: '', quantity: 1 }])
  const [key] = useState(() => crypto.randomUUID())
  const [quote, setQuote] = useState(null)
  const products = data.products.filter(
    (x) =>
      x.is_active &&
      data.categories.some((c) => c.id === x.category_id && c.is_active),
  )
  const available = new Map(
    data.inventory.map((s) => [String(s.product_id), s.available]),
  )
  const [customerId, chooseCustomer] = useState('')
  const customer = data.customers.find((c) => String(c.id) === customerId)
  const requested = new Map()
  for (const line of lines) {
    if (line.product_id)
      requested.set(
        line.product_id,
        (requested.get(line.product_id) || 0) + line.quantity,
      )
  }
  const shortage = [...requested].find(
    ([id, qty]) => qty > (available.get(id) ?? 0),
  )
  useEffect(() => {
    if (!lines.every((line) => line.product_id && line.quantity > 0)) return
    let active = true
    const timer = setTimeout(() => {
      api('orders/preview', 'POST', { items: lines })
        .then((result) => {
          if (active) setQuote({ lines, ...result })
        })
        .catch((error) => {
          if (active) setQuote({ lines, error: error.message })
        })
    }, 200)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [lines])
  function change(i, patch) {
    set(lines.map((x, j) => (i === j ? { ...x, ...patch } : x)))
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!shortage && complete(customer))
          save({ customer_id: e.target.customer.value, items: lines }, key)
      }}
    >
      <label>
        Customer
        <select
          name="customer"
          required
          onChange={(e) => chooseCustomer(e.target.value)}
        >
          <option value="">Select</option>
          {data.customers
            .filter((x) => x.is_active)
            .map((x) => (
              <option value={x.id} key={x.id}>
                {x.name}
              </option>
            ))}
        </select>
      </label>
      {customer && <Destination customer={customer} />}
      {lines.map((line, i) => (
        <div className="order-line" key={i}>
          <ProductPicker
            key={line.product_id}
            products={products}
            available={available}
            selected={products.find((x) => String(x.id) === line.product_id)}
            onChoose={(product_id) => change(i, { product_id })}
          />
          {line.product_id && (
            <small>
              GST{' '}
              {Number(
                products.find((p) => String(p.id) === String(line.product_id))
                  ?.tax_rate,
              )}
              % · added to unit price × units
            </small>
          )}
          <div className="line">
            <label>
              Product
              <select
                required
                value={line.product_id}
                onChange={(e) => change(i, { product_id: e.target.value })}
              >
                <option value="">Select</option>
                {products.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Units
              <input
                type="number"
                min="1"
                max="2147483647"
                required
                value={line.quantity || ''}
                onChange={(e) =>
                  change(i, { quantity: Number(e.target.value) })
                }
              />
            </label>
            {lines.length > 1 && (
              <button
                type="button"
                className="plain"
                onClick={() => set(lines.filter((_, j) => j !== i))}
              >
                Remove
              </button>
            )}
          </div>
        </div>
      ))}
      <button
        className="plain"
        type="button"
        disabled={lines.length >= 100}
        onClick={() => set([...lines, { product_id: '', quantity: 1 }])}
      >
        + Add product
      </button>
      {quote?.lines === lines && (
        <output aria-live="polite">
          {quote.error || (
            <>
              Subtotal ₹{quote.subtotal} · GST ₹{quote.tax_amount}
              <strong>Total ₹{quote.total_amount}</strong>
              {quote.requires_approval && 'Approval required'}
            </>
          )}
        </output>
      )}
      <p>Final prices, tax and stock are verified at submission.</p>
      {shortage && (
        <p role="alert">
          {data.products.find((p) => String(p.id) === shortage[0])?.name}:{' '}
          {shortage[1]} requested across all lines,{' '}
          {available.get(shortage[0]) ?? 0} available.
        </p>
      )}
      <button
        disabled={Boolean(
          !complete(customer) ||
          shortage ||
          (quote?.lines === lines && quote.error),
        )}
      >
        Submit order
      </button>
    </form>
  )
}
