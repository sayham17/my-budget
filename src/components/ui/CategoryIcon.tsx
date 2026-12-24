import {
  BookOpen,
  Briefcase,
  Bus,
  Coffee,
  Dumbbell,
  Gamepad2,
  Gift,
  HeartPulse,
  Home,
  Music,
  Plane,
  ShoppingBag,
  Smartphone,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react'

export const CATEGORY_ICONS: { name: string; label: string; icon: LucideIcon }[] = [
  { name: 'Utensils', label: 'Food', icon: Utensils },
  { name: 'Coffee', label: 'Tea & Snacks', icon: Coffee },
  { name: 'Bus', label: 'Transport', icon: Bus },
  { name: 'BookOpen', label: 'Study', icon: BookOpen },
  { name: 'ShoppingBag', label: 'Shopping', icon: ShoppingBag },
  { name: 'Home', label: 'Home', icon: Home },
  { name: 'HeartPulse', label: 'Health', icon: HeartPulse },
  { name: 'Smartphone', label: 'Mobile', icon: Smartphone },
  { name: 'Zap', label: 'Utilities', icon: Zap },
  { name: 'Briefcase', label: 'Work', icon: Briefcase },
  { name: 'Gift', label: 'Gifts', icon: Gift },
  { name: 'Plane', label: 'Travel', icon: Plane },
  { name: 'Gamepad2', label: 'Fun', icon: Gamepad2 },
  { name: 'Music', label: 'Media', icon: Music },
  { name: 'Dumbbell', label: 'Fitness', icon: Dumbbell },
  { name: 'Wallet', label: 'General', icon: Wallet },
]

export function CategoryIcon({ name, className = 'h-4 w-4' }: { name: string; className?: string }) {
  const found = CATEGORY_ICONS.find((i) => i.name === name)
  const Icon = found ? found.icon : Wallet
  return <Icon className={className} />
}
