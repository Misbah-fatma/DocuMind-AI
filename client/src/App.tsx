import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { GuestRoute, HomeRedirect, ProtectedRoute } from '@/components/common/RouteGuards'
import { FullPageLoader } from '@/components/common/States'

const AppLayout = lazy(() => import('@/layouts/AppLayout').then((m) => ({ default: m.AppLayout })))
const LoginPage = lazy(() => import('@/pages/LoginPage'))
const RegisterPage = lazy(() => import('@/pages/RegisterPage'))
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const DocumentsPage = lazy(() => import('@/pages/DocumentsPage'))
const DocumentDetailPage = lazy(() => import('@/pages/DocumentDetailPage'))
const ChatPage = lazy(() => import('@/pages/ChatPage'))
const ChatHistoryPage = lazy(() => import('@/pages/ChatHistoryPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))
const WorkspaceSettingsPage = lazy(() => import('@/pages/settings/WorkspaceSettingsPage'))
const ProfileSettingsPage = lazy(() => import('@/pages/settings/ProfileSettingsPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))

export default function App() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />

        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/documents/:id" element={<DocumentDetailPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/chat/:chatId" element={<ChatPage />} />
            <Route path="/chats" element={<ChatHistoryPage />} />
            <Route path="/settings" element={<SettingsPage />}>
              <Route index element={<Navigate to="workspace" replace />} />
              <Route path="workspace" element={<WorkspaceSettingsPage />} />
              <Route path="profile" element={<ProfileSettingsPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
