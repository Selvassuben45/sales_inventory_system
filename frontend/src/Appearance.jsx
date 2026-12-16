import { useLayoutEffect, useState } from 'react'
import './appearance.css'

const colors = {
  Teal: '#087465',
  Indigo: '#5850d5',
  Ocean: '#0879bd',
  Coral: '#f16952',
  Gold: '#f4b332',
  Cherry: '#ca2349',
  Peach: '#ffa586',
  Tangerine: '#e56813',
  Lemon: '#ffdf31',
  Lime: '#95d82f',
  Mint: '#43e5ad',
  Forest: '#137645',
  Cyan: '#15cde9',
  Sky: '#6ba9ff',
  Navy: '#143875',
  Violet: '#883bea',
  Lavender: '#b499ff',
  Orchid: '#cc37b9',
  Rose: '#ff689e',
  Cocoa: '#87513b',
  Black: '#000000',
  Slate: '#435365',
  Steel: '#8292a8',
  Silver: '#cdd5df',
  White: '#ffffff',
}

function saved(key, fallback) {
  try {
    return localStorage.getItem('stockroom.' + key) || fallback
  } catch {
    return fallback
  }
}

export default function Appearance() {
  const [mode, setMode] = useState(() =>
    saved(
      'theme',
      window.matchMedia?.('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light',
    ),
  )
  const [accent, setAccent] = useState(() => {
    const color = saved('accent', colors.Teal)
    return /^#[a-f0-9]{6}$/i.test(color) ? color : colors.Teal
  })
  const dark = mode === 'dark'
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = mode
    const [r, g, b] = accent
      .slice(1)
      .match(/../g)
      .map((hex) => {
        const v = parseInt(hex, 16) / 255
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      })
    root.style.setProperty('--accent', accent)
    root.style.setProperty(
      '--on-accent',
      0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff',
    )
    try {
      localStorage.setItem('stockroom.theme', mode)
      localStorage.setItem('stockroom.accent', accent)
    } catch {
      /* Keep the in-memory selection if browser storage is unavailable. */
    }
  }, [mode, accent])
  return (
    <div className="appearance">
      <button
        type="button"
        className="mode"
        aria-label="Dark mode"
        aria-pressed={dark}
        onClick={() => setMode(dark ? 'light' : 'dark')}
      >
        {dark ? '☾ Dark' : '☀ Light'}
      </button>
      <details>
        <summary aria-label="Accent color" title="Accent color">
          <i />
        </summary>
        <div className="palette">
          <b>Accent color</b>
          <div>
            {Object.entries(colors).map(([name, color]) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                title={name}
                aria-pressed={accent === color}
                style={{ background: color }}
                onClick={() => setAccent(color)}
              />
            ))}
          </div>
          <label>
            Custom{' '}
            <input
              aria-label="Custom color"
              type="color"
              value={accent}
              onChange={(e) => setAccent(e.target.value)}
            />
            <input
              key={accent}
              aria-label="Hex color"
              defaultValue={accent.toUpperCase()}
              maxLength={7}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  e.currentTarget.blur()
                }
              }}
              onBlur={(e) => {
                const hex = e.target.value.trim().replace(/^#/, '')
                if (/^[a-f0-9]{6}$/i.test(hex))
                  setAccent('#' + hex.toLowerCase())
                else e.target.value = accent.toUpperCase()
              }}
            />
          </label>
        </div>
      </details>
    </div>
  )
}
