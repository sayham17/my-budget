import { cn } from '@/lib/cn'

interface ProgressBarProps {
  percentage: number
  darkTrack?: boolean
  className?: string
}

export function ProgressBar({ percentage, darkTrack = false, className }: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, percentage))

  let barColor = 'bg-[#34D399]' // Fresh Mint default
  if (percentage > 100) {
    barColor = 'bg-[#EF6461]' // Coral Red overspending
  } else if (percentage >= 80) {
    barColor = 'bg-[#F59E0B]' // Warm Amber approaching / reached
  } else if (!darkTrack) {
    barColor = 'bg-[#2563EB]' // Electric Blue on light cards
  }

  return (
    <div
      className={cn(
        'h-2 w-full overflow-hidden rounded-full',
        darkTrack ? 'bg-white/15' : 'bg-[#E2E8F0] dark:bg-slate-800',
        className
      )}
    >
      <div
        className={cn('h-full rounded-full transition-all duration-300', barColor)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}
