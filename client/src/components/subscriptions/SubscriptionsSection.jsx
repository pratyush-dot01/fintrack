import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Repeat,
  CalendarRange,
  BellRing,
  CheckCircle2,
  Plus,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import MetricCard from '../MetricCard'
import SubscriptionCard from './SubscriptionCard'
import SubscriptionModal from './SubscriptionModal'
import ConfirmPayModal from './ConfirmPayModal'
import UpcomingPaymentsList, { getDaysUntilDue } from './UpcomingPaymentsList'
import {
  getSubscriptions,
  toggleSubscription,
  deleteSubscription,
} from '../../api/subscriptions'
import { formatCurrency } from '../../utils/formatters'
import { CATEGORIES } from '../../utils/constants'

function Skeleton({ className }) {
  return <div className={`animate-pulse bg-gray-100 rounded-xl ${className}`} />
}

export default function SubscriptionsSection({
  paidThisMonth = 0,
  onToast,
  onChanged,
}) {
  const [subscriptions, setSubscriptions] = useState([])
  const [summary, setSummary] = useState({
    monthlyTotal: 0,
    annualTotal: 0,
    activeCount: 0,
    pausedCount: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')

  // Modals & action states
  const [showSubModal, setShowSubModal] = useState(false)
  const [editingSub, setEditingSub] = useState(null)
  const [payingSub, setPayingSub] = useState(null)
  const [togglingId, setTogglingId] = useState(null)

  const fetchSubscriptions = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getSubscriptions()
      setSubscriptions(res.data.subscriptions || [])
      setSummary(
        res.data.summary || {
          monthlyTotal: 0,
          annualTotal: 0,
          activeCount: 0,
          pausedCount: 0,
        }
      )
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load subscriptions.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSubscriptions()
  }, [fetchSubscriptions])

  const { upcoming7DaysCount, overdueCount } = useMemo(() => {
    let due7 = 0
    let overdue = 0
    for (const s of subscriptions) {
      if (s.status !== 'active') continue
      const days = getDaysUntilDue(s.nextPaymentDate)
      if (days < 0) overdue += 1
      else if (days <= 7) due7 += 1
    }
    return { upcoming7DaysCount: due7, overdueCount: overdue }
  }, [subscriptions])

  const filteredSubscriptions = useMemo(
    () =>
      subscriptions.filter((sub) => {
        if (statusFilter !== 'all' && sub.status !== statusFilter) return false
        if (categoryFilter !== 'all' && sub.category !== categoryFilter) return false
        return true
      }),
    [subscriptions, statusFilter, categoryFilter]
  )

  const handleToggle = async (id) => {
    setTogglingId(id)
    try {
      const res = await toggleSubscription(id)
      onToast?.(
        res.data.status === 'paused'
          ? 'Subscription paused.'
          : 'Subscription resumed.'
      )
      await fetchSubscriptions()
      onChanged?.()
    } catch (err) {
      onToast?.(
        err.response?.data?.message || 'Failed to update subscription status.',
        'error'
      )
    } finally {
      setTogglingId(null)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this subscription? Past payment transactions will remain in your history.')) {
      return
    }
    try {
      await deleteSubscription(id)
      onToast?.('Subscription deleted.')
      await fetchSubscriptions()
      onChanged?.()
    } catch (err) {
      onToast?.(
        err.response?.data?.message || 'Failed to delete subscription.',
        'error'
      )
    }
  }

  const handleSaved = (wasEdit) => {
    setShowSubModal(false)
    setEditingSub(null)
    onToast?.(wasEdit ? 'Subscription updated.' : 'Subscription added.')
    fetchSubscriptions()
    onChanged?.()
  }

  const handlePaid = (name) => {
    setPayingSub(null)
    onToast?.(`Recorded payment for ${name}.`)
    fetchSubscriptions()
    onChanged?.()
  }

  if (loading && subscriptions.length === 0) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-44" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-44" />)}
        </div>
      </div>
    )
  }

  if (error && subscriptions.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-rose-100 p-8 text-center space-y-3">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <p className="text-sm font-semibold text-gray-900">{error}</p>
        <button
          onClick={fetchSubscriptions}
          className="inline-flex items-center gap-1.5 text-sm font-semibold bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors"
        >
          <RefreshCw className="w-4 h-4" /> Retry
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Active Monthly"
          value={formatCurrency(summary.monthlyTotal)}
          subtext={`${summary.activeCount} active • ${summary.pausedCount} paused`}
          icon={<Repeat className="w-5 h-5" />}
          colorClass="text-indigo-600"
          bgClass="bg-indigo-50"
        />
        <MetricCard
          label="Estimated Annual"
          value={formatCurrency(summary.annualTotal)}
          subtext="Projected yearly cost"
          icon={<CalendarRange className="w-5 h-5" />}
          colorClass="text-purple-600"
          bgClass="bg-purple-50"
        />
        <MetricCard
          label="Upcoming (7 Days)"
          value={String(upcoming7DaysCount)}
          subtext={
            overdueCount > 0
              ? `${overdueCount} overdue • ${upcoming7DaysCount} due in 7d`
              : `${upcoming7DaysCount} due in next 7 days`
          }
          icon={<BellRing className="w-5 h-5" />}
          colorClass={
            overdueCount > 0
              ? 'text-rose-600'
              : upcoming7DaysCount > 0
                ? 'text-amber-600'
                : 'text-gray-500'
          }
          bgClass={
            overdueCount > 0
              ? 'bg-rose-50'
              : upcoming7DaysCount > 0
                ? 'bg-amber-50'
                : 'bg-gray-100'
          }
        />
        <MetricCard
          label="Paid This Month"
          value={formatCurrency(paidThisMonth)}
          subtext="Completed subscription payments"
          icon={<CheckCircle2 className="w-5 h-5" />}
          colorClass="text-emerald-600"
          bgClass="bg-emerald-50"
        />
      </div>

      {/* Upcoming & Overdue Payments */}
      <UpcomingPaymentsList
        subscriptions={subscriptions}
        onMarkPaid={(sub) => setPayingSub(sub)}
      />

      {/* Subscriptions Grid + Filters */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-5">
          <div>
            <h3 className="text-base font-bold text-gray-900">All Subscriptions</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Manage recurring commitments and billing schedules
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status filter */}
            <div className="flex items-center bg-gray-100 rounded-xl p-1 text-xs font-semibold">
              {['all', 'active', 'paused'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg capitalize transition-colors ${
                    statusFilter === st
                      ? 'bg-white text-indigo-600 shadow-sm'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {/* Category filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
            >
              <option value="all">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              onClick={() => {
                setEditingSub(null)
                setShowSubModal(true)
              }}
              className="flex items-center gap-1.5 text-sm font-semibold bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors"
            >
              <Plus className="w-4 h-4" /> Add Subscription
            </button>
          </div>
        </div>

        {filteredSubscriptions.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <Repeat className="w-10 h-10 mx-auto mb-3 text-gray-200" />
            <p className="font-medium text-sm">
              {subscriptions.length === 0
                ? 'No subscriptions added yet.'
                : 'No subscriptions match the selected filters.'}
            </p>
            <p className="text-xs mt-1">
              {subscriptions.length === 0
                ? 'Click "Add Subscription" to track recurring bills and commitments.'
                : 'Try clearing your status or category filter.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSubscriptions.map((sub) => (
              <SubscriptionCard
                key={sub._id}
                subscription={sub}
                onMarkPaid={(s) => setPayingSub(s)}
                onToggle={handleToggle}
                onEdit={(s) => {
                  setEditingSub(s)
                  setShowSubModal(true)
                }}
                onDelete={handleDelete}
                togglingId={togglingId}
              />
            ))}
          </div>
        )}
      </div>

      {showSubModal && (
        <SubscriptionModal
          subscription={editingSub}
          onClose={() => {
            setShowSubModal(false)
            setEditingSub(null)
          }}
          onSaved={handleSaved}
        />
      )}

      {payingSub && (
        <ConfirmPayModal
          subscription={payingSub}
          onClose={() => setPayingSub(null)}
          onPaid={handlePaid}
        />
      )}
    </div>
  )
}
