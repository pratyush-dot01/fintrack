import { useState } from 'react'
import { X, CheckCircle2 } from 'lucide-react'
import { paySubscription } from '../../api/subscriptions'
import { formatCurrency, formatDate, todayInputDate } from '../../utils/formatters'

export default function ConfirmPayModal({ subscription, onClose, onPaid }) {
  const [actualDate, setActualDate] = useState(todayInputDate())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (!subscription) return null

  const handleConfirm = async (e) => {
    e.preventDefault()
    if (loading) return
    setError('')
    setLoading(true)
    try {
      await paySubscription(subscription._id, {
        scheduledPaymentDate: subscription.nextPaymentDate,
        actualPaymentDate: actualDate ? `${actualDate}T00:00:00.000Z` : undefined,
      })
      onPaid(subscription.name)
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to record subscription payment.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">Confirm Payment</h2>
          <button
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="px-6 py-5 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl px-4 py-2">
              {error}
            </div>
          )}

          <div className="bg-gray-50 rounded-xl p-4 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-gray-500">Subscription</span>
              <span className="font-semibold text-gray-900">{subscription.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500">Amount Due</span>
              <span className="font-bold text-indigo-600">
                {formatCurrency(subscription.amount)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500">Scheduled Date</span>
              <span className="font-medium text-gray-800">
                {formatDate(subscription.nextPaymentDate)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Actual Payment Date
            </label>
            <input
              type="date"
              required
              value={actualDate}
              onChange={(e) => setActualDate(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <p className="text-xs text-gray-400 mt-1">
              This will record the expense transaction and advance the next billing date.
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              {loading ? 'Recording…' : 'Mark as Paid'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
