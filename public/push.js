self.addEventListener('push', event => {
  event.waitUntil(showAlert(event.data.json()))
})

async function showAlert({ userId, id }) {
  // A queued push may arrive after logout, an account switch or a change of plans.
  const response = await fetch('/api/session', { cache: 'no-store' })
  if (!response.ok) return
  const account = await response.json()
  if (account?.id !== userId || !account.subscribed) return
  const alert = account.alerts.find(entry => entry.id === id)
  if (!alert || alert.seen) return
  await self.registration.showNotification(alert.title, {
    body: alert.body, icon: '/icon-192.png', tag: 'datepop-' + id,
  })
}

self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(openInbox())
})

async function openInbox() {
  const windows = await self.clients.matchAll({ type: 'window' })
  const existing = windows.find(client => new URL(client.url).pathname === '/')
  if (!existing) return self.clients.openWindow('/#notifications')
  existing.postMessage('open-inbox')
  return existing.focus()
}
