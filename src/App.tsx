import './App.css'
import AuraLanding from './Pages/AuraLanding'
import AuraProfile from './Pages/AuraProfile'
import ErrorPage from './Pages/ErrorPage'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { useAnalytics } from './hooks/useAnalytics'

// Loaded on demand: the Wrapped page (and its image export), the HUD and the classic dashboard
// (and its charting library) aren't needed for the default view.
const WrappedPage = lazy(() => import('./Pages/WrappedPage'))
const ClassicDashboard = lazy(() => import('./Pages/Dashboard'))
const HudDashboard = lazy(() => import('./Pages/HudDashboard'))

function AppContent() {
  useAnalytics();

  return (
    <Routes>
      <Route path="/" element={<AuraLanding />} />
      <Route path="/profile/:username" element={<AuraProfile />} />
      <Route path="/profile/:username/hud" element={<Suspense fallback={null}><HudDashboard /></Suspense>} />
      <Route path="/profile/:username/classic" element={<Suspense fallback={null}><ClassicDashboard /></Suspense>} />
      <Route path="/profile/:username/wrapped" element={<Suspense fallback={null}><WrappedPage /></Suspense>} />
      <Route path="/error" element={<ErrorPage />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  )
}

export default App
