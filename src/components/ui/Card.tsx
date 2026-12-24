import React from 'react'
import { cn } from '@/lib/cn'

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#111827] shadow-[0_1px_3px_0_rgb(17_24_39/0.05)]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
