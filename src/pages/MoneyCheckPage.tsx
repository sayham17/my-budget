import { useState } from 'react'
import { AlertTriangle, CheckCircle2, Scale, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Label } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/context/AuthContext'
import { useFinance } from '@/context/FinanceContext'
import { formatCurrency, formatDisplayDate, getCurrencyConfig, getTodayDateString, toMajorUnits, toMinorUnits } from '@/lib/format'

export function MoneyCheckPage() {
  const { currencyCode } = useAuth()
  const symbol = getCurrencyConfig(currencyCode).symbol
  const {
    snapshot,
    expectedBalance,
    saveOpeningBalance,
    recordBalanceCheck,
    removeBalanceCheck,
  } = useFinance()

  const [actualBalance, setActualBalance] = useState('')
  const [checkDate, setCheckDate] = useState(getTodayDateString())
  const [checkNote, setCheckNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [openingModalOpen, setOpeningModalOpen] = useState(false)
  const [openingAmount, setOpeningAmount] = useState(
    snapshot.opening_balances[0]
      ? String(toMajorUnits(snapshot.opening_balances[0].amount_minor))
      : '0'
  )
  const [openingDate, setOpeningDate] = useState(
    snapshot.opening_balances[0]?.effective_date ?? getTodayDateString()
  )
  const [openingNote, setOpeningNote] = useState(snapshot.opening_balances[0]?.note ?? '')
  const [savingOpening, setSavingOpening] = useState(false)

  const latestCheck = snapshot.balance_checks[0] ?? null

  const handleCheckSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setError(null)
    if (actualBalance.trim() === '') {
      setError('Please enter your actual available balance.')
      return
    }
    const actualMinor = toMinorUnits(actualBalance)
    setSubmitting(true)
    try {
      await recordBalanceCheck({
        check_date: checkDate,
        actual_balance_minor: actualMinor,
        note: checkNote.trim(),
      })
      setActualBalance('')
      setCheckNote('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Money Check.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSaveOpening = async (e: React.FormEvent) => {
    e.preventDefault()
    if (savingOpening) return
    setSavingOpening(true)
    try {
      await saveOpeningBalance({
        amount_minor: toMinorUnits(openingAmount || '0'),
        effective_date: openingDate,
        note: openingNote.trim(),
      })
      setOpeningModalOpen(false)
    } finally {
      setSavingOpening(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-white">
            Money Check
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
            Compare your expected balance with your actual cash or bank balance.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setOpeningAmount(
              snapshot.opening_balances[0]
                ? String(toMajorUnits(snapshot.opening_balances[0].amount_minor))
                : '0'
            )
            setOpeningModalOpen(true)
          }}
        >
          {expectedBalance.hasOpeningBalance ? 'Edit Opening Balance' : 'Set Opening Balance'}
        </Button>
      </div>

      {!expectedBalance.isComplete && (
        <div className="flex items-start gap-3 rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-3 text-xs sm:text-sm text-[#92400E] dark:text-[#FCD34D]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            This comparison is incomplete because you have not set an opening balance or recorded any income yet. Set your opening balance to get an accurate expected balance.
          </span>
        </div>
      )}

      {/* Expected Balance Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111827] text-white">
              <Scale className="h-4 w-4 text-[#34D399]" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#111827] dark:text-white">
                Expected Balance
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Calculated from your opening balance, income, expenses, and savings
              </p>
            </div>
          </div>

          <p className="text-3xl font-bold tabular-nums text-[#111827] dark:text-white">
            {formatCurrency(expectedBalance.expectedBalanceMinor, currencyCode)}
          </p>

          <div className="space-y-2 border-t border-[#E2E8F0] dark:border-slate-800 pt-3 text-xs">
            <div className="flex justify-between">
              <span className="text-[#64748B] dark:text-slate-400">Opening Balance</span>
              <span className="font-medium tabular-nums">
                {formatCurrency(expectedBalance.openingBalanceMinor, currencyCode)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B] dark:text-slate-400">+ Total Income</span>
              <span className="font-medium text-[#059669] dark:text-[#34D399] tabular-nums">
                +{formatCurrency(expectedBalance.totalIncomeMinor, currencyCode)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B] dark:text-slate-400">- Total Expenses</span>
              <span className="font-medium text-[#EF6461] tabular-nums">
                -{formatCurrency(expectedBalance.totalExpensesMinor, currencyCode)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B] dark:text-slate-400">- Net Savings Set Aside</span>
              <span className="font-medium tabular-nums">
                -{formatCurrency(expectedBalance.netSavingsMinor, currencyCode)}
              </span>
            </div>
          </div>
        </Card>

        {/* Record Check Form */}
        <Card className="p-5">
          <h2 className="text-base font-semibold text-[#111827] dark:text-white mb-1">
            Check Actual Balance
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mb-4">
            Count your actual cash & bank balance and enter it below.
          </p>

          <form onSubmit={handleCheckSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl bg-[#EF6461]/10 border border-[#EF6461]/30 px-3 py-2 text-xs text-[#EF6461]">
                {error}
              </div>
            )}
            <div>
              <Label htmlFor="actual-bal">Actual Available Balance ({symbol})</Label>
              <Input
                id="actual-bal"
                type="number"
                step="0.01"
                placeholder="e.g., 2000"
                value={actualBalance}
                onChange={(e) => setActualBalance(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="check-date">Date of Check</Label>
              <Input
                id="check-date"
                type="date"
                value={checkDate}
                onChange={(e) => setCheckDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="check-note">Note (optional)</Label>
              <Input
                id="check-note"
                placeholder="e.g., Wallet + bKash + Bank"
                value={checkNote}
                onChange={(e) => setCheckNote(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" loading={submitting}>
              Compare & Save Check
            </Button>
          </form>
        </Card>
      </div>

      {/* Latest Check Result */}
      {latestCheck && (
        <Card
          className={`p-5 border ${
            latestCheck.difference_minor === 0
              ? 'border-[#34D399]/40 bg-[#D1FAE5]/30 dark:bg-[#34D399]/10'
              : 'border-[#F59E0B]/40 bg-[#F59E0B]/5'
          }`}
        >
          <div className="flex items-start gap-3">
            {latestCheck.difference_minor === 0 ? (
              <CheckCircle2 className="h-5 w-5 text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-[#F59E0B] shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#111827] dark:text-white">
                {latestCheck.difference_minor === 0
                  ? 'Your balance matches! No missing money.'
                  : `There's a ${formatCurrency(Math.abs(latestCheck.difference_minor), currencyCode)} difference between your expected and actual balance. Review your recent transactions to find the reason.`}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                Checked on {formatDisplayDate(latestCheck.check_date)} · Expected{' '}
                {formatCurrency(latestCheck.expected_balance_minor, currencyCode)} · Actual{' '}
                {formatCurrency(latestCheck.actual_balance_minor, currencyCode)} · Difference{' '}
                {formatCurrency(latestCheck.difference_minor, currencyCode)}
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Previous Checks */}
      <Card className="p-5">
        <h2 className="text-base font-semibold text-[#111827] dark:text-white mb-3">
          Previous Balance Checks
        </h2>
        {snapshot.balance_checks.length === 0 ? (
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            No balance checks recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {snapshot.balance_checks.map((chk) => (
              <div key={chk.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-medium text-[#111827] dark:text-white tabular-nums">
                    Actual: {formatCurrency(chk.actual_balance_minor, currencyCode)} · Expected:{' '}
                    {formatCurrency(chk.expected_balance_minor, currencyCode)}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {formatDisplayDate(chk.check_date)}
                    {chk.note ? ` · ${chk.note}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-sm font-semibold tabular-nums ${
                      chk.difference_minor === 0
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#EF6461]'
                    }`}
                  >
                    {formatCurrency(chk.difference_minor, currencyCode)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeBalanceCheck(chk.id)}
                    aria-label="Delete balance check"
                    className="rounded-lg p-1.5 text-[#64748B] hover:text-[#EF6461] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Opening Balance Modal */}
      <Modal
        open={openingModalOpen}
        onClose={() => setOpeningModalOpen(false)}
        title="Opening Balance"
        subtitle="How much money did you start with before tracking in MyBudget?"
      >
        <form onSubmit={handleSaveOpening} className="space-y-4">
          <div>
            <Label htmlFor="opening-amount">Opening Balance ({symbol})</Label>
            <Input
              id="opening-amount"
              type="number"
              step="0.01"
              value={openingAmount}
              onChange={(e) => setOpeningAmount(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div>
            <Label htmlFor="opening-date">Effective Date</Label>
            <Input
              id="opening-date"
              type="date"
              value={openingDate}
              onChange={(e) => setOpeningDate(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="opening-note">Note (optional)</Label>
            <Input
              id="opening-note"
              placeholder="e.g., Cash + Bank starting balance"
              value={openingNote}
              onChange={(e) => setOpeningNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpeningModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingOpening}>
              Save Opening Balance
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
