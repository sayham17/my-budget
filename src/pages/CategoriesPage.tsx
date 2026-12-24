import { useMemo, useState } from 'react'
import { AlertTriangle, Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CATEGORY_ICONS, CategoryIcon } from '@/components/ui/CategoryIcon'
import { Input, Label, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { useAuth } from '@/context/AuthContext'
import { useFinance } from '@/context/FinanceContext'
import { calculateCategorySummaries } from '@/lib/financeEngine'
import { formatCurrency, formatMonthLabel, getCurrencyConfig, toMajorUnits, toMinorUnits } from '@/lib/format'
import type { Category } from '@/types/finance'

export function CategoriesPage() {
  const { currencyCode } = useAuth()
  const symbol = getCurrencyConfig(currencyCode).symbol
  const {
    snapshot,
    selectedMonthKey,
    monthlySummary,
    addCategory,
    editCategory,
    removeCategory,
  } = useFinance()

  const [showArchived, setShowArchived] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const [icon, setIcon] = useState('Utensils')
  const [allocated, setAllocated] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null)
  const [reassignTo, setReassignTo] = useState<string>('')
  const [deleting, setDeleting] = useState(false)

  const allSummaries = useMemo(
    () =>
      calculateCategorySummaries({
        monthKey: selectedMonthKey,
        categories: snapshot.categories,
        expenses: snapshot.expenses,
        includeArchived: showArchived,
      }),
    [selectedMonthKey, snapshot.categories, snapshot.expenses, showArchived]
  )

  const openCreate = () => {
    setEditing(null)
    setName('')
    setIcon('Utensils')
    setAllocated('')
    setError(null)
    setModalOpen(true)
  }

  const openEdit = (cat: Category) => {
    setEditing(cat)
    setName(cat.name)
    setIcon(cat.icon)
    setAllocated(String(toMajorUnits(cat.allocated_amount_minor)))
    setError(null)
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setError(null)
    const cleanName = name.trim()
    if (!cleanName) {
      setError('Category name is required.')
      return
    }
    const minor = toMinorUnits(allocated || '0')
    if (minor < 0) {
      setError('Allocation cannot be negative.')
      return
    }
    setSubmitting(true)
    try {
      if (editing) {
        await editCategory(editing.id, {
          name: cleanName,
          icon,
          allocated_amount_minor: minor,
        })
      } else {
        await addCategory({
          name: cleanName,
          icon,
          allocated_amount_minor: minor,
        })
      }
      setModalOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save category.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    try {
      await removeCategory(deleteTarget.id, reassignTo || null)
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  const overAllocated = monthlySummary.unallocatedMinor < 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-white">
            Categories & Allocations
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
            Create your own categories and manually allocate your {formatMonthLabel(selectedMonthKey)} budget.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowArchived((v) => !v)}
          >
            {showArchived ? 'Hide Archived' : 'Show Archived'}
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            <span>New Category</span>
          </Button>
        </div>
      </div>

      {/* Allocation Summary Bar */}
      <Card className="p-4 sm:p-5">
        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-xs text-[#64748B] dark:text-slate-400">Monthly Budget</p>
            <p className="mt-1 text-base sm:text-lg font-bold tabular-nums text-[#111827] dark:text-white">
              {formatCurrency(monthlySummary.budgetMinor, currencyCode)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B] dark:text-slate-400">Allocated</p>
            <p className="mt-1 text-base sm:text-lg font-bold tabular-nums text-[#2563EB]">
              {formatCurrency(monthlySummary.allocatedMinor, currencyCode)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B] dark:text-slate-400">Unallocated</p>
            <p
              className={`mt-1 text-base sm:text-lg font-bold tabular-nums ${
                overAllocated ? 'text-[#EF6461]' : 'text-[#059669] dark:text-[#34D399]'
              }`}
            >
              {formatCurrency(monthlySummary.unallocatedMinor, currencyCode)}
            </p>
          </div>
        </div>

        {overAllocated && (
          <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-3.5 py-2.5 text-xs text-[#92400E] dark:text-[#FCD34D]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Your category allocations exceed your monthly budget by{' '}
              {formatCurrency(Math.abs(monthlySummary.unallocatedMinor), currencyCode)}.
            </span>
          </div>
        )}
      </Card>

      {/* Categories List */}
      {allSummaries.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#111827] dark:text-white">
            No categories created yet
          </p>
          <p className="text-xs text-[#64748B] dark:text-slate-400 max-w-md mx-auto">
            MyBudget lets you design your own categories—such as Food & Eating, Transportation, or Study—and set budgets manually.
          </p>
          <Button size="sm" onClick={openCreate}>
            Create Your First Category
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {allSummaries.map((cs) => (
            <Card key={cs.category.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#111827] dark:text-white">
                    <CategoryIcon name={cs.category.icon} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-[#111827] dark:text-white">
                        {cs.category.name}
                      </h3>
                      {cs.category.is_archived && (
                        <span className="rounded-md bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                          Archived
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                      Budget: {formatCurrency(cs.category.allocated_amount_minor, currencyCode)} ·{' '}
                      {cs.transactionCount} expense{cs.transactionCount === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(cs.category)}
                    aria-label={`Edit ${cs.category.name}`}
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-white cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      editCategory(cs.category.id, { is_archived: !cs.category.is_archived })
                    }
                    aria-label={cs.category.is_archived ? 'Restore category' : 'Archive category'}
                    title={cs.category.is_archived ? 'Restore' : 'Archive'}
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-white cursor-pointer"
                  >
                    {cs.category.is_archived ? (
                      <ArchiveRestore className="h-3.5 w-3.5" />
                    ) : (
                      <Archive className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReassignTo('')
                      setDeleteTarget(cs.category)
                    }}
                    aria-label={`Delete ${cs.category.name}`}
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#EF6461]/10 hover:text-[#EF6461] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <ProgressBar percentage={cs.usagePercentage} />

              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-[#64748B] dark:text-slate-400">
                  Spent: {formatCurrency(cs.spentMinor, currencyCode)} ({cs.usagePercentage}%)
                </span>
                <span
                  className={`font-semibold ${
                    cs.remainingMinor < 0
                      ? 'text-[#EF6461]'
                      : 'text-[#059669] dark:text-[#34D399]'
                  }`}
                >
                  {formatCurrency(cs.remainingMinor, currencyCode)} remaining
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Category Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category' : 'Create Category'}
        subtitle="Set a name, icon, and manual budget allocation."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-xl bg-[#EF6461]/10 border border-[#EF6461]/30 px-3 py-2 text-xs text-[#EF6461]">
              {error}
            </div>
          )}

          <div>
            <Label htmlFor="cat-name">Category Name</Label>
            <Input
              id="cat-name"
              placeholder="e.g., Food & Eating"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div>
            <Label htmlFor="cat-budget">Allocated Budget ({symbol})</Label>
            <Input
              id="cat-budget"
              type="number"
              step="0.01"
              min="0"
              placeholder="e.g., 2000"
              value={allocated}
              onChange={(e) => setAllocated(e.target.value)}
              required
            />
          </div>

          <div>
            <Label>Icon</Label>
            <div className="grid grid-cols-8 gap-2">
              {CATEGORY_ICONS.map((item) => {
                const Icon = item.icon
                const selected = icon === item.name
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => setIcon(item.name)}
                    title={item.label}
                    aria-label={item.label}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#2563EB] bg-[#2563EB] text-white'
                        : 'border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#1E293B] text-[#64748B] hover:text-[#111827] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editing ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Category Modal (preserves historical integrity) */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name}"`}
        subtitle="Choose how existing expenses in this category should be handled."
      >
        <div className="space-y-4">
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Existing expenses will never be deleted. You can move them to another category or mark them as Uncategorized. You can also Archive the category instead.
          </p>

          <div>
            <Label htmlFor="reassign-cat">Existing Expenses</Label>
            <Select
              id="reassign-cat"
              value={reassignTo}
              onChange={(e) => setReassignTo(e.target.value)}
            >
              <option value="">Keep as Uncategorized</option>
              {snapshot.categories
                .filter((c) => c.id !== deleteTarget?.id && !c.is_archived)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    Move to {c.name}
                  </option>
                ))}
            </Select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={deleting} onClick={handleConfirmDelete}>
              Delete Permanently
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
