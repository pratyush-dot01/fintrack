export default function MetricCard({ label, value, subtext, icon, colorClass, bgClass }) {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex items-center gap-4">
      <div className={`shrink-0 p-3 rounded-xl ${bgClass}`}>
        <span className={colorClass}>{icon}</span>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide truncate">
          {label}
        </p>
        <p className="text-2xl font-bold text-gray-900 mt-0.5 truncate">{value}</p>
        {subtext && (
          <p className="text-xs text-gray-400 mt-0.5 truncate">{subtext}</p>
        )}
      </div>
    </div>
  )
}
