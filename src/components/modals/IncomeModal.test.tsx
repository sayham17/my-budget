import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { IncomeModal } from '@/components/modals/QuickModals'
import type { Income } from '@/types/finance'

const mockAddIncome = vi.fn()
const mockEditIncome = vi.fn()

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ currencyCode: 'BDT' }),
}))

vi.mock('@/context/FinanceContext', () => ({
  useFinance: () => ({
    snapshot: { categories: [], monthly_budgets: [] },
    addIncome: mockAddIncome,
    editIncome: mockEditIncome,
    addExpense: vi.fn(),
    editExpense: vi.fn(),
    saveMonthlyBudget: vi.fn(),
  }),
}))

describe('IncomeModal', () => {
  it('validates amount > 0 and calls addIncome with integer minor units', async () => {
    mockAddIncome.mockReset().mockResolvedValueOnce({ id: 'inc-1' })
    const onClose = vi.fn()

    render(<IncomeModal open={true} onClose={onClose} />)

    fireEvent.change(screen.getByLabelText(/Amount/i), { target: { value: '1250.50' } })
    fireEvent.change(screen.getByLabelText(/Source/i), { target: { value: 'Freelance' } })
    fireEvent.change(screen.getByLabelText(/Date/i), { target: { value: '2026-12-12' } })
    fireEvent.change(screen.getByLabelText(/Note/i), { target: { value: 'Client invoice' } })

    fireEvent.submit(screen.getByRole('button', { name: /Save Income/i }).closest('form')!)

    await waitFor(() => {
      expect(mockAddIncome).toHaveBeenCalledWith({
        amount_minor: 125050,
        income_date: '2026-12-12',
        source: 'Freelance',
        description: 'Client invoice',
      })
      expect(onClose).toHaveBeenCalled()
    })
  })

  it('calls editIncome when editing an existing income record', async () => {
    mockEditIncome.mockReset().mockResolvedValueOnce({ id: 'inc-1' })
    const onClose = vi.fn()
    const existing: Income = {
      id: 'inc-1',
      user_id: 'u1',
      amount_minor: 500000,
      income_date: '2026-12-01',
      month_key: '2026-12',
      source: 'Salary',
      description: 'Dec salary',
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    }

    render(<IncomeModal open={true} onClose={onClose} editing={existing} />)

    fireEvent.change(screen.getByLabelText(/Amount/i), { target: { value: '6000' } })
    fireEvent.submit(screen.getByRole('button', { name: /Save Changes/i }).closest('form')!)

    await waitFor(() => {
      expect(mockEditIncome).toHaveBeenCalledWith('inc-1', {
        amount_minor: 600000,
        income_date: '2026-12-01',
        source: 'Salary',
        description: 'Dec salary',
      })
      expect(onClose).toHaveBeenCalled()
    })
  })

  it('displays backend error and keeps modal open if saving fails', async () => {
    mockAddIncome.mockReset().mockRejectedValueOnce(new Error('permission denied for table income'))
    const onClose = vi.fn()

    render(<IncomeModal open={true} onClose={onClose} />)

    fireEvent.change(screen.getByLabelText(/Amount/i), { target: { value: '500' } })
    fireEvent.submit(screen.getByRole('button', { name: /Save Income/i }).closest('form')!)

    await waitFor(() => {
      expect(screen.getByText(/permission denied for table income/i)).toBeInTheDocument()
      expect(onClose).not.toHaveBeenCalled()
    })
  })
})
