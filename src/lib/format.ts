import { format, parseISO } from 'date-fns'

export interface CurrencyConfig {
  code: string
  symbol: string
  locale: string
}

const CURRENCY_MAP: Record<string, CurrencyConfig> = {
  BDT: { code: 'BDT', symbol: '৳', locale: 'en-BD' },
  USD: { code: 'USD', symbol: '$', locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', locale: 'en-IE' },
  GBP: { code: 'GBP', symbol: '£', locale: 'en-GB' },
  INR: { code: 'INR', symbol: '₹', locale: 'en-IN' },
}

export const SUPPORTED_CURRENCIES = Object.values(CURRENCY_MAP)

export function getCurrencyConfig(code = 'BDT'): CurrencyConfig {
  return CURRENCY_MAP[code] ?? CURRENCY_MAP.BDT
}

/**
 * Convert major unit input (e.g. 450.5 or "450.50") to integer minor units (45050).
 */
export function toMinorUnits(amount: number | string): number {
  const num = typeof amount === 'string' ? Number(amount.trim()) : amount
  if (!Number.isFinite(num)) return 0
  return Math.round(num * 100)
}

/**
 * Convert integer minor units (e.g. 45050) to major units (450.5).
 */
export function toMajorUnits(minor: number): number {
  return minor / 100
}

/**
 * Format integer minor units into currency string, e.g. ৳5,000 or ৳450.50 or -৳500.
 */
export function formatCurrency(minor: number, currencyCode = 'BDT'): string {
  const cfg = getCurrencyConfig(currencyCode)
  const isNegative = minor < 0
  const absMinor = Math.abs(Math.round(minor))
  const whole = Math.floor(absMinor / 100)
  const frac = absMinor % 100

  const formattedWhole = whole.toLocaleString('en-US')
  const formattedNumber =
    frac === 0 ? formattedWhole : `${formattedWhole}.${String(frac).padStart(2, '0')}`

  return `${isNegative ? '-' : ''}${cfg.symbol}${formattedNumber}`
}

export function getCurrentMonthKey(): string {
  // Format in Asia/Dhaka by default using Intl
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date())
  const year = parts.find((p) => p.type === 'year')?.value ?? String(new Date().getFullYear())
  const month = parts.find((p) => p.type === 'month')?.value ?? String(new Date().getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

export function getTodayDateString(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

export function getMonthKeyFromDate(dateStr: string): string {
  return dateStr.slice(0, 7)
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number)
  if (!y || !m) return monthKey
  const d = new Date(y, m - 1, 1)
  return format(d, 'MMMM yyyy')
}

export function formatDisplayDate(dateStr: string): string {
  try {
    return format(parseISO(dateStr), 'dd MMM yyyy')
  } catch {
    return dateStr
  }
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
