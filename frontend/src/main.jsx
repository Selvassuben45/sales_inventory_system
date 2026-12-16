import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import Brand from './Brand'
import './experience.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <svg className="edgeLight" aria-hidden="true">
      <rect width="100%" height="100%" pathLength="1000" />
    </svg>
    <div className="apiLoader" role="status" aria-label="Loading">
      <Brand />
    </div>
    <App />
  </StrictMode>,
)
