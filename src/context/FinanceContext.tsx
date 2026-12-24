import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import {
  calculateCategorySummaries,
  calculateExpectedBalance,
  calculateMonthlySummary,
  calculateSavingsGoalProgress,
  generateSpendingAlerts,
  type CategorySummary,
  type ExpectedBalanceBreakdown,
  type MonthlySummary,
  type SavingsGoalProgress,
  type SpendingAlert,
} from '@/lib/financeEngine'
import { getCurrentMonthKey, getMonthKeyFromDate } from '@/lib/format'
import { dataService } from '@/services/dataService'
import type {
  BalanceCheck,
  Category,
  ContributionType,
  Expense,
  FinanceSnapshot,
  Income,
  MonthlyBudget,
  OpeningBalance,
  SavingsContribution,
  SavingsGoal,
} from '@/types/finance'

export interface ToastMessage {
  id: string
  type: 'success' | 'error' | 'info'
  message: string
}

interface FinanceContextValue {
  snapshot: FinanceSnapshot
  loading: boolean
  error: string | null
  selectedMonthKey: string
  setSelectedMonthKey: (monthKey: string) => void
  monthlySummary: MonthlySummary
  categorySummaries: CategorySummary[]
  alerts: SpendingAlert[]
  savingsProgress: SavingsGoalProgress[]
  expectedBalance: ExpectedBalanceBreakdown
  toasts: ToastMessage[]
  showToast: (message: string, type?: ToastMessage['type']) => void
  dismissToast: (id: string) => void
  refreshData: () => Promise<void>
  saveMonthlyBudget: (monthKey: string, amountMinor: number, notes?: string) => Promise<MonthlyBudget>
  addCategory: (payload: { name: string; icon: string; allocated_amount_minor: number }) => Promise<Category>
  editCategory: (
    id: string,
    payload: Partial<Pick<Category, 'name' | 'icon' | 'allocated_amount_minor' | 'is_archived'>>
  ) => Promise<Category>
  removeCategory: (id: string, reassignToCategoryId: string | null) => Promise<void>
  addExpense: (payload: {
    category_id: string | null
    amount_minor: number
    expense_date: string
    description: string
  }) => Promise<Expense>
  editExpense: (
    id: string,
    payload: {
      category_id: string | null
      amount_minor: number
      expense_date: string
      description: string
    }
  ) => Promise<Expense>
  removeExpense: (id: string) => Promise<void>
  addIncome: (payload: {
    amount_minor: number
    income_date: string
    source: string
    description: string
  }) => Promise<Income>
  editIncome: (
    id: string,
    payload: {
      amount_minor: number
      income_date: string
      source: string
      description: string
    }
  ) => Promise<Income>
  removeIncome: (id: string) => Promise<void>
  addSavingsGoal: (payload: {
    name: string
    target_amount_minor: number
    target_date: string | null
  }) => Promise<SavingsGoal>
  editSavingsGoal: (
    id: string,
    payload: Partial<Pick<SavingsGoal, 'name' | 'target_amount_minor' | 'target_date' | 'is_archived'>>
  ) => Promise<SavingsGoal>
  removeSavingsGoal: (id: string) => Promise<void>
  addSavingsContribution: (payload: {
    goal_id: string
    amount_minor: number
    contribution_type: ContributionType
    contribution_date: string
    note: string
  }) => Promise<SavingsContribution>
  editSavingsContribution: (
    id: string,
    payload: Partial<Pick<SavingsContribution, 'amount_minor' | 'contribution_type' | 'contribution_date' | 'note'>>
  ) => Promise<SavingsContribution>
  removeSavingsContribution: (id: string) => Promise<void>
  saveOpeningBalance: (payload: {
    amount_minor: number
    effective_date: string
    note: string
  }) => Promise<OpeningBalance>
  recordBalanceCheck: (payload: {
    check_date: string
    actual_balance_minor: number
    note: string
  }) => Promise<BalanceCheck>
  removeBalanceCheck: (id: string) => Promise<void>
}

const EMPTY_SNAPSHOT: FinanceSnapshot = {
  monthly_budgets: [],
  categories: [],
  expenses: [],
  income: [],
  savings_goals: [],
  savings_contributions: [],
  opening_balances: [],
  balance_checks: [],
  financial_transactions: [],
}

const FinanceContext = createContext<FinanceContextValue | null>(null)

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const { user, preferences, currencyCode } = useAuth()
  const [snapshot, setSnapshot] = useState<FinanceSnapshot>(EMPTY_SNAPSHOT)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() => getCurrentMonthKey())
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((prev) => [...prev, { id, type, message }])
      setTimeout(() => {
        dismissToast(id)
      }, 4000)
    },
    [dismissToast]
  )

  const refreshData = useCallback(async () => {
    if (!user) {
      setSnapshot(EMPTY_SNAPSHOT)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await dataService.getSnapshot(user.id)
      setSnapshot(data)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load financial data.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    refreshData()
  }, [refreshData])

  const monthlySummary = useMemo(
    () =>
      calculateMonthlySummary({
        monthKey: selectedMonthKey,
        budgets: snapshot.monthly_budgets,
        categories: snapshot.categories,
        expenses: snapshot.expenses,
        income: snapshot.income,
      }),
    [selectedMonthKey, snapshot.monthly_budgets, snapshot.categories, snapshot.expenses, snapshot.income]
  )

  const categorySummaries = useMemo(
    () =>
      calculateCategorySummaries({
        monthKey: selectedMonthKey,
        categories: snapshot.categories,
        expenses: snapshot.expenses,
      }),
    [selectedMonthKey, snapshot.categories, snapshot.expenses]
  )

  const alerts = useMemo(
    () =>
      generateSpendingAlerts({
        monthlySummary,
        categorySummaries,
        currencyCode,
        enable80: preferences?.budget_alert_80 ?? true,
        enable100: preferences?.budget_alert_100 ?? true,
      }),
    [monthlySummary, categorySummaries, currencyCode, preferences?.budget_alert_80, preferences?.budget_alert_100]
  )

  const savingsProgress = useMemo(
    () => calculateSavingsGoalProgress(snapshot.savings_goals, snapshot.savings_contributions),
    [snapshot.savings_goals, snapshot.savings_contributions]
  )

  const expectedBalance = useMemo(
    () =>
      calculateExpectedBalance({
        openingBalances: snapshot.opening_balances,
        income: snapshot.income,
        expenses: snapshot.expenses,
        contributions: snapshot.savings_contributions,
      }),
    [snapshot.opening_balances, snapshot.income, snapshot.expenses, snapshot.savings_contributions]
  )

  const requireUser = () => {
    if (!user) throw new Error('You must be signed in.')
    return user.id
  }

  const saveMonthlyBudget = useCallback(
    async (monthKey: string, amountMinor: number, notes = '') => {
      const uid = requireUser()
      const saved = await dataService.upsertMonthlyBudget(uid, {
        month_key: monthKey,
        total_amount_minor: amountMinor,
        notes,
      })
      await refreshData()
      showToast('Monthly budget saved.')
      return saved
    },
    [refreshData, showToast, user]
  )

  const addCategory = useCallback(
    async (payload: { name: string; icon: string; allocated_amount_minor: number }) => {
      const uid = requireUser()
      const created = await dataService.createCategory(uid, {
        ...payload,
        sort_order: snapshot.categories.length + 1,
      })
      await refreshData()
      showToast(`Category "${created.name}" created.`)
      return created
    },
    [refreshData, showToast, snapshot.categories.length, user]
  )

  const editCategory = useCallback(
    async (
      id: string,
      payload: Partial<Pick<Category, 'name' | 'icon' | 'allocated_amount_minor' | 'is_archived'>>
    ) => {
      requireUser()
      const updated = await dataService.updateCategory(id, payload)
      await refreshData()
      showToast('Category updated.')
      return updated
    },
    [refreshData, showToast, user]
  )

  const removeCategory = useCallback(
    async (id: string, reassignToCategoryId: string | null) => {
      requireUser()
      const targetCat = reassignToCategoryId
        ? snapshot.categories.find((c) => c.id === reassignToCategoryId)
        : null
      await dataService.reassignCategoryExpenses(
        id,
        reassignToCategoryId,
        targetCat ? targetCat.name : 'Uncategorized'
      )
      await dataService.deleteCategory(id)
      await refreshData()
      showToast('Category deleted.')
    },
    [refreshData, showToast, snapshot.categories, user]
  )

  const addExpense = useCallback(
    async (payload: {
      category_id: string | null
      amount_minor: number
      expense_date: string
      description: string
    }) => {
      const uid = requireUser()
      const cat = payload.category_id
        ? snapshot.categories.find((c) => c.id === payload.category_id)
        : null
      const created = await dataService.createExpense(uid, {
        ...payload,
        category_name_snapshot: cat ? cat.name : 'Uncategorized',
        month_key: getMonthKeyFromDate(payload.expense_date),
      })
      await refreshData()
      showToast('Expense recorded.')
      return created
    },
    [refreshData, showToast, snapshot.categories, user]
  )

  const editExpense = useCallback(
    async (
      id: string,
      payload: {
        category_id: string | null
        amount_minor: number
        expense_date: string
        description: string
      }
    ) => {
      requireUser()
      const cat = payload.category_id
        ? snapshot.categories.find((c) => c.id === payload.category_id)
        : null
      const updated = await dataService.updateExpense(id, {
        ...payload,
        category_name_snapshot: cat ? cat.name : 'Uncategorized',
        month_key: getMonthKeyFromDate(payload.expense_date),
      })
      await refreshData()
      showToast('Expense updated.')
      return updated
    },
    [refreshData, showToast, snapshot.categories, user]
  )

  const removeExpense = useCallback(
    async (id: string) => {
      requireUser()
      await dataService.deleteExpense(id)
      await refreshData()
      showToast('Expense deleted.')
    },
    [refreshData, showToast, user]
  )

  const addIncome = useCallback(
    async (payload: {
      amount_minor: number
      income_date: string
      source: string
      description: string
    }) => {
      const uid = requireUser()
      const created = await dataService.createIncome(uid, {
        ...payload,
        month_key: getMonthKeyFromDate(payload.income_date),
      })
      await refreshData()
      showToast('Income recorded.')
      return created
    },
    [refreshData, showToast, user]
  )

  const editIncome = useCallback(
    async (
      id: string,
      payload: {
        amount_minor: number
        income_date: string
        source: string
        description: string
      }
    ) => {
      requireUser()
      const updated = await dataService.updateIncome(id, {
        ...payload,
        month_key: getMonthKeyFromDate(payload.income_date),
      })
      await refreshData()
      showToast('Income updated.')
      return updated
    },
    [refreshData, showToast, user]
  )

  const removeIncome = useCallback(
    async (id: string) => {
      requireUser()
      await dataService.deleteIncome(id)
      await refreshData()
      showToast('Income deleted.')
    },
    [refreshData, showToast, user]
  )

  const addSavingsGoal = useCallback(
    async (payload: { name: string; target_amount_minor: number; target_date: string | null }) => {
      const uid = requireUser()
      const created = await dataService.createSavingsGoal(uid, payload)
      await refreshData()
      showToast(`Savings goal "${created.name}" created.`)
      return created
    },
    [refreshData, showToast, user]
  )

  const editSavingsGoal = useCallback(
    async (
      id: string,
      payload: Partial<Pick<SavingsGoal, 'name' | 'target_amount_minor' | 'target_date' | 'is_archived'>>
    ) => {
      requireUser()
      const updated = await dataService.updateSavingsGoal(id, payload)
      await refreshData()
      showToast('Savings goal updated.')
      return updated
    },
    [refreshData, showToast, user]
  )

  const removeSavingsGoal = useCallback(
    async (id: string) => {
      requireUser()
      await dataService.deleteSavingsGoal(id)
      await refreshData()
      showToast('Savings goal deleted.')
    },
    [refreshData, showToast, user]
  )

  const addSavingsContribution = useCallback(
    async (payload: {
      goal_id: string
      amount_minor: number
      contribution_type: ContributionType
      contribution_date: string
      note: string
    }) => {
      const uid = requireUser()
      const created = await dataService.createSavingsContribution(uid, payload)
      await refreshData()
      showToast('Savings contribution saved.')
      return created
    },
    [refreshData, showToast, user]
  )

  const editSavingsContribution = useCallback(
    async (
      id: string,
      payload: Partial<Pick<SavingsContribution, 'amount_minor' | 'contribution_type' | 'contribution_date' | 'note'>>
    ) => {
      requireUser()
      const updated = await dataService.updateSavingsContribution(id, payload)
      await refreshData()
      showToast('Contribution updated.')
      return updated
    },
    [refreshData, showToast, user]
  )

  const removeSavingsContribution = useCallback(
    async (id: string) => {
      requireUser()
      await dataService.deleteSavingsContribution(id)
      await refreshData()
      showToast('Contribution deleted.')
    },
    [refreshData, showToast, user]
  )

  const saveOpeningBalance = useCallback(
    async (payload: { amount_minor: number; effective_date: string; note: string }) => {
      const uid = requireUser()
      const saved = await dataService.upsertOpeningBalance(uid, payload)
      await refreshData()
      showToast('Opening balance updated.')
      return saved
    },
    [refreshData, showToast, user]
  )

  const recordBalanceCheck = useCallback(
    async (payload: { check_date: string; actual_balance_minor: number; note: string }) => {
      const uid = requireUser()
      const expectedMinor = expectedBalance.expectedBalanceMinor
      const differenceMinor = payload.actual_balance_minor - expectedMinor
      const created = await dataService.createBalanceCheck(uid, {
        check_date: payload.check_date,
        expected_balance_minor: expectedMinor,
        actual_balance_minor: payload.actual_balance_minor,
        difference_minor: differenceMinor,
        note: payload.note,
      })
      await refreshData()
      showToast('Money Check recorded.')
      return created
    },
    [expectedBalance.expectedBalanceMinor, refreshData, showToast, user]
  )

  const removeBalanceCheck = useCallback(
    async (id: string) => {
      requireUser()
      await dataService.deleteBalanceCheck(id)
      await refreshData()
      showToast('Balance check deleted.')
    },
    [refreshData, showToast, user]
  )

  return (
    <FinanceContext.Provider
      value={{
        snapshot,
        loading,
        error,
        selectedMonthKey,
        setSelectedMonthKey,
        monthlySummary,
        categorySummaries,
        alerts,
        savingsProgress,
        expectedBalance,
        toasts,
        showToast,
        dismissToast,
        refreshData,
        saveMonthlyBudget,
        addCategory,
        editCategory,
        removeCategory,
        addExpense,
        editExpense,
        removeExpense,
        addIncome,
        editIncome,
        removeIncome,
        addSavingsGoal,
        editSavingsGoal,
        removeSavingsGoal,
        addSavingsContribution,
        editSavingsContribution,
        removeSavingsContribution,
        saveOpeningBalance,
        recordBalanceCheck,
        removeBalanceCheck,
      }}
    >
      {children}
    </FinanceContext.Provider>
  )
}

export function useFinance() {
  const ctx = useContext(FinanceContext)
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider')
  return ctx
}
