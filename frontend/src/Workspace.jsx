import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { api, list } from './api'
import { Form, OrderForm } from './Forms'
import Dashboard from './features/dashboard/Dashboard'
import RecordDetails from './features/catalog/RecordDetails'
import Outbox from './Outbox'
import Appearance from './Appearance'
import Brand from './Brand'
import Delivery from './Delivery'
import { Artwork, Specs } from './features/catalog/Studio'
const title = (s) => s.replaceAll('_', ' ')
const money = (x) =>
  '₹' +
  String(x)
    .replace(/(\d)(?=(\d{2})+\d{3}(?:\.|$))/g, '$1,')
    .replace(/(\d)(\d{3})(\.|$)/, '$1,$2$3')
function Table({ rows, fields, actions }) {
  if (!rows?.length) return <p className="empty">No records yet</p>
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {fields.map((f) => (
              <th key={f}>
                {f === 'tax_rate'
                  ? 'GST %'
                  : f === 'tax_amount'
                    ? 'GST'
                    : title(f)}
              </th>
            ))}
            {actions && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              {fields.map((f) => (
                <td
                  key={f}
                  className={
                    f === 'last_deactivation' ? 'accountNote' : undefined
                  }
                >
                  {f === 'name' && r.sku ? (
                    <div className="product-name">
                      <Artwork product={r} />
                      <div>
                        <b>{r.name}</b>
                        <Specs product={r} />
                      </div>
                    </div>
                  ) : f === 'status' ? (
                    <span className={r[f]}>{title(r[f])}</span>
                  ) : f === 'order_number' ? (
                    r[f].slice(0, 11)
                  ) : typeof r[f] === 'boolean' ? (
                    r[f] ? (
                      'Yes'
                    ) : (
                      'No'
                    )
                  ) : Array.isArray(r[f]) ? (
                    r[f].join(', ')
                  ) : (
                    String(r[f] ?? '—')
                  )}
                </td>
              ))}
              {actions && <td>{actions(r)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export default function Workspace({ user, logout }) {
  const menu = useRef(null)
  const admin = user.roles.includes('ADMIN'),
    manager = admin || user.roles.includes('MANAGER'),
    sales = user.roles.includes('SALES')
  const page = useLocation().pathname.slice(1) || 'overview'
  const pages = [
    'overview',
    'orders',
    ...(manager ? ['approvals'] : []),
    'inventory',
    'movements',
    'products',
    'categories',
    'customers',
    'notifications',
    ...(admin ? ['users', 'settings', 'outbox'] : []),
  ]
  const [data, set] = useState(null),
    [modal, show] = useState(null),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [accountFilter, filterAccounts] = useState(''),
    [query, search] = useState('')
  const submitting = useRef(false)
  const [replay, setReplay] = useState(0)
  const viewingMail = admin && page === 'outbox'
  const load = useCallback(async () => {
    const paths = [
      'dashboard/summary',
      'inventory',
      'inventory/movements',
      'orders',
      'notifications',
      ...(manager ? ['approvals/pending', 'approvals/history'] : []),
      ...(admin ? ['settings', 'users', 'outbox'] : []),
      ...(viewingMail ? ['outbox/history'] : []),
    ]
    const pairs = await Promise.all(
      [...paths, 'products', 'categories', 'customers'].map(async (p) => [
        p === 'outbox/history' ? 'mail' : p.split('/').pop(),
        await (paths.includes(p) ? api : list)(p),
      ]),
    )
    return Object.fromEntries(pairs)
  }, [manager, admin, viewingMail])
  useEffect(() => {
    let active = true
    load()
      .then((result) => {
        if (active) set(result)
      })
      .catch((e) => fail(e.message))
    return () => {
      active = false
    }
  }, [load])
  async function run(fn) {
    if (submitting.current) return
    submitting.current = true
    wait(true)
    fail('')
    try {
      if (fn) await fn()
      show(null)
      set(await load())
    } catch (e) {
      fail(e.message)
    } finally {
      submitting.current = false
      wait(false)
    }
  }
  function mutate(path, body, method = 'POST', key) {
    return run(() => api(path, method, body, key))
  }
  if (!data && !error) return <main className="boot" aria-busy="true" />
  if (!data)
    return (
      <main>
        {error}
        {error && (
          <button disabled={busy} onClick={() => run()}>
            Retry
          </button>
        )}
      </main>
    )
  const {
    products,
    categories,
    customers,
    summary,
    inventory,
    orders,
    pending,
    history,
  } = data
  const lookup = (arr, id) => arr.find((x) => x.id === id)?.name || id
  const enrich = (x) => ({
    ...x,
    customer: lookup(customers, x.customer_id),
    product: lookup(products, x.product_id),
    category: lookup(categories, x.category_id),
  })
  const fields = {
    products: {
      name: 'text',
      sku: 'text',
      specifications: 'text?',
      category_id: categories
        .filter((x) => x.is_active)
        .map((x) => [x.id, x.name]),
      unit_price: 'number',
      tax_rate: 'number',
    },
    categories: { name: 'text', description: 'text?' },
    customers: {
      name: 'text',
      email: 'email?',
      phone: 'tel',
      address: 'text',
      city: 'text',
      state: 'text',
      pin_code: 'text',
    },
    users: { full_name: 'text', email: 'email', password: 'password' },
  }
  const columns = {
    products: [
      'name',
      'sku',
      'category',
      'unit_price',
      'tax_rate',
      'is_active',
    ],
    categories: ['name', 'description', 'is_active'],
    customers: [
      'name',
      'email',
      'phone',
      'address',
      'city',
      'state',
      'pin_code',
      'is_active',
    ],
    users: ['full_name', 'email', 'roles', 'is_active', 'last_deactivation'],
    inventory: [
      'product',
      'quantity_on_hand',
      'quantity_reserved',
      'available',
    ],
    movements: [
      'product',
      'movement_type',
      'quantity_delta_on_hand',
      'quantity_delta_reserved',
      'notes',
      'created_at',
    ],
    notifications: ['message', 'is_read', 'created_at'],
  }
  const edit = (x) =>
    show({
      heading: (x ? 'Edit ' : 'Add ') + page.slice(0, -1),
      body: (
        <Form
          fields={fields[page]}
          initial={x}
          save={(v) =>
            mutate(page + (x ? '/' + x.id : ''), v, x ? 'PATCH' : 'POST')
          }
        />
      ),
    })
  const reason = (path) =>
    show({
      heading: 'Record reason',
      body: <Form fields={{ reason: 'text' }} save={(v) => mutate(path, v)} />,
    })
  const adjust = (x) =>
    show({
      heading: 'Adjust ' + lookup(products, x.product_id),
      body: (
        <Form
          fields={{ quantity: 'number', reason: 'text' }}
          save={(v) =>
            mutate('inventory/adjustments', {
              ...v,
              quantity: Number(v.quantity),
              product_id: x.product_id,
            })
          }
        />
      ),
    })
  const details = async (x) => {
    try {
      const o = await api('orders/' + x.id)
      const a = pending?.find((a) => a.order_id === o.id)
      show({
        heading: o.order_number.slice(0, 11),
        body: (
          <>
            <h3>
              {lookup(customers, o.customer_id)} · {title(o.status)}
            </h3>
            <Table
              rows={o.items.map(enrich)}
              fields={[
                'product',
                'quantity',
                'unit_price',
                'tax_rate',
                'tax_amount',
                'line_total',
              ]}
            />
            <p>
              Subtotal {money(o.subtotal)} · GST {money(o.tax_amount)}
            </p>
            <h2>Total {money(o.total_amount)}</h2>
            <Delivery
              order={o}
              customer={customers.find((c) => c.id === o.customer_id)}
              manager={manager}
              mutate={mutate}
            />
            <h3>Order history · IST</h3>
            <Table
              rows={o.history.map((h) => ({
                ...h,
                created_at: new Date(h.created_at + 'Z').toLocaleString(
                  'en-IN',
                  { timeZone: 'Asia/Kolkata' },
                ),
                new_status:
                  h.new_status === 'CONFIRMED' &&
                  h.old_status === 'PENDING_APPROVAL'
                    ? 'Approved · Confirmed'
                    : title(h.new_status),
              }))}
              fields={['new_status', 'comments', 'created_at']}
            />
            {a && user.id !== o.created_by && (
              <>
                <button
                  onClick={() => mutate('approvals/' + a.id + '/approve')}
                >
                  Approve
                </button>
                <button
                  className="plain"
                  onClick={() => reason('approvals/' + a.id + '/reject')}
                >
                  Reject
                </button>
              </>
            )}
            {o.status === 'PENDING_APPROVAL' &&
              (admin || o.created_by === user.id) && (
                <button
                  className="plain"
                  onClick={() => reason('orders/' + o.id + '/cancel')}
                >
                  Cancel order
                </button>
              )}
          </>
        ),
      })
    } catch (e) {
      fail(e.message)
    }
  }
  const orderTable = (rows) => (
    <Table
      rows={rows.map((o) => ({
        ...enrich(o),
        delivery:
          o.shipment?.stage || (o.status === 'CONFIRMED' ? 'Ready' : '—'),
        eta: o.shipment?.delivered_at
          ? 'Delivered'
          : o.shipment
            ? new Date(o.shipment.expected_at).toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
              }) + ' IST'
            : '—',
      }))}
      fields={[
        'order_number',
        'customer',
        'total_amount',
        'status',
        'delivery',
        'eta',
      ]}
      actions={(x) => (
        <button className="plain" onClick={() => details(x)}>
          {x.status === 'CONFIRMED' ? 'Track order' : 'Review'}
        </button>
      )}
    />
  )
  const manage = admin || (sales && page === 'customers')
  function actions(x) {
    if (page === 'users' && x.id === user.id) return 'Your account'
    if (page === 'inventory' && admin)
      return (
        <button className="plain" onClick={() => adjust(x)}>
          Adjust
        </button>
      )
    if (page === 'notifications' && !x.is_read)
      return (
        <button
          onClick={() => mutate('notifications/' + x.id + '/read', {}, 'PATCH')}
        >
          Mark read
        </button>
      )
    if (fields[page] && manage)
      return (
        <>
          {page === 'users' ? (
            x.roles.includes('CUSTOMER') ? null : (
              <button
                className="plain"
                onClick={() =>
                  show({
                    heading: 'Assign roles',
                    body: (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault()
                          if (!new FormData(e.target).getAll('roles').length) {
                            fail('Choose at least one role.')
                            return
                          }
                          mutate(
                            'users/' + x.id + '/roles',
                            { roles: new FormData(e.target).getAll('roles') },
                            'PUT',
                          )
                        }}
                      >
                        {['SALES', 'MANAGER', 'ADMIN'].map((r) => (
                          <label key={r}>
                            <input
                              name="roles"
                              type="checkbox"
                              value={r}
                              defaultChecked={x.roles.includes(r)}
                            />
                            {r}
                          </label>
                        ))}
                        <button>Save roles</button>
                      </form>
                    ),
                  })
                }
              >
                Roles
              </button>
            )
          ) : (
            <button className="plain" onClick={() => edit(x)}>
              Edit
            </button>
          )}
          <button
            className="plain"
            onClick={() => {
              if (page === 'users' && x.is_active) {
                show({
                  heading: 'Deactivate account?',
                  body: (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        const value = new FormData(e.currentTarget)
                          .get('reason')
                          .trim()
                        if (!value) return fail('Enter a deactivation reason.')
                        mutate(
                          'users/' + x.id,
                          { is_active: false, reason: value },
                          'PATCH',
                        )
                      }}
                    >
                      <b>
                        {x.full_name} ({x.email})
                      </b>
                      <p>
                        All sessions will end and sign-in will be blocked.
                        Orders and assigned roles will be preserved.
                      </p>
                      <label>
                        Reason for deactivation
                        <textarea
                          name="reason"
                          required
                          maxLength={500}
                          rows={4}
                        />
                      </label>
                      <button>Confirm deactivation</button>
                    </form>
                  ),
                })
                return
              }
              const effect = {
                customers: 'New orders cannot be placed for this customer.',
                products: 'This product becomes unavailable for new orders.',
                categories:
                  'Every product in this category becomes unavailable for new orders.',
              }[page]
              if (
                x.is_active &&
                !window.confirm(
                  `Deactivate ${x.full_name || x.name}?\n\n${effect} Existing orders are preserved. You can reactivate later.`,
                )
              )
                return
              mutate(page + '/' + x.id, { is_active: !x.is_active }, 'PATCH')
            }}
          >
            {x.is_active
              ? 'Deactivate'
              : page === 'users'
                ? 'Reactivate'
                : 'Activate'}
          </button>
        </>
      )
  }
  const filtered = (rows) =>
    rows
      .filter(
        (x) =>
          page !== 'users' ||
          !accountFilter ||
          String(x.is_active) === accountFilter,
      )
      .map(enrich)
      .map((x) =>
        page !== 'users'
          ? x
          : {
              ...x,
              last_deactivation: x.deactivated_at
                ? new Date(x.deactivated_at + 'Z').toLocaleString() +
                  ' by ' +
                  x.deactivated_by +
                  ' / ' +
                  x.deactivation_reason
                : null,
            },
      )
      .filter((x) =>
        JSON.stringify(x).toLowerCase().includes(query.trim().toLowerCase()),
      )
  return (
    <div className="shell">
      <div className="mast">
        <button
          className="plain menuTrigger"
          aria-label="Open navigation"
          aria-haspopup="dialog"
          onClick={() => menu.current.showModal()}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M2 6h20M2 12h15M2 18h20" />
          </svg>
        </button>
        <Brand />
        <b className="accountName">{user.full_name}</b>
        <button className="plain" onClick={logout}>
          Sign out
        </button>
      </div>
      <dialog
        className="drawer"
        ref={menu}
        aria-label="Navigation"
        onClick={(e) => {
          if (
            e.target === menu.current &&
            e.clientX > e.target.getBoundingClientRect().right
          )
            menu.current.close()
        }}
      >
        <div>
          <Brand />
          <button
            className="plain"
            aria-label="Close navigation"
            onClick={() => menu.current.close()}
          >
            ✕
          </button>
        </div>
        <small>{user.roles.join(' · ')}</small>
        <nav>
          {pages.map((p) => (
            <NavLink
              key={p}
              to={'/' + (p === 'overview' ? '' : p)}
              onClick={() => {
                search('')
                menu.current.close()
              }}
            >
              {p}
              {p === 'notifications'
                ? ' · ' + data.notifications.filter((n) => !n.is_read).length
                : ''}
            </NavLink>
          ))}
        </nav>
        <Appearance />
      </dialog>
      <main>
        <header>
          <div>
            <small>SALES & INVENTORY</small>
            <h1>{pages.includes(page) ? page : 'Access denied'}</h1>
          </div>
          <div>
            <button
              className="plain"
              disabled={busy}
              aria-busy={busy}
              onClick={async () => {
                await run()
                setReplay((n) => n + 1)
              }}
            >
              Refresh
            </button>
            {fields[page] && manage && (
              <button onClick={() => edit()}>
                Add {page.slice(0, -1).replace('categorie', 'category')}
              </button>
            )}
            {sales && ['orders', 'overview'].includes(page) && (
              <button
                onClick={() =>
                  show({
                    heading: 'New order',
                    body: (
                      <OrderForm
                        data={data}
                        save={(v, key) => mutate('orders', v, 'POST', key)}
                      />
                    ),
                  })
                }
              >
                New order
              </button>
            )}
          </div>
        </header>
        {error && !modal && <p role="alert">{error}</p>}
        {page === 'overview' && (
          <>
            <Dashboard
              replay={replay}
              data={data}
              user={user}
              review={details}
              orderTable={orderTable}
            />
            <section>
              <h2>Low stock · 5 units or fewer</h2>
              <Table
                fields={['product', 'available']}
                rows={summary.low_stock.map(enrich)}
              />
            </section>
          </>
        )}
        {page === 'approvals' && manager && (
          <>
            <section>
              <h2>Needs review</h2>
              {orderTable(
                orders.filter((x) => pending.some((a) => a.order_id === x.id)),
              )}
            </section>
            <section>
              <h2>Decision history</h2>
              <Table
                rows={history}
                fields={[
                  'order_id',
                  'decision',
                  'decided_at',
                  'rejection_reason',
                ]}
              />
            </section>
          </>
        )}
        {page === 'settings' && admin && (
          <section>
            <h2>Order approval · INR</h2>
            <Form
              fields={{ approval_threshold: 'number' }}
              initial={data.settings}
              save={(v) => mutate('settings', v, 'PATCH')}
            />
          </section>
        )}
        {viewingMail && data.mail && (
          <Outbox
            rows={data.mail}
            show={show}
            retry={(id) => mutate('outbox/' + id + '/retry', {})}
          />
        )}
        {pages.includes(page) && (columns[page] || page === 'orders') && (
          <section>
            {page === 'users' && (
              <label>
                Account status
                <select
                  value={accountFilter}
                  onChange={(e) => filterAccounts(e.target.value)}
                >
                  <option value="">All accounts</option>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </label>
            )}
            <form
              className="recordSearch"
              role="search"
              onSubmit={(event) => {
                event.preventDefault()
                search(query.trim())
                event.currentTarget.parentElement
                  .querySelector('tbody button:not(:disabled)')
                  ?.focus()
              }}
            >
              <input
                type="search"
                placeholder="Search records"
                aria-label="Search records"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <button>Search</button>
            </form>
            {query.trim() && (
              <p role="status">
                {filtered(page === 'inventory' ? inventory : data[page]).length}{' '}
                matching records
              </p>
            )}
            {page === 'orders' ? (
              <>
                <p>
                  Open an order for GST, approval history and delivery details.
                  Confirmed orders are ready for dispatch.
                </p>
                {orderTable(filtered(orders))}
              </>
            ) : (
              <Table
                rows={filtered(page === 'inventory' ? inventory : data[page])}
                fields={columns[page]}
                actions={(x) => (
                  <>
                    {['products', 'customers'].includes(page) && (
                      <button
                        className="plain"
                        onClick={async () => {
                          let lines
                          try {
                            if (page === 'products')
                              lines = await api('products/' + x.id + '/orders')
                          } catch (error) {
                            fail(error.message)
                            return
                          }
                          show({
                            heading: x.name,
                            body: (
                              <>
                                <RecordDetails
                                  record={x}
                                  product={page === 'products'}
                                  stock={inventory.find(
                                    (s) => s.product_id === x.id,
                                  )}
                                />
                                {lines && (
                                  <>
                                    <h3>
                                      Order history · {lines.length} lines
                                    </h3>
                                    <Table
                                      rows={lines.map(enrich)}
                                      fields={[
                                        'order_number',
                                        'created_at',
                                        'customer',
                                        'quantity',
                                        'tax_rate',
                                        'line_total',
                                        'status',
                                      ]}
                                      actions={(line) => (
                                        <button
                                          className="plain"
                                          onClick={() =>
                                            details({ id: line.order_id })
                                          }
                                        >
                                          Track order
                                        </button>
                                      )}
                                    />
                                  </>
                                )}
                              </>
                            ),
                          })
                        }}
                      >
                        Details
                      </button>
                    )}
                    {actions(x)}
                  </>
                )}
              />
            )}
          </section>
        )}
        {modal && (
          <div className="overlay">
            <section role="dialog" aria-modal="true" aria-label={modal.heading}>
              <button
                className="plain close"
                type="button"
                aria-label="Close"
                title="Close"
                onClick={() => {
                  show(null)
                  fail('')
                }}
              >
                ✕
              </button>
              <h2>{modal.heading}</h2>
              {error && <p role="alert">{error}</p>}
              <fieldset disabled={busy}>{modal.body}</fieldset>
            </section>
          </div>
        )}
      </main>
    </div>
  )
}
