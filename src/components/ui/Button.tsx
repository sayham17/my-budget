import React from 'react'
import { cn } from '@/lib/cn'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, disabled, children, ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-[#2563EB] text-white hover:bg-[#1D4ED8] focus-visible:ring-[#3B82F6] shadow-xs',
      secondary:
        'bg-[#111827] text-white hover:bg-[#1E293B] dark:bg-[#1E293B] dark:hover:bg-[#334155] focus-visible:ring-[#3B82F6]',
      outline:
        'border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#111827] text-[#111827] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 focus-visible:ring-[#2563EB]',
      ghost:
        'text-[#64748B] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-white focus-visible:ring-[#2563EB]',
      danger:
        'bg-[#EF6461] text-white hover:bg-[#DC2626] focus-visible:ring-[#EF6461]',
    }

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8 px-3 text-xs rounded-lg',
      md: 'h-10 px-4 text-sm rounded-xl',
      lg: 'h-11 px-5 text-sm rounded-xl',
    }

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {loading && (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        )}
        {children}
      </button>
    )
  }
)

Button.displayName = 'Button'
