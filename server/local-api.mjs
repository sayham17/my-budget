import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DB_PATH = path.join(__dirname, '.local-db.json')
const PORT = Number(process.env.LOCAL_API_PORT || 4000)
const TOKEN_SECRET = process.env.LOCAL_API_SECRET || 'mybudget-local-dev-secret-key'

const EMPTY_DB = {
  users: [],
  profiles: [],
  user_preferences: [],
  monthly_budgets: [],
  categories: [],
  expenses: [],
  income: [],
  savings_goals: [],
  savings_contributions: [],
  opening_balances: [],
  balance_checks: [],
  financial_transactions: [],
  reset_tokens: [],
}

function loadDb() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(EMPTY_DB, null, 2), 'utf8')
    return structuredClone(EMPTY_DB)
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8')
    const parsed = JSON.parse(raw)
    return { ...structuredClone(EMPTY_DB), ...parsed }
  } catch {
    return structuredClone(EMPTY_DB)
  }
}

function saveDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8')
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex'))
}

function signToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url')
  return `${data}.${sig}`
}

function verifyToken(token) {
  if (!token) return null
  const [data, sig] = token.split('.')
  if (!data || !sig) return null
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url')
  if (sig.length !== expected.length) return null
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'))
    if (parsed.exp && Date.now() > parsed.exp) return null
    return parsed
  } catch {
    return null
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
  })
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return {}
  return JSON.parse(raw)
}

function getAuthUser(req, db) {
  const auth = req.headers.authorization || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null
  const payload = verifyToken(token)
  if (!payload) return null
  return db.users.find((u) => u.id === payload.sub) || null
}

function nowIso() {
  return new Date().toISOString()
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    })
    res.end()
    return
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`)
  const pathname = url.pathname

  try {
    const db = loadDb()

    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, mode: 'local-api' })
    }

    // AUTH: Register
    if (pathname === '/api/auth/register' && req.method === 'POST') {
      const { email, password, displayName } = await readBody(req)
      const normalizedEmail = String(email || '').trim().toLowerCase()
      if (!normalizedEmail || !password || String(password).length < 6) {
        return sendJson(res, 400, { error: 'Valid email and password (min 6 chars) required.' })
      }
      if (db.users.some((u) => u.email === normalizedEmail)) {
        return sendJson(res, 409, { error: 'An account with this email already exists.' })
      }
      const id = crypto.randomUUID()
      const ts = nowIso()
      const name = String(displayName || '').trim() || normalizedEmail.split('@')[0]
      const user = { id, email: normalizedEmail, passwordHash: hashPassword(String(password)), created_at: ts }
      db.users.push(user)
      db.profiles.push({ id, email: normalizedEmail, display_name: name, created_at: ts, updated_at: ts })
      db.user_preferences.push({
        id: crypto.randomUUID(),
        user_id: id,
        currency_code: 'BDT',
        timezone: 'Asia/Dhaka',
        theme: 'light',
        budget_alert_80: true,
        budget_alert_100: true,
        default_monthly_budget_minor: 0,
        created_at: ts,
        updated_at: ts,
      })
      saveDb(db)
      const token = signToken({ sub: id, email: normalizedEmail, exp: Date.now() + 7 * 86400_000 })
      return sendJson(res, 201, {
        token,
        user: { id, email: normalizedEmail, display_name: name },
      })
    }

    // AUTH: Login
    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const { email, password } = await readBody(req)
      const normalizedEmail = String(email || '').trim().toLowerCase()
      const user = db.users.find((u) => u.email === normalizedEmail)
      if (!user || !verifyPassword(String(password || ''), user.passwordHash)) {
        return sendJson(res, 401, { error: 'Invalid email or password.' })
      }
      const profile = db.profiles.find((p) => p.id === user.id)
      const token = signToken({ sub: user.id, email: user.email, exp: Date.now() + 7 * 86400_000 })
      return sendJson(res, 200, {
        token,
        user: { id: user.id, email: user.email, display_name: profile?.display_name || user.email.split('@')[0] },
      })
    }

    // AUTH: Password Reset Request
    if (pathname === '/api/auth/reset-password' && req.method === 'POST') {
      const { email, newPassword } = await readBody(req)
      const normalizedEmail = String(email || '').trim().toLowerCase()
      const user = db.users.find((u) => u.email === normalizedEmail)
      if (!user) {
        return sendJson(res, 200, { message: 'If an account exists, reset instructions have been processed.' })
      }
      if (newPassword && String(newPassword).length >= 6) {
        user.passwordHash = hashPassword(String(newPassword))
        saveDb(db)
        return sendJson(res, 200, { message: 'Password updated successfully.' })
      }
      return sendJson(res, 200, { message: 'Password reset link prepared (in local dev mode, enter a new password directly).' })
    }

    // Authenticated endpoints below
    const authUser = getAuthUser(req, db)
    if (!authUser) {
      return sendJson(res, 401, { error: 'Authentication required.' })
    }

    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const profile = db.profiles.find((p) => p.id === authUser.id)
      return sendJson(res, 200, {
        user: {
          id: authUser.id,
          email: authUser.email,
          display_name: profile?.display_name || authUser.email.split('@')[0],
        },
      })
    }

    if (pathname === '/api/auth/password' && req.method === 'POST') {
      const { currentPassword, newPassword } = await readBody(req)
      if (!verifyPassword(String(currentPassword || ''), authUser.passwordHash)) {
        return sendJson(res, 400, { error: 'Current password is incorrect.' })
      }
      if (!newPassword || String(newPassword).length < 6) {
        return sendJson(res, 400, { error: 'New password must be at least 6 characters.' })
      }
      authUser.passwordHash = hashPassword(String(newPassword))
      saveDb(db)
      return sendJson(res, 200, { ok: true })
    }

    // PROFILE & PREFERENCES
    if (pathname === '/api/profile' && req.method === 'GET') {
      const profile = db.profiles.find((p) => p.id === authUser.id)
      const preferences = db.user_preferences.find((p) => p.user_id === authUser.id)
      return sendJson(res, 200, { profile, preferences })
    }

    if (pathname === '/api/profile' && req.method === 'PATCH') {
      const body = await readBody(req)
      const profile = db.profiles.find((p) => p.id === authUser.id)
      if (profile && typeof body.display_name === 'string') {
        profile.display_name = body.display_name.trim()
        profile.updated_at = nowIso()
      }
      const prefs = db.user_preferences.find((p) => p.user_id === authUser.id)
      if (prefs && body.preferences) {
        const allowed = ['currency_code', 'timezone', 'theme', 'budget_alert_80', 'budget_alert_100', 'default_monthly_budget_minor']
        for (const k of allowed) {
          if (body.preferences[k] !== undefined) prefs[k] = body.preferences[k]
        }
        prefs.updated_at = nowIso()
      }
      saveDb(db)
      return sendJson(res, 200, { profile, preferences: prefs })
    }

    // SNAPSHOT: Fetch all user-scoped data in one call
    if (pathname === '/api/data/snapshot' && req.method === 'GET') {
      const uid = authUser.id
      return sendJson(res, 200, {
        monthly_budgets: db.monthly_budgets.filter((r) => r.user_id === uid),
        categories: db.categories.filter((r) => r.user_id === uid),
        expenses: db.expenses.filter((r) => r.user_id === uid),
        income: db.income.filter((r) => r.user_id === uid),
        savings_goals: db.savings_goals.filter((r) => r.user_id === uid),
        savings_contributions: db.savings_contributions.filter((r) => r.user_id === uid),
        opening_balances: db.opening_balances.filter((r) => r.user_id === uid),
        balance_checks: db.balance_checks.filter((r) => r.user_id === uid),
        financial_transactions: db.financial_transactions.filter((r) => r.user_id === uid),
      })
    }

    // Generic user-scoped table CRUD
    const allowedTables = new Set([
      'monthly_budgets',
      'categories',
      'expenses',
      'income',
      'savings_goals',
      'savings_contributions',
      'opening_balances',
      'balance_checks',
      'financial_transactions',
    ])

    const parts = pathname.split('/').filter(Boolean) // ['api', 'table', tableName, id?]
    if (parts[0] === 'api' && parts[1] === 'table' && allowedTables.has(parts[2])) {
      const table = parts[2]
      const recordId = parts[3]
      const uid = authUser.id

      if (req.method === 'GET') {
        const rows = db[table].filter((r) => r.user_id === uid)
        return sendJson(res, 200, rows)
      }

      if (req.method === 'POST') {
        const body = await readBody(req)
        const ts = nowIso()
        // Upsert support for monthly_budgets (user_id + month_key) and opening_balances (user_id)
        if (table === 'monthly_budgets' && body.month_key) {
          const existing = db.monthly_budgets.find((r) => r.user_id === uid && r.month_key === body.month_key)
          if (existing) {
            Object.assign(existing, body, { user_id: uid, updated_at: ts })
            saveDb(db)
            return sendJson(res, 200, existing)
          }
        }
        if (table === 'opening_balances') {
          const existing = db.opening_balances.find((r) => r.user_id === uid)
          if (existing) {
            Object.assign(existing, body, { user_id: uid, updated_at: ts })
            saveDb(db)
            return sendJson(res, 200, existing)
          }
        }
        const record = {
          ...body,
          id: body.id || crypto.randomUUID(),
          user_id: uid,
          created_at: ts,
          updated_at: ts,
        }
        db[table].push(record)
        saveDb(db)
        return sendJson(res, 201, record)
      }

      if (req.method === 'PATCH' && recordId) {
        const existing = db[table].find((r) => r.id === recordId && r.user_id === uid)
        if (!existing) return sendJson(res, 404, { error: 'Record not found.' })
        const body = await readBody(req)
        Object.assign(existing, body, { id: existing.id, user_id: uid, updated_at: nowIso() })
        saveDb(db)
        return sendJson(res, 200, existing)
      }

      if (req.method === 'DELETE' && recordId) {
        const idx = db[table].findIndex((r) => r.id === recordId && r.user_id === uid)
        if (idx === -1) return sendJson(res, 404, { error: 'Record not found.' })
        db[table].splice(idx, 1)
        // Cascade rules matching PostgreSQL schema
        if (table === 'savings_goals') {
          db.savings_contributions = db.savings_contributions.filter((c) => !(c.goal_id === recordId && c.user_id === uid))
        }
        if (table === 'categories') {
          for (const exp of db.expenses) {
            if (exp.user_id === uid && exp.category_id === recordId) {
              exp.category_id = null
            }
          }
        }
        saveDb(db)
        return sendJson(res, 200, { ok: true })
      }
    }

    return sendJson(res, 404, { error: 'Not found' })
  } catch (err) {
    console.error('Local API error:', err)
    return sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' })
  }
})

server.listen(PORT, () => {
  console.log(`MyBudget Local API running on http://localhost:${PORT}`)
})
