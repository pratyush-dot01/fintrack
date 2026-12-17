import { useState, useEffect, useCallback } from 'react'
import {
  Target,
  Wallet,
  TrendingDown,
  CalendarClock,
  CheckCircle2,
  Clock,
  Plus,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import MetricCard from '../MetricCard'
import BudgetProgressRing from './BudgetProgressRing'
import DailyCheckInModal from './DailyCheckInModal'
import DailySettingsCard from './DailySettingsCard'
import DailyTrendChart from './DailyTrendChart'
import DailyHistoryList from './DailyHistoryList'
import { getDailySummary, getDailyHistory } from '../../api/dailyTracker'
import { formatCurrency } from '../../utils/formatters'
import { MONTHS } from '../../utils/constants'

function Skeleton({ className }) {
  return <div className={`animate-pulse bg-gray-100 rounded-xl ${className}`} />
}

export default function DailyTrackerSection({ month, year, onToast, onChanged }) {
  const [summary, setSummary] = useState(null)
  const [history, setHistory] = useState([])
  const [historyPage, setHistoryPage] = useState(1)
  const [historyTotalPages, setHistoryTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showCheckInModal, setShowCheckInModal] = useState(false)
  const [editingCheckIn, setEditingCheckIn] = useState(null)
  const [editingTxAmount, setEditingTxAmount] = useState(0)

  const fetchTrackerData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [sumRes, histRes] = await Promise.all([
        getDailySummary(month, year),
        getDailyHistory({ page: historyPage, limit: 10 }),
      ])
      setSummary(sumRes.data)
      setHistory(histRes.data.checkIns)
      setHistoryTotalPages(histRes.data.pages || 1)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load daily spending tracker.')
    } finally {
      setLoading(false)
    }
  }, [month, year, historyPage])

  useEffect(() => {
    fetchTrackerData()
  }, [fetchTrackerData])

  const openTodayCheckIn = () => {
    const todayDate = summary?.todayDate
    const todayTrend = summary?.trend?.find((t) => t.date === todayDate)
    setEditingCheckIn(summary?.todayCheckIn || null)
    setEditingTxAmount(todayTrend?.transactionAmount || 0)
    setShowCheckInModal(true)
  }

  const openEditCheckIn = (checkIn, txAmount) => {
    setEditingCheckIn(checkIn)
    setEditingTxAmount(txAmount)
    setShowCheckInModal(true)
  }

  const handleCheckInSaved = (wasEdit) => {
    setShowCheckInModal(false)
    setEditingCheckIn(null)
    onToast?.(wasEdit ? 'Daily check-in updated.' : 'Daily check-in saved.')
    fetchTrackerData()
    onChanged?.()
  }

  const handleSettingsSaved = () => {
    onToast?.('Daily tracker settings updated.')
    fetchTrackerData()
    onChanged?.()
  }

  if (loading && !summary) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-56" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    )
  }

  if (error && !summary) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-rose-100 p-8 text-center space-y-3">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <p className="text-sm font-semibold text-gray-900">{error}</p>
        <button
          onClick={fetchTrackerData}
          className="inline-flex items-center gap-1.5 text-sm font-semibold bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors"
        >
          <RefreshCw className="w-4 h-4" /> Retry
        </button>
      </div>
    )
  }

  const monthlyTarget = summary?.monthlyTarget ?? 0
  const dailyExpenses = summary?.dailyExpenses ?? 0
  const remainingBudget = summary?.remainingBudget ?? 0
  const dailyAllowance = summary?.dailyAllowance ?? 0
  const remainingDays = summary?.remainingDays ?? 0
  const progressPercent = summary?.progressPercent ?? 0
  const todayCheckIn = summary?.todayCheckIn
  const monthLabel = MONTHS.find((m) => m.value === month)?.label

  return (
    <div className="space-y-6">
      {/* Top Action Banner */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          {todayCheckIn ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              Today&apos;s Check-In Completed ({formatCurrency(todayCheckIn.amount)})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
              <Clock className="w-4 h-4" />
              Today&apos;s Check-In Pending
            </span>
          )}
          <span className="text-xs text-gray-400 hidden md:inline">
            Timezone: {summary?.settings?.timezone || 'UTC'}
          </span>
        </div>

        <button
          onClick={openTodayCheckIn}
          className="flex items-center justify-center gap-1.5 text-sm font-semibold bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {todayCheckIn ? 'Update Today\'s Check-In' : 'Daily Check-In'}
        </button>
      </div>

      {/* 4 Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Monthly Target"
          value={monthlyTarget > 0 ? formatCurrency(monthlyTarget) : 'Not set'}
          subtext={`${monthLabel} ${year}`}
          icon={<Target className="w-5 h-5" />}
          colorClass="text-indigo-600"
          bgClass="bg-indigo-50"
        />
        <MetricCard
          label="Spent This Month"
          value={formatCurrency(dailyExpenses)}
          subtext={monthlyTarget > 0 ? `${progressPercent}% of target` : 'Reconciled daily spend'}
          icon={<TrendingDown className="w-5 h-5" />}
          colorClass="text-rose-500"
          bgClass="bg-rose-50"
        />
        <MetricCard
          label="Remaining Budget"
          value={monthlyTarget > 0 ? formatCurrency(remainingBudget, true) : '—'}
          subtext={
            monthlyTarget === 0
              ? 'Set a target below'
              : remainingBudget >= 0
                ? 'Available for daily spend'
                : 'Over monthly target'
          }
          icon={<Wallet className="w-5 h-5" />}
          colorClass={remainingBudget >= 0 ? 'text-emerald-600' : 'text-rose-600'}
          bgClass={remainingBudget >= 0 ? 'bg-emerald-50' : 'bg-rose-50'}
        />
        <MetricCard
          label="Daily Allowance"
          value={monthlyTarget > 0 ? formatCurrency(dailyAllowance) : '—'}
          subtext={`${remainingDays} day${remainingDays === 1 ? '' : 's'} remaining`}
          icon={<CalendarClock className="w-5 h-5" />}
          colorClass="text-purple-600"
          bgClass="bg-purple-50"
        />
      </div>

      {/* Circular Progress Ring */}
      <BudgetProgressRing
        monthlyTarget={monthlyTarget}
        dailyExpenses={dailyExpenses}
        remainingBudget={remainingBudget}
        dailyAllowance={dailyAllowance}
        remainingDays={remainingDays}
      />

      {/* Trend Chart + Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="mb-4">
            <h3 className="text-base font-bold text-gray-900">
              Daily Spending Trend ({monthLabel} {year})
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Reconciled daily totals (check-ins &amp; recorded transactions)
            </p>
          </div>
          <DailyTrendChart data={summary?.trend} />
        </div>

        <DailySettingsCard
          settings={summary?.settings}
          onSaved={handleSettingsSaved}
          onSuccess={(msg) => onToast?.(msg, 'success')}
          onError={(msg) => onToast?.(msg, 'error')}
        />
      </div>

      {/* Check-in History */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-bold text-gray-900">Check-In History</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Edit past check-ins or review recorded transactions
            </p>
          </div>
        </div>

        <DailyHistoryList
          checkIns={history}
          trend={summary?.trend || []}
          page={historyPage}
          totalPages={historyTotalPages}
          onPageChange={setHistoryPage}
          onEditCheckIn={openEditCheckIn}
        />
      </div>

      {showCheckInModal && (
        <DailyCheckInModal
          initialData={editingCheckIn}
          recordedTransactionAmount={editingTxAmount}
          defaultDate={summary?.todayDate}
          onClose={() => {
            setShowCheckInModal(false)
            setEditingCheckIn(null)
          }}
          onSaved={handleCheckInSaved}
        />
      )}
    </div>
  )
}
