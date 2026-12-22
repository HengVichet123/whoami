import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import './room.css'
import './retry'
import ErrorBoundary from './ErrorBoundary'
const Room3D = lazy(() => import('./Room3D'))

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <Suspense fallback={<div className="r3-loading">whoami</div>}><Room3D /></Suspense>
    </ErrorBoundary>
  </React.StrictMode>,
)
