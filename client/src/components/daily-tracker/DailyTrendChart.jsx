import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { formatCurrency } from '../../utils/formatters'

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  const point = payload[0]?.payload
  return (
    <div className="bg-white border border-gray-100 rounded-xl shadow-lg px-4 py-2.5 text-xs space-y-1">
      <p className="font-semibold text-gray-800">{label}</p>
      <p className="font-bold text-indigo-600">
        Effective Total: {formatCurrency(point.amount)}
      </p>
      <p className="text-gray-500">
        Check-In Reported: {point.checkedIn ? formatCurrency(point.reportedAmount) : 'Pending'}
      </p>
      <p className="text-gray-500">
        Recorded Transactions: {formatCurrency(point.transactionAmount)}
      </p>
    </div>
  )
}

export default function DailyTrendChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400 text-sm">
        No daily spending activity recorded for this month yet
      </div>
    )
  }

  const chartData = data.map((item) => ({
    ...item,
    dayLabel: item.date.slice(8, 10),
  }))

  return (
    <ResponsiveContainer width="100%" height={270}>
      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
        <defs>
          <linearGradient id="dailySpendGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
        <XAxis
          dataKey="dayLabel"
          tick={{ fontSize: 11, fill: '#9ca3af' }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: '#9ca3af' }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
        />
        <Tooltip content={<CustomTooltip />} />
        <Area
          type="monotone"
          dataKey="amount"
          stroke="#6366f1"
          strokeWidth={2.5}
          fill="url(#dailySpendGradient)"
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
