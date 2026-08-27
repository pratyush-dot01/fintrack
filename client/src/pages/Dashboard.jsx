import { useState, useEffect, useCallback } from 'react'
import {
  TrendingUp, TrendingDown, Wallet, BarChart2,
  Plus, RefreshCw, PiggyBank, ChevronLeft, ChevronRight,
} from 'lucide-react'

import Navbar from '../components/Navbar'
import MetricCard from '../components/MetricCard'
import SpendingChart from '../components/SpendingChart'
import TrendChart from '../components/TrendChart'
import TransactionTable from '../components/TransactionTable'
import TransactionModal from '../components/TransactionModal'
import BudgetCard from '../components/BudgetCard'
import BudgetModal from '../components/BudgetModal'

import { getAnalyticsSummary } from '../api/analytics'
import { getTransactions, deleteTransaction } from '../api/transactions'
import { getBudgets, deleteBudget } from '../api/budgets'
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
  const [transactions, setTransactions] = useState([])
  const [budgets, setBudgets] = useState([])
  const [txPage, setTxPage] = useState(1)
  const [txTotalPages, setTxTotalPages] = useState(1)

  // Loading / error
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null) // { message, type: 'success'|'error' }

  // Modal state
  const [showTxModal, setShowTxModal] = useState(false)
  const [editTx, setEditTx] = useState(null)
  const [showBudgetModal, setShowBudgetModal] = useState(false)
  const [editBudget, setEditBudget] = useState(null)

  // ── Toast helper ────────────────────────────────────────────────────────
  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }, [])

  // ── Fetch all data ──────────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    setLoading(true)
    try {
      const [analyticsRes, txRes, budgetsRes] = await Promise.all([
        getAnalyticsSummary(month, year),
        getTransactions({ page: txPage, limit: 10 }),
        getBudgets(month, year),
      ])
      setAnalytics(analyticsRes.data)
      setTransactions(txRes.data.transactions)
      setTxTotalPages(txRes.data.pages)
      setBudgets(budgetsRes.data)
    } catch {
      showToast('Failed to load data. Please refresh.', 'error')
    } finally {
      setLoading(false)
    }
  }, [month, year, txPage, showToast])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  // ── Month navigation ────────────────────────────────────────────────────
  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear((y) => y - 1) }
    else setMonth((m) => m - 1)
    setTxPage(1)
  }
  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear((y) => y + 1) }
    else setMonth((m) => m + 1)
    setTxPage(1)
  }
  const isCurrentMonth = month === now.getMonth() + 1 && year === now.getFullYear()

  // ── Transaction handlers ────────────────────────────────────────────────
  const handleDeleteTx = async (id) => {
    if (!window.confirm('Delete this transaction?')) return
    try {
      await deleteTransaction(id)
      showToast('Transaction deleted.')
      fetchAll()
    } catch {
      showToast('Failed to delete transaction.', 'error')
    }
  }

  const handleTxSaved = () => {
    setShowTxModal(false)
    setEditTx(null)
    showToast(editTx ? 'Transaction updated.' : 'Transaction added.')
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

  // ── Derived metrics ─────────────────────────────────────────────────────
  const { income = 0, expense = 0, balance = 0, expenseCount = 0 } =
    analytics?.summary || {}
  const savingsRate =
    income > 0 ? Math.round(((income - expense) / income) * 100) : 0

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

        {/* ── Metric Cards ── */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              label="Total Income"
              value={formatCurrency(income)}
              subtext={`${analytics?.summary?.incomeCount || 0} transactions`}
              icon={<TrendingUp className="w-5 h-5" />}
              colorClass="text-emerald-600"
              bgClass="bg-emerald-50"
            />
            <MetricCard
              label="Total Expense"
              value={formatCurrency(expense)}
              subtext={`${expenseCount} transactions`}
              icon={<TrendingDown className="w-5 h-5" />}
              colorClass="text-rose-500"
              bgClass="bg-rose-50"
            />
            <MetricCard
              label="Net Balance"
              value={formatCurrency(balance)}
              subtext={balance >= 0 ? 'You\'re in the green!' : 'Expenses exceed income'}
              icon={<Wallet className="w-5 h-5" />}
              colorClass={balance >= 0 ? 'text-indigo-600' : 'text-amber-500'}
              bgClass={balance >= 0 ? 'bg-indigo-50' : 'bg-amber-50'}
            />
            <MetricCard
              label="Savings Rate"
              value={`${savingsRate}%`}
              subtext={income > 0 ? 'of income saved' : 'No income recorded'}
              icon={<BarChart2 className="w-5 h-5" />}
              colorClass="text-purple-600"
              bgClass="bg-purple-50"
            />
          </div>
        )}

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

        {/* ── Transactions ── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-gray-900">Transactions</h3>
              <p className="text-xs text-gray-400 mt-0.5">All time, most recent first</p>
            </div>
            <button
              onClick={() => { setEditTx(null); setShowTxModal(true) }}
              className="flex items-center gap-1.5 text-sm font-semibold bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors"
            >
              <Plus className="w-4 h-4" /> Add Transaction
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}
            </div>
          ) : (
            <TransactionTable
              transactions={transactions}
              page={txPage}
              totalPages={txTotalPages}
              onPageChange={(p) => setTxPage(p)}
              onEdit={(tx) => { setEditTx(tx); setShowTxModal(true) }}
              onDelete={handleDeleteTx}
            />
          )}
        </div>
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
    </div>
  )
}
