import { useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useFinance } from '@/context/FinanceContext'
import { Button } from '@/components/ui/Button'
import { Input, Label, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { formatMonthLabel, getCurrencyConfig, getTodayDateString, toMajorUnits, toMinorUnits } from '@/lib/format'
import type { Expense, Income } from '@/types/finance'

export function ExpenseModal({
  open,
  onClose,
  editing,
}: {
  open: boolean
  onClose: () => void
  editing?: Expense | null
}) {
  const { snapshot, addExpense, editExpense } = useFinance()
  const { currencyCode } = useAuth()
  const symbol = getCurrencyConfig(currencyCode).symbol

  const activeCategories = snapshot.categories.filter((c) => !c.is_archived)

  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [expenseDate, setExpenseDate] = useState(getTodayDateString())
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    if (editing) {
      setAmount(String(toMajorUnits(editing.amount_minor)))
      setCategoryId(editing.category_id ?? '')
      setExpenseDate(editing.expense_date)
      setDescription(editing.description)
    } else {
      setAmount('')
      setCategoryId(activeCategories[0]?.id ?? '')
      setExpenseDate(getTodayDateString())
      setDescription('')
    }
  }, [open, editing])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setError(null)

    const minor = toMinorUnits(amount)
    if (minor <= 0) {
      setError('Please enter an amount greater than 0.')
      return
    }
    if (!expenseDate) {
      setError('Please select a date.')
      return
    }
    if (activeCategories.length > 0 && !categoryId) {
      setError('Please select a category.')
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        category_id: categoryId || null,
        amount_minor: minor,
        expense_date: expenseDate,
        description: description.trim(),
      }
      if (editing) {
        await editExpense(editing.id, payload)
      } else {
        await addExpense(payload)
      }
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Expense' : 'Add Expense'}
      subtitle="Record where your money went."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-[#EF6461]/10 border border-[#EF6461]/30 px-3 py-2 text-xs text-[#EF6461]">
            {error}
          </div>
        )}

        <div>
          <Label htmlFor="expense-amount">Amount ({symbol})</Label>
          <Input
            id="expense-amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div>
          <Label htmlFor="expense-category">Category</Label>
          {activeCategories.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-slate-400 rounded-xl border border-dashed border-[#E2E8F0] dark:border-slate-700 p-3">
              No categories yet. This expense will be saved as Uncategorized, or create a category first.
            </p>
          ) : (
            <Select
              id="expense-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
            >
              {activeCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </div>

        <div>
          <Label htmlFor="expense-date">Date</Label>
          <Input
            id="expense-date"
            type="date"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            required
          />
        </div>

        <div>
          <Label htmlFor="expense-description">Description (optional)</Label>
          <Input
            id="expense-description"
            type="text"
            placeholder="e.g., Lunch, Rickshaw fare, Groceries"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {editing ? 'Save Changes' : 'Save Expense'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function IncomeModal({
  open,
  onClose,
  editing,
}: {
  open: boolean
  onClose: () => void
  editing?: Income | null
}) {
  const { addIncome, editIncome } = useFinance()
  const { currencyCode } = useAuth()
  const symbol = getCurrencyConfig(currencyCode).symbol

  const [amount, setAmount] = useState('')
  const [source, setSource] = useState('Salary')
  const [incomeDate, setIncomeDate] = useState(getTodayDateString())
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    if (editing) {
      setAmount(String(toMajorUnits(editing.amount_minor)))
      setSource(editing.source)
      setIncomeDate(editing.income_date)
      setDescription(editing.description)
    } else {
      setAmount('')
      setSource('Salary')
      setIncomeDate(getTodayDateString())
      setDescription('')
    }
  }, [open, editing])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setError(null)

    const minor = toMinorUnits(amount)
    if (minor <= 0) {
      setError('Please enter an amount greater than 0.')
      return
    }
    if (!incomeDate) {
      setError('Please select a date.')
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        amount_minor: minor,
        income_date: incomeDate,
        source: source.trim() || 'Income',
        description: description.trim(),
      }
      if (editing) {
        await editIncome(editing.id, payload)
      } else {
        await addIncome(payload)
      }
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save income.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Income' : 'Add Income'}
      subtitle="Income is tracked separately from your monthly spending budget."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-[#EF6461]/10 border border-[#EF6461]/30 px-3 py-2 text-xs text-[#EF6461]">
            {error}
          </div>
        )}

        <div>
          <Label htmlFor="income-amount">Amount ({symbol})</Label>
          <Input
            id="income-amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div>
          <Label htmlFor="income-source">Source</Label>
          <Input
            id="income-source"
            type="text"
            placeholder="e.g., Salary, Freelance, Allowance"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            required
          />
        </div>

        <div>
          <Label htmlFor="income-date">Date</Label>
          <Input
            id="income-date"
            type="date"
            value={incomeDate}
            onChange={(e) => setIncomeDate(e.target.value)}
            required
          />
        </div>

        <div>
          <Label htmlFor="income-description">Note (optional)</Label>
          <Input
            id="income-description"
            type="text"
            placeholder="Optional note"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {editing ? 'Save Changes' : 'Save Income'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function MonthlyBudgetModal({
  open,
  onClose,
  monthKey,
}: {
  open: boolean
  onClose: () => void
  monthKey: string
}) {
  const { snapshot, saveMonthlyBudget } = useFinance()
  const { currencyCode } = useAuth()
  const symbol = getCurrencyConfig(currencyCode).symbol

  const existing = snapshot.monthly_budgets.find((b) => b.month_key === monthKey)
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setAmount(existing ? String(toMajorUnits(existing.total_amount_minor)) : '')
    setNotes(existing?.notes ?? '')
  }, [open, existing, monthKey])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setError(null)

    const minor = toMinorUnits(amount)
    if (minor < 0 || amount.trim() === '') {
      setError('Please enter a valid budget amount (0 or higher).')
      return
    }

    setSubmitting(true)
    try {
      await saveMonthlyBudget(monthKey, minor, notes.trim())
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save monthly budget.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Monthly Budget — ${formatMonthLabel(monthKey)}`}
      subtitle="Set or adjust your spending limit. Historical transactions are never changed."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-[#EF6461]/10 border border-[#EF6461]/30 px-3 py-2 text-xs text-[#EF6461]">
            {error}
          </div>
        )}

        <div>
          <Label htmlFor="monthly-budget-amount">Monthly Budget ({symbol})</Label>
          <Input
            id="monthly-budget-amount"
            type="number"
            step="0.01"
            min="0"
            placeholder="e.g., 5000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div>
          <Label htmlFor="monthly-budget-notes">Note (optional)</Label>
          <Input
            id="monthly-budget-notes"
            type="text"
            placeholder="e.g., December living budget"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Save Budget
          </Button>
        </div>
      </form>
    </Modal>
  )
}
