import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'
import { useFinance } from '@/context/FinanceContext'

export function ToastContainer() {
  const { toasts, dismissToast } = useFinance()
  if (toasts.length === 0) return null

  return (
    <div className="fixed bottom-20 sm:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#111827] text-white px-4 py-3 text-sm shadow-lg"
        >
          {t.type === 'success' && <CheckCircle2 className="h-4 w-4 text-[#34D399] shrink-0" />}
          {t.type === 'error' && <AlertCircle className="h-4 w-4 text-[#EF6461] shrink-0" />}
          {t.type === 'info' && <Info className="h-4 w-4 text-[#3B82F6] shrink-0" />}
          <span className="flex-1">{t.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  )
}
