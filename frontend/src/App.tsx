import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation, Link } from 'react-router-dom'
import { AuthProvider } from './features/auth/AuthProvider'
import { useAuth } from './features/auth/authContext'
import { AuthPage, VerifyEmail } from './features/auth/AuthPages'
import { Layout } from './components/Layout'
import { Loading } from './components/ui'
import { HomePage } from './features/home/HomePage'
import { Companies, CompanyEditor, CompanyDetail } from './features/companies/CompanyPages'
import { ApplicationNew, ApplicationDetail } from './features/applications/ApplicationPages'
import { CalendarPage } from './features/calendar/CalendarPage'
import { RoomsPage } from './features/rooms/RoomsPage'
import { CompanyCompare } from './features/insights/CompanyCompare'
import { InterviewRecords } from './features/insights/InterviewRecords'
import { Reflections } from './features/insights/Reflections'
import { AnalyticsPage } from './features/insights/AnalyticsPage'
import { TasksPage } from './features/tasks/TasksPage'
import { SettingsPage } from './features/settings/SettingsPage'

function Protected() {
  const { user, loading, ready, error, retry } = useAuth()
  const location = useLocation()
  const from = location.pathname + location.search

  if (loading) return <Loading />
  if (!user) return <Navigate to="/login" state={{ from }} replace />
  if (!user.emailVerified) return <Navigate to="/verify-email" state={{ from }} replace />
  if (!ready) return <Loading error={error || undefined} retry={retry} />
  return <Outlet />
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route path="/reset-password" element={<AuthPage mode="reset" />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route element={<Protected />}>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="/companies" element={<Companies />} />
              <Route path="/companies/new" element={<CompanyEditor />} />
              <Route path="/companies/:id" element={<CompanyDetail />} />
              <Route path="/companies/:id/edit" element={<CompanyEditor />} />
              <Route path="/companies/:id/applications/new" element={<ApplicationNew />} />
              <Route path="/applications/:id" element={<ApplicationDetail />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/tasks" element={<TasksPage />} />
              <Route path="/compare" element={<CompanyCompare />} />
              <Route path="/interviews" element={<InterviewRecords />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/reflections" element={<Reflections />} />
              <Route path="/rooms" element={<RoomsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<><h1>ページがありません</h1><Link to="/">ホームに戻る</Link></>} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
