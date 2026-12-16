import { useEffect, useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { api } from './api'
import { Login } from './Forms'
import Workspace from './Workspace'
import Shop from './Shop'

export default function App() {
  const [user, set] = useState(undefined)
  useEffect(() => {
    const expired = () => set(null)
    window.addEventListener('expired', expired)
    api('auth/me').then(set).catch(expired)
    return () => window.removeEventListener('expired', expired)
  }, [])
  if (user === undefined) return <main className="boot" aria-busy="true" />
  const shopPage = window.location.pathname.startsWith('/shop')
  if (!user) return <Login customer={shopPage} onLogin={set} />
  if (shopPage && !user.roles.includes('CUSTOMER'))
    return (
      <main className="shop">
        <section>
          <h1>Customer shop</h1>
          <p>
            You’re signed in as {user.full_name} with a staff account. Use a
            separate customer email to shop.
          </p>
          <button
            onClick={async () => {
              await api('auth/logout', 'POST')
              set(null)
            }}
          >
            Sign out and switch to customer
          </button>
          <a className="portalSwitch" href="/">
            Return to staff workspace
          </a>
        </section>
      </main>
    )
  if (user.roles.includes('CUSTOMER'))
    return (
      <Shop
        user={user}
        logout={async () => {
          await api('auth/logout', 'POST')
          window.location.assign('/shop')
        }}
      />
    )
  return (
    <BrowserRouter>
      <Workspace
        user={user}
        logout={async () => {
          await api('auth/logout', 'POST')
          window.location.assign('/')
        }}
      />
    </BrowserRouter>
  )
}
