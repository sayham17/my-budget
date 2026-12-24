import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Pencil, Plus } from 'lucide-react'
import { MonthlyBudgetModal } from '@/components/modals/QuickModals'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Label } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { useAuth } from '@/context/AuthContext'
import { useFinance } from '@/context/FinanceContext'
import { calculateMonthlySummary } from '@/lib/financeEngine'
import { formatCurrency, formatMonthLabel, getCurrentMonthKey, getCurrencyConfig, toMinorUnits } from '@/lib/format'

export function MonthlyHistoryPage() {
  const { currencyCode } = useAuth()
  const symbol = getCurrencyConfig(currencyCode).symbol
  const { snapshot, setSelectedMonthKey, saveMonthlyBudget } = useFinance()
  const navigate = useNavigate()

  const [editingMonth, setEditingMonth] = useState<string | null>(null)
  const [newMonthModal, setNewMonthModal] = useState(false)
  const [newMonthKey, setNewMonthKey] = useState(getCurrentMonthKey())
  const [newMonthAmount, setNewMonthAmount] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const months = useMemo(() => {
    const keys = new Set<string>([getCurrentMonthKey()])
    for (const b of snapshot.monthly_budgets) keys.add(b.month_key)
    for (const e of snapshot.expenses) keys.add(e.month_key)
    for (const i of snapshot.income) keys.add(i.month_key)
    return Array.from(keys).sort().reverse()
  }, [snapshot.monthly_budgets, snapshot.expenses, snapshot.income])

  const handleCreateFutureBudget = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting || !newMonthKey) return
    setSubmitting(true)
    try {
      await saveMonthlyBudget(newMonthKey, toMinorUnits(newMonthAmount || '0'))
      setNewMonthModal(false)
      setNewMonthAmount('')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-white">
            Monthly History
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
            Review past months or set budgets for upcoming months.
          </p>
        </div>

        <Button size="sm" onClick={() => setNewMonthModal(true)}>
          <Plus className="h-4 w-4" />
          <span>Set Month Budget</span>
        </Button>
      </div>

      <div className="space-y-3">
        {months.map((mk) => {
          const summary = calculateMonthlySummary({
            monthKey: mk,
            budgets: snapshot.monthly_budgets,
            categories: snapshot.categories,
            expenses: snapshot.expenses,
            income: snapshot.income,
          })

          return (
            <Card key={mk} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#111827] dark:text-white">
                    <CalendarDays className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#111827] dark:text-white">
                      {formatMonthLabel(mk)}
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                      {summary.transactionCount} expense{summary.transactionCount === 1 ? '' : 's'} ·
                      Income {formatCurrency(summary.totalIncomeMinor, currencyCode)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingMonth(mk)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit Budget</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setSelectedMonthKey(mk)
                      navigate('/')
                    }}
                  >
                    Open
                  </Button>
                </div>
              </div>

              <ProgressBar percentage={summary.usagePercentage} />

              <div className="grid grid-cols-3 gap-3 text-xs tabular-nums">
                <div>
                  <span className="text-[#64748B] dark:text-slate-400">Budget: </span>
                  <span className="font-semibold text-[#111827] dark:text-white">
                    {formatCurrency(summary.budgetMinor, currencyCode)}
                  </span>
                </div>
                <div>
                  <span className="text-[#64748B] dark:text-slate-400">Spent: </span>
                  <span className="font-semibold text-[#111827] dark:text-white">
                    {formatCurrency(summary.totalSpentMinor, currencyCode)}
                  </span>
                </div>
                <div className="text-right">
                  <span
                    className={`font-semibold ${
                      summary.remainingMinor < 0
                        ? 'text-[#EF6461]'
                        : 'text-[#059669] dark:text-[#34D399]'
                    }`}
                  >
                    {formatCurrency(summary.remainingMinor, currencyCode)} left
                  </span>
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      {editingMonth && (
        <MonthlyBudgetModal
          open={Boolean(editingMonth)}
          onClose={() => setEditingMonth(null)}
          monthKey={editingMonth}
        />
      )}

      <Modal
        open={newMonthModal}
        onClose={() => setNewMonthModal(false)}
        title="Set Budget for Any Month"
        subtitle="Plan ahead for future months or record a past month's budget."
      >
        <form onSubmit={handleCreateFutureBudget} className="space-y-4">
          <div>
            <Label htmlFor="future-month">Month</Label>
            <Input
              id="future-month"
              type="month"
              value={newMonthKey}
              onChange={(e) => setNewMonthKey(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="future-amount">Monthly Budget ({symbol})</Label>
            <Input
              id="future-amount"
              type="number"
              step="0.01"
              min="0"
              placeholder="5000"
              value={newMonthAmount}
              onChange={(e) => setNewMonthAmount(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setNewMonthModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Budget
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
