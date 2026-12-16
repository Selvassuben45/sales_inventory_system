import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const graphite = 0x252c3a,
  black = 0x080d17,
  silver = 0xb3c0cc
const paint = (color) =>
  new T.MeshStandardMaterial({ color, metalness: 0.32, roughness: 0.38 })
const light = (color) => new T.MeshBasicMaterial({ color })
function mesh(parent, geo, material, x, y, z) {
  const m = new T.Mesh(geo, material.isMaterial ? material : paint(material))
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
function box(parent, w, h, d, x, y, z, material, r = 0.05) {
  return mesh(parent, new RoundedBoxGeometry(w, h, d, 2, r), material, x, y, z)
}
function port(parent, x, y, z, width = 0.32) {
  box(parent, width, 0.14, 0.027, x, y, z, black, 0.012)
  box(parent, width * 0.73, 0.023, 0.03, x, y, z + 0.005, 0x6e869c)
}
function feet(parent, x, z, y) {
  for (const a of [-x, x])
    for (const b of [-z, z]) box(parent, 0.27, 0.055, 0.17, a, y, b, black)
}
function keys(parent, wide, y, z, compact) {
  const step = wide / 14
  const rows = [
    '1234567890-=←',
    'QWERTYUIOP[]',
    'ASDFGHJKL;↵',
    '⇧ZXCVBNM,./⇧',
    '⌃⌥⌘ ⌘←↓→',
  ]
  const atlas = document.createElement('canvas')
  atlas.width = 1024
  atlas.height = 512
  const ctx = atlas.getContext('2d')
  ctx.fillStyle = '#1e2430'
  ctx.fillRect(0, 0, 1024, 512)
  ctx.font = 'bold 27px sans-serif'
  ctx.textAlign = 'center'
  const texture = new T.CanvasTexture(atlas)
  texture.colorSpace = T.SRGBColorSpace
  const labels = new T.MeshBasicMaterial({ map: texture })
  const caps = paint(graphite)
  rows.forEach((letters, i) => {
    const widths = [...letters].map((c) =>
      c === ' ' ? 5 : c === '⇧' || c === '↵' ? 1.4 : 1,
    )
    let start = -widths.reduce((s, v) => s + v, 0) / 2
    ;[...letters].forEach((letter, j) => {
      const size = widths[j],
        x = (start + size / 2) * step
      start += size
      const depth = z + (i - 2) * step
      const hue = ((j / letters.length) * 0.82 + i * 0.045) % 1
      const color = new T.Color().setHSL(hue, 1, 0.59)
      if (!compact)
        box(
          parent,
          step * (size - 0.05),
          0.046,
          step * 0.96,
          x,
          y,
          depth,
          light(color),
          0.018,
        )
      const height = compact ? 0.035 : 0.13
      box(
        parent,
        step * (size - 0.105),
        height,
        step * 0.87,
        x,
        y + height / 2 + 0.017,
        depth,
        caps,
        0.025,
      )
      ctx.fillStyle = compact ? '#eee' : '#' + color.getHexString()
      ctx.fillText(letter, j * 72 + 36, i * 80 + 51)
      const face = new T.PlaneGeometry(step * 0.74, step * 0.74)
      const uv = face.attributes.uv
      for (let k = 0; k < 4; k++)
        uv.setXY(
          k,
          (j * 72 + uv.getX(k) * 72) / 1024,
          1 - (i * 80 + (1 - uv.getY(k)) * 80) / 512,
        )
      mesh(parent, face, labels, x, y + height + 0.019, depth).rotation.x =
        -Math.PI / 2
    })
  })
}
function display(parent, width, height, isLaptop) {
  const lid = new T.Group()
  parent.add(lid)
  lid.position.set(0, isLaptop ? -1.15 : 0.38, isLaptop ? -1.18 : 0)
  lid.rotation.x = isLaptop ? -0.22 : -0.04
  const cy = isLaptop ? height / 2 : 0
  box(lid, width, height, 0.14, 0, cy, 0, isLaptop ? graphite : black, 0.07)
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 576
  const ctx = canvas.getContext('2d')
  const g = ctx.createLinearGradient(0, 0, 0, 576)
  const colors = isLaptop
    ? ['#0d1136', '#4444ed', '#b978ff', '#18255d']
    : ['#15143d', '#e25c54', '#ffc073', '#3a2156']
  colors.forEach((c, i) => g.addColorStop(i / 3, c))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 1024, 576)
  if (!isLaptop) {
    ctx.fillStyle = '#fff4c0'
    ctx.beginPath()
    ctx.arc(675, 320, 74, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 7; i++) {
    ctx.beginPath()
    ctx.moveTo(0, 576)
    for (let x = 0; x <= 1024; x++) {
      const ridge =
        325 +
        i * 37 +
        54 * Math.sin(x / 152 + i) +
        23 * Math.sin(x / 66 + i * 2)
      ctx.lineTo(
        x,
        ridge + (isLaptop ? 0 : 7 * Math.sin(x / 14) + 3 * Math.sin(x / 5)),
      )
    }
    ctx.lineTo(1024, 576)
    ctx.fillStyle = 'rgba(9,16,51,.42)'
    ctx.fill()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  mesh(
    lid,
    new T.PlaneGeometry(width - 0.14, height - 0.16),
    new T.MeshBasicMaterial({ map: texture }),
    0,
    cy + 0.016,
    0.072,
  )
  box(lid, 0.45, 0.035, 0.02, 0, cy, -0.074, silver)
  if (isLaptop) {
    box(parent, 4.55, 0.15, 2.77, 0, -1.22, 0.18, 0x606d86, 0.08)
    keys(parent, 4.14, -1.145, -0.3, true)
    box(parent, 1.43, 0.014, 0.84, 0, -1.137, 1.01, 0x47526a)
    feet(parent, 1.92, 1, -1.31)
  } else {
    box(parent, 2.3, 0.12, 1.3, 0, -1.68, -0.23, silver)
    box(parent, 0.32, 2.2, 0.24, 0, -0.56, -0.33, silver)
    box(parent, 2.2, 1.15, 0.34, 0, 0.28, -0.21, graphite, 0.15)
    for (let i = 0; i < 19; i++)
      box(parent, 0.04, 0.25, 0.02, (i - 9) * 0.092, 0.52, -0.385, black)
    for (let x = 0; x < 3; x++)
      box(parent, 0.24, 0.11, 0.02, 0.14 + 0.32 * x, 0.04, -0.39, black)
  }
}
function mouse(parent) {
  const body = new T.Group()
  parent.add(body)
  body.position.x = -0.58
  // Apply a common crown profile to both button panels and the chassis.
  function mould(w, h, d, cx, cy, cz, color, radius) {
    // Keep subdivisions across the flat faces so the arch is smooth throughout.
    const geometry = new T.BoxGeometry(w, h, d, 42, 18, 64)
    const points = geometry.attributes.position
    const extent = new T.Vector3(w / 2 - radius, h / 2 - radius, d / 2 - radius)
    const min = extent.clone().negate()
    const point = new T.Vector3(),
      core = new T.Vector3()
    for (let i = 0; i < points.count; i++) {
      point.fromBufferAttribute(points, i)
      core.copy(point).clamp(min, extent)
      point.sub(core).setLength(radius).add(core)
      const x = point.x + cx,
        z = point.z + cz,
        y = point.y + cy
      const top = 1.48 - 0.195 * (z - 0.24) ** 2 - 0.23 * x * x
      const taper = 1 - 0.028 * z * z + 0.032 * z
      points.setXYZ(i, x * taper, -0.52 + (y + 0.52) * top, z)
    }
    geometry.computeVertexNormals()
    mesh(body, geometry, color, 0, 0, 0)
  }
  mould(2.28, 1, 3.87, 0, -0.02, 0, graphite, 0.47)
  mould(2.04, 0.12, 3.48, 0, -0.48, 0, black, 0.06)
  for (const sign of [-1, 1]) {
    mould(0.94, 0.24, 1.67, sign * 0.497, 0.396, -0.92, 0x393f4c, 0.12)
    box(body, 0.68, 0.045, 0.18, sign * 0.48, -0.55, 1.2, 0x8290a7)
    box(body, 0.68, 0.045, 0.18, sign * 0.48, -0.55, -1.2, 0x8290a7)
  }
  mesh(
    body,
    new T.CylinderGeometry(0.29, 0.29, 0.24, 36),
    black,
    0,
    0.76,
    -0.88,
  ).rotation.z = Math.PI / 2
  mesh(
    body,
    new T.CylinderGeometry(0.296, 0.296, 0.045, 36),
    light(0x32ebff),
    0,
    0.76,
    -0.88,
  ).rotation.z = Math.PI / 2
  for (const z of [-0.38, 0.13])
    box(body, 0.09, 0.17, 0.4, -1.13, 0.115, z, 0x6d7d9a)
  box(body, 0.27, 0.035, 0.32, 0, -0.55, 0, 0x782231)
  box(body, 0.36, 0.13, 0.05, 0, -0.24, -1.93, black)
  const adapter = new T.Group()
  parent.add(adapter)
  adapter.position.set(1.4, -0.26, 0.68)
  adapter.rotation.y = -0.25
  box(adapter, 0.72, 0.42, 0.58, 0, 0, 0.31, graphite, 0.09)
  box(adapter, 0.62, 0.24, 0.65, 0, 0, -0.21, silver)
  for (const x of [-0.15, 0.15])
    box(adapter, 0.12, 0.02, 0.105, x, 0.12, -0.26, black)
  box(adapter, 0.53, 0.12, 0.04, 0, 0, -0.54, black)
  box(adapter, 0.33, 0.025, 0.04, 0, 0.21, 0.34, light(0x4ae4ff))
}
function hub(parent, dock) {
  const w = dock ? 4 : 3.45,
    d = dock ? 1.7 : 3.45,
    h = dock ? 0.55 : 1.08
  box(parent, w, h, d, 0, 0, 0, silver, 0.2)
  box(parent, w - 0.18, 0.08, d - 0.18, 0, -h / 2, 0, black)
  feet(parent, w * 0.38, d * 0.35, -h / 2 - 0.06)
  for (let i = -2; i <= 2; i++)
    port(parent, i * 0.56, 0, d / 2, i === 2 ? 0.43 : 0.34)
  for (let i = 0; i < 24; i++)
    box(parent, 0.05, h * 0.5, 0.024, (i - 11.5) * 0.117, 0, -d / 2, black)
  box(parent, 0.08, 0.04, 0.02, 1.48, 0, d / 2, light(0x02ffff))
  if (dock) {
    const curve = new T.CatmullRomCurve3(
      [
        [1.6, 0, -0.82],
        [1.7, 0, -1.43],
        [0.2, 0, -1.85],
        [-1.32, 0, -1.52],
      ].map((v) => new T.Vector3(...v)),
    )
    mesh(
      parent,
      new T.TubeGeometry(curve, 36, 0.073, 12, false),
      black,
      0,
      0,
      0,
    )
    box(parent, 0.54, 0.22, 0.34, -1.48, 0, -1.52, graphite)
    box(parent, 0.24, 0.11, 0.26, -1.85, 0, -1.52, silver)
  }
}
export function buildModel(key) {
  const group = new T.Group()
  switch (key) {
    case 'mouse':
      mouse(group)
      break
    case 'monitor':
      display(group, 4.9, 2.77, false)
      break
    case 'laptop':
      display(group, 4.55, 2.6, true)
      break
    case 'keyboard':
      box(group, 5.25, 0.28, 2.12, 0, -0.14, 0, graphite, 0.11)
      keys(group, 5.16, 0, 0, false)
      feet(group, 2.19, 0.76, -0.3)
      box(group, 0.35, 0.09, 0.02, 0, -0.13, -1.065, black)
      break
    default:
      hub(group, key === 'dock')
  }
  const bounds = new T.Box3().setFromObject(group)
  group.position.sub(bounds.getCenter(new T.Vector3()))
  return group
}
