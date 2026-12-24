import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BarChart3,
  CalendarDays,
  HelpCircle,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  PiggyBank,
  Receipt,
  Scale,
  Settings,
  Wallet,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { ToastContainer } from '@/components/ui/ToastContainer'
import { cn } from '@/lib/cn'
import { dataService } from '@/services/dataService'

const DESKTOP_NAV = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/categories', label: 'Categories', icon: LayoutGrid },
  { to: '/savings', label: 'Savings', icon: PiggyBank },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/history', label: 'Monthly History', icon: CalendarDays },
  { to: '/money-check', label: 'Money Check', icon: Scale },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/help', label: 'Help', icon: HelpCircle },
]

const MOBILE_NAV = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/categories', label: 'Categories', icon: LayoutGrid },
  { to: '/savings', label: 'Savings', icon: PiggyBank },
  { to: '/more', label: 'More', icon: Menu },
]

export function AppLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()

  const isMoreActive = ['/more', '/reports', '/history', '/money-check', '/settings', '/help'].includes(
    location.pathname
  )

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-[#111827] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#111827] text-white border-r border-slate-800">
        <div className="flex items-center gap-3 px-6 py-5 border-b border-white/10">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-white">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-semibold tracking-tight">MyBudget</span>
            <p className="text-[11px] text-slate-400">Personal Finance</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {DESKTOP_NAV.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-3">
          {!dataService.isSupabaseMode() && (
            <div className="rounded-lg bg-white/5 px-3 py-2 text-[11px] text-slate-300">
              Local Dev Database Active
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{user?.display_name}</p>
              <p className="truncate text-xs text-slate-400">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Log out"
              aria-label="Log out"
              className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 bg-white/95 dark:bg-[#111827]/95 backdrop-blur px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111827] dark:bg-[#2563EB] text-white">
              <Wallet className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold text-[#111827] dark:text-white">MyBudget</span>
          </div>
          <NavLink
            to="/settings"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E2E8F0] dark:bg-slate-800 text-xs font-semibold text-[#111827] dark:text-white"
            aria-label="Account settings"
          >
            {(user?.display_name || 'U').slice(0, 1).toUpperCase()}
          </NavLink>
        </header>

        <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-5 pb-24 lg:px-8 lg:py-8 lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 destinations) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#E2E8F0] dark:border-slate-800 bg-white/95 dark:bg-[#111827]/95 backdrop-blur"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-16">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon
            const active =
              item.to === '/more'
                ? isMoreActive
                : item.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.to)

            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                  active
                    ? 'text-[#2563EB] dark:text-[#3B82F6]'
                    : 'text-[#64748B] dark:text-slate-400'
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </div>
      </nav>

      <ToastContainer />
    </div>
  )
}
