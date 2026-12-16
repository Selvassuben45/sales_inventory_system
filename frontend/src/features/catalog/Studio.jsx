import { lazy, Suspense, useRef, useState, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
const Viewer = lazy(() => import('./Viewer'))
import './studio.css'

const price = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

const artwork = ['laptop', 'mini-pc', 'monitor', 'dock', 'keyboard', 'mouse']
const titles = [
  'Laptop',
  'Mini PC',
  'Display',
  'USB-C dock',
  'RGB keyboard',
  'Wireless mouse',
]

export function Artwork({
  product,
  live = false,
  preview = Boolean(product?.id && product.image_key),
}) {
  const dialog = useRef(null)
  const [open, setOpen] = useState(false)
  useLayoutEffect(() => {
    if (open) dialog.current?.showModal()
  }, [open])
  if (!preview) return <ImagePanel product={product} live={live} />
  return (
    <>
      <button
        type="button"
        className="plain viewImage"
        aria-label={'View ' + product.name + ' in 360°'}
        onClick={() => {
          setOpen(true)
        }}
      >
        <ImagePanel product={product} live={live} />
        <em>360°</em>
      </button>
      {open &&
        createPortal(
          <dialog
            className="viewer"
            ref={dialog}
            aria-label="360° product viewer"
            onClose={() => setOpen(false)}
          >
            <div className="viewerHead">
              <div>
                <small>PRODUCT VIEW · 360°</small>
                <h2>{product.name}</h2>
              </div>
              <button
                type="button"
                className="plain"
                aria-label="Close viewer"
                onClick={() => dialog.current.close()}
              >
                ✕
              </button>
            </div>
            {open && (
              <Suspense fallback={<p>Loading model…</p>}>
                <Viewer product={product} />
              </Suspense>
            )}
            <Specs product={product} />
          </dialog>,
          document.body,
        )}
    </>
  )
}

function ImagePanel({ product, live }) {
  const index = artwork.indexOf(product?.image_key)
  const position = (index % 2) * 100 + '% ' + Math.floor(index / 2) * 50 + '%'
  return (
    <div
      className={'studio ' + (live ? 'live ' : '') + (index === 4 ? 'rgb' : '')}
      aria-hidden="true"
    >
      {index < 0 ? (
        <div className="no-art">
          {product?.name?.trim().slice(0, 2).toUpperCase() || '◇'}
        </div>
      ) : (
        <div className="shot" style={{ backgroundPosition: position }} />
      )}
      {live &&
        Array.from({ length: 14 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 100) + '%',
              animationDelay: -(i * 0.63) + 's',
              animationDuration: 5 + (i % 4) + 's',
            }}
          />
        ))}
    </div>
  )
}

export function Specs({ product }) {
  if (!product?.specifications) return null
  return (
    <div className="specs">
      {product.specifications
        .split('|')
        .filter((s) => s.trim())
        .map((s, i) => (
          <span key={i}>{s.trim()}</span>
        ))}
    </div>
  )
}

export function ImageChoice({ initial }) {
  const [choice, choose] = useState(initial || '')
  return (
    <fieldset className="imageChoice">
      <legend>Product image</legend>
      <input type="hidden" name="image_key" value={choice} />
      <div className="choices">
        {artwork.map((key, i) => (
          <button
            key={key}
            className="tile"
            type="button"
            aria-pressed={choice === key}
            onClick={() => choose(key)}
          >
            <Artwork product={{ image_key: key }} />
            {titles[i]}
          </button>
        ))}
      </div>
      {choice && (
        <button type="button" className="plain" onClick={() => choose('')}>
          Remove image
        </button>
      )}
    </fieldset>
  )
}

export function ProductPicker({ products, available, selected, onChoose }) {
  const [search, setSearch] = useState('')
  const [expanded, expand] = useState(!selected)
  const matches = products.filter((p) =>
    [p.name, p.sku, p.specifications]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  )
  return (
    <div className="picker">
      {selected && (
        <div className="showcase">
          <Artwork product={selected} live />
          <div>
            <small>{selected.sku}</small>
            <h3>{selected.name}</h3>
            <Specs product={selected} />
            <strong>{price.format(selected.unit_price)}</strong>
            <p>
              + {Number(selected.tax_rate)}% tax ·{' '}
              {available.get(String(selected.id)) ?? 0} available
            </p>
            <button
              type="button"
              className="plain"
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
            >
              {expanded ? 'Hide choices' : 'Change product'}
            </button>
          </div>
        </div>
      )}
      {(!selected || expanded) && (
        <>
          <input
            type="search"
            aria-label="Find by name, SKU or specs"
            placeholder="Search name, SKU or specs…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                const options =
                  e.currentTarget.nextElementSibling.querySelectorAll(
                    '.choice > button:not(:disabled)',
                  )
                if (options.length === 1) options[0].click()
                else options[0]?.focus()
              }
            }}
          />
          <div className="choices">
            {matches.map((p) => {
              const left = available.get(String(p.id)) ?? 0
              return (
                <div className="tile choice" key={p.id}>
                  <Artwork product={p} />
                  <button
                    type="button"
                    className="plain"
                    disabled={left === 0}
                    aria-pressed={selected?.id === p.id}
                    onClick={() => {
                      onChoose(String(p.id))
                      expand(false)
                      setSearch('')
                    }}
                  >
                    <b>{p.name}</b>
                    <small>
                      {price.format(p.unit_price)} ·{' '}
                      {left ? left + ' left' : 'Sold out'}
                    </small>
                  </button>
                </div>
              )
            })}
          </div>
          {!matches.length && <p>No matching products.</p>}
        </>
      )}
    </div>
  )
}
