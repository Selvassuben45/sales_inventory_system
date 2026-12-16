import { useEffect, useRef, useState } from 'react'
import { api } from './api'

let library
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve()
  library ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = resolve
    script.onerror = () => {
      library = null
      reject(new Error('Google unavailable'))
    }
    document.head.append(script)
  })
  return library
}

export default function GoogleButton({ onLogin, onError, customer }) {
  const target = useRef(null)
  const [hint, setHint] = useState('')
  useEffect(() => {
    let mounted = true
    async function setup() {
      const { google_client_id } = await api('auth/providers')
      if (!mounted) return
      if (!google_client_id) {
        setHint('Google sign-in needs a client ID from your administrator.')
        return
      }
      await loadGoogle()
      if (!mounted) return
      const google = window.google.accounts.id
      google.initialize({
        client_id: google_client_id,
        callback: async ({ credential }) => {
          if (!mounted) return
          try {
            onLogin(await api('auth/google', 'POST', { credential, customer }))
          } catch (error) {
            onError(error.message)
          }
        },
      })
      google.renderButton(target.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'signin_with',
      })
    }
    setup().catch(() => {
      if (mounted) setHint('Google unavailable. Sign in with your password.')
    })
    return () => {
      mounted = false
    }
  }, [onLogin, onError, customer])
  return (
    <div className="googleLogin">
      <div ref={target} />
      {hint && <small>{hint}</small>}
    </div>
  )
}
