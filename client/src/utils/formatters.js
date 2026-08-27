/**
 * Format a number as Indian Rupee currency.
 * e.g. 12500.5 → "₹12,500.50"
 */
export const formatCurrency = (amount, showSign = false) => {
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount))

  if (showSign && amount < 0) return `-${formatted}`
  return formatted
}

/**
 * Format a Date or ISO string as "Aug 22, 2026".
 */
export const formatDate = (date) =>
  new Date(date).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

/**
 * Format a Date or ISO string for <input type="date"> (YYYY-MM-DD).
 */
export const toInputDate = (date) => {
  const d = new Date(date)
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

/**
 * Return today's date formatted for <input type="date">.
 */
export const todayInputDate = () => toInputDate(new Date())

/**
 * Clamp a value to [0, 100].
 */
export const clampPercent = (value, max) =>
  max === 0 ? 0 : Math.min(100, Math.round((value / max) * 100))
