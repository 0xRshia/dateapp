import { useEffect, useState } from 'react'
import { Partner } from './Account'
import Dialog from './Dialog'
import Icon from './Icon'
import { Sticker } from './Stickers'
import Avatar from './Avatar'
import './notifications.css'

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
const supportsPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function enablePush(key) {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return null
  if (import.meta.env.DEV) await navigator.serviceWorker.register('/push.js')
  const registration = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Notification worker unavailable')), 15000)),
  ])
  const bytes = atob(key.replaceAll('-', '+').replaceAll('_', '/'))
  const applicationServerKey = Uint8Array.from(bytes, char => char.charCodeAt(0))
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })
  return subscription.toJSON()
}

function PushSettings({ store, finish }) {
  const { account, busy, offline, authenticate } = store
  const [working, setWorking] = useState(false)
  const [problem, setProblem] = useState('')
  const denied = supportsPush && Notification.permission === 'denied'
  const active = account.subscribed && supportsPush && Notification.permission === 'granted'

  async function toggle() {
    setWorking(true)
    setProblem('')
    try {
      if (active) {
        const response = await authenticate('notifications', { action: 'unsubscribe' })
        if (response) {
          const registration = await navigator.serviceWorker.getRegistration()
          const subscription = await registration?.pushManager.getSubscription()
          await subscription?.unsubscribe()
        }
        return
      }
      const subscription = await enablePush(account.pushKey)
      if (!subscription) {
        setProblem('Notifications stayed off. You can try again from the bell.')
        return
      }
      const response = await authenticate('notifications', { action: 'subscribe', subscription })
      if (response && finish) await finish()
    } catch {
      setProblem('Couldn’t update this device. Check your connection and browser settings.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="push-settings">
      <p>Get a reminder up to 24 hours before plans and special dates. Partner messages arrive here too.</p>
      {!supportsPush ? <small>This browser only supports the inbox. On iPhone, try opening Datepop from the Home Screen.</small>
        : denied ? <small>Notifications are blocked. Allow them in your browser settings to get alerts on this device.</small>
        : <button className="btn primary" disabled={busy || offline || working} onClick={toggle}>
            <Icon name="bell"/>{working ? 'Updating…' : active ? 'Turn off on this device' : 'Allow notifications'}
          </button>}
      {problem && !denied && <p role="alert">{problem}</p>}
      {finish && <button className="text-link" disabled={busy || working} onClick={finish}>
        {active || denied || !supportsPush ? 'Continue' : 'Maybe later'}
      </button>}
    </div>
  )
}

export function Introduction({ store }) {
  const { account, authenticate, busy } = store
  const [next, setNext] = useState(!!account.partner)
  const invited = account.invites?.some(invite => invite.outgoing)
  const finish = () => authenticate('notifications', { action: 'introduce', timeZone: zone() })
  const advance = () => setNext(true)
  return next ? (
    <Dialog key="push" title="Date reminders" onClose={finish}>
      <div className="welcome-art"><Sticker name="letter" width="82" height="82"/></div>
      <PushSettings store={store} finish={finish}/>
    </Dialog>
  ) : (
    <Dialog key="partner" title="Plan dates together" onClose={advance}>
      <div className="intro-partner">
        <Partner store={store}/>
        <button className="text-link" disabled={busy} onClick={advance}>
          {invited || account.partner ? 'Continue' : 'Skip for now'}
        </button>
      </div>
    </Dialog>
  )
}

export function useNotificationSettings(store) {
  const { account, offline, authenticate } = store
  useEffect(() => {
    if (account.introduced && !offline && account.timeZone !== zone()) {
      authenticate('notifications', { action: 'zone', timeZone: zone() })
    }
  }, [account.introduced, account.timeZone, offline])
}

export function Inbox({ store, close, show }) {
  const { account, offline, busy, authenticate } = store
  const { alerts = [], partner } = account
  const [sent, setSent] = useState(false)

  async function miss() {
    setSent(false)
    const result = await authenticate('notifications', { action: 'miss', partnerId: partner.id })
    if (result) setSent(true)
  }

  return (
    <Dialog title="Notifications" onClose={close}>
      <div className="inbox">
        {partner ? <div className="miss">
          <Avatar name={partner.avatar} size={64}/>
          <div>
            <button className="btn primary" onClick={miss} disabled={busy || offline}>I miss you</button>
            <p role="status">{sent ? 'Sent to ' : 'Send a surprise note to '}<bdi>{partner.username}</bdi></p>
          </div>
        </div> : <button className="btn" onClick={() => show({ type: 'account' })}>
          <Icon name="heart"/>Connect a partner
        </button>}
        {offline && <small>Reconnect to send a message or change notifications.</small>}
        {alerts.some(alert => !alert.seen) && <button className="text-link" disabled={offline || busy}
          onClick={() => authenticate('notifications', { action: 'read', through: alerts[0].id })}>Mark all as read</button>}
        {alerts.length ? <ul className="alerts">
          {alerts.map(alert => <li key={alert.id}>
            {!alert.seen && <span className="unread" aria-label="Unread"/>}
            <strong>{alert.title}</strong>
            <p>{alert.body}</p>
            <small>{new Date(alert.created).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</small>
          </li>)}
        </ul> : <p className="no-results">No notifications yet.</p>}
        <PushSettings store={store}/>
      </div>
    </Dialog>
  )
}
