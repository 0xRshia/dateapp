import { useEffect, useState } from 'react'
import { applyChange } from './changes.js'

const cacheKey = 'datepop.account.v2'
const legacyKey = 'datepop.v1'
const networkError = 'Waiting to reconnect.'

export function newId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0')).join('')
}

export function legacyData() {
  const data = JSON.parse(localStorage.getItem(legacyKey))
  return data && (data.ideas?.length || data.plans?.length || data.places?.length ||
    Object.keys(data.decisions ?? {}).length) ? data : null
}

export async function request(action, body, version) {
  const headers = body ? { 'Content-Type': 'application/json' } : {}
  if (version) headers['If-None-Match'] = '"' + version + '"'
  const response = await fetch('/api/' + action, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body && JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  })
  if (response.status === 304) return undefined
  const result = await response.json()
  if (!response.ok) {
    const error = new Error(result.error || 'Couldn’t save changes. Please try again.')
    error.status = response.status
    throw error
  }
  return result
}

function cached() {
  const account = JSON.parse(localStorage.getItem(cacheKey))
  if (account && (!account.id || !Array.isArray(account.pending))) {
    throw new Error('Can’t read this account cache.')
  }
  return account
}

// Serialize network requests across tabs. Local edits can still arrive during a request.
function exclusive(work) {
  return navigator.locks.request('datepop-sync', work)
}

export function useStore() {
  const [account, setAccount] = useState()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(!navigator.onLine)
  const [syncError, setSyncError] = useState('')

  function publish(value) {
    if (value) localStorage.setItem(cacheKey, JSON.stringify(value))
    else localStorage.removeItem(cacheKey)
    setAccount(value)
  }

  function accept(server, acknowledged = []) {
    const previous = cached()
    if (previous?.pending.length && previous.id !== server?.id) {
      localStorage.setItem('datepop.pending.' + previous.id, JSON.stringify(previous.pending))
    }
    if (!server) {
      publish(null)
      return
    }

    const pendingKey = 'datepop.pending.' + server.id
    const changes = previous?.id === server.id
      ? previous.pending
      : JSON.parse(localStorage.getItem(pendingKey) || '[]')
    const sent = new Set(acknowledged.map(item => item.changeId))
    const pending = changes.filter(item => !sent.has(item.changeId))
    const data = pending.reduce((data, change) =>
      applyChange(data, change, server.starter, server.username, server.partner), server.data)
    publish({ ...server, data, pending })
    localStorage.removeItem(pendingKey)
  }

  async function flush() {
    let current = cached()
    while (current?.pending.length) {
      const changes = current.pending.slice(0, 100)
      const server = await request('changes', { accountId: current.id, changes })
      accept(server, changes)
      current = cached()
    }
    setSyncError('')
    setOffline(false)
  }

  function failure(reason) {
    if (reason.name === 'SecurityError' || reason.name === 'QuotaExceededError') {
      setAccount(null)
      setError('Allow browser storage and check free space, then reload Datepop.')
      return
    }
    if (reason.status === 401) {
      accept(null)
      setError('Your session ended. Log in to continue.')
      return
    }
    let current
    try {
      current = cached()
    } catch {
      setAccount(null)
      setError('Couldn’t open the saved account on this browser. Check site storage and reload.')
      return
    }
    if (current && current.expiresAt > Date.now() && current.starter !== null) {
      setAccount(current)
      setOffline(!navigator.onLine)
      setSyncError(reason.status ? reason.message : networkError)
    } else {
      setAccount(null)
      setError('Couldn’t reach Datepop. Check your connection and try again.')
    }
  }

  function refresh(conditional = false) {
    return exclusive(async () => {
      try {
        const server = await request('session', undefined, conditional === true ? cached()?.version : undefined)
        if (server !== undefined) accept(server)
        await flush()
      } catch (reason) {
        failure(reason)
      }
    })
  }

  useEffect(() => {
    if (!navigator.locks) {
      setAccount(null)
      setError('Open Datepop over HTTPS in a browser that supports Web Locks.')
      return
    }
    refresh()
    function changed(event) {
      if (!event.key || event.key === cacheKey) {
        setAccount(cached())
        setError('')
      }
    }
    function disconnected() {
      setOffline(true)
    }
    function resumed() {
      if (!document.hidden) refresh()
    }
    window.addEventListener('storage', changed)
    window.addEventListener('offline', disconnected)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', resumed)
    return () => {
      window.removeEventListener('storage', changed)
      window.removeEventListener('offline', disconnected)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', resumed)
    }
  }, [])

  useEffect(() => {
    if (!account) return
    let checking = false
    const timer = setInterval(async () => {
      if (checking || document.hidden || (offline && account.expiresAt > Date.now())) return
      checking = true
      try {
        await refresh(true)
      } finally {
        checking = false
      }
    }, syncError ? 30_000 : 4_000)
    return () => clearInterval(timer)
  }, [account?.expiresAt, offline, syncError])

  async function authenticate(action, fields = {}) {
    setBusy(true)
    setError('')
    try {
      return await exclusive(async () => {
        if (action === 'logout' || action === 'partner') await flush()
        const result = await request(action, { ...fields, accountId: account?.id })
        accept(result)
        if (action === 'setup' && fields.legacy) localStorage.removeItem(legacyKey)
        setOffline(false)
        setSyncError('')
        if (result) await flush()
        return result
      })
    } catch (reason) {
      if (reason.status === 401 && account) accept(null)
      setError(reason.status ? reason.message : 'Connect to the internet and try again.')
    } finally {
      setBusy(false)
    }
  }

  function save(edit) {
    try {
      const current = cached()
      if (current?.id !== account.id || current.expiresAt <= Date.now()) {
        refresh()
        return false
      }
      const change = { ...edit, at: Date.now(), changeId: edit.changeId ?? newId() }
      const data = applyChange(current.data, change, current.starter, current.username, current.partner)
      if (new Blob([JSON.stringify(data)]).size > 4 * 1024 * 1024) {
        setError('Your account has reached 4 MB. Remove some plans or places first.')
        return false
      }
      publish({ ...current, data, pending: [...current.pending, change] })
      setError('')
      if (navigator.onLine) exclusive(flush).catch(failure)
      return true
    } catch {
      setError('Couldn’t save changes. Check the fields and available browser storage.')
      return false
    }
  }

  return { account, save, error, busy, authenticate, refresh, offline, syncError, clearError: () => setError('') }
}
