import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  PiggyBank,
  Plus,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react'
import { ExpenseModal, IncomeModal, MonthlyBudgetModal } from '@/components/modals/QuickModals'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { useAuth } from '@/context/AuthContext'
import { useFinance } from '@/context/FinanceContext'
import { getSafeDateSortValue } from '@/lib/financeEngine'
import { formatCurrency, formatDisplayDate, formatMonthLabel, shiftMonthKey } from '@/lib/format'

export function HomePage() {
  const { user, currencyCode } = useAuth()
  const {
    snapshot,
    selectedMonthKey,
    setSelectedMonthKey,
    monthlySummary,
    categorySummaries,
    alerts,
    loading,
  } = useFinance()

  const [expenseModalOpen, setExpenseModalOpen] = useState(false)
  const [incomeModalOpen, setIncomeModalOpen] = useState(false)
  const [budgetModalOpen, setBudgetModalOpen] = useState(false)

  const recentTransactions = useMemo(() => {
    const expItems = snapshot.expenses
      .filter((e) => e.month_key === selectedMonthKey)
      .map((e) => ({
        id: e.id,
        type: 'expense' as const,
        title: e.description || e.category_name_snapshot || 'Expense',
        subtitle: e.category_name_snapshot || 'Uncategorized',
        date: e.expense_date,
        amountMinor: e.amount_minor,
        icon:
          snapshot.categories.find((c) => c.id === e.category_id)?.icon ?? 'Wallet',
        createdAt: e.created_at,
      }))

    const incItems = snapshot.income
      .filter((i) => i.month_key === selectedMonthKey)
      .map((i) => ({
        id: i.id,
        type: 'income' as const,
        title: i.description || i.source || 'Income',
        subtitle: i.source || 'Income',
        date: i.income_date,
        amountMinor: i.amount_minor,
        icon: 'TrendingUp',
        createdAt: i.created_at,
      }))

    return [...expItems, ...incItems]
      .sort((a, b) => {
        const d = getSafeDateSortValue(b.date) - getSafeDateSortValue(a.date)
        if (d !== 0) return d
        return b.createdAt.localeCompare(a.createdAt)
      })
      .slice(0, 6)
  }, [snapshot.expenses, snapshot.income, snapshot.categories, selectedMonthKey])

  const isOverBudget = monthlySummary.remainingMinor < 0

  return (
    <div className="space-y-6">
      {/* Greeting & Month Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111827] dark:text-white">
            Hello, {user?.display_name || 'there'}
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
            Here is your budget overview for {formatMonthLabel(selectedMonthKey)}.
          </p>
        </div>

        <div className="inline-flex items-center self-start sm:self-auto rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#111827] p-1">
          <button
            type="button"
            onClick={() => setSelectedMonthKey(shiftMonthKey(selectedMonthKey, -1))}
            aria-label="Previous month"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-white cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-3 text-sm font-semibold text-[#111827] dark:text-white min-w-[132px] text-center">
            {formatMonthLabel(selectedMonthKey)}
          </span>
          <button
            type="button"
            onClick={() => setSelectedMonthKey(shiftMonthKey(selectedMonthKey, 1))}
            aria-label="Next month"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-white cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Midnight Navy Monthly Budget Overview Card */}
      <section
        aria-label="Monthly budget overview"
        className="rounded-2xl bg-[#111827] text-white p-5 sm:p-7 shadow-md border border-slate-800"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Remaining Budget · {formatMonthLabel(selectedMonthKey)}
            </p>
            <p
              className={`mt-1.5 text-3xl sm:text-4xl font-bold tabular-nums tracking-tight ${
                isOverBudget ? 'text-[#EF6461]' : 'text-[#34D399]'
              }`}
            >
              {formatCurrency(monthlySummary.remainingMinor, currencyCode)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setBudgetModalOpen(true)}
            className="rounded-xl bg-white/10 hover:bg-white/15 px-3.5 py-2 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            {monthlySummary.budgetMinor > 0 ? 'Edit Budget' : 'Set Monthly Budget'}
          </button>
        </div>

        {/* Progress Bar */}
        <div className="mt-6 space-y-2">
          <ProgressBar percentage={monthlySummary.usagePercentage} darkTrack />
          <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
            <span>{monthlySummary.usagePercentage}% used</span>
            <span>
              Spent {formatCurrency(monthlySummary.totalSpentMinor, currencyCode)} of{' '}
              {formatCurrency(monthlySummary.budgetMinor, currencyCode)}
            </span>
          </div>
        </div>

        {/* Bottom Stats Row */}
        <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
          <div>
            <p className="text-[11px] text-slate-400">Monthly Budget</p>
            <p className="mt-0.5 text-sm sm:text-base font-semibold tabular-nums">
              {formatCurrency(monthlySummary.budgetMinor, currencyCode)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Total Spent</p>
            <p className="mt-0.5 text-sm sm:text-base font-semibold tabular-nums">
              {formatCurrency(monthlySummary.totalSpentMinor, currencyCode)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Monthly Income</p>
            <p className="mt-0.5 text-sm sm:text-base font-semibold text-[#34D399] tabular-nums">
              {formatCurrency(monthlySummary.totalIncomeMinor, currencyCode)}
            </p>
          </div>
        </div>
      </section>

      {/* Spending Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2" aria-label="Spending alerts">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm ${
                alert.severity === 'danger'
                  ? 'bg-[#EF6461]/10 border-[#EF6461]/30 text-[#B91C1C] dark:text-[#FCA5A5]'
                  : 'bg-[#F59E0B]/10 border-[#F59E0B]/30 text-[#92400E] dark:text-[#FCD34D]'
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{alert.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Quick Actions */}
      <section aria-label="Quick actions" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setExpenseModalOpen(true)}
          className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 text-left hover:border-[#2563EB] transition-colors cursor-pointer"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white">
            <Plus className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#111827] dark:text-white">Add Expense</p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">Record spending</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setIncomeModalOpen(true)}
          className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 text-left hover:border-[#34D399] transition-colors cursor-pointer"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D1FAE5] dark:bg-[#34D399]/20 text-[#059669] dark:text-[#34D399]">
            <ArrowDownLeft className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#111827] dark:text-white">Add Income</p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">Log money in</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setBudgetModalOpen(true)}
          className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 text-left hover:border-[#2563EB] transition-colors cursor-pointer"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#111827] dark:text-white">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#111827] dark:text-white">Manage Budget</p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">Adjust limit</p>
          </div>
        </button>

        <Link
          to="/savings"
          className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 text-left hover:border-[#34D399] transition-colors"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D1FAE5] dark:bg-[#34D399]/20 text-[#059669] dark:text-[#34D399]">
            <PiggyBank className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#111827] dark:text-white">Savings</p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">Goals & progress</p>
          </div>
        </Link>
      </section>

      {/* Main Grid: Categories + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Overview */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827] dark:text-white">
                Categories
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Allocated {formatCurrency(monthlySummary.allocatedMinor, currencyCode)} · Unallocated{' '}
                <span className={monthlySummary.unallocatedMinor < 0 ? 'text-[#EF6461] font-medium' : ''}>
                  {formatCurrency(monthlySummary.unallocatedMinor, currencyCode)}
                </span>
              </p>
            </div>
            <Link
              to="/categories"
              className="text-xs font-medium text-[#2563EB] hover:underline"
            >
              Manage
            </Link>
          </div>

          {loading ? (
            <p className="py-8 text-center text-xs text-[#64748B]">Loading categories...</p>
          ) : categorySummaries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] dark:border-slate-700 p-6 text-center space-y-3">
              <p className="text-sm font-medium text-[#111827] dark:text-white">
                No categories yet
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Create your own spending categories and decide how much to allocate to each.
              </p>
              <Link to="/categories">
                <Button size="sm" variant="outline">
                  Create Category
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {categorySummaries.map((cs) => {
                const over = cs.remainingMinor < 0
                const approaching = cs.usagePercentage >= 80 && cs.usagePercentage <= 100
                return (
                  <div key={cs.category.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] text-[#111827] dark:text-slate-200">
                          <CategoryIcon name={cs.category.icon} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#111827] dark:text-white">
                            {cs.category.name}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                            {formatCurrency(cs.spentMinor, currencyCode)} of{' '}
                            {formatCurrency(cs.category.allocated_amount_minor, currencyCode)}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`text-xs font-semibold tabular-nums ${
                            over
                              ? 'text-[#EF6461]'
                              : approaching
                                ? 'text-[#F59E0B]'
                                : 'text-[#111827] dark:text-white'
                          }`}
                        >
                          {formatCurrency(cs.remainingMinor, currencyCode)} left
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                          {cs.usagePercentage}%
                        </p>
                      </div>
                    </div>
                    <ProgressBar percentage={cs.usagePercentage} />
                  </div>
                )
              })}
            </div>
          )}
        </Card>

        {/* Recent Transactions */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827] dark:text-white">
                Recent Transactions
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Latest activity in {formatMonthLabel(selectedMonthKey)}
              </p>
            </div>
            <Link
              to="/expenses"
              className="text-xs font-medium text-[#2563EB] hover:underline"
            >
              View all
            </Link>
          </div>

          {loading ? (
            <p className="py-8 text-center text-xs text-[#64748B]">Loading transactions...</p>
          ) : recentTransactions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E2E8F0] dark:border-slate-700 p-6 text-center space-y-3">
              <p className="text-sm font-medium text-[#111827] dark:text-white">
                No transactions this month
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Add your first expense or income to start tracking.
              </p>
              <Button size="sm" onClick={() => setExpenseModalOpen(true)}>
                Add Expense
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
              {recentTransactions.map((tx) => (
                <div key={`${tx.type}-${tx.id}`} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        tx.type === 'income'
                          ? 'bg-[#D1FAE5] dark:bg-[#34D399]/20 text-[#059669] dark:text-[#34D399]'
                          : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#111827] dark:text-slate-200'
                      }`}
                    >
                      {tx.type === 'income' ? (
                        <TrendingUp className="h-4 w-4" />
                      ) : (
                        <CategoryIcon name={tx.icon} className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#111827] dark:text-white">
                        {tx.title}
                      </p>
                      <p className="truncate text-xs text-[#64748B] dark:text-slate-400">
                        {tx.subtitle} · {formatDisplayDate(tx.date)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {tx.type === 'income' ? (
                      <ArrowDownLeft className="h-3.5 w-3.5 text-[#34D399]" />
                    ) : (
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#64748B]" />
                    )}
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        tx.type === 'income'
                          ? 'text-[#059669] dark:text-[#34D399]'
                          : 'text-[#111827] dark:text-white'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amountMinor, currencyCode)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <ExpenseModal open={expenseModalOpen} onClose={() => setExpenseModalOpen(false)} />
      <IncomeModal open={incomeModalOpen} onClose={() => setIncomeModalOpen(false)} />
      <MonthlyBudgetModal
        open={budgetModalOpen}
        onClose={() => setBudgetModalOpen(false)}
        monthKey={selectedMonthKey}
      />
    </div>
  )
}
