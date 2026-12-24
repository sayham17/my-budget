# MyBudget — Personal Budget & Expense Tracking Application

MyBudget is a modern, mobile-first personal finance application built with React, TypeScript, Tailwind CSS, Recharts, and Supabase (PostgreSQL + Auth + Row Level Security).

## Features

- **Monthly Budget Management**: Set, edit, increase, or decrease monthly budgets for past, current, and future months without altering historical transactions.
- **100% User-Controlled Categories**: Create custom categories with icons, manually allocate budgets, view allocated vs. unallocated amounts, archive categories, or delete with safe expense reassignment.
- **Expense & Income Tracking**: Record, search, filter, sort, edit, and delete expenses and income separately.
- **Financial Calculation Engine**: Uses integer minor units (`*_minor` in poisha/cents) for exact arithmetic, preserving negative balances and handling zero-budget states safely.
- **Spending Alerts**: Automatic warnings at 80%, 100%, and above 100% for both monthly and category budgets.
- **Savings Goals**: Track goals, deposits, withdrawals, and corrections separately from expenses.
- **Monthly Reports & Analytics**: Interactive Recharts visualizations for category breakdown, 6-month budget vs. actual spending, income vs. expenses, and category usage.
- **Money Check (Balance Reconciliation)**: Compare expected balance (`Opening Balance + Income - Expenses - Net Savings`) against actual cash/bank balance to spot unexplained differences.
- **Authentication & Privacy**: Registration, login, logout, password reset, protected routes, user settings (`BDT ৳` default, `Asia/Dhaka` timezone, Light/Dark theme), and strict PostgreSQL RLS.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Recharts, React Router, date-fns
- **Backend / Database**: Supabase (PostgreSQL + Supabase Auth + RLS)
- **Local Dev Fallback**: Zero-dependency Node HTTP API (`server/local-api.mjs`) when Supabase credentials are not configured
- **Testing**: Vitest + happy-dom

## Project Structure

```text
├── server/
│   └── local-api.mjs                  # Local dev API fallback (when .env is not configured)
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql     # Complete PostgreSQL schema, triggers, and RLS policies
├── src/
│   ├── components/
│   │   ├── layout/AppLayout.tsx       # Responsive desktop sidebar + 5-item mobile bottom nav
│   │   ├── modals/QuickModals.tsx     # Expense, Income, and Monthly Budget modals
│   │   └── ui/                        # Reusable fintech UI primitives
│   ├── context/
│   │   ├── AuthContext.tsx            # Auth session, profile, preferences, theme
│   │   └── FinanceContext.tsx         # Financial state, calculations, CRUD actions
│   ├── lib/
│   │   ├── financeEngine.ts           # Pure integer-minor-unit calculation engine
│   │   ├── financeEngine.test.ts      # Unit tests for all financial formulas
│   │   ├── format.ts                  # BDT (৳) & Asia/Dhaka date formatting
│   │   └── supabase.ts                # Supabase client initialization
│   ├── pages/                         # Home, Expenses, Categories, Savings, Reports, History, Money Check, Settings, More, Help, Auth
│   └── services/dataService.ts        # Unified Supabase + Local API data layer
├── .env.example
└── vitest.config.ts
```

## Supabase Setup (Production & Cloud Database)

1. Create a new project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard and run the entire contents of [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql).
   - This creates all 11 tables (`profiles`, `user_preferences`, `monthly_budgets`, `categories`, `expenses`, `income`, `savings_goals`, `savings_contributions`, `opening_balances`, `balance_checks`, `financial_transactions`), triggers, indexes, and Row Level Security policies (`auth.uid() = user_id`).
3. Copy `.env.example` to `.env` and fill in your project credentials from **Project Settings -> API**:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
4. Start the frontend:
   ```bash
   npm install
   npm run dev
   ```

## Local Development (Without Supabase Credentials)

If `.env` is not configured with Supabase credentials, MyBudget automatically uses the included local API server (`server/local-api.mjs`) with persistent storage in `server/.local-db.json` and per-user token authentication:

```bash
npm install
npm run dev:all
```

- Frontend: `http://localhost:5173`
- Local API: `http://localhost:4000`

## Testing & Build Verification

Run the financial calculation unit tests:
```bash
npm test
```

Run TypeScript type-checking and production build:
```bash
npm run build
```

## Deployment

1. Push the repository to GitHub/GitLab.
2. Connect the repository to **Vercel**, **Netlify**, or **Cloudflare Pages**.
3. Set build command to `npm run build` and output directory to `dist`.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the hosting provider's environment variables.
5. Configure your deployed URL in Supabase **Authentication -> URL Configuration** (Site URL & Redirect URLs).
