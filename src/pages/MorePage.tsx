import { Link } from 'react-router-dom'
import {
  BarChart3,
  CalendarDays,
  ChevronRight,
  HelpCircle,
  Scale,
  Settings,
  User,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/context/AuthContext'

const MORE_ITEMS = [
  {
    to: '/reports',
    label: 'Reports & Analytics',
    description: 'Charts, trends, and category breakdowns',
    icon: BarChart3,
  },
  {
    to: '/history',
    label: 'Monthly History',
    description: 'View past months and plan future budgets',
    icon: CalendarDays,
  },
  {
    to: '/money-check',
    label: 'Money Check',
    description: 'Compare expected balance vs actual cash',
    icon: Scale,
  },
  {
    to: '/settings',
    label: 'Settings & Profile',
    description: 'Currency, timezone, theme, and password',
    icon: Settings,
  },
  {
    to: '/help',
    label: 'Help & Guide',
    description: 'Learn how MyBudget works',
    icon: HelpCircle,
  },
]

export function MorePage() {
  const { user } = useAuth()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-white">More</h1>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
          Reports, reconciliation, settings, and help.
        </p>
      </div>

      {/* Profile Summary Card */}
      <Card className="p-4 flex items-center gap-3.5">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#111827] text-white">
          <User className="h-5 w-5 text-[#34D399]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#111827] dark:text-white">
            {user?.display_name}
          </p>
          <p className="truncate text-xs text-[#64748B] dark:text-slate-400">{user?.email}</p>
        </div>
        <Link to="/settings" className="text-xs font-medium text-[#2563EB] hover:underline">
          Edit
        </Link>
      </Card>

      <Card className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
        {MORE_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.to}
              to={item.to}
              className="flex items-center justify-between gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#111827] dark:text-white">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#111827] dark:text-white">
                    {item.label}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-[#64748B]" />
            </Link>
          )
        })}
      </Card>
    </div>
  )
}
