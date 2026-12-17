import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  TrendingUp, TrendingDown, Wallet, Repeat,
  Plus, RefreshCw, PiggyBank, ChevronLeft, ChevronRight,
  Coins, ShieldCheck,
} from 'lucide-react'

import Navbar from '../components/Navbar'
import MetricCard from '../components/MetricCard'
import SpendingChart from '../components/SpendingChart'
import TrendChart from '../components/TrendChart'
import TransactionTable from '../components/TransactionTable'
import TransactionModal from '../components/TransactionModal'
import BudgetCard from '../components/BudgetCard'
import BudgetModal from '../components/BudgetModal'
import DailyTrackerSection from '../components/daily-tracker/DailyTrackerSection'
import SubscriptionsSection from '../components/subscriptions/SubscriptionsSection'
import TransactionsSection from '../components/transactions/TransactionsSection'
import MonthlyBreakdownCard from '../components/MonthlyBreakdownCard'
import RecentTransactionsCard from '../components/RecentTransactionsCard'
import UpcomingPaymentsList from '../components/subscriptions/UpcomingPaymentsList'
import ConfirmPayModal from '../components/subscriptions/ConfirmPayModal'

import { getAnalyticsSummary } from '../api/analytics'
import { deleteTransaction } from '../api/transactions'
import { getBudgets, deleteBudget } from '../api/budgets'
import { getSubscriptions } from '../api/subscriptions'
import { formatCurrency } from '../utils/formatters'
import { MONTHS } from '../utils/constants'

// ─── Small loading skeleton ────────────────────────────────────────────────
function Skeleton({ className }) {
  return <div className={`animate-pulse bg-gray-100 rounded-xl ${className}`} />
}

export default function Dashboard() {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())

  // Data
  const [analytics, setAnalytics] = useState(null)
  const [budgets, setBudgets] = useState([])
  const [subscriptions, setSubscriptions] = useState([])
  const [txRefreshKey, setTxRefreshKey] = useState(0)

  // Loading / error
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null) // { message, type: 'success'|'error' }

  // Navigation tab (sync with ?tab= for notification click deep-linking)
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const validTabs = ['overview', 'daily-tracker', 'subscriptions', 'transactions']
  const [activeTab, setActiveTabState] = useState(
    validTabs.includes(tabParam) ? tabParam : 'overview'
  )

  const setActiveTab = useCallback(
    (tab) => {
      setActiveTabState(tab)
      setSearchParams(tab === 'overview' ? {} : { tab }, { replace: true })
    },
    [setSearchParams]
  )

  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam) && tabParam !== activeTab) {
      setActiveTabState(tabParam)
    }
  }, [tabParam, activeTab])

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined
    const handleSwMessage = (event) => {
      if (event.data?.type === 'OPEN_DAILY_TRACKER') {
        setActiveTab('daily-tracker')
      }
    }
    navigator.serviceWorker.addEventListener('message', handleSwMessage)
    return () => navigator.serviceWorker.removeEventListener('message', handleSwMessage)
  }, [setActiveTab])

  // Modal state
  const [showTxModal, setShowTxModal] = useState(false)
  const [editTx, setEditTx] = useState(null)
  const [showBudgetModal, setShowBudgetModal] = useState(false)
  const [editBudget, setEditBudget] = useState(null)
  const [payingSub, setPayingSub] = useState(null)

  // ── Toast helper ────────────────────────────────────────────────────────
  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }, [])

  // ── Fetch all data ──────────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    setLoading(true)
    try {
      const [analyticsRes, budgetsRes, subsRes] = await Promise.all([
        getAnalyticsSummary(month, year),
        getBudgets(month, year),
        getSubscriptions(),
      ])
      setAnalytics(analyticsRes.data)
      setBudgets(budgetsRes.data)
      setSubscriptions(subsRes.data.subscriptions || [])
    } catch {
      showToast('Failed to load data. Please refresh.', 'error')
    } finally {
      setLoading(false)
    }
  }, [month, year, showToast])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  // ── Month navigation ────────────────────────────────────────────────────
  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear((y) => y - 1) }
    else setMonth((m) => m - 1)
  }
  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear((y) => y + 1) }
    else setMonth((m) => m + 1)
  }
  const isCurrentMonth = month === now.getMonth() + 1 && year === now.getFullYear()

  // ── Transaction handlers ────────────────────────────────────────────────
  const handleDeleteTx = async (id) => {
    if (!window.confirm('Delete this transaction?')) return
    try {
      await deleteTransaction(id)
      showToast('Transaction deleted.')
      setTxRefreshKey((k) => k + 1)
      fetchAll()
    } catch {
      showToast('Failed to delete transaction.', 'error')
    }
  }

  const handleTxSaved = () => {
    setShowTxModal(false)
    setEditTx(null)
    showToast(editTx ? 'Transaction updated.' : 'Transaction added.')
    setTxRefreshKey((k) => k + 1)
    fetchAll()
  }

  // ── Budget handlers ─────────────────────────────────────────────────────
  const handleDeleteBudget = async (id) => {
    if (!window.confirm('Delete this budget?')) return
    try {
      await deleteBudget(id)
      showToast('Budget deleted.')
      fetchAll()
    } catch {
      showToast('Failed to delete budget.', 'error')
    }
  }

  const handleBudgetSaved = () => {
    setShowBudgetModal(false)
    setEditBudget(null)
    showToast(editBudget ? 'Budget updated.' : 'Budget added.')
    fetchAll()
  }

  // ── Unified overview metrics (from backend source of truth) ────────────
  const overview = analytics?.overview || {
    monthlyIncome: 0,
    dailyExpenses: 0,
    recurringCommitments: 0,
    paidSubscriptionAmount: 0,
    unpaidRecurringCommitments: 0,
    savingsContributions: 0,
    remainingBudget: 0,
    dailyAllowance: 0,
    monthlyTarget: 0,
    unallocatedMoney: 0,
  }

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">

        {/* ── Month Selector ── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
            <p className="text-sm text-gray-400 mt-0.5">Your financial overview</p>
          </div>
          <div className="flex items-center gap-2 bg-white border border-gray-100 shadow-sm rounded-2xl px-4 py-2">
            <button
              onClick={prevMonth}
              className="p-1 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-gray-800 w-36 text-center">
              {MONTHS.find((m) => m.value === month)?.label} {year}
            </span>
            <button
              onClick={nextMonth}
              disabled={isCurrentMonth}
              className="p-1 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={fetchAll}
              className="ml-1 p-1 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-indigo-600 transition-colors"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── Section Tabs ── */}
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              activeTab === 'overview'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-100'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab('daily-tracker')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              activeTab === 'daily-tracker'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-100'
            }`}
          >
            Daily Tracker
          </button>
          <button
            onClick={() => setActiveTab('subscriptions')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              activeTab === 'subscriptions'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-100'
            }`}
          >
            Subscriptions
          </button>
          <button
            onClick={() => setActiveTab('transactions')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              activeTab === 'transactions'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-100'
            }`}
          >
            Transactions
          </button>
        </div>

        {activeTab === 'daily-tracker' ? (
          <DailyTrackerSection
            month={month}
            year={year}
            onToast={showToast}
            onChanged={fetchAll}
          />
        ) : activeTab === 'subscriptions' ? (
          <SubscriptionsSection
            paidThisMonth={overview.paidSubscriptionAmount}
            onToast={showToast}
            onChanged={() => {
              setTxRefreshKey((k) => k + 1)
              fetchAll()
            }}
          />
        ) : activeTab === 'transactions' ? (
          <TransactionsSection
            month={month}
            year={year}
            refreshKey={txRefreshKey}
            onAdd={() => { setEditTx(null); setShowTxModal(true) }}
            onEdit={(tx) => { setEditTx(tx); setShowTxModal(true) }}
            onDelete={handleDeleteTx}
          />
        ) : (
          <>
        {/* ── Unified 6 Metric Cards ── */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-28" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <MetricCard
              label="Monthly Income"
              value={formatCurrency(overview.monthlyIncome)}
              subtext={`${analytics?.summary?.incomeCount || 0} income entries`}
              icon={<TrendingUp className="w-5 h-5" />}
              colorClass="text-emerald-600"
              bgClass="bg-emerald-50"
            />
            <MetricCard
              label="Daily Expenses"
              value={formatCurrency(overview.dailyExpenses)}
              subtext="Reconciled daily spend"
              icon={<TrendingDown className="w-5 h-5" />}
              colorClass="text-rose-500"
              bgClass="bg-rose-50"
            />
            <MetricCard
              label="Recurring Commitments"
              value={formatCurrency(overview.recurringCommitments)}
              subtext={`${formatCurrency(overview.paidSubscriptionAmount)} paid • ${formatCurrency(overview.unpaidRecurringCommitments)} unpaid`}
              icon={<Repeat className="w-5 h-5" />}
              colorClass="text-indigo-600"
              bgClass="bg-indigo-50"
            />
            <MetricCard
              label="Savings Contributions"
              value={formatCurrency(overview.savingsContributions)}
              subtext="Savings & investments"
              icon={<PiggyBank className="w-5 h-5" />}
              colorClass="text-purple-600"
              bgClass="bg-purple-50"
            />
            <MetricCard
              label="Remaining Budget"
              value={overview.monthlyTarget > 0 ? formatCurrency(overview.remainingBudget, true) : '—'}
              subtext={
                overview.monthlyTarget > 0
                  ? `Daily allowance: ${formatCurrency(overview.dailyAllowance)}`
                  : 'No daily target set'
              }
              icon={<ShieldCheck className="w-5 h-5" />}
              colorClass={overview.remainingBudget >= 0 ? 'text-emerald-600' : 'text-rose-600'}
              bgClass={overview.remainingBudget >= 0 ? 'bg-emerald-50' : 'bg-rose-50'}
            />
            <MetricCard
              label="Unallocated Money"
              value={formatCurrency(overview.unallocatedMoney, true)}
              subtext={overview.unallocatedMoney >= 0 ? 'Available after commitments' : 'Over-allocated this month'}
              icon={<Coins className="w-5 h-5" />}
              colorClass={overview.unallocatedMoney >= 0 ? 'text-indigo-600' : 'text-amber-600'}
              bgClass={overview.unallocatedMoney >= 0 ? 'bg-indigo-50' : 'bg-amber-50'}
            />
          </div>
        )}

        {/* ── Monthly Financial Breakdown ── */}
        {!loading && <MonthlyBreakdownCard overview={overview} />}

        {/* ── Charts ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-base font-bold text-gray-900 mb-4">
              Spending by Category
            </h3>
            {loading
              ? <Skeleton className="h-64" />
              : <SpendingChart data={analytics?.categoryBreakdown} />}
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-base font-bold text-gray-900 mb-4">
              6-Month Trend
            </h3>
            {loading
              ? <Skeleton className="h-64" />
              : <TrendChart data={analytics?.trend} />}
          </div>
        </div>

        {/* ── Recent Transactions + Upcoming Subscriptions ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {loading ? (
            <>
              <Skeleton className="h-64" />
              <Skeleton className="h-64" />
            </>
          ) : (
            <>
              <RecentTransactionsCard
                transactions={analytics?.recentTransactions || []}
                onViewAll={() => setActiveTab('transactions')}
              />
              <UpcomingPaymentsList
                subscriptions={subscriptions}
                onMarkPaid={(sub) => setPayingSub(sub)}
              />
            </>
          )}
        </div>

        {/* ── Budgets ── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-gray-900">Budgets</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                {MONTHS.find((m) => m.value === month)?.label} {year}
              </p>
            </div>
            <button
              onClick={() => { setEditBudget(null); setShowBudgetModal(true) }}
              className="flex items-center gap-1.5 text-sm font-semibold bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors"
            >
              <Plus className="w-4 h-4" /> Add Budget
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-36" />)}
            </div>
          ) : budgets.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <PiggyBank className="w-10 h-10 mx-auto mb-3 text-gray-200" />
              <p className="font-medium text-sm">No budgets for this month.</p>
              <p className="text-xs mt-1">Click "Add Budget" to set spending limits.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {budgets.map((b) => (
                <BudgetCard
                  key={b._id}
                  budget={b}
                  onEdit={(budget) => { setEditBudget(budget); setShowBudgetModal(true) }}
                  onDelete={handleDeleteBudget}
                />
              ))}
            </div>
          )}
        </div>
          </>
        )}
      </main>

      {/* ── Toast notification ── */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-2xl shadow-xl text-sm font-semibold text-white transition-all
            ${toast.type === 'error' ? 'bg-red-500' : 'bg-emerald-500'}`}
        >
          {toast.message}
        </div>
      )}

      {/* ── Modals ── */}
      {showTxModal && (
        <TransactionModal
          transaction={editTx}
          onClose={() => { setShowTxModal(false); setEditTx(null) }}
          onSaved={handleTxSaved}
        />
      )}

      {showBudgetModal && (
        <BudgetModal
          budget={editBudget}
          currentMonth={month}
          currentYear={year}
          onClose={() => { setShowBudgetModal(false); setEditBudget(null) }}
          onSaved={handleBudgetSaved}
        />
      )}

      {payingSub && (
        <ConfirmPayModal
          subscription={payingSub}
          onClose={() => setPayingSub(null)}
          onPaid={(name) => {
            setPayingSub(null)
            showToast(`Recorded payment for ${name}.`)
            setTxRefreshKey((k) => k + 1)
            fetchAll()
          }}
        />
      )}
    </div>
  )
}
