import { CalendarCheck2, Clock, Pencil } from 'lucide-react'
import { formatCurrency } from '../../utils/formatters'

export default function DailyHistoryList({
  checkIns = [],
  trend = [],
  page,
  totalPages,
  onPageChange,
  onEditCheckIn,
}) {
  const trendByDate = new Map(trend.map((t) => [t.date, t]))

  if (checkIns.length === 0) {
    return (
      <div className="text-center py-12 text-gray-400">
        <CalendarCheck2 className="w-10 h-10 mx-auto mb-3 text-gray-200" />
        <p className="font-medium text-sm">No daily check-ins recorded yet.</p>
        <p className="text-xs mt-1">Click &ldquo;Daily Check-In&rdquo; to log today&apos;s spending.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide border-b border-gray-100">
              <th className="pb-3 pl-2">Date</th>
              <th className="pb-3">Status</th>
              <th className="pb-3">Note</th>
              <th className="pb-3 text-right">Reported</th>
              <th className="pb-3 text-right">Tx Total</th>
              <th className="pb-3 text-right pr-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {checkIns.map((ci) => {
              const dayInfo = trendByDate.get(ci.date)
              return (
                <tr key={ci._id} className="hover:bg-gray-50 transition-colors">
                  <td className="py-3.5 pl-2 font-medium text-gray-800 whitespace-nowrap">
                    {ci.date}
                  </td>
                  <td className="py-3.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                      <CalendarCheck2 className="w-3 h-3" /> Completed
                    </span>
                  </td>
                  <td className="py-3.5 text-gray-500 max-w-[220px] truncate">
                    {ci.note || <span className="text-gray-300 italic">—</span>}
                  </td>
                  <td className="py-3.5 text-right font-bold text-gray-900">
                    {formatCurrency(ci.amount)}
                  </td>
                  <td className="py-3.5 text-right text-gray-500">
                    {dayInfo ? formatCurrency(dayInfo.transactionAmount) : '—'}
                  </td>
                  <td className="py-3.5 text-right pr-2">
                    <button
                      onClick={() => onEditCheckIn(ci, dayInfo?.transactionAmount || 0)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs text-gray-500">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="px-3 py-1.5 rounded-lg border border-gray-200 font-semibold hover:bg-gray-50 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              className="px-3 py-1.5 rounded-lg border border-gray-200 font-semibold hover:bg-gray-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
