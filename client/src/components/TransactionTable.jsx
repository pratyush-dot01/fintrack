import { Pencil, Trash2, TrendingUp, TrendingDown } from 'lucide-react'
import { formatCurrency, formatDate } from '../utils/formatters'

export default function TransactionTable({
  transactions,
  page,
  totalPages,
  onPageChange,
  onEdit,
  onDelete,
}) {
  if (transactions.length === 0) {
    return (
      <div className="text-center py-16 text-gray-400">
        <p className="text-4xl mb-3">💸</p>
        <p className="font-medium">No transactions yet.</p>
        <p className="text-sm mt-1">Click "Add Transaction" to get started.</p>
      </div>
    )
  }

  return (
    <div>
      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto scrollbar-thin rounded-xl">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide border-b border-gray-100">
              <th className="pb-3 pl-2">Date</th>
              <th className="pb-3">Description</th>
              <th className="pb-3">Category</th>
              <th className="pb-3">Type</th>
              <th className="pb-3 text-right">Amount</th>
              <th className="pb-3 text-right pr-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {transactions.map((tx) => (
              <tr key={tx._id} className="hover:bg-gray-50 transition-colors group">
                <td className="py-3.5 pl-2 text-gray-500 whitespace-nowrap">
                  {formatDate(tx.date)}
                </td>
                <td className="py-3.5 text-gray-800 max-w-[180px] truncate">
                  {tx.description || <span className="text-gray-300 italic">—</span>}
                </td>
                <td className="py-3.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                      {tx.category}
                    </span>
                    {tx.source === 'subscription' && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-600">
                        Subscription
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-3.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold
                      ${tx.type === 'income'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-600'}`}
                  >
                    {tx.type === 'income'
                      ? <TrendingUp className="w-3 h-3" />
                      : <TrendingDown className="w-3 h-3" />}
                    {tx.type}
                  </span>
                </td>
                <td
                  className={`py-3.5 text-right font-bold
                    ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-500'}`}
                >
                  {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                </td>
                <td className="py-3.5 text-right pr-2">
                  <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => onEdit(tx)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDelete(tx._id)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card list */}
      <div className="md:hidden space-y-2">
        {transactions.map((tx) => (
          <div
            key={tx._id}
            className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <div
                className={`p-2 rounded-xl
                  ${tx.type === 'income' ? 'bg-emerald-100' : 'bg-rose-100'}`}
              >
                {tx.type === 'income'
                  ? <TrendingUp className="w-4 h-4 text-emerald-600" />
                  : <TrendingDown className="w-4 h-4 text-rose-500" />}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-800 truncate max-w-[160px]">
                  {tx.description || tx.category}
                </p>
                <p className="text-xs text-gray-400">
                  {tx.category} · {formatDate(tx.date)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`text-sm font-bold
                  ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-500'}`}
              >
                {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
              </span>
              <div className="flex gap-1">
                <button onClick={() => onEdit(tx)} className="p-1 text-gray-400 hover:text-indigo-600">
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => onDelete(tx._id)} className="p-1 text-gray-400 hover:text-red-500">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
          <p className="text-xs text-gray-400">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page === 1}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-colors"
            >
              ← Prev
            </button>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page === totalPages}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-colors"
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
