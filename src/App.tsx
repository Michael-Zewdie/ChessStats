
import './App.css'
import LandingPage from './Pages/landingPage'
import HudDashboard from './Pages/HudDashboard'
import ErrorPage from './Pages/ErrorPage'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { useAnalytics } from './hooks/useAnalytics'

// Loaded on demand: the Wrapped page (and its image export) and the classic dashboard (and its
// charting library) aren't needed for the HUD.
const WrappedPage = lazy(() => import('./Pages/WrappedPage'))
const ClassicDashboard = lazy(() => import('./Pages/Dashboard'))

function AppContent() {
  useAnalytics();

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/profile/:username" element={<HudDashboard />} />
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
