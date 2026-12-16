import { useState, useEffect, useRef } from 'react'
import { mapsKey, drawRoute } from './maps'
import './route.css'

export default function RoutePanel(props) {
  const [open, toggle] = useState(false)
  return (
    <div className="routePanel">
      <button type="button" aria-expanded={open} onClick={() => toggle(!open)}>
        {open
          ? 'Hide route'
          : mapsKey
            ? 'Show Google Maps route'
            : 'Preview lorry route'}
      </button>
      {open && <Journey {...props} />}
    </div>
  )
}

function Journey({ destination, city, approximate }) {
  const host = useRef(null)
  const [route, setRoute] = useState(null)
  const [failed, fail] = useState(false)
  const [manual, enter] = useState('')
  const [progress, update] = useState(0)
  const [running, play] = useState(false)
  const playing = running && progress < 1
  const km = route?.km || Number(manual)
  const duration = Math.min(30000, 5000 + km * 40)
  const pending = mapsKey && !failed && !route
  useEffect(() => {
    if (!mapsKey) return
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      ctrl.abort()
      fail(true)
    }, 30000)
    drawRoute(host.current, destination, ctrl.signal)
      .then((result) => {
        if (ctrl.signal.aborted) return
        setRoute(result)
        play(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true)
      })
      .finally(() => clearTimeout(timer))
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [destination])
  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      const delta = (now - last) / duration
      last = now
      update((p) => Math.min(1, p + delta))
    }, 40)
    return () => clearInterval(id)
  }, [playing, duration])
  useEffect(() => {
    route?.move(progress)

  }, [route, progress])
  return (
    <div className="journey">
      <div className="routeEnds">
        <b>A · Chennai</b>
        <span>→</span>
        <b>B · {city}</b>
      </div>
      {approximate && (
        <small>
          Approximate destination only. Complete the delivery address before
          dispatch.
        </small>
      )}
      <div
        ref={host}
        className="routeMap"
        hidden={!mapsKey || failed}
        aria-label="Google Maps driving route"
      />
      {pending && <p role="status">Finding the driving route…</p>}
      {!route && !pending && (
        <>
          <p>
            {failed
              ? 'Google Maps could not calculate this route. Check the address and Maps setup.'
              : 'Google Maps needs a Maps API key.'}{' '}
            This diagram uses your distance estimate.
          </p>
          <label>
            Road distance (km)
            <input
              type="text"
              inputMode="decimal"
              placeholder="Enter kilometres"
              value={manual}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault()
              }}
              onChange={(e) => {
                if (/^\d{0,5}(\.\d{0,2})?$/.test(e.target.value)) {
                  enter(e.target.value)
                  play(false)
                  update(0)
                }
              }}
            />
          </label>
        </>
      )}
      {!pending && (
        <>
          <div className="road">
            <div className="freight" style={{ left: progress * 100 + '%' }} />
          </div>
          <div className="routeEnds">
            <b>
              {km
                ? (progress * km).toFixed(1) + ' / ' + km.toFixed(1) + ' km'
                : 'Lorry'}
            </b>
            {route?.minutes > 0 && (
              <span>
                Driving time · {Math.floor(route.minutes / 60)}h{' '}
                {route.minutes % 60}m
              </span>
            )}
          </div>
          <input
            type="range"
            min="0"
            max="1000"
            aria-label="Lorry preview position"
            disabled={!km}
            value={Math.round(progress * 1000)}
            onChange={(e) => {
              play(false)
              update(Number(e.target.value) / 1000)
            }}
          />
          <button
            type="button"
            disabled={!km}
            onClick={() => {
              if (progress === 1) update(0)
              play(!playing)
            }}
          >
            {playing ? 'Pause' : progress === 1 ? 'Replay' : 'Play preview'}
          </button>
          <p>
            Accelerated simulation only. No live GPS or truck restrictions. The
            courier sets the delivery ETA.
          </p>
        </>
      )}
    </div>
  )
}

