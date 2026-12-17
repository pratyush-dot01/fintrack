import {
  getVapidPublicKey,
  subscribePush,
  unsubscribePush,
} from '../api/notifications'

export const isPushSupported = () =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window

export const urlBase64ToUint8Array = (base64String) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export const getExistingPushSubscription = async () => {
  if (!isPushSupported()) return null
  const registration = await navigator.serviceWorker.getRegistration('/sw.js')
  if (!registration) return null
  return registration.pushManager.getSubscription()
}

export const subscribeBrowserToPush = async () => {
  if (!isPushSupported()) {
    throw new Error('Push notifications are not supported in this browser.')
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Notification permission was denied. Enable notifications in your browser site settings.'
        : 'Notification permission was dismissed.'
    )
  }

  await navigator.serviceWorker.register('/sw.js')
  const registration = await navigator.serviceWorker.ready

  let subscription = await registration.pushManager.getSubscription()
  if (!subscription) {
    const keyRes = await getVapidPublicKey()
    const publicKey = keyRes.data.publicKey
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    })
  }

  const subJson = subscription.toJSON()
  await subscribePush({
    endpoint: subJson.endpoint,
    keys: subJson.keys,
  })

  return subscription
}

export const unsubscribeBrowserFromPush = async () => {
  if (!isPushSupported()) return
  const subscription = await getExistingPushSubscription()
  const endpoint = subscription?.endpoint

  if (subscription) {
    await subscription.unsubscribe()
  }
  await unsubscribePush(endpoint)
}
