export const CATEGORIES = [
  'Housing',
  'Food & Dining',
  'Transportation',
  'Utilities',
  'Healthcare',
  'Entertainment',
  'Shopping',
  'Education',
  'Travel',
  'Personal Care',
  'Savings',
  'Investment',
  'Salary',
  'Freelance',
  'Business',
  'Gift',
  'Other',
]

export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Gift', 'Investment', 'Other']
export const EXPENSE_CATEGORIES = CATEGORIES.filter(
  (c) => !INCOME_CATEGORIES.includes(c)
)

export const MONTHS = [
  { value: 1,  label: 'January' },
  { value: 2,  label: 'February' },
  { value: 3,  label: 'March' },
  { value: 4,  label: 'April' },
  { value: 5,  label: 'May' },
  { value: 6,  label: 'June' },
  { value: 7,  label: 'July' },
  { value: 8,  label: 'August' },
  { value: 9,  label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
]

// Recharts-friendly chart color palette
export const CHART_COLORS = [
  '#6366f1', '#f43f5e', '#f59e0b', '#10b981',
  '#3b82f6', '#8b5cf6', '#06b6d4', '#84cc16',
  '#f97316', '#ec4899', '#14b8a6', '#a855f7',
]
