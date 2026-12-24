import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { FinanceProvider } from '@/context/FinanceContext'
import { AuthPage } from '@/pages/AuthPage'
import { CategoriesPage } from '@/pages/CategoriesPage'
import { ExpensesPage } from '@/pages/ExpensesPage'
import { HelpPage } from '@/pages/HelpPage'
import { HomePage } from '@/pages/HomePage'
import { MoneyCheckPage } from '@/pages/MoneyCheckPage'
import { MonthlyHistoryPage } from '@/pages/MonthlyHistoryPage'
import { MorePage } from '@/pages/MorePage'
import { ReportsPage } from '@/pages/ReportsPage'
import { SavingsPage } from '@/pages/SavingsPage'
import { SettingsPage } from '@/pages/SettingsPage'

function ProtectedRoutes() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1120] text-sm text-[#64748B]">
        Loading MyBudget...
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return (
    <FinanceProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/expenses" element={<ExpensesPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/savings" element={<SavingsPage />} />
          <Route path="/more" element={<MorePage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/history" element={<MonthlyHistoryPage />} />
          <Route path="/money-check" element={<MoneyCheckPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </FinanceProvider>
  )
}

function PublicLoginRoute() {
  const { user, loading } = useAuth()
  if (loading) return null
  if (user) return <Navigate to="/" replace />
  return <AuthPage />
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<PublicLoginRoute />} />
          <Route path="/*" element={<ProtectedRoutes />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
