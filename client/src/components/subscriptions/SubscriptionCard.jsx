import { CheckCircle2, Pause, Play, Pencil, Trash2 } from 'lucide-react'
import { formatCurrency, formatDate } from '../../utils/formatters'
import { getDaysUntilDue } from './UpcomingPaymentsList'

const FREQ_SHORT = {
  weekly: '/wk',
  monthly: '/mo',
  yearly: '/yr',
}

export default function SubscriptionCard({
  subscription,
  onMarkPaid,
  onToggle,
  onEdit,
  onDelete,
  togglingId,
}) {
  const isActive = subscription.status === 'active'
  const daysRemaining = getDaysUntilDue(subscription.nextPaymentDate)
  const isOverdue = isActive && daysRemaining < 0
  const isToggling = togglingId === subscription._id

  return (
    <div
      className={`bg-white rounded-2xl border p-5 shadow-sm transition-all flex flex-col justify-between gap-4 ${
        isActive ? 'border-gray-100' : 'border-gray-100 opacity-75 bg-gray-50/50'
      }`}
    >
      {/* Top Row: Name, Category, Status */}
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="font-bold text-gray-900 truncate">{subscription.name}</h4>
            <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
              {subscription.category}
            </span>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                isActive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-gray-200 text-gray-600'
              }`}
            >
              {isActive ? 'Active' : 'Paused'}
            </span>
            {isOverdue && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600">
                Overdue
              </span>
            )}
          </div>
        </div>

        {/* Amount & Monthly Equivalent */}
        <div className="pt-2">
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-gray-900">
              {formatCurrency(subscription.amount)}
            </span>
            <span className="text-xs font-semibold text-gray-400">
              {FREQ_SHORT[subscription.frequency] || ''}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5">
            Monthly eq: {formatCurrency(subscription.monthlyEquivalent)} • Next:{' '}
            <span className={isOverdue ? 'text-rose-600 font-semibold' : 'text-gray-600 font-medium'}>
              {formatDate(subscription.nextPaymentDate)}
            </span>
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between gap-2 pt-3 border-t border-gray-100">
        <button
          onClick={() => onMarkPaid(subscription)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-colors"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          Mark as Paid
        </button>

        <div className="flex items-center gap-1">
          <button
            onClick={() => onToggle(subscription._id)}
            disabled={isToggling}
            title={isActive ? 'Pause subscription' : 'Resume subscription'}
            className="p-2 rounded-xl text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 transition-colors"
          >
            {isActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            onClick={() => onEdit(subscription)}
            title="Edit subscription"
            className="p-2 rounded-xl text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => onDelete(subscription._id)}
            title="Delete subscription"
            className="p-2 rounded-xl text-gray-500 hover:text-red-500 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
