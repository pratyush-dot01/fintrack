import { Pencil, Trash2 } from 'lucide-react'
import { clampPercent, formatCurrency } from '../utils/formatters'

export default function BudgetCard({ budget, onEdit, onDelete }) {
  const { category, monthlyLimit, spent = 0 } = budget
  const percent = clampPercent(spent, monthlyLimit)
  const remaining = monthlyLimit - spent
  const isOver = spent > monthlyLimit

  const barColor = isOver
    ? 'bg-red-500'
    : percent >= 80
    ? 'bg-amber-400'
    : 'bg-emerald-500'

  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="font-semibold text-gray-900 text-sm">{category}</p>
          <p className="text-xs text-gray-400 mt-0.5">
            Limit: {formatCurrency(monthlyLimit)} / month
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onEdit(budget)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onDelete(budget._id)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden mb-2">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="flex justify-between text-xs">
        <span className={`font-semibold ${isOver ? 'text-red-500' : 'text-gray-700'}`}>
          {formatCurrency(spent)} spent
        </span>
        <span className={isOver ? 'text-red-500 font-semibold' : 'text-gray-400'}>
          {isOver
            ? `${formatCurrency(Math.abs(remaining))} over`
            : `${formatCurrency(remaining)} left`}
        </span>
      </div>

      {/* Percent badge */}
      <div className="mt-2 text-right">
        <span
          className={`text-xs font-bold px-2 py-0.5 rounded-full
            ${isOver ? 'bg-red-50 text-red-500' : percent >= 80 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}
        >
          {percent}%
        </span>
      </div>
    </div>
  )
}
