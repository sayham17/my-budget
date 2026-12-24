import { Card } from '@/components/ui/Card'

const TOPICS = [
  {
    title: '1. Monthly Budget',
    body: 'Your monthly budget is the total amount you plan to spend in a month. You can increase or decrease it anytime without affecting past transactions.',
  },
  {
    title: '2. Custom Categories',
    body: 'You create your own categories (like Food, Tea & Snacks, or Study) and manually decide how much budget each category gets. Any leftover budget stays unallocated until you assign it.',
  },
  {
    title: '3. Expenses & Income',
    body: 'Expenses reduce your remaining monthly and category budgets. Income is tracked separately so you always know how much money came in versus how much you planned to spend.',
  },
  {
    title: '4. Savings Goals',
    body: 'Create goals for things you want to save for. Adding savings sets money aside separately from daily expenses and updates your expected cash in Money Check.',
  },
  {
    title: '5. Money Check',
    body: 'Money Check compares your expected balance (Opening Balance + Income - Expenses - Net Savings) with your actual cash or bank balance to help you spot missing or unrecorded transactions.',
  },
]

export function HelpPage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-white">
          Help & Guide
        </h1>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
          Simple explanations of how MyBudget works.
        </p>
      </div>

      <div className="space-y-3">
        {TOPICS.map((t) => (
          <Card key={t.title} className="p-5 space-y-1.5">
            <h2 className="text-sm font-semibold text-[#111827] dark:text-white">{t.title}</h2>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
              {t.body}
            </p>
          </Card>
        ))}
      </div>
    </div>
  )
}
