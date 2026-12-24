import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ShieldCheck, Wallet } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Label } from '@/components/ui/Input'
import { dataService } from '@/services/dataService'

type AuthMode = 'login' | 'register' | 'reset'

export function AuthPage() {
  const { login, register } = useAuth()
  const navigate = useNavigate()

  const [mode, setMode] = useState<AuthMode>('login')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setError(null)
    setInfo(null)

    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setError('Please enter your email address.')
      return
    }

    if (mode === 'register') {
      if (password.length < 6) {
        setError('Password must be at least 6 characters.')
        return
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }
    }

    setLoading(true)
    try {
      if (mode === 'login') {
        await login(cleanEmail, password)
        navigate('/', { replace: true })
      } else if (mode === 'register') {
        const res = await register(
          cleanEmail,
          password,
          displayName.trim() || cleanEmail.split('@')[0]
        )
        if (res.needsEmailConfirmation) {
          setMode('login')
          setPassword('')
          setConfirmPassword('')
          setInfo('Account created! Please check your email to confirm your account, then sign in.')
        } else {
          navigate('/', { replace: true })
        }
      } else {
        const msg = await dataService.resetPassword(
          cleanEmail,
          !dataService.isSupabaseMode() ? password : undefined
        )
        setInfo(msg)
        if (!dataService.isSupabaseMode() && password.length >= 6) {
          setMode('login')
          setPassword('')
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111827] text-white shadow-sm">
            <Wallet className="h-6 w-6 text-[#34D399]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827] dark:text-white">
            MyBudget
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Simple, private personal budget & expense tracking
          </p>
        </div>

        <Card className="p-6 sm:p-7">
          {/* Mode Tabs */}
          {mode !== 'reset' && (
            <div className="grid grid-cols-2 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setError(null)
                  setInfo(null)
                }}
                className={`rounded-lg py-2 text-sm font-medium transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#111827] text-[#111827] dark:text-white shadow-xs'
                    : 'text-[#64748B] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register')
                  setError(null)
                  setInfo(null)
                }}
                className={`rounded-lg py-2 text-sm font-medium transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white dark:bg-[#111827] text-[#111827] dark:text-white shadow-xs'
                    : 'text-[#64748B] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {mode === 'reset' && (
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-[#111827] dark:text-white">
                Reset Password
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                {dataService.isSupabaseMode()
                  ? 'Enter your email to receive a password reset link.'
                  : 'Enter your account email and a new password.'}
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl bg-[#EF6461]/10 border border-[#EF6461]/30 px-3.5 py-2.5 text-xs text-[#EF6461]">
                {error}
              </div>
            )}
            {info && (
              <div className="rounded-xl bg-[#D1FAE5] dark:bg-[#34D399]/15 border border-[#34D399]/40 px-3.5 py-2.5 text-xs text-[#065F46] dark:text-[#34D399]">
                {info}
              </div>
            )}

            {mode === 'register' && (
              <div>
                <Label htmlFor="auth-name">Your Name</Label>
                <Input
                  id="auth-name"
                  type="text"
                  placeholder="e.g., Rahim"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>
            )}

            <div>
              <Label htmlFor="auth-email">Email</Label>
              <Input
                id="auth-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {(mode !== 'reset' || !dataService.isSupabaseMode()) && (
              <div>
                <Label htmlFor="auth-password">
                  {mode === 'reset' ? 'New Password' : 'Password'}
                </Label>
                <Input
                  id="auth-password"
                  type="password"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
            )}

            {mode === 'register' && (
              <div>
                <Label htmlFor="auth-confirm-password">Confirm Password</Label>
                <Input
                  id="auth-confirm-password"
                  type="password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" loading={loading}>
              <span>
                {mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Reset Password'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-5 text-center">
            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('reset')
                  setError(null)
                  setInfo(null)
                }}
                className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                Forgot your password?
              </button>
            ) : mode === 'reset' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setError(null)
                  setInfo(null)
                }}
                className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                Back to Sign In
              </button>
            ) : null}
          </div>
        </Card>

        <div className="flex items-center justify-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 text-[#34D399]" />
          <span>Your financial records are private to your account.</span>
        </div>
      </div>
    </div>
  )
}
