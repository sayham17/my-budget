import { useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/context/AuthContext'
import { useFinance } from '@/context/FinanceContext'
import { buildMonthlyTrend, calculateMonthlySummary } from '@/lib/financeEngine'
import { formatCurrency, formatMonthLabel, getCurrencyConfig, shiftMonthKey } from '@/lib/format'

const CHART_COLORS = ['#2563EB', '#34D399', '#111827', '#F59E0B', '#3B82F6', '#EF6461', '#64748B']

export function ReportsPage() {
  const { currencyCode } = useAuth()
  const symbol = getCurrencyConfig(currencyCode).symbol
  const {
    snapshot,
    selectedMonthKey,
    setSelectedMonthKey,
    monthlySummary,
    categorySummaries,
  } = useFinance()

  const prevMonthKey = shiftMonthKey(selectedMonthKey, -1)
  const prevSummary = useMemo(
    () =>
      calculateMonthlySummary({
        monthKey: prevMonthKey,
        budgets: snapshot.monthly_budgets,
        categories: snapshot.categories,
        expenses: snapshot.expenses,
        income: snapshot.income,
      }),
    [prevMonthKey, snapshot.monthly_budgets, snapshot.categories, snapshot.expenses, snapshot.income]
  )

  const trendData = useMemo(
    () =>
      buildMonthlyTrend({
        endMonthKey: selectedMonthKey,
        monthsCount: 6,
        budgets: snapshot.monthly_budgets,
        expenses: snapshot.expenses,
        income: snapshot.income,
      }),
    [selectedMonthKey, snapshot.monthly_budgets, snapshot.expenses, snapshot.income]
  )

  const categorySpendData = useMemo(
    () =>
      categorySummaries
        .filter((cs) => cs.spentMinor > 0)
        .map((cs) => ({
          name: cs.category.name,
          spent: cs.spentMinor / 100,
          budget: cs.category.allocated_amount_minor / 100,
        })),
    [categorySummaries]
  )

  const highestCategory = useMemo(() => {
    if (categorySummaries.length === 0) return null
    const sorted = [...categorySummaries].sort((a, b) => b.spentMinor - a.spentMinor)
    return sorted[0].spentMinor > 0 ? sorted[0] : null
  }, [categorySummaries])

  const diffFromPrevMinor = monthlySummary.totalSpentMinor - prevSummary.totalSpentMinor

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-white">
            Monthly Reports
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
            Visual breakdown of your real spending, budgets, and income.
          </p>
        </div>

        <div className="inline-flex items-center self-start rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#111827] p-1">
          <button
            type="button"
            onClick={() => setSelectedMonthKey(shiftMonthKey(selectedMonthKey, -1))}
            aria-label="Previous month"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-3 text-sm font-semibold min-w-[132px] text-center">
            {formatMonthLabel(selectedMonthKey)}
          </span>
          <button
            type="button"
            onClick={() => setSelectedMonthKey(shiftMonthKey(selectedMonthKey, 1))}
            aria-label="Next month"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Total Spending</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-[#111827] dark:text-white">
            {formatCurrency(monthlySummary.totalSpentMinor, currencyCode)}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B] dark:text-slate-400">
            {diffFromPrevMinor === 0
              ? 'Same as last month'
              : diffFromPrevMinor > 0
                ? `+${formatCurrency(diffFromPrevMinor, currencyCode)} vs last month`
                : `${formatCurrency(diffFromPrevMinor, currencyCode)} vs last month`}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Remaining Budget</p>
          <p
            className={`mt-1 text-lg font-bold tabular-nums ${
              monthlySummary.remainingMinor < 0
                ? 'text-[#EF6461]'
                : 'text-[#059669] dark:text-[#34D399]'
            }`}
          >
            {formatCurrency(monthlySummary.remainingMinor, currencyCode)}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B] dark:text-slate-400">
            Budget: {formatCurrency(monthlySummary.budgetMinor, currencyCode)}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Avg Daily Spend</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-[#111827] dark:text-white">
            {formatCurrency(monthlySummary.averageDailySpendMinor, currencyCode)}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B] dark:text-slate-400">
            {monthlySummary.transactionCount} expense{monthlySummary.transactionCount === 1 ? '' : 's'}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Top Category</p>
          <p className="mt-1 text-lg font-bold truncate text-[#111827] dark:text-white">
            {highestCategory ? highestCategory.category.name : '—'}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
            {highestCategory
              ? formatCurrency(highestCategory.spentMinor, currencyCode)
              : 'No spending yet'}
          </p>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Category Spending Breakdown */}
        <Card className="p-5">
          <h2 className="text-base font-semibold text-[#111827] dark:text-white mb-1">
            Spending by Category
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mb-4">
            Share of {formatMonthLabel(selectedMonthKey)} expenses
          </p>

          {categorySpendData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#64748B] border border-dashed border-[#E2E8F0] dark:border-slate-700 rounded-xl">
              No categorized expenses recorded for this month.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categorySpendData}
                    dataKey="spent"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={86}
                    paddingAngle={2}
                  >
                    {categorySpendData.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: unknown) => `${symbol}${Number(val).toLocaleString()}`} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* 2. Budget vs Actual Spending (6-month trend) */}
        <Card className="p-5">
          <h2 className="text-base font-semibold text-[#111827] dark:text-white mb-1">
            Budget vs Actual Spending
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mb-4">
            Last 6 months comparison
          </p>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val: unknown) => `${symbol}${Number(val).toLocaleString()}`} />
                <Legend />
                <Bar dataKey="budget" name="Budget" fill="#111827" radius={[4, 4, 0, 0]} />
                <Bar dataKey="spent" name="Spent" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* 3. Income vs Expenses (6-month trend) */}
        <Card className="p-5">
          <h2 className="text-base font-semibold text-[#111827] dark:text-white mb-1">
            Income vs Expenses
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mb-4">
            Monthly cash inflow vs outflow
          </p>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val: unknown) => `${symbol}${Number(val).toLocaleString()}`} />
                <Legend />
                <Bar dataKey="income" name="Income" fill="#34D399" radius={[4, 4, 0, 0]} />
                <Bar dataKey="spent" name="Expenses" fill="#EF6461" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* 4. Category Budget Usage */}
        <Card className="p-5">
          <h2 className="text-base font-semibold text-[#111827] dark:text-white mb-1">
            Category Budget vs Spent
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mb-4">
            Allocated budget vs actual spending in {formatMonthLabel(selectedMonthKey)}
          </p>

          {categorySummaries.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#64748B] border border-dashed border-[#E2E8F0] dark:border-slate-700 rounded-xl">
              Create categories to compare allocated budgets with spending.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categorySummaries.map((cs) => ({
                    name: cs.category.name,
                    budget: cs.category.allocated_amount_minor / 100,
                    spent: cs.spentMinor / 100,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val: unknown) => `${symbol}${Number(val).toLocaleString()}`} />
                  <Legend />
                  <Bar dataKey="budget" name="Allocated" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="spent" name="Spent" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
