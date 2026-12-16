export const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()
let loading

function googleMaps() {
  if (window.google?.maps?.importLibrary)
    return Promise.resolve(window.google.maps)
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const timeout = setTimeout(() => reject(Error('Map timeout')), 20000)
    window.stockroomMapsReady = () => {
      clearTimeout(timeout)
      resolve(window.google.maps)
    }
    script.onerror = () => {
      clearTimeout(timeout)
      reject(Error('Map unavailable'))
    }
    script.src =
      'https://maps.googleapis.com/maps/api/js?' +
      new URLSearchParams({
        key: mapsKey,
        loading: 'async',
        callback: 'stockroomMapsReady',
        v: 'weekly',
      })
    document.head.append(script)
  }).catch((error) => {
    loading = null
    throw error
  })
  return loading
}

// Interpolate by cumulative metres, since road vertices are unevenly spaced.
export function locate(distances, fraction) {
  const target = distances.at(-1) * fraction
  let low = 0,
    high = distances.length - 1
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2)
    if (distances[mid] <= target) low = mid
    else high = mid
  }
  return [
    low,
    (target - distances[low]) / (distances[high] - distances[low] || 1),
  ]
}

export async function drawRoute(host, destination, signal) {
  const maps = await googleMaps()
  const [{ Map, Polyline, OverlayView }, { Route }, { spherical }] =
    await Promise.all(
      ['maps', 'routes', 'geometry'].map((name) => maps.importLibrary(name)),
    )
  signal.throwIfAborted()
  const { routes } = await Route.computeRoutes({
    origin: 'Chennai, Tamil Nadu, India',
    destination,
    travelMode: 'DRIVING',
    fields: ['path', 'distanceMeters', 'durationMillis'],
  })
  signal.throwIfAborted()
  const route = routes?.[0]
  if (!route?.distanceMeters || route.path.length < 2)
    throw Error('No driving route')
  const path = route.path
  const bounds = new maps.LatLngBounds()
  const distances = [0]
  path.forEach((p, i) => {
    bounds.extend(p)
    if (i)
      distances.push(
        distances[i - 1] + spherical.computeDistanceBetween(path[i - 1], p),
      )
  })
  const map = new Map(host, {
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: false,
    gestureHandling: 'cooperative',
  })
  map.fitBounds(bounds, 46)
  const line = new Polyline({
    map,
    path,
    strokeColor: '#3255cd',
    strokeWeight: 5,
  })
  class Pin extends OverlayView {
    constructor(point, label) {
      super()
      this.point = point
      this.el = document.createElement('div')
      this.el.className = label ? 'routePin' : 'freight'
      this.el.textContent = label
      this.setMap(map)
    }
    onAdd() {
      this.getPanes().overlayLayer.append(this.el)
    }
    draw() {
      const p = this.getProjection()?.fromLatLngToDivPixel(this.point)
      if (p)
        this.el.style.transform =
          'translate(' + p.x + 'px,' + p.y + 'px) translate(-50%,-50%)'
    }
    onRemove() {
      this.el.remove()
    }
  }
  const start = new Pin(path[0], 'A'),
    end = new Pin(path.at(-1), 'B'),
    truck = new Pin(path[0], '')
  signal.addEventListener(
    'abort',
    () => {
      for (const marker of [truck, start, end]) marker.setMap(null)
      line.setMap(null)
      host.replaceChildren()
    },
    { once: true },
  )
  return {
    km: route.distanceMeters / 1000,
    minutes: Math.ceil(route.durationMillis / 60000),
    move(fraction) {
      const [i, t] = locate(distances, fraction)
      truck.point = spherical.interpolate(path[i], path[i + 1], t)
      if (truck.el.isConnected) truck.draw()
    },
  }
}
