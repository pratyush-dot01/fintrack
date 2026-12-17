import api from './axios'

export const getVapidPublicKey = () =>
  api.get('/notifications/vapid-public-key')

export const getNotificationStatus = () =>
  api.get('/notifications/status')

export const subscribePush = (subscription) =>
  api.post('/notifications/subscribe', subscription)

export const unsubscribePush = (endpoint) =>
  api.post('/notifications/unsubscribe', endpoint ? { endpoint } : {})

export const sendTestNotification = () =>
  api.post('/notifications/test')
