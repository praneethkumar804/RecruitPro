import { Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Navbar from './components/common/Navbar'
import Footer from './components/common/Footer'
import Home from './pages/Home'
import JobDetail from './pages/JobDetail'
import AuthPage from './pages/AuthPage'
import Dashboard, { SignInPrompt } from './pages/Dashboard'
import Network from './Network'
import NotFound from './pages/NotFound'

function AppContent() {
  const { user, authLoading } = useAuth()

  return (
    <div className="app-shell">
      <Navbar />
      <main>
        {authLoading ? (
          <div className="page-loading">
            <span className="spinner" /> Getting things ready…
          </div>
        ) : (
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/jobs/:id" element={<JobDetail />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route
              path="/network"
              element={user ? <Network user={user} /> : <SignInPrompt />}
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}
