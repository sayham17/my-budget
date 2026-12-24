export type ThemeMode = 'light' | 'dark'

export interface AuthUser {
  id: string
  email: string
  display_name: string
}

export interface UserProfile {
  id: string
  email: string
  display_name: string
  created_at: string
  updated_at: string
}

export interface UserPreferences {
  id: string
  user_id: string
  currency_code: string
  timezone: string
  theme: ThemeMode
  budget_alert_80: boolean
  budget_alert_100: boolean
  default_monthly_budget_minor: number
  created_at: string
  updated_at: string
}

export interface MonthlyBudget {
  id: string
  user_id: string
  month_key: string // YYYY-MM
  total_amount_minor: number
  notes: string
  created_at: string
  updated_at: string
}

export interface Category {
  id: string
  user_id: string
  name: string
  icon: string
  allocated_amount_minor: number
  is_archived: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export interface Expense {
  id: string
  user_id: string
  category_id: string | null
  category_name_snapshot: string
  amount_minor: number
  expense_date: string // YYYY-MM-DD
  month_key: string // YYYY-MM
  description: string
  created_at: string
  updated_at: string
}

export interface Income {
  id: string
  user_id: string
  amount_minor: number
  income_date: string // YYYY-MM-DD
  month_key: string // YYYY-MM
  source: string
  description: string
  created_at: string
  updated_at: string
}

export interface SavingsGoal {
  id: string
  user_id: string
  name: string
  target_amount_minor: number
  target_date: string | null
  is_archived: boolean
  created_at: string
  updated_at: string
}

export type ContributionType = 'deposit' | 'withdrawal' | 'correction'

export interface SavingsContribution {
  id: string
  user_id: string
  goal_id: string
  amount_minor: number
  contribution_type: ContributionType
  contribution_date: string // YYYY-MM-DD
  note: string
  created_at: string
  updated_at: string
}

export interface OpeningBalance {
  id: string
  user_id: string
  amount_minor: number
  effective_date: string
  note: string
  created_at: string
  updated_at: string
}

export interface BalanceCheck {
  id: string
  user_id: string
  check_date: string
  expected_balance_minor: number
  actual_balance_minor: number
  difference_minor: number
  note: string
  created_at: string
  updated_at: string
}

export type LedgerEntryType =
  | 'opening_balance'
  | 'income'
  | 'expense'
  | 'savings_deposit'
  | 'savings_withdrawal'

export interface FinancialTransaction {
  id: string
  user_id: string
  entry_type: LedgerEntryType
  reference_id: string | null
  amount_minor: number
  transaction_date: string
  month_key: string
  description: string
  created_at: string
  updated_at: string
}

export interface FinanceSnapshot {
  monthly_budgets: MonthlyBudget[]
  categories: Category[]
  expenses: Expense[]
  income: Income[]
  savings_goals: SavingsGoal[]
  savings_contributions: SavingsContribution[]
  opening_balances: OpeningBalance[]
  balance_checks: BalanceCheck[]
  financial_transactions: FinancialTransaction[]
}
