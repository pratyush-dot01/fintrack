/* global self, clients */

self.addEventListener('push', (event) => {
  let payload = {
    title: 'FinTrack Daily Check-In',
    body: 'How much did you spend today?',
    url: '/?tab=daily-tracker',
    tag: 'fintrack-daily-reminder',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/fintrack-icon.svg',
      badge: '/fintrack-icon.svg',
      tag: payload.tag,
      renotify: true,
      data: { url: payload.url || '/?tab=daily-tracker' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/?tab=daily-tracker';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.postMessage({ type: 'OPEN_DAILY_TRACKER', url: targetUrl });
          if ('navigate' in client) {
            return client.navigate(targetUrl).then((c) => c?.focus());
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
