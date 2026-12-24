import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import type {
  AuthUser,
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
  UserPreferences,
  UserProfile,
} from '@/types/finance'

const LOCAL_TOKEN_KEY = 'mybudget_local_token'

function getLocalToken(): string | null {
  return localStorage.getItem(LOCAL_TOKEN_KEY)
}

function setLocalToken(token: string | null) {
  if (token) {
    localStorage.setItem(LOCAL_TOKEN_KEY, token)
  } else {
    localStorage.removeItem(LOCAL_TOKEN_KEY)
  }
}

async function localFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getLocalToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(path, { ...options, headers })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  return data as T
}

export const dataService = {
  isSupabaseMode(): boolean {
    return isSupabaseConfigured
  },

  async getSessionUser(): Promise<AuthUser | null> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.getUser()
      if (error || !data.user) return null
      const { data: profile } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('id', data.user.id)
        .maybeSingle()
      return {
        id: data.user.id,
        email: data.user.email ?? '',
        display_name:
          profile?.display_name ||
          (data.user.user_metadata?.display_name as string) ||
          data.user.email?.split('@')[0] ||
          'User',
      }
    }

    if (!getLocalToken()) return null
    try {
      const res = await localFetch<{ user: AuthUser }>('/api/auth/me')
      return res.user
    } catch {
      setLocalToken(null)
      return null
    }
  },

  async register(
    email: string,
    password: string,
    displayName: string
  ): Promise<{ user: AuthUser; needsEmailConfirmation: boolean }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } },
      })
      if (error) throw new Error(error.message)
      if (!data.user) throw new Error('Registration did not return a user.')
      return {
        user: {
          id: data.user.id,
          email: data.user.email ?? email,
          display_name: displayName || email.split('@')[0],
        },
        needsEmailConfirmation: !data.session,
      }
    }

    const res = await localFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName }),
    })
    setLocalToken(res.token)
    return { user: res.user, needsEmailConfirmation: false }
  },

  async login(email: string, password: string): Promise<AuthUser> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw new Error(error.message)
      if (!data.user) throw new Error('Login failed.')
      const { data: profile } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('id', data.user.id)
        .maybeSingle()
      return {
        id: data.user.id,
        email: data.user.email ?? email,
        display_name: profile?.display_name || email.split('@')[0],
      }
    }

    const res = await localFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    setLocalToken(res.token)
    return res.user
  },

  async logout(): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut()
      return
    }
    setLocalToken(null)
  },

  async resetPassword(email: string, newPassword?: string): Promise<string> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/login`,
      })
      if (error) throw new Error(error.message)
      return 'Password reset link sent to your email.'
    }

    const res = await localFetch<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, newPassword }),
    })
    return res.message
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw new Error(error.message)
      return
    }

    await localFetch('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    })
  },

  async getProfileAndPreferences(
    userId: string
  ): Promise<{ profile: UserProfile | null; preferences: UserPreferences | null }> {
    if (isSupabaseConfigured && supabase) {
      const [{ data: profile }, { data: preferences }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
        supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
      ])
      return { profile, preferences }
    }
    return localFetch('/api/profile')
  },

  async updateProfileAndPreferences(
    userId: string,
    payload: { display_name?: string; preferences?: Partial<UserPreferences> }
  ): Promise<{ profile: UserProfile | null; preferences: UserPreferences | null }> {
    if (isSupabaseConfigured && supabase) {
      if (payload.display_name !== undefined) {
        const { error } = await supabase
          .from('profiles')
          .update({ display_name: payload.display_name })
          .eq('id', userId)
        if (error) throw new Error(error.message)
      }
      if (payload.preferences) {
        const { error } = await supabase
          .from('user_preferences')
          .update(payload.preferences)
          .eq('user_id', userId)
        if (error) throw new Error(error.message)
      }
      return this.getProfileAndPreferences(userId)
    }

    return localFetch('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  async getSnapshot(userId: string): Promise<FinanceSnapshot> {
    if (isSupabaseConfigured && supabase) {
      const [
        monthly_budgets,
        categories,
        expenses,
        income,
        savings_goals,
        savings_contributions,
        opening_balances,
        balance_checks,
        financial_transactions,
      ] = await Promise.all([
        supabase.from('monthly_budgets').select('*').eq('user_id', userId),
        supabase.from('categories').select('*').eq('user_id', userId),
        supabase.from('expenses').select('*').eq('user_id', userId).order('expense_date', { ascending: false }),
        supabase.from('income').select('*').eq('user_id', userId).order('income_date', { ascending: false }),
        supabase.from('savings_goals').select('*').eq('user_id', userId),
        supabase.from('savings_contributions').select('*').eq('user_id', userId).order('contribution_date', { ascending: false }),
        supabase.from('opening_balances').select('*').eq('user_id', userId),
        supabase.from('balance_checks').select('*').eq('user_id', userId).order('check_date', { ascending: false }),
        supabase.from('financial_transactions').select('*').eq('user_id', userId).order('transaction_date', { ascending: false }),
      ])

      const firstError =
        monthly_budgets.error ||
        categories.error ||
        expenses.error ||
        income.error ||
        savings_goals.error ||
        savings_contributions.error ||
        opening_balances.error ||
        balance_checks.error ||
        financial_transactions.error

      if (firstError) throw new Error(firstError.message)

      return {
        monthly_budgets: monthly_budgets.data ?? [],
        categories: categories.data ?? [],
        expenses: expenses.data ?? [],
        income: income.data ?? [],
        savings_goals: savings_goals.data ?? [],
        savings_contributions: savings_contributions.data ?? [],
        opening_balances: opening_balances.data ?? [],
        balance_checks: balance_checks.data ?? [],
        financial_transactions: financial_transactions.data ?? [],
      }
    }

    return localFetch<FinanceSnapshot>('/api/data/snapshot')
  },

  async upsertMonthlyBudget(
    userId: string,
    payload: { month_key: string; total_amount_minor: number; notes?: string }
  ): Promise<MonthlyBudget> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('monthly_budgets')
        .upsert(
          {
            user_id: userId,
            month_key: payload.month_key,
            total_amount_minor: payload.total_amount_minor,
            notes: payload.notes ?? '',
          },
          { onConflict: 'user_id,month_key' }
        )
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }

    return localFetch<MonthlyBudget>('/api/table/monthly_budgets', {
      method: 'POST',
      body: JSON.stringify({
        month_key: payload.month_key,
        total_amount_minor: payload.total_amount_minor,
        notes: payload.notes ?? '',
      }),
    })
  },

  async createCategory(
    userId: string,
    payload: { name: string; icon: string; allocated_amount_minor: number; sort_order?: number }
  ): Promise<Category> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('categories')
        .insert({
          user_id: userId,
          name: payload.name,
          icon: payload.icon,
          allocated_amount_minor: payload.allocated_amount_minor,
          is_archived: false,
          sort_order: payload.sort_order ?? 0,
        })
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }

    return localFetch<Category>('/api/table/categories', {
      method: 'POST',
      body: JSON.stringify({
        name: payload.name,
        icon: payload.icon,
        allocated_amount_minor: payload.allocated_amount_minor,
        is_archived: false,
        sort_order: payload.sort_order ?? 0,
      }),
    })
  },

  async updateCategory(
    id: string,
    payload: Partial<Pick<Category, 'name' | 'icon' | 'allocated_amount_minor' | 'is_archived' | 'sort_order'>>
  ): Promise<Category> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('categories')
        .update(payload)
        .eq('id', id)
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }

    return localFetch<Category>(`/api/table/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  async deleteCategory(id: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('categories').delete().eq('id', id)
      if (error) throw new Error(error.message)
      return
    }
    await localFetch(`/api/table/categories/${id}`, { method: 'DELETE' })
  },

  async reassignCategoryExpenses(oldCategoryId: string, newCategoryId: string | null, newCategoryName: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('expenses')
        .update({ category_id: newCategoryId, category_name_snapshot: newCategoryName })
        .eq('category_id', oldCategoryId)
      if (error) throw new Error(error.message)
      return
    }

    // In local mode, snapshot update is done per expense
    const snap = await this.getSnapshot('')
    const matching = snap.expenses.filter((e) => e.category_id === oldCategoryId)
    await Promise.all(
      matching.map((e) =>
        localFetch(`/api/table/expenses/${e.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ category_id: newCategoryId, category_name_snapshot: newCategoryName }),
        })
      )
    )
  },

  async createExpense(
    userId: string,
    payload: {
      category_id: string | null
      category_name_snapshot: string
      amount_minor: number
      expense_date: string
      month_key: string
      description: string
    }
  ): Promise<Expense> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('expenses')
        .insert({ user_id: userId, ...payload })
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }
    return localFetch<Expense>('/api/table/expenses', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async updateExpense(
    id: string,
    payload: Partial<
      Pick<Expense, 'category_id' | 'category_name_snapshot' | 'amount_minor' | 'expense_date' | 'month_key' | 'description'>
    >
  ): Promise<Expense> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('expenses')
        .update(payload)
        .eq('id', id)
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }
    return localFetch<Expense>(`/api/table/expenses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  async deleteExpense(id: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('expenses').delete().eq('id', id)
      if (error) throw new Error(error.message)
      return
    }
    await localFetch(`/api/table/expenses/${id}`, { method: 'DELETE' })
  },

  async createIncome(
    userId: string,
    payload: {
      amount_minor: number
      income_date: string
      month_key: string
      source: string
      description: string
    }
  ): Promise<Income> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('income')
        .insert({ user_id: userId, ...payload })
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }
    return localFetch<Income>('/api/table/income', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async updateIncome(
    id: string,
    payload: Partial<Pick<Income, 'amount_minor' | 'income_date' | 'month_key' | 'source' | 'description'>>
  ): Promise<Income> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('income')
        .update(payload)
        .eq('id', id)
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }
    return localFetch<Income>(`/api/table/income/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  async deleteIncome(id: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('income').delete().eq('id', id)
      if (error) throw new Error(error.message)
      return
    }
    await localFetch(`/api/table/income/${id}`, { method: 'DELETE' })
  },

  async createSavingsGoal(
    userId: string,
    payload: { name: string; target_amount_minor: number; target_date: string | null }
  ): Promise<SavingsGoal> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('savings_goals')
        .insert({ user_id: userId, ...payload, is_archived: false })
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }
    return localFetch<SavingsGoal>('/api/table/savings_goals', {
      method: 'POST',
      body: JSON.stringify({ ...payload, is_archived: false }),
    })
  },

  async updateSavingsGoal(
    id: string,
    payload: Partial<Pick<SavingsGoal, 'name' | 'target_amount_minor' | 'target_date' | 'is_archived'>>
  ): Promise<SavingsGoal> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('savings_goals')
        .update(payload)
        .eq('id', id)
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }
    return localFetch<SavingsGoal>(`/api/table/savings_goals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  async deleteSavingsGoal(id: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('savings_goals').delete().eq('id', id)
      if (error) throw new Error(error.message)
      return
    }
    await localFetch(`/api/table/savings_goals/${id}`, { method: 'DELETE' })
  },

  async createSavingsContribution(
    userId: string,
    payload: {
      goal_id: string
      amount_minor: number
      contribution_type: ContributionType
      contribution_date: string
      note: string
    }
  ): Promise<SavingsContribution> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('savings_contributions')
        .insert({ user_id: userId, ...payload })
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }
    return localFetch<SavingsContribution>('/api/table/savings_contributions', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async updateSavingsContribution(
    id: string,
    payload: Partial<Pick<SavingsContribution, 'amount_minor' | 'contribution_type' | 'contribution_date' | 'note'>>
  ): Promise<SavingsContribution> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('savings_contributions')
        .update(payload)
        .eq('id', id)
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }
    return localFetch<SavingsContribution>(`/api/table/savings_contributions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  async deleteSavingsContribution(id: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('savings_contributions').delete().eq('id', id)
      if (error) throw new Error(error.message)
      return
    }
    await localFetch(`/api/table/savings_contributions/${id}`, { method: 'DELETE' })
  },

  async upsertOpeningBalance(
    userId: string,
    payload: { amount_minor: number; effective_date: string; note: string }
  ): Promise<OpeningBalance> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('opening_balances')
        .upsert({ user_id: userId, ...payload }, { onConflict: 'user_id' })
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }
    return localFetch<OpeningBalance>('/api/table/opening_balances', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async createBalanceCheck(
    userId: string,
    payload: {
      check_date: string
      expected_balance_minor: number
      actual_balance_minor: number
      difference_minor: number
      note: string
    }
  ): Promise<BalanceCheck> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('balance_checks')
        .insert({ user_id: userId, ...payload })
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data
    }
    return localFetch<BalanceCheck>('/api/table/balance_checks', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async deleteBalanceCheck(id: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('balance_checks').delete().eq('id', id)
      if (error) throw new Error(error.message)
      return
    }
    await localFetch(`/api/table/balance_checks/${id}`, { method: 'DELETE' })
  },
}
