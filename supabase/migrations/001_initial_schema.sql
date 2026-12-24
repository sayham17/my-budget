-- MyBudget Initial PostgreSQL Schema & Row Level Security
-- Safe & idempotent: can be re-run without deleting existing user data.
-- Run this migration in your Supabase SQL Editor or via `supabase db push`.

begin;

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- Helper function to keep updated_at current
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 2. User Preferences
create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  currency_code text not null default 'BDT',
  timezone text not null default 'Asia/Dhaka',
  theme text not null default 'light' check (theme in ('light', 'dark')),
  budget_alert_80 boolean not null default true,
  budget_alert_100 boolean not null default true,
  default_monthly_budget_minor bigint not null default 0 check (default_monthly_budget_minor >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- Auto-create profile and preferences on new user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id, currency_code, timezone, theme)
  values (new.id, 'BDT', 'Asia/Dhaka', 'light')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Monthly Budgets
create table if not exists public.monthly_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month_key text not null check (month_key ~ '^\d{4}-\d{2}$'),
  total_amount_minor bigint not null check (total_amount_minor >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month_key)
);

create index if not exists idx_monthly_budgets_user_month on public.monthly_budgets (user_id, month_key);

drop trigger if exists trg_monthly_budgets_updated_at on public.monthly_budgets;
create trigger trg_monthly_budgets_updated_at
  before update on public.monthly_budgets
  for each row execute function public.set_updated_at();

-- 4. Categories (100% user-created, never auto-seeded)
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  icon text not null default 'Wallet',
  allocated_amount_minor bigint not null default 0 check (allocated_amount_minor >= 0),
  is_archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_categories_user on public.categories (user_id, is_archived);

drop trigger if exists trg_categories_updated_at on public.categories;
create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

-- 5. Expenses
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  category_name_snapshot text not null default 'Uncategorized',
  amount_minor bigint not null check (amount_minor > 0),
  expense_date date not null,
  month_key text not null check (month_key ~ '^\d{4}-\d{2}$'),
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_expenses_user_month on public.expenses (user_id, month_key, expense_date desc);
create index if not exists idx_expenses_category on public.expenses (user_id, category_id);

drop trigger if exists trg_expenses_updated_at on public.expenses;
create trigger trg_expenses_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

-- 6. Income
create table if not exists public.income (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_minor bigint not null check (amount_minor > 0),
  income_date date not null,
  month_key text not null check (month_key ~ '^\d{4}-\d{2}$'),
  source text not null default 'Income',
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_income_user_month on public.income (user_id, month_key, income_date desc);

drop trigger if exists trg_income_updated_at on public.income;
create trigger trg_income_updated_at
  before update on public.income
  for each row execute function public.set_updated_at();

-- 7. Savings Goals
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  target_amount_minor bigint not null check (target_amount_minor > 0),
  target_date date,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_savings_goals_user on public.savings_goals (user_id, is_archived);

drop trigger if exists trg_savings_goals_updated_at on public.savings_goals;
create trigger trg_savings_goals_updated_at
  before update on public.savings_goals
  for each row execute function public.set_updated_at();

-- 8. Savings Contributions
create table if not exists public.savings_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.savings_goals(id) on delete cascade,
  amount_minor bigint not null check (amount_minor > 0),
  contribution_type text not null check (contribution_type in ('deposit', 'withdrawal', 'correction')),
  contribution_date date not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_savings_contributions_goal on public.savings_contributions (user_id, goal_id, contribution_date desc);

drop trigger if exists trg_savings_contributions_updated_at on public.savings_contributions;
create trigger trg_savings_contributions_updated_at
  before update on public.savings_contributions
  for each row execute function public.set_updated_at();

-- 9. Opening Balances (for Money Check reconciliation)
create table if not exists public.opening_balances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  amount_minor bigint not null default 0,
  effective_date date not null default current_date,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_opening_balances_updated_at on public.opening_balances;
create trigger trg_opening_balances_updated_at
  before update on public.opening_balances
  for each row execute function public.set_updated_at();

-- 10. Balance Checks (Money Check history)
create table if not exists public.balance_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  check_date date not null,
  expected_balance_minor bigint not null,
  actual_balance_minor bigint not null,
  difference_minor bigint not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_balance_checks_user on public.balance_checks (user_id, check_date desc, created_at desc);

drop trigger if exists trg_balance_checks_updated_at on public.balance_checks;
create trigger trg_balance_checks_updated_at
  before update on public.balance_checks
  for each row execute function public.set_updated_at();

-- 11. Financial Transactions Ledger
create table if not exists public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_type text not null check (entry_type in ('opening_balance', 'income', 'expense', 'savings_deposit', 'savings_withdrawal')),
  reference_id uuid,
  amount_minor bigint not null,
  transaction_date date not null,
  month_key text not null check (month_key ~ '^\d{4}-\d{2}$'),
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_financial_transactions_user_date on public.financial_transactions (user_id, transaction_date desc);

drop trigger if exists trg_financial_transactions_updated_at on public.financial_transactions;
create trigger trg_financial_transactions_updated_at
  before update on public.financial_transactions
  for each row execute function public.set_updated_at();

-- ============================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Every table is strictly scoped to auth.uid() = user_id (or id for profiles)
-- ============================================================

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.monthly_budgets enable row level security;
alter table public.categories enable row level security;
alter table public.expenses enable row level security;
alter table public.income enable row level security;
alter table public.savings_goals enable row level security;
alter table public.savings_contributions enable row level security;
alter table public.opening_balances enable row level security;
alter table public.balance_checks enable row level security;
alter table public.financial_transactions enable row level security;

-- Profiles
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- User Preferences
drop policy if exists "user_preferences_all_own" on public.user_preferences;
create policy "user_preferences_all_own" on public.user_preferences for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Monthly Budgets
drop policy if exists "monthly_budgets_all_own" on public.monthly_budgets;
create policy "monthly_budgets_all_own" on public.monthly_budgets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Categories
drop policy if exists "categories_all_own" on public.categories;
create policy "categories_all_own" on public.categories for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Expenses
drop policy if exists "expenses_all_own" on public.expenses;
create policy "expenses_all_own" on public.expenses for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Income
drop policy if exists "income_all_own" on public.income;
create policy "income_all_own" on public.income for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Savings Goals
drop policy if exists "savings_goals_all_own" on public.savings_goals;
create policy "savings_goals_all_own" on public.savings_goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Savings Contributions
drop policy if exists "savings_contributions_all_own" on public.savings_contributions;
create policy "savings_contributions_all_own" on public.savings_contributions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Opening Balances
drop policy if exists "opening_balances_all_own" on public.opening_balances;
create policy "opening_balances_all_own" on public.opening_balances for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Balance Checks
drop policy if exists "balance_checks_all_own" on public.balance_checks;
create policy "balance_checks_all_own" on public.balance_checks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Financial Transactions
drop policy if exists "financial_transactions_all_own" on public.financial_transactions;
create policy "financial_transactions_all_own" on public.financial_transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Grant table permissions to authenticated users (RLS still enforces auth.uid() = user_id)
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

commit;
