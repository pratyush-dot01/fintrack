import { useState, useEffect, useCallback } from 'react'
import {
  Search,
  Plus,
  TrendingUp,
  TrendingDown,
  Wallet,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import MetricCard from '../MetricCard'
import TransactionTable from '../TransactionTable'
import { getTransactions } from '../../api/transactions'
import { formatCurrency } from '../../utils/formatters'
import { CATEGORIES, MONTHS } from '../../utils/constants'

function Skeleton({ className }) {
  return <div className={`animate-pulse bg-gray-100 rounded-xl ${className}`} />
}

export default function TransactionsSection({
  month,
  year,
  refreshKey = 0,
  onAdd,
  onEdit,
  onDelete,
}) {
  const [transactions, setTransactions] = useState([])
  const [summary, setSummary] = useState({ income: 0, expense: 0, net: 0 })
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters & sorting
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [sourceFilter, setSourceFilter] = useState('')
  const [sortOption, setSortOption] = useState('date:desc')
  const [scope, setScope] = useState('month') // 'month' | 'all'

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Reset to page 1 when month/year changes in month scope
  useEffect(() => {
    if (scope === 'month') setPage(1)
  }, [month, year, scope])

  const fetchTransactions = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [sortBy, sortOrder] = sortOption.split(':')
      const params = {
        page,
        limit: 10,
        sortBy,
        sortOrder,
      }
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim()
      if (typeFilter) params.type = typeFilter
      if (categoryFilter) params.category = categoryFilter
      if (sourceFilter) params.source = sourceFilter

      if (scope === 'month') {
        const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
        const mm = String(month).padStart(2, '0')
        params.startDate = `${year}-${mm}-01T00:00:00.000Z`
        params.endDate = `${year}-${mm}-${String(lastDay).padStart(2, '0')}T23:59:59.999Z`
      }

      const res = await getTransactions(params)
      setTransactions(res.data.transactions || [])
      setTotal(res.data.total || 0)
      setTotalPages(res.data.pages || 1)
      setSummary(res.data.summary || { income: 0, expense: 0, net: 0 })
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load transactions.')
    } finally {
      setLoading(false)
    }
  }, [
    page,
    sortOption,
    debouncedSearch,
    typeFilter,
    categoryFilter,
    sourceFilter,
    scope,
    month,
    year,
    refreshKey,
  ])

  useEffect(() => {
    fetchTransactions()
  }, [fetchTransactions])

  const monthLabel = MONTHS.find((m) => m.value === month)?.label

  return (
    <div className="space-y-6">
      {/* Monthly / Filtered Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          label={scope === 'month' ? `${monthLabel} Income` : 'Filtered Income'}
          value={formatCurrency(summary.income)}
          subtext={`${total} matching transaction${total === 1 ? '' : 's'}`}
          icon={<TrendingUp className="w-5 h-5" />}
          colorClass="text-emerald-600"
          bgClass="bg-emerald-50"
        />
        <MetricCard
          label={scope === 'month' ? `${monthLabel} Expenses` : 'Filtered Expenses'}
          value={formatCurrency(summary.expense)}
          subtext={scope === 'month' ? `${monthLabel} ${year}` : 'All time'}
          icon={<TrendingDown className="w-5 h-5" />}
          colorClass="text-rose-500"
          bgClass="bg-rose-50"
        />
        <MetricCard
          label="Net Cash Flow"
          value={formatCurrency(summary.net, true)}
          subtext={summary.net >= 0 ? 'Positive net flow' : 'Expenses exceed income'}
          icon={<Wallet className="w-5 h-5" />}
          colorClass={summary.net >= 0 ? 'text-indigo-600' : 'text-amber-600'}
          bgClass={summary.net >= 0 ? 'bg-indigo-50' : 'bg-amber-50'}
        />
      </div>

      {/* Filters + Table Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-gray-900">Transactions</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Search, filter, sort, and manage your income &amp; expenses
            </p>
          </div>
          <button
            onClick={onAdd}
            className="flex items-center justify-center gap-1.5 text-sm font-semibold bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Transaction
          </button>
        </div>

        {/* Search & Filters Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search description or category..."
              className="w-full border border-gray-200 rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value)
              setPage(1)
            }}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            <option value="">All Types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value)
              setPage(1)
            }}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value)
              setPage(1)
            }}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            <option value="">All Sources</option>
            <option value="manual">Manual</option>
            <option value="subscription">Subscription</option>
          </select>

          <select
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value)
              setPage(1)
            }}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            <option value="date:desc">Newest First</option>
            <option value="date:asc">Oldest First</option>
            <option value="amount:desc">Highest Amount</option>
            <option value="amount:asc">Lowest Amount</option>
          </select>
        </div>

        {/* Period Scope Toggle */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="inline-flex items-center bg-gray-100 rounded-xl p-1 text-xs font-semibold">
            <button
              onClick={() => setScope('month')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                scope === 'month'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              {monthLabel} {year}
            </button>
            <button
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                scope === 'all'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              All Time
            </button>
          </div>

          {(debouncedSearch || typeFilter || categoryFilter || sourceFilter) && (
            <button
              onClick={() => {
                setSearchInput('')
                setDebouncedSearch('')
                setTypeFilter('')
                setCategoryFilter('')
                setSourceFilter('')
                setPage(1)
              }}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Clear filters
            </button>
          )}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}
          </div>
        ) : error ? (
          <div className="text-center py-10 space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <p className="text-sm font-medium text-gray-800">{error}</p>
            <button
              onClick={fetchTransactions}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        ) : (
          <TransactionTable
            transactions={transactions}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        )}
      </div>
    </div>
  )
}
