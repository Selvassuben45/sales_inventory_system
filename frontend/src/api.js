let renewal
let pending = 0
export async function api(path, method = 'GET', data, key, retry = true) {
  if (++pending === 1) document.documentElement.classList.add('fetching')
  try {
    return await request(path, method, data, key, retry)
  } finally {
    if (--pending === 0) document.documentElement.classList.remove('fetching')
  }
}
async function request(path, method, data, key, retry) {
  const res = await fetch('/api/v1/' + path, {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: JSON.stringify(data),
  })
  if (
    res.status === 401 &&
    retry &&
    ![
      'auth/google',
      'auth/login',
      'auth/customer/login',
      'auth/signup',
      'auth/refresh',
      'auth/logout',
    ].includes(path)
  ) {
    renewal ??= api('auth/refresh', 'POST').finally(() => {
      renewal = null
    })
    try {
      await renewal
    } catch {
      window.dispatchEvent(new Event('expired'))
      throw Error('Please sign in again')
    }
    return api(path, method, data, key, false)
  }
  const json = await res.json().catch(() => ({ detail: 'Service unavailable' }))
  if (!res.ok) throw Error(json.detail || 'Unable to complete request')
  return json
}
export async function list(path) {
  let items = []
  for (;;) {
    const batch = await api(path + '?limit=500&offset=' + items.length)
    items = items.concat(batch)
    if (batch.length < 500) return items
  }
}
