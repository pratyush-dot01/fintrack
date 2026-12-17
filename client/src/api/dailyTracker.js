import api from './axios'

export const getDailySummary = (month, year) =>
  api.get('/daily-tracker/summary', { params: { month, year } })

export const getDailySettings = () =>
  api.get('/daily-tracker/settings')

export const updateDailySettings = (data) =>
  api.put('/daily-tracker/settings', data)

export const upsertDailyCheckIn = (data) =>
  api.post('/daily-tracker/checkin', data)

export const getDailyHistory = (params = {}) =>
  api.get('/daily-tracker/history', { params })
