import { useEffect, useState } from 'react'
import { LogOut, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Label, Select } from '@/components/ui/Input'
import { useAuth } from '@/context/AuthContext'
import { useFinance } from '@/context/FinanceContext'
import { SUPPORTED_CURRENCIES } from '@/lib/format'
import { dataService } from '@/services/dataService'
import type { ThemeMode } from '@/types/finance'

export function SettingsPage() {
  const { user, profile, preferences, updateSettings, logout } = useAuth()
  const { showToast } = useFinance()

  const [displayName, setDisplayName] = useState(profile?.display_name ?? user?.display_name ?? '')
  const [currencyCode, setCurrencyCode] = useState(preferences?.currency_code ?? 'BDT')
  const [timezone, setTimezone] = useState(preferences?.timezone ?? 'Asia/Dhaka')
  const [theme, setTheme] = useState<ThemeMode>(preferences?.theme ?? 'light')
  const [alert80, setAlert80] = useState(preferences?.budget_alert_80 ?? true)
  const [alert100, setAlert100] = useState(preferences?.budget_alert_100 ?? true)
  const [saving, setSaving] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [pwSaving, setPwSaving] = useState(false)
  const [pwError, setPwError] = useState<string | null>(null)

  useEffect(() => {
    if (profile) setDisplayName(profile.display_name)
    if (preferences) {
      setCurrencyCode(preferences.currency_code)
      setTimezone(preferences.timezone)
      setTheme(preferences.theme)
      setAlert80(preferences.budget_alert_80)
      setAlert100(preferences.budget_alert_100)
    }
  }, [profile, preferences])

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      await updateSettings({
        display_name: displayName.trim(),
        preferences: {
          currency_code: currencyCode,
          timezone,
          theme,
          budget_alert_80: alert80,
          budget_alert_100: alert100,
        },
      })
      showToast('Settings saved.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pwSaving) return
    setPwError(null)
    if (newPassword.length < 6) {
      setPwError('New password must be at least 6 characters.')
      return
    }
    setPwSaving(true)
    try {
      await dataService.changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      showToast('Password updated.')
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Could not update password.')
    } finally {
      setPwSaving(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-white">
          Settings & Profile
        </h1>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
          Manage your profile, currency, timezone, alerts, and account security.
        </p>
      </div>

      {/* Profile & Preferences */}
      <Card className="p-5 sm:p-6">
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <h2 className="text-base font-semibold text-[#111827] dark:text-white">
            Profile & Preferences
          </h2>

          <div>
            <Label htmlFor="settings-email">Email</Label>
            <Input id="settings-email" value={user?.email ?? ''} disabled />
          </div>

          <div>
            <Label htmlFor="settings-name">Display Name</Label>
            <Input
              id="settings-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="settings-currency">Currency</Label>
              <Select
                id="settings-currency"
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value)}
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="settings-timezone">Timezone</Label>
              <Select
                id="settings-timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              >
                <option value="Asia/Dhaka">Asia/Dhaka (Bangladesh)</option>
                <option value="UTC">UTC</option>
                <option value="Asia/Kolkata">Asia/Kolkata</option>
                <option value="Europe/London">Europe/London</option>
                <option value="America/New_York">America/New_York</option>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="settings-theme">Appearance</Label>
            <Select
              id="settings-theme"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeMode)}
            >
              <option value="light">Light (Default)</option>
              <option value="dark">Dark (Midnight Navy)</option>
            </Select>
          </div>

          <div className="space-y-2 pt-2">
            <Label>Spending Alerts</Label>
            <label className="flex items-center gap-2.5 text-sm text-[#111827] dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={alert80}
                onChange={(e) => setAlert80(e.target.checked)}
                className="h-4 w-4 rounded accent-[#2563EB]"
              />
              <span>Warn when reaching 80% of a budget</span>
            </label>
            <label className="flex items-center gap-2.5 text-sm text-[#111827] dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={alert100}
                onChange={(e) => setAlert100(e.target.checked)}
                className="h-4 w-4 rounded accent-[#2563EB]"
              />
              <span>Warn when reaching or exceeding 100% of a budget</span>
            </label>
          </div>

          <div className="pt-2">
            <Button type="submit" loading={saving}>
              Save Preferences
            </Button>
          </div>
        </form>
      </Card>

      {/* Password & Security */}
      <Card className="p-5 sm:p-6">
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#34D399]" />
            <h2 className="text-base font-semibold text-[#111827] dark:text-white">
              Password & Security
            </h2>
          </div>

          {pwError && (
            <div className="rounded-xl bg-[#EF6461]/10 border border-[#EF6461]/30 px-3 py-2 text-xs text-[#EF6461]">
              {pwError}
            </div>
          )}

          {!dataService.isSupabaseMode() && (
            <div>
              <Label htmlFor="pw-current">Current Password</Label>
              <Input
                id="pw-current"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
          )}

          <div>
            <Label htmlFor="pw-new">New Password</Label>
            <Input
              id="pw-new"
              type="password"
              minLength={6}
              placeholder="Minimum 6 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>

          <Button type="submit" variant="outline" loading={pwSaving}>
            Update Password
          </Button>
        </form>
      </Card>

      {/* Logout */}
      <Card className="p-5 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-[#111827] dark:text-white">Sign Out</p>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Your data stays safely saved in your private account.
          </p>
        </div>
        <Button variant="danger" size="sm" onClick={logout}>
          <LogOut className="h-4 w-4" />
          <span>Log Out</span>
        </Button>
      </Card>
    </div>
  )
}
