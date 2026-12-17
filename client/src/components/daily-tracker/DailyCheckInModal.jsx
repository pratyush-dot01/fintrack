import { useState, useEffect } from 'react'
import { X, Info } from 'lucide-react'
import { upsertDailyCheckIn } from '../../api/dailyTracker'
import { formatCurrency } from '../../utils/formatters'

export default function DailyCheckInModal({
  initialData,
  recordedTransactionAmount = 0,
  defaultDate,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(initialData?.date)
  const [form, setForm] = useState({
    date: initialData?.date || defaultDate || '',
    amount: initialData?.amount !== undefined ? String(initialData.amount) : '',
    note: initialData?.note || '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setForm({
      date: initialData?.date || defaultDate || '',
      amount: initialData?.amount !== undefined ? String(initialData.amount) : '',
      note: initialData?.note || '',
    })
  }, [initialData, defaultDate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (form.amount === '' || Number.isNaN(Number(form.amount)) || Number(form.amount) < 0) {
      setError('Please enter a valid non-negative spending amount (0 for no-spend day).')
      return
    }
    if (!form.date) {
      setError('Please select a date.')
      return
    }

    setLoading(true)
    try {
      await upsertDailyCheckIn({
        date: form.date,
        amount: Number(form.amount),
        note: form.note.trim(),
      })
      onSaved(isEdit)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save daily check-in.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">
            {isEdit ? 'Update Daily Check-In' : 'Daily Spending Check-In'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl px-4 py-2">
              {error}
            </div>
          )}

          {/* Recorded transactions reconciliation banner */}
          <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl px-4 py-3 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div className="text-xs text-indigo-900 space-y-1">
              <p className="font-semibold">
                Recorded transaction expenses for {form.date || 'this day'}:{' '}
                {formatCurrency(recordedTransactionAmount)}
              </p>
              <p className="text-indigo-700">
                Enter your total spending for the day. FinTrack reconciles check-ins with
                recorded transactions automatically without double-counting.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Total Daily Spending (₹)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              placeholder="e.g. 450 (or 0 for no-spend)"
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Note <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={form.note}
              onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
              placeholder="Coffee, groceries, transport..."
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 resize-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors"
            >
              {loading ? 'Saving…' : isEdit ? 'Update Check-In' : 'Save Check-In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
