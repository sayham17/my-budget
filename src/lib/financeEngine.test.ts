import { describe, expect, it } from 'vitest'
import {
  calculateCategorySummaries,
  calculateExpectedBalance,
  calculateMonthlySummary,
  calculateSavingsGoalProgress,
  calculateUsagePercentage,
  generateSpendingAlerts,
} from '@/lib/financeEngine'
import { formatCurrency, toMinorUnits } from '@/lib/format'
import type {
  Category,
  Expense,
  Income,
  MonthlyBudget,
  OpeningBalance,
  SavingsContribution,
  SavingsGoal,
} from '@/types/finance'

const ts = '2026-12-01T00:00:00Z'

describe('Currency & Minor Unit Formatting', () => {
  it('converts major units to integer minor units safely without float drift', () => {
    expect(toMinorUnits(450.5)).toBe(45050)
    expect(toMinorUnits('19.99')).toBe(1999)
    expect(toMinorUnits(5000)).toBe(500000)
  })

  it('formats BDT currency consistently including negatives', () => {
    expect(formatCurrency(500000, 'BDT')).toBe('৳5,000')
    expect(formatCurrency(45050, 'BDT')).toBe('৳450.50')
    expect(formatCurrency(-50000, 'BDT')).toBe('-৳500')
  })
})

describe('Financial Calculation Engine', () => {
  const budgets: MonthlyBudget[] = [
    {
      id: 'b1',
      user_id: 'u1',
      month_key: '2026-12',
      total_amount_minor: 500000, // ৳5,000
      notes: '',
      created_at: ts,
      updated_at: ts,
    },
  ]

  const categories: Category[] = [
    {
      id: 'c1',
      user_id: 'u1',
      name: 'Food & Eating',
      icon: 'Utensils',
      allocated_amount_minor: 200000, // ৳2,000
      is_archived: false,
      sort_order: 1,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: 'c2',
      user_id: 'u1',
      name: 'Transportation',
      icon: 'Bus',
      allocated_amount_minor: 80000, // ৳800
      is_archived: false,
      sort_order: 2,
      created_at: ts,
      updated_at: ts,
    },
  ]

  const expenses: Expense[] = [
    {
      id: 'e1',
      user_id: 'u1',
      category_id: 'c1',
      category_name_snapshot: 'Food & Eating',
      amount_minor: 160000, // ৳1,600 (80%)
      expense_date: '2026-12-05',
      month_key: '2026-12',
      description: 'Groceries',
      created_at: ts,
      updated_at: ts,
    },
    {
      id: 'e2',
      user_id: 'u1',
      category_id: 'c2',
      category_name_snapshot: 'Transportation',
      amount_minor: 92000, // ৳920 (exceeded by ৳120)
      expense_date: '2026-12-06',
      month_key: '2026-12',
      description: 'Ride share',
      created_at: ts,
      updated_at: ts,
    },
    {
      id: 'e3',
      user_id: 'u1',
      category_id: 'c1',
      category_name_snapshot: 'Food & Eating',
      amount_minor: 50000, // November expense — must be excluded from Dec!
      expense_date: '2026-11-20',
      month_key: '2026-11',
      description: 'Last month lunch',
      created_at: ts,
      updated_at: ts,
    },
  ]

  const income: Income[] = [
    {
      id: 'i1',
      user_id: 'u1',
      amount_minor: 1000000, // ৳10,000
      income_date: '2026-12-01',
      month_key: '2026-12',
      source: 'Salary',
      description: 'Monthly salary',
      created_at: ts,
      updated_at: ts,
    },
  ]

  it('handles zero-budget division safely', () => {
    expect(calculateUsagePercentage(0, 0)).toBe(0)
    expect(calculateUsagePercentage(5000, 0)).toBe(100)
  })

  it('computes monthly summary accurately for the selected month only', () => {
    const summary = calculateMonthlySummary({
      monthKey: '2026-12',
      budgets,
      categories,
      expenses,
      income,
    })

    expect(summary.budgetMinor).toBe(500000)
    expect(summary.totalSpentMinor).toBe(252000) // 160000 + 92000
    expect(summary.remainingMinor).toBe(248000)
    expect(summary.usagePercentage).toBe(50.4)
    expect(summary.allocatedMinor).toBe(280000)
    expect(summary.unallocatedMinor).toBe(220000)
    expect(summary.totalIncomeMinor).toBe(1000000)
    expect(summary.transactionCount).toBe(2)
  })

  it('preserves negative remaining balance when overspending occurs', () => {
    const summary = calculateMonthlySummary({
      monthKey: '2026-11',
      budgets,
      categories,
      expenses,
      income,
    })
    expect(summary.budgetMinor).toBe(0)
    expect(summary.totalSpentMinor).toBe(50000)
    expect(summary.remainingMinor).toBe(-50000)
  })

  it('computes category summaries and triggers 80% and >100% alerts', () => {
    const monthlySummary = calculateMonthlySummary({
      monthKey: '2026-12',
      budgets,
      categories,
      expenses,
      income,
    })
    const catSummaries = calculateCategorySummaries({
      monthKey: '2026-12',
      categories,
      expenses,
    })

    expect(catSummaries[0].spentMinor).toBe(160000)
    expect(catSummaries[0].usagePercentage).toBe(80)
    expect(catSummaries[1].remainingMinor).toBe(-12000)

    const alerts = generateSpendingAlerts({
      monthlySummary,
      categorySummaries: catSummaries,
      currencyCode: 'BDT',
    })

    expect(alerts.some((a) => a.message.includes('Food & Eating') && a.severity === 'warning')).toBe(true)
    expect(alerts.some((a) => a.message.includes('Transportation') && a.message.includes('৳120') && a.severity === 'danger')).toBe(true)
  })

  it('calculates savings goals progress with deposits and withdrawals', () => {
    const goals: SavingsGoal[] = [
      {
        id: 'g1',
        user_id: 'u1',
        name: 'Buy a laptop',
        target_amount_minor: 5000000, // ৳50,000
        target_date: '2027-06-01',
        is_archived: false,
        created_at: ts,
        updated_at: ts,
      },
    ]
    const contribs: SavingsContribution[] = [
      {
        id: 'sc1',
        user_id: 'u1',
        goal_id: 'g1',
        amount_minor: 1500000,
        contribution_type: 'deposit',
        contribution_date: '2026-12-01',
        note: '',
        created_at: ts,
        updated_at: ts,
      },
      {
        id: 'sc2',
        user_id: 'u1',
        goal_id: 'g1',
        amount_minor: 300000,
        contribution_type: 'withdrawal',
        contribution_date: '2026-12-05',
        note: '',
        created_at: ts,
        updated_at: ts,
      },
    ]

    const progress = calculateSavingsGoalProgress(goals, contribs)
    expect(progress[0].savedMinor).toBe(1200000) // ৳12,000
    expect(progress[0].remainingMinor).toBe(3800000) // ৳38,000
    expect(progress[0].percentage).toBe(24)
  })

  it('calculates expected balance for Money Check reconciliation', () => {
    const openingBalances: OpeningBalance[] = [
      {
        id: 'ob1',
        user_id: 'u1',
        amount_minor: 100000, // ৳1,000
        effective_date: '2026-12-01',
        note: '',
        created_at: ts,
        updated_at: ts,
      },
    ]
    const breakdown = calculateExpectedBalance({
      openingBalances,
      income,
      expenses: expenses.filter((e) => e.month_key === '2026-12'),
      contributions: [],
    })
    // 1000 + 10000 - 2520 = 8480
    expect(breakdown.expectedBalanceMinor).toBe(848000)
    expect(breakdown.isComplete).toBe(true)
  })
})
