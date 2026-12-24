import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import { dataService } from '@/services/dataService'
import type { AuthUser, ThemeMode, UserPreferences, UserProfile } from '@/types/finance'

interface AuthContextValue {
  user: AuthUser | null
  profile: UserProfile | null
  preferences: UserPreferences | null
  loading: boolean
  currencyCode: string
  theme: ThemeMode
  login: (email: string, password: string) => Promise<void>
  register: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<{ needsEmailConfirmation: boolean }>
  logout: () => Promise<void>
  updateSettings: (payload: {
    display_name?: string
    preferences?: Partial<UserPreferences>
  }) => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [preferences, setPreferences] = useState<UserPreferences | null>(null)
  const [loading, setLoading] = useState(true)

  const applyTheme = useCallback((theme: ThemeMode) => {
    const root = document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [])

  const loadProfile = useCallback(
    async (authUser: AuthUser | null) => {
      if (!authUser) {
        setProfile(null)
        setPreferences(null)
        applyTheme('light')
        return
      }
      try {
        const res = await dataService.getProfileAndPreferences(authUser.id)
        setProfile(res.profile)
        setPreferences(res.preferences)
        applyTheme(res.preferences?.theme ?? 'light')
      } catch {
        applyTheme('light')
      }
    },
    [applyTheme]
  )

  useEffect(() => {
    let active = true
    async function init() {
      try {
        const sessionUser = await dataService.getSessionUser()
        if (!active) return
        setUser(sessionUser)
        await loadProfile(sessionUser)
      } finally {
        if (active) setLoading(false)
      }
    }
    init()

    if (isSupabaseConfigured && supabase) {
      const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (!active) return
        if (!session?.user) {
          setUser(null)
          setProfile(null)
          setPreferences(null)
          applyTheme('light')
        } else {
          const nextUser: AuthUser = {
            id: session.user.id,
            email: session.user.email ?? '',
            display_name:
              (session.user.user_metadata?.display_name as string) ||
              session.user.email?.split('@')[0] ||
              'User',
          }
          setUser(nextUser)
          await loadProfile(nextUser)
        }
      })
      return () => {
        active = false
        sub.subscription.unsubscribe()
      }
    }

    return () => {
      active = false
    }
  }, [applyTheme, loadProfile])

  const login = useCallback(
    async (email: string, password: string) => {
      const authUser = await dataService.login(email, password)
      setUser(authUser)
      await loadProfile(authUser)
    },
    [loadProfile]
  )

  const register = useCallback(
    async (email: string, password: string, displayName: string) => {
      const { user: authUser, needsEmailConfirmation } = await dataService.register(
        email,
        password,
        displayName
      )
      if (!needsEmailConfirmation) {
        setUser(authUser)
        await loadProfile(authUser)
      }
      return { needsEmailConfirmation }
    },
    [loadProfile]
  )

  const logout = useCallback(async () => {
    await dataService.logout()
    setUser(null)
    setProfile(null)
    setPreferences(null)
    applyTheme('light')
  }, [applyTheme])

  const updateSettings = useCallback(
    async (payload: { display_name?: string; preferences?: Partial<UserPreferences> }) => {
      if (!user) throw new Error('Not authenticated')
      const updated = await dataService.updateProfileAndPreferences(user.id, payload)
      setProfile(updated.profile)
      setPreferences(updated.preferences)
      if (updated.profile) {
        setUser((prev) => (prev ? { ...prev, display_name: updated.profile!.display_name } : prev))
      }
      if (updated.preferences?.theme) {
        applyTheme(updated.preferences.theme)
      }
    },
    [applyTheme, user]
  )

  const refreshProfile = useCallback(async () => {
    await loadProfile(user)
  }, [loadProfile, user])

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        preferences,
        loading,
        currencyCode: preferences?.currency_code ?? 'BDT',
        theme: preferences?.theme ?? 'light',
        login,
        register,
        logout,
        updateSettings,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
