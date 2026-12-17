import api from './axios'

export const getSubscriptions = (status) =>
  api.get('/subscriptions', { params: status ? { status } : undefined })

export const createSubscription = (data) =>
  api.post('/subscriptions', data)

export const updateSubscription = (id, data) =>
  api.put(`/subscriptions/${id}`, data)

export const toggleSubscription = (id) =>
  api.patch(`/subscriptions/${id}/toggle`)

export const paySubscription = (id, data = {}) =>
  api.post(`/subscriptions/${id}/pay`, data)

export const deleteSubscription = (id) =>
  api.delete(`/subscriptions/${id}`)
