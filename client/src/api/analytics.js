import api from './axios'

export const getAnalyticsSummary = (month, year) =>
  api.get('/analytics/summary', { params: { month, year } })
