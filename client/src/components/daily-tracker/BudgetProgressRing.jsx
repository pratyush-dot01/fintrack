import { AlertTriangle, CheckCircle2, Target } from 'lucide-react'
import { formatCurrency } from '../../utils/formatters'

export default function BudgetProgressRing({
  monthlyTarget = 0,
  dailyExpenses = 0,
  remainingBudget = 0,
  dailyAllowance = 0,
  remainingDays = 0,
}) {
  const hasTarget = monthlyTarget > 0
  const rawPercent = hasTarget ? Math.round((dailyExpenses / monthlyTarget) * 100) : 0
  const clampedPercent = Math.min(100, Math.max(0, rawPercent))
  const isExceeded = hasTarget && (dailyExpenses > monthlyTarget || remainingBudget < 0)
  const isApproaching = hasTarget && !isExceeded && rawPercent >= 75

  const radius = 64
  const strokeWidth = 12
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (clampedPercent / 100) * circumference

  const ringColor = !hasTarget
    ? '#e5e7eb'
    : isExceeded
      ? '#f43f5e'
      : isApproaching
        ? '#f59e0b'
        : '#6366f1'

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col sm:flex-row items-center gap-6">
      {/* Circular SVG Progress Ring */}
      <div className="relative shrink-0 w-40 h-40 flex items-center justify-center">
        <svg className="w-40 h-40 -rotate-90" viewBox="0 0 160 160">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="#f3f4f6"
            strokeWidth={strokeWidth}
          />
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
          <span
            className={`text-2xl font-bold ${
              isExceeded
                ? 'text-rose-600'
                : isApproaching
                  ? 'text-amber-600'
                  : 'text-gray-900'
            }`}
          >
            {hasTarget ? `${rawPercent}%` : '—'}
          </span>
          <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wide">
            {hasTarget ? 'Consumed' : 'No Target'}
          </span>
        </div>
      </div>

      {/* Status & Breakdown */}
      <div className="flex-1 min-w-0 w-full space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-gray-900">Monthly Budget Utilization</h3>

          {!hasTarget ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
              <Target className="w-3.5 h-3.5" /> Set a target
            </span>
          ) : isExceeded ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-600">
              <AlertTriangle className="w-3.5 h-3.5" /> Target exceeded
            </span>
          ) : isApproaching ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
              <AlertTriangle className="w-3.5 h-3.5" /> Approaching target
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" /> On track
            </span>
          )}
        </div>

        <p className="text-sm text-gray-500">
          {!hasTarget
            ? 'Configure a monthly spending target to track your daily allowance and budget pace.'
            : isExceeded
              ? `You have exceeded your monthly target by ${formatCurrency(Math.abs(remainingBudget))}.`
              : isApproaching
                ? `You have used ${rawPercent}% of your target with ${remainingDays} day${remainingDays === 1 ? '' : 's'} left.`
                : `You can spend up to ${formatCurrency(dailyAllowance)} per day for the remaining ${remainingDays} day${remainingDays === 1 ? '' : 's'}.`}
        </p>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="bg-gray-50 rounded-xl px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-gray-400 uppercase">Spent</p>
            <p className="text-sm font-bold text-gray-900 mt-0.5">
              {formatCurrency(dailyExpenses)}
            </p>
          </div>
          <div className="bg-gray-50 rounded-xl px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-gray-400 uppercase">Target</p>
            <p className="text-sm font-bold text-gray-900 mt-0.5">
              {hasTarget ? formatCurrency(monthlyTarget) : 'Not set'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
