import { useState } from 'react'
import { Archive, ArchiveRestore, Info, Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Label, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { useAuth } from '@/context/AuthContext'
import { useFinance } from '@/context/FinanceContext'
import { formatCurrency, formatDisplayDate, getCurrencyConfig, getTodayDateString, toMajorUnits, toMinorUnits } from '@/lib/format'
import type { ContributionType, SavingsGoal } from '@/types/finance'

export function SavingsPage() {
  const { currencyCode } = useAuth()
  const symbol = getCurrencyConfig(currencyCode).symbol
  const {
    snapshot,
    savingsProgress,
    addSavingsGoal,
    editSavingsGoal,
    removeSavingsGoal,
    addSavingsContribution,
    removeSavingsContribution,
  } = useFinance()

  const [showArchived, setShowArchived] = useState(false)
  const [goalModalOpen, setGoalModalOpen] = useState(false)
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null)
  const [goalName, setGoalName] = useState('')
  const [targetAmount, setTargetAmount] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [goalSubmitting, setGoalSubmitting] = useState(false)
  const [goalError, setGoalError] = useState<string | null>(null)

  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null)
  const [contribAmount, setContribAmount] = useState('')
  const [contribType, setContribType] = useState<ContributionType>('deposit')
  const [contribDate, setContribDate] = useState(getTodayDateString())
  const [contribNote, setContribNote] = useState('')
  const [contribSubmitting, setContribSubmitting] = useState(false)
  const [contribError, setContribError] = useState<string | null>(null)

  const [deleteGoalTarget, setDeleteGoalTarget] = useState<SavingsGoal | null>(null)

  const visibleGoals = savingsProgress.filter((p) =>
    showArchived ? true : !p.goal.is_archived
  )

  const totalSavedMinor = savingsProgress
    .filter((p) => !p.goal.is_archived)
    .reduce((sum, p) => sum + p.savedMinor, 0)

  const openCreateGoal = () => {
    setEditingGoal(null)
    setGoalName('')
    setTargetAmount('')
    setTargetDate('')
    setGoalError(null)
    setGoalModalOpen(true)
  }

  const openEditGoal = (g: SavingsGoal) => {
    setEditingGoal(g)
    setGoalName(g.name)
    setTargetAmount(String(toMajorUnits(g.target_amount_minor)))
    setTargetDate(g.target_date ?? '')
    setGoalError(null)
    setGoalModalOpen(true)
  }

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (goalSubmitting) return
    setGoalError(null)
    const minor = toMinorUnits(targetAmount)
    if (!goalName.trim()) {
      setGoalError('Goal name is required.')
      return
    }
    if (minor <= 0) {
      setGoalError('Target amount must be greater than 0.')
      return
    }
    setGoalSubmitting(true)
    try {
      const payload = {
        name: goalName.trim(),
        target_amount_minor: minor,
        target_date: targetDate || null,
      }
      if (editingGoal) {
        await editSavingsGoal(editingGoal.id, payload)
      } else {
        await addSavingsGoal(payload)
      }
      setGoalModalOpen(false)
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Failed to save goal.')
    } finally {
      setGoalSubmitting(false)
    }
  }

  const openContribModal = (g: SavingsGoal, type: ContributionType = 'deposit') => {
    setContribGoal(g)
    setContribType(type)
    setContribAmount('')
    setContribDate(getTodayDateString())
    setContribNote('')
    setContribError(null)
  }

  const handleSaveContrib = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!contribGoal || contribSubmitting) return
    setContribError(null)
    const minor = toMinorUnits(contribAmount)
    if (minor <= 0) {
      setContribError('Amount must be greater than 0.')
      return
    }
    setContribSubmitting(true)
    try {
      await addSavingsContribution({
        goal_id: contribGoal.id,
        amount_minor: minor,
        contribution_type: contribType,
        contribution_date: contribDate,
        note: contribNote.trim(),
      })
      setContribGoal(null)
    } catch (err) {
      setContribError(err instanceof Error ? err.message : 'Failed to save contribution.')
    } finally {
      setContribSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-white">
            Savings Goals
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
            Set targets and track your savings separately from daily spending.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? 'Hide Archived' : 'Show Archived'}
          </Button>
          <Button size="sm" onClick={openCreateGoal}>
            <Plus className="h-4 w-4" />
            <span>New Goal</span>
          </Button>
        </div>
      </div>

      {/* Total Saved Banner */}
      <div className="rounded-2xl bg-[#111827] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#34D399]/20 text-[#34D399]">
            <PiggyBank className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 uppercase tracking-wider">Total Active Savings</p>
            <p className="text-2xl sm:text-3xl font-bold text-[#34D399] tabular-nums">
              {formatCurrency(totalSavedMinor, currencyCode)}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2 rounded-xl bg-white/5 px-3.5 py-2.5 text-xs text-slate-300 max-w-md">
          <Info className="h-4 w-4 text-[#34D399] shrink-0 mt-0.5" />
          <span>
            Savings contributions are tracked separately from expenses and reduce your available cash balance in Money Check.
          </span>
        </div>
      </div>

      {visibleGoals.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#111827] dark:text-white">
            No savings goals yet
          </p>
          <p className="text-xs text-[#64748B] dark:text-slate-400 max-w-md mx-auto">
            Create a goal like "Buy a laptop" or "Emergency Fund" and add contributions whenever you set money aside.
          </p>
          <Button size="sm" onClick={openCreateGoal}>
            Create Savings Goal
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleGoals.map(({ goal, savedMinor, remainingMinor, percentage }) => {
            const contribs = snapshot.savings_contributions
              .filter((c) => c.goal_id === goal.id)
              .slice(0, 4)

            return (
              <Card key={goal.id} className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-[#111827] dark:text-white">
                        {goal.name}
                      </h3>
                      {goal.is_archived && (
                        <span className="rounded-md bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5 text-[10px] font-medium">
                          Archived
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      Target: {formatCurrency(goal.target_amount_minor, currencyCode)}
                      {goal.target_date ? ` · By ${formatDisplayDate(goal.target_date)}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditGoal(goal)}
                      aria-label={`Edit ${goal.name}`}
                      className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => editSavingsGoal(goal.id, { is_archived: !goal.is_archived })}
                      aria-label={goal.is_archived ? 'Restore goal' : 'Archive goal'}
                      className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {goal.is_archived ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteGoalTarget(goal)}
                      aria-label={`Delete ${goal.name}`}
                      className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#EF6461]/10 hover:text-[#EF6461] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="font-semibold text-[#059669] dark:text-[#34D399]">
                      Saved: {formatCurrency(savedMinor, currencyCode)} ({percentage}%)
                    </span>
                    <span className="text-[#64748B] dark:text-slate-400">
                      {remainingMinor > 0
                        ? `${formatCurrency(remainingMinor, currencyCode)} left`
                        : 'Goal reached!'}
                    </span>
                  </div>
                  <ProgressBar percentage={percentage} />
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => openContribModal(goal, 'deposit')}
                  >
                    Add Savings
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openContribModal(goal, 'withdrawal')}
                  >
                    Withdraw
                  </Button>
                </div>

                {contribs.length > 0 && (
                  <div className="border-t border-[#E2E8F0] dark:border-slate-800 pt-3 space-y-2">
                    <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                      Recent Activity
                    </p>
                    {contribs.map((c) => (
                      <div key={c.id} className="flex items-center justify-between text-xs">
                        <span className="text-[#64748B] dark:text-slate-400 truncate">
                          {formatDisplayDate(c.contribution_date)}
                          {c.note ? ` · ${c.note}` : ''}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-medium tabular-nums ${
                              c.contribution_type === 'withdrawal'
                                ? 'text-[#EF6461]'
                                : 'text-[#059669] dark:text-[#34D399]'
                            }`}
                          >
                            {c.contribution_type === 'withdrawal' ? '-' : '+'}
                            {formatCurrency(c.amount_minor, currencyCode)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeSavingsContribution(c.id)}
                            aria-label="Delete contribution"
                            className="text-[#64748B] hover:text-[#EF6461] cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      {/* Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Edit Savings Goal' : 'New Savings Goal'}
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          {goalError && (
            <div className="rounded-xl bg-[#EF6461]/10 border border-[#EF6461]/30 px-3 py-2 text-xs text-[#EF6461]">
              {goalError}
            </div>
          )}
          <div>
            <Label htmlFor="goal-name">Goal Name</Label>
            <Input
              id="goal-name"
              placeholder="e.g., Buy a laptop"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div>
            <Label htmlFor="goal-target">Target Amount ({symbol})</Label>
            <Input
              id="goal-target"
              type="number"
              step="0.01"
              min="1"
              placeholder="50000"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="goal-date">Target Date (optional)</Label>
            <Input
              id="goal-date"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setGoalModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={goalSubmitting}>
              Save Goal
            </Button>
          </div>
        </form>
      </Modal>

      {/* Contribution Modal */}
      <Modal
        open={Boolean(contribGoal)}
        onClose={() => setContribGoal(null)}
        title={`${contribType === 'withdrawal' ? 'Withdraw from' : 'Add Savings to'} ${contribGoal?.name ?? ''}`}
      >
        <form onSubmit={handleSaveContrib} className="space-y-4">
          {contribError && (
            <div className="rounded-xl bg-[#EF6461]/10 border border-[#EF6461]/30 px-3 py-2 text-xs text-[#EF6461]">
              {contribError}
            </div>
          )}
          <div>
            <Label htmlFor="contrib-type">Type</Label>
            <Select
              id="contrib-type"
              value={contribType}
              onChange={(e) => setContribType(e.target.value as ContributionType)}
            >
              <option value="deposit">Deposit (Add Savings)</option>
              <option value="withdrawal">Withdraw Savings</option>
              <option value="correction">Correction (+)</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="contrib-amount">Amount ({symbol})</Label>
            <Input
              id="contrib-amount"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={contribAmount}
              onChange={(e) => setContribAmount(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div>
            <Label htmlFor="contrib-date">Date</Label>
            <Input
              id="contrib-date"
              type="date"
              value={contribDate}
              onChange={(e) => setContribDate(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="contrib-note">Note (optional)</Label>
            <Input
              id="contrib-note"
              placeholder="e.g., Monthly savings"
              value={contribNote}
              onChange={(e) => setContribNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setContribGoal(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={contribSubmitting}>
              Save
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Goal Modal */}
      <Modal
        open={Boolean(deleteGoalTarget)}
        onClose={() => setDeleteGoalTarget(null)}
        title="Delete Savings Goal"
        subtitle="This will delete the goal and its contribution history."
      >
        <div className="space-y-4">
          <p className="text-sm text-[#111827] dark:text-slate-200">
            Delete <span className="font-semibold">{deleteGoalTarget?.name}</span>?
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteGoalTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (deleteGoalTarget) {
                  await removeSavingsGoal(deleteGoalTarget.id)
                  setDeleteGoalTarget(null)
                }
              }}
            >
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
