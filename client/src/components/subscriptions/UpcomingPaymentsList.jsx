import { CalendarClock, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { formatCurrency, formatDate } from '../../utils/formatters'

export const getDaysUntilDue = (nextPaymentDate) => {
  const now = new Date()
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const d = new Date(nextPaymentDate)
  const dueUtc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  return Math.round((dueUtc - todayUtc) / (1000 * 60 * 60 * 24))
}

export default function UpcomingPaymentsList({ subscriptions = [], onMarkPaid }) {
  const upcoming = subscriptions
    .filter((sub) => sub.status === 'active')
    .map((sub) => ({ ...sub, daysRemaining: getDaysUntilDue(sub.nextPaymentDate) }))
    .filter((sub) => sub.daysRemaining <= 14)
    .sort((a, b) => a.daysRemaining - b.daysRemaining)

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-bold text-gray-900">Upcoming &amp; Overdue Payments</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Active commitments due within the next 14 days
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-600">
          {upcoming.length} due
        </span>
      </div>

      {upcoming.length === 0 ? (
        <div className="text-center py-8 text-gray-400">
          <CalendarClock className="w-9 h-9 mx-auto mb-2 text-gray-200" />
          <p className="text-sm font-medium">No upcoming or overdue payments in the next 14 days.</p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100">
          {upcoming.map((sub) => {
            const isOverdue = sub.daysRemaining < 0
            const isDueToday = sub.daysRemaining === 0

            return (
              <div
                key={sub._id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`p-2 rounded-xl shrink-0 ${
                      isOverdue
                        ? 'bg-rose-50 text-rose-600'
                        : isDueToday
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-indigo-50 text-indigo-600'
                    }`}
                  >
                    {isOverdue ? (
                      <AlertTriangle className="w-4 h-4" />
                    ) : (
                      <CalendarClock className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-gray-900 truncate">{sub.name}</p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          isOverdue
                            ? 'bg-rose-50 text-rose-600'
                            : isDueToday
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-indigo-50 text-indigo-600'
                        }`}
                      >
                        {isOverdue
                          ? `Overdue by ${Math.abs(sub.daysRemaining)}d`
                          : isDueToday
                            ? 'Due today'
                            : `In ${sub.daysRemaining}d`}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {sub.category} • Due {formatDate(sub.nextPaymentDate)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <span className="text-sm font-bold text-gray-900">
                    {formatCurrency(sub.amount)}
                  </span>
                  <button
                    onClick={() => onMarkPaid(sub)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mark as Paid
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
