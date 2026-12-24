import { useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import { ExpenseModal, IncomeModal } from '@/components/modals/QuickModals'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { Input, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/context/AuthContext'
import { useFinance } from '@/context/FinanceContext'
import { getSafeDateSortValue } from '@/lib/financeEngine'
import { formatCurrency, formatDisplayDate, formatMonthLabel } from '@/lib/format'
import type { Expense, Income } from '@/types/finance'

type TxItem =
  | {
      id: string
      type: 'expense'
      date: string
      monthKey: string
      amountMinor: number
      title: string
      categoryLabel: string
      categoryId: string | null
      icon: string
      raw: Expense
    }
  | {
      id: string
      type: 'income'
      date: string
      monthKey: string
      amountMinor: number
      title: string
      categoryLabel: string
      categoryId: null
      icon: 'TrendingUp'
      raw: Income
    }

export function ExpensesPage() {
  const { currencyCode } = useAuth()
  const { snapshot, selectedMonthKey, removeExpense, removeIncome } = useFinance()

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all')
  const [monthFilter, setMonthFilter] = useState<string>(selectedMonthKey)
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'>('date-desc')

  const [expenseModalOpen, setExpenseModalOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [incomeModalOpen, setIncomeModalOpen] = useState(false)
  const [editingIncome, setEditingIncome] = useState<Income | null>(null)
  const [deletingItem, setDeletingItem] = useState<TxItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  const availableMonths = useMemo(() => {
    const set = new Set<string>([selectedMonthKey])
    for (const e of snapshot.expenses) set.add(e.month_key)
    for (const i of snapshot.income) set.add(i.month_key)
    return Array.from(set).sort().reverse()
  }, [snapshot.expenses, snapshot.income, selectedMonthKey])

  const filteredItems = useMemo(() => {
    const expItems: TxItem[] = snapshot.expenses.map((e) => ({
      id: e.id,
      type: 'expense',
      date: e.expense_date,
      monthKey: e.month_key,
      amountMinor: e.amount_minor,
      title: e.description || e.category_name_snapshot || 'Expense',
      categoryLabel: e.category_name_snapshot || 'Uncategorized',
      categoryId: e.category_id,
      icon: snapshot.categories.find((c) => c.id === e.category_id)?.icon ?? 'Wallet',
      raw: e,
    }))

    const incItems: TxItem[] = snapshot.income.map((i) => ({
      id: i.id,
      type: 'income',
      date: i.income_date,
      monthKey: i.month_key,
      amountMinor: i.amount_minor,
      title: i.description || i.source || 'Income',
      categoryLabel: i.source || 'Income',
      categoryId: null,
      icon: 'TrendingUp',
      raw: i,
    }))

    const q = search.trim().toLowerCase()

    return [...expItems, ...incItems]
      .filter((item) => {
        if (typeFilter !== 'all' && item.type !== typeFilter) return false
        if (monthFilter !== 'all' && item.monthKey !== monthFilter) return false
        if (categoryFilter !== 'all') {
          if (item.type !== 'expense') return false
          if (categoryFilter === 'uncategorized' && item.categoryId !== null) return false
          if (categoryFilter !== 'uncategorized' && item.categoryId !== categoryFilter) return false
        }
        if (startDate && item.date < startDate) return false
        if (endDate && item.date > endDate) return false
        if (q) {
          const hay = `${item.title} ${item.categoryLabel}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => {
        if (sortBy === 'date-desc') return getSafeDateSortValue(b.date) - getSafeDateSortValue(a.date)
        if (sortBy === 'date-asc') return getSafeDateSortValue(a.date) - getSafeDateSortValue(b.date)
        if (sortBy === 'amount-desc') return b.amountMinor - a.amountMinor
        return a.amountMinor - b.amountMinor
      })
  }, [
    snapshot.expenses,
    snapshot.income,
    snapshot.categories,
    typeFilter,
    monthFilter,
    categoryFilter,
    startDate,
    endDate,
    search,
    sortBy,
  ])

  const totals = useMemo(() => {
    let expensesMinor = 0
    let incomeMinor = 0
    for (const item of filteredItems) {
      if (item.type === 'expense') expensesMinor += item.amountMinor
      else incomeMinor += item.amountMinor
    }
    return { expensesMinor, incomeMinor }
  }, [filteredItems])

  const confirmDelete = async () => {
    if (!deletingItem || deleting) return
    setDeleting(true)
    try {
      if (deletingItem.type === 'expense') {
        await removeExpense(deletingItem.id)
      } else {
        await removeIncome(deletingItem.id)
      }
      setDeletingItem(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-white">
            Transactions & Expenses
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
            Search, filter, edit, and manage all expenses and income.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditingIncome(null)
              setIncomeModalOpen(true)
            }}
          >
            <ArrowDownLeft className="h-4 w-4 text-[#34D399]" />
            <span>Add Income</span>
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingExpense(null)
              setExpenseModalOpen(true)
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Add Expense</span>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-3" />
            <Input
              placeholder="Search description or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
              aria-label="Search transactions"
            />
          </div>

          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | 'expense' | 'income')}
            aria-label="Filter by type"
          >
            <option value="all">All Types</option>
            <option value="expense">Expenses Only</option>
            <option value="income">Income Only</option>
          </Select>

          <Select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter by month"
          >
            <option value="all">All Months</option>
            {availableMonths.map((mk) => (
              <option key={mk} value={mk}>
                {formatMonthLabel(mk)}
              </option>
            ))}
          </Select>

          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="all">All Categories</option>
            <option value="uncategorized">Uncategorized</option>
            {snapshot.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
            title="Start date"
          />
          <Input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="End date"
            title="End date"
          />
          <Select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc')
            }
            aria-label="Sort transactions"
          >
            <option value="date-desc">Newest First</option>
            <option value="date-asc">Oldest First</option>
            <option value="amount-desc">Highest Amount</option>
            <option value="amount-asc">Lowest Amount</option>
          </Select>
        </div>
      </Card>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Filtered Expenses</p>
          <p className="mt-1 text-lg font-bold text-[#111827] dark:text-white tabular-nums">
            {formatCurrency(totals.expensesMinor, currencyCode)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Filtered Income</p>
          <p className="mt-1 text-lg font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
            {formatCurrency(totals.incomeMinor, currencyCode)}
          </p>
        </Card>
      </div>

      {/* Transaction List */}
      <Card className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
        {filteredItems.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-[#111827] dark:text-white">
              No matching transactions
            </p>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Try adjusting your filters or add a new expense.
            </p>
          </div>
        ) : (
          filteredItems.map((item) => (
            <div
              key={`${item.type}-${item.id}`}
              className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    item.type === 'income'
                      ? 'bg-[#D1FAE5] dark:bg-[#34D399]/20 text-[#059669] dark:text-[#34D399]'
                      : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#111827] dark:text-slate-200'
                  }`}
                >
                  {item.type === 'income' ? (
                    <TrendingUp className="h-4 w-4" />
                  ) : (
                    <CategoryIcon name={item.icon} className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#111827] dark:text-white">
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-[#64748B] dark:text-slate-400">
                    {item.categoryLabel} · {formatDisplayDate(item.date)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-1">
                  {item.type === 'income' ? (
                    <ArrowDownLeft className="h-3.5 w-3.5 text-[#34D399]" />
                  ) : (
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#64748B]" />
                  )}
                  <span
                    className={`text-sm font-semibold tabular-nums ${
                      item.type === 'income'
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#111827] dark:text-white'
                    }`}
                  >
                    {item.type === 'income' ? '+' : '-'}
                    {formatCurrency(item.amountMinor, currencyCode)}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Edit transaction"
                    onClick={() => {
                      if (item.type === 'expense') {
                        setEditingExpense(item.raw)
                        setExpenseModalOpen(true)
                      } else {
                        setEditingIncome(item.raw)
                        setIncomeModalOpen(true)
                      }
                    }}
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-white cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete transaction"
                    onClick={() => setDeletingItem(item)}
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#EF6461]/10 hover:text-[#EF6461] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </Card>

      <ExpenseModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        editing={editingExpense}
      />
      <IncomeModal
        open={incomeModalOpen}
        onClose={() => setIncomeModalOpen(false)}
        editing={editingIncome}
      />

      <Modal
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        title="Delete Transaction"
        subtitle="This will permanently remove the transaction and update your totals."
      >
        <div className="space-y-4">
          <p className="text-sm text-[#111827] dark:text-slate-200">
            Are you sure you want to delete{' '}
            <span className="font-semibold">{deletingItem?.title}</span> (
            {deletingItem ? formatCurrency(deletingItem.amountMinor, currencyCode) : ''})?
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeletingItem(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={deleting} onClick={confirmDelete}>
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
