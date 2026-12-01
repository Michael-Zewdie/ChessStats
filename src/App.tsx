
import './App.css'
import LandingPage from './Pages/landingPage'
import Dashboard from './Pages/Dashboard'
import ErrorPage from './Pages/ErrorPage'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { useAnalytics } from './hooks/useAnalytics'

// Loaded on demand: the Wrapped page (and its image export) isn't needed for the dashboard.
const WrappedPage = lazy(() => import('./Pages/WrappedPage'))

function AppContent() {
  useAnalytics();

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/profile/:username" element={<Dashboard />} />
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
