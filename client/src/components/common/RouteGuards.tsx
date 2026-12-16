import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { FullPageLoader } from './States'

export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'idle' || status === 'loading') return <FullPageLoader label="Loading your workspace…" />
  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  return <Outlet />
}

export function GuestRoute() {
  const { status } = useAuth()
  if (status === 'idle' || status === 'loading') return <FullPageLoader />
  if (status === 'authenticated') return <Navigate to="/documents" replace />
  return <Outlet />
}

/** "/" sends signed-in users to their documents and everyone else to the login page. */
export function HomeRedirect() {
  const { status } = useAuth()
  if (status === 'idle' || status === 'loading') return <FullPageLoader />
  return <Navigate to={status === 'authenticated' ? '/documents' : '/login'} replace />
}
