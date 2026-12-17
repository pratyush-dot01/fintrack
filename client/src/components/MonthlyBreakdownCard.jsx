import { formatCurrency } from '../utils/formatters'

export default function MonthlyBreakdownCard({ overview }) {
  if (!overview) return null

  const {
    monthlyIncome = 0,
    dailyExpenses = 0,
    paidSubscriptionAmount = 0,
    unpaidRecurringCommitments = 0,
    savingsContributions = 0,
    unallocatedMoney = 0,
  } = overview

  const rows = [
    {
      label: 'Daily Expenses (Reconciled)',
      value: dailyExpenses,
      color: 'bg-rose-500',
      textColor: 'text-rose-600',
    },
    {
      label: 'Paid Subscriptions',
      value: paidSubscriptionAmount,
      color: 'bg-indigo-500',
      textColor: 'text-indigo-600',
    },
    {
      label: 'Unpaid Recurring Commitments',
      value: unpaidRecurringCommitments,
      color: 'bg-amber-500',
      textColor: 'text-amber-600',
    },
    {
      label: 'Savings & Investments',
      value: savingsContributions,
      color: 'bg-emerald-500',
      textColor: 'text-emerald-600',
    },
  ]

  const base = monthlyIncome > 0
    ? monthlyIncome
    : Math.max(
        1,
        dailyExpenses + paidSubscriptionAmount + unpaidRecurringCommitments + savingsContributions
      )

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-bold text-gray-900">Monthly Financial Breakdown</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Actual expenses, paid vs. unpaid commitments, savings, and unallocated balance
          </p>
        </div>
        <div className="text-sm font-bold text-gray-900">
          Unallocated:{' '}
          <span className={unallocatedMoney >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
            {formatCurrency(unallocatedMoney, true)}
          </span>
        </div>
      </div>

      {/* Stacked allocation bar */}
      <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden flex mb-5">
        {rows.map((r) => {
          const pct = Math.max(0, Math.min(100, (r.value / base) * 100))
          return pct > 0 ? (
            <div
              key={r.label}
              style={{ width: `${pct}%` }}
              className={`${r.color} h-full transition-all duration-300`}
              title={`${r.label}: ${formatCurrency(r.value)}`}
            />
          ) : null
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {rows.map((r) => (
          <div key={r.label} className="bg-gray-50 rounded-xl px-4 py-3">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${r.color}`} />
              <span className="text-xs font-medium text-gray-500 truncate">{r.label}</span>
            </div>
            <p className={`text-base font-bold mt-1 ${r.textColor}`}>
              {formatCurrency(r.value)}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
