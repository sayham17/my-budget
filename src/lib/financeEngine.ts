import { getDaysInMonth, parseISO } from 'date-fns'
import type {
  Category,
  Expense,
  Income,
  MonthlyBudget,
  OpeningBalance,
  SavingsContribution,
  SavingsGoal,
} from '@/types/finance'
import { formatCurrency, shiftMonthKey } from '@/lib/format'

export interface MonthlySummary {
  monthKey: string
  budgetMinor: number
  totalSpentMinor: number
  remainingMinor: number
  usagePercentage: number
  totalIncomeMinor: number
  netCashFlowMinor: number
  allocatedMinor: number
  unallocatedMinor: number
  transactionCount: number
  averageDailySpendMinor: number
}

export interface CategorySummary {
  category: Category
  spentMinor: number
  remainingMinor: number
  usagePercentage: number
  transactionCount: number
}

export type AlertSeverity = 'warning' | 'danger'

export interface SpendingAlert {
  id: string
  scope: 'monthly' | 'category'
  categoryId?: string
  severity: AlertSeverity
  percentage: number
  message: string
}

export interface SavingsGoalProgress {
  goal: SavingsGoal
  savedMinor: number
  remainingMinor: number
  percentage: number
}

export interface ExpectedBalanceBreakdown {
  openingBalanceMinor: number
  totalIncomeMinor: number
  totalExpensesMinor: number
  netSavingsMinor: number
  expectedBalanceMinor: number
  hasOpeningBalance: boolean
  hasIncome: boolean
  isComplete: boolean
}

export function calculateUsagePercentage(spentMinor: number, budgetMinor: number): number {
  if (budgetMinor <= 0) {
    return spentMinor > 0 ? 100 : 0
  }
  return Math.round((spentMinor / budgetMinor) * 1000) / 10
}

export function calculateMonthlySummary(params: {
  monthKey: string
  budgets: MonthlyBudget[]
  categories: Category[]
  expenses: Expense[]
  income: Income[]
}): MonthlySummary {
  const { monthKey, budgets, categories, expenses, income } = params

  const monthBudget = budgets.find((b) => b.month_key === monthKey)
  const budgetMinor = monthBudget ? monthBudget.total_amount_minor : 0

  const monthExpenses = expenses.filter((e) => e.month_key === monthKey)
  const totalSpentMinor = monthExpenses.reduce((sum, e) => sum + e.amount_minor, 0)

  const monthIncome = income.filter((i) => i.month_key === monthKey)
  const totalIncomeMinor = monthIncome.reduce((sum, i) => sum + i.amount_minor, 0)

  const remainingMinor = budgetMinor - totalSpentMinor
  const usagePercentage = calculateUsagePercentage(totalSpentMinor, budgetMinor)

  const activeCategories = categories.filter((c) => !c.is_archived)
  const allocatedMinor = activeCategories.reduce((sum, c) => sum + c.allocated_amount_minor, 0)
  const unallocatedMinor = budgetMinor - allocatedMinor

  const [y, m] = monthKey.split('-').map(Number)
  const daysInMonth = y && m ? getDaysInMonth(new Date(y, m - 1, 1)) : 30
  const averageDailySpendMinor = Math.round(totalSpentMinor / daysInMonth)

  return {
    monthKey,
    budgetMinor,
    totalSpentMinor,
    remainingMinor,
    usagePercentage,
    totalIncomeMinor,
    netCashFlowMinor: totalIncomeMinor - totalSpentMinor,
    allocatedMinor,
    unallocatedMinor,
    transactionCount: monthExpenses.length,
    averageDailySpendMinor,
  }
}

export function calculateCategorySummaries(params: {
  monthKey: string
  categories: Category[]
  expenses: Expense[]
  includeArchived?: boolean
}): CategorySummary[] {
  const { monthKey, categories, expenses, includeArchived = false } = params
  const monthExpenses = expenses.filter((e) => e.month_key === monthKey)

  const filtered = includeArchived ? categories : categories.filter((c) => !c.is_archived)

  return filtered
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
    .map((category) => {
      const catExpenses = monthExpenses.filter((e) => e.category_id === category.id)
      const spentMinor = catExpenses.reduce((sum, e) => sum + e.amount_minor, 0)
      const remainingMinor = category.allocated_amount_minor - spentMinor
      const usagePercentage = calculateUsagePercentage(spentMinor, category.allocated_amount_minor)
      return {
        category,
        spentMinor,
        remainingMinor,
        usagePercentage,
        transactionCount: catExpenses.length,
      }
    })
}

export function generateSpendingAlerts(params: {
  monthlySummary: MonthlySummary
  categorySummaries: CategorySummary[]
  currencyCode?: string
  enable80?: boolean
  enable100?: boolean
}): SpendingAlert[] {
  const {
    monthlySummary,
    categorySummaries,
    currencyCode = 'BDT',
    enable80 = true,
    enable100 = true,
  } = params

  const alerts: SpendingAlert[] = []

  // Monthly alert
  if (monthlySummary.budgetMinor > 0) {
    const pct = monthlySummary.usagePercentage
    if (pct > 100 && enable100) {
      const overMinor = monthlySummary.totalSpentMinor - monthlySummary.budgetMinor
      alerts.push({
        id: `monthly-exceeded-${monthlySummary.monthKey}`,
        scope: 'monthly',
        severity: 'danger',
        percentage: pct,
        message: `You have exceeded your monthly budget by ${formatCurrency(overMinor, currencyCode)}.`,
      })
    } else if (pct === 100 && enable100) {
      alerts.push({
        id: `monthly-reached-${monthlySummary.monthKey}`,
        scope: 'monthly',
        severity: 'warning',
        percentage: pct,
        message: 'You have reached 100% of your monthly budget.',
      })
    } else if (pct >= 80 && enable80) {
      alerts.push({
        id: `monthly-approaching-${monthlySummary.monthKey}`,
        scope: 'monthly',
        severity: 'warning',
        percentage: pct,
        message: `You have used ${Math.round(pct)}% of your monthly budget.`,
      })
    }
  }

  // Category alerts
  for (const cs of categorySummaries) {
    if (cs.category.allocated_amount_minor <= 0) continue
    const pct = cs.usagePercentage
    if (pct > 100 && enable100) {
      const overMinor = cs.spentMinor - cs.category.allocated_amount_minor
      alerts.push({
        id: `cat-exceeded-${cs.category.id}`,
        scope: 'category',
        categoryId: cs.category.id,
        severity: 'danger',
        percentage: pct,
        message: `You have exceeded your ${cs.category.name} budget by ${formatCurrency(overMinor, currencyCode)}.`,
      })
    } else if (pct === 100 && enable100) {
      alerts.push({
        id: `cat-reached-${cs.category.id}`,
        scope: 'category',
        categoryId: cs.category.id,
        severity: 'warning',
        percentage: pct,
        message: `You have reached 100% of your ${cs.category.name} budget.`,
      })
    } else if (pct >= 80 && enable80) {
      alerts.push({
        id: `cat-approaching-${cs.category.id}`,
        scope: 'category',
        categoryId: cs.category.id,
        severity: 'warning',
        percentage: pct,
        message: `You're getting close to your ${cs.category.name} budget (${Math.round(pct)}% used).`,
      })
    }
  }

  return alerts
}

export function calculateSavingsGoalProgress(
  goals: SavingsGoal[],
  contributions: SavingsContribution[]
): SavingsGoalProgress[] {
  return goals.map((goal) => {
    const goalContribs = contributions.filter((c) => c.goal_id === goal.id)
    const savedMinor = goalContribs.reduce((sum, c) => {
      if (c.contribution_type === 'withdrawal') return sum - c.amount_minor
      return sum + c.amount_minor
    }, 0)
    const remainingMinor = goal.target_amount_minor - savedMinor
    const percentage =
      goal.target_amount_minor > 0
        ? Math.min(100, Math.max(0, Math.round((savedMinor / goal.target_amount_minor) * 1000) / 10))
        : 0

    return {
      goal,
      savedMinor,
      remainingMinor,
      percentage,
    }
  })
}

export function calculateExpectedBalance(params: {
  openingBalances: OpeningBalance[]
  income: Income[]
  expenses: Expense[]
  contributions: SavingsContribution[]
}): ExpectedBalanceBreakdown {
  const { openingBalances, income, expenses, contributions } = params
  const opening = openingBalances[0]
  const hasOpeningBalance = Boolean(opening)
  const openingBalanceMinor = opening ? opening.amount_minor : 0

  const hasIncome = income.length > 0
  const totalIncomeMinor = income.reduce((sum, i) => sum + i.amount_minor, 0)
  const totalExpensesMinor = expenses.reduce((sum, e) => sum + e.amount_minor, 0)

  const netSavingsMinor = contributions.reduce((sum, c) => {
    if (c.contribution_type === 'withdrawal') return sum - c.amount_minor
    return sum + c.amount_minor
  }, 0)

  const expectedBalanceMinor =
    openingBalanceMinor + totalIncomeMinor - totalExpensesMinor - netSavingsMinor

  return {
    openingBalanceMinor,
    totalIncomeMinor,
    totalExpensesMinor,
    netSavingsMinor,
    expectedBalanceMinor,
    hasOpeningBalance,
    hasIncome,
    isComplete: hasOpeningBalance || hasIncome,
  }
}

export function buildMonthlyTrend(params: {
  endMonthKey: string
  monthsCount: number
  budgets: MonthlyBudget[]
  expenses: Expense[]
  income: Income[]
}) {
  const { endMonthKey, monthsCount, budgets, expenses, income } = params
  const result = []
  for (let i = monthsCount - 1; i >= 0; i--) {
    const mk = shiftMonthKey(endMonthKey, -i)
    const budgetMinor = budgets.find((b) => b.month_key === mk)?.total_amount_minor ?? 0
    const spentMinor = expenses
      .filter((e) => e.month_key === mk)
      .reduce((sum, e) => sum + e.amount_minor, 0)
    const incomeMinor = income
      .filter((inc) => inc.month_key === mk)
      .reduce((sum, inc) => sum + inc.amount_minor, 0)

    const [y, m] = mk.split('-').map(Number)
    const label = new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short' })
    result.push({
      monthKey: mk,
      label,
      budget: budgetMinor / 100,
      spent: spentMinor / 100,
      income: incomeMinor / 100,
      budgetMinor,
      spentMinor,
      incomeMinor,
    })
  }
  return result
}

export function getSafeDateSortValue(dateStr: string): number {
  try {
    return parseISO(dateStr).getTime()
  } catch {
    return 0
  }
}
