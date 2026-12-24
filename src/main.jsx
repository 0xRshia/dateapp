import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/caprasimo/latin-400.css'
import './styles.css'
import source from '../date.txt?raw'
import { parseIdeas } from './ideas'
import { dateKey } from './schedule'
import { useStore } from './store'
import { AccountScreen, AccountDialog } from './Account'
import Avatar from './Avatar'
import { SaveError } from './Dialog'
import Icon from './Icon'
import Picker from './Picker'
import Planner from './Planner'
import Places from './Places'
import Calendar from './Calendar.jsx'
import Explore from './Explore'
import { Inbox, Introduction, useNotificationSettings } from './Notifications'

const originalIdeas = parseIdeas(source)

// Text fields can match :focus-visible even when focused by a tap.
document.addEventListener('pointerdown', () => document.documentElement.dataset.pointer = '', true)
document.addEventListener('keydown', event => {
  if (event.key === 'Tab' || event.key.startsWith('Arrow')) delete document.documentElement.dataset.pointer
}, true)

const pages = [
  { id: 'picker', name: 'Date picker', short: 'Picker', icon: 'wheel', add: 'Add idea' },
  { id: 'planner', name: 'Date planner', short: 'Planner', icon: 'calendar', add: 'Add plan' },
  { id: 'calendar', name: 'Calendar', icon: 'month', add: 'Add event' },
  { id: 'explore', name: 'Explore', icon: 'compass' },
  { id: 'places', name: 'Restaurants & cafés', short: 'Places', icon: 'food', add: 'Add place' },
  { id: 'admin', name: 'Admin', icon: 'edit', add: 'Add place' },
]

function currentPage() {
  return pages.find(page => '#' + page.id === location.hash) ?? pages[0]
}

function App() {
  const store = useStore()
  const { account } = store
  if (account === undefined) return <main className="loading" role="status">Opening Datepop…</main>
  if (!account || account.starter === null) return <AccountScreen key={account?.id} store={store}/>
  return <Workspace key={account.id} store={store}/>
}

function Workspace({ store }) {
  const { account, save, error, clearError, offline, syncError, refresh } = store
  const { data } = account
  const [route, setRoute] = useState(currentPage)
  const [day, setDay] = useState(() => dateKey(new Date()))
  const tabs = pages.filter(item => item.id !== 'admin' || account.admin)
  const page = tabs.includes(route) ? route : tabs[0]
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState()
  const timer = useRef()
  const introducing = !account.introduced && !offline
  useNotificationSettings(store)

  useEffect(() => {
    function navigate() {
      setRoute(currentPage())
      if (location.hash === '#notifications') {
        history.replaceState(null, '', '#picker')
        setModal({ type: 'inbox' })
      } else setModal(null)
      setToast(null)
      window.scrollTo(0, 0)
    }
    function message(event) {
      if (event.data === 'open-inbox') location.hash = 'notifications'
    }
    if (location.hash === '#notifications') navigate()
    window.addEventListener('hashchange', navigate)
    navigator.serviceWorker?.addEventListener('message', message)
    return () => {
      clearTimeout(timer.current)
      window.removeEventListener('hashchange', navigate)
      navigator.serviceWorker?.removeEventListener('message', message)
    }
  }, [])

  useEffect(() => {
    document.title = 'Datepop · ' + page.name
    if (route !== page) {
      history.replaceState(null, '', '#' + page.id)
      setRoute(page)
      setModal(null)
    }
  }, [page, route])

  function notify(message, undo) {
    clearTimeout(timer.current)
    setToast({ message, undo })
    timer.current = setTimeout(() => setToast(null), undo ? 6500 : 3200)
  }

  function show(next) {
    clearError()
    setToast(null)
    setModal(next)
  }

  function planIdea(idea) {
    // Keep the draft in memory and make Back return to the picker.
    history.pushState(null, '', '#planner')
    setRoute(currentPage())
    window.scrollTo(0, 0)
    show({ type: 'plan', plan: { ideaId: idea.id, name: idea.name, description: idea.description } })
  }

  const ideas = account.starter ? [...data.ideas, ...originalIdeas] : data.ideas
  const pool = ideas.filter(idea => !data.decisions[idea.id])
  const completed = new Set(data.completedIdeas)
  const saved = ideas.filter(idea => data.decisions[idea.id] === 'saved')
    .map(idea => ({ ...idea, done: completed.has(idea.id) }))
  const incoming = account.invites?.filter(invite => !invite.outgoing).length ?? 0
  const partnerLabel = account.partner ? 'Connected to ' + account.partner.username
    : incoming ? 'Partner invitation received' : 'Connect a partner'
  const unread = account.alerts?.filter(alert => !alert.seen).length
  const shared = { save, notify, modal, show, close: () => show(null) }

  return (
    <SaveError.Provider value={error}>
      <header className="top">
        <div className="top-inner">
          <a className="skip-link" href="#content" onClick={event => {
            event.preventDefault()
            document.querySelector('main')?.focus()
          }}>Skip to content</a>
          <a className="brand" href="#picker"><img width="44" height="44" src="/cherries.svg" alt=""/>Datepop</a>
          <nav aria-label="Main">
            {tabs.map(item => (
              <a href={'#' + item.id} key={item.id} aria-label={item.id === 'places' ? undefined : item.name} aria-current={page.id === item.id ? 'page' : undefined}>
                <Icon name={item.icon} size={21}/>
                {item.short
                  ? <><span className="wide-label">{item.name}</span><span className="short-label">{item.short}</span></>
                  : item.name}
              </a>
            ))}
          </nav>
          <div className="account-actions">
            {page.add && <button className="btn add" onClick={() => show({ type: 'add' })} disabled={modal?.type === 'spinning'}>
              <Icon name="plus" size={21}/>{page.add}
            </button>}
            <button className="icon-btn inbox-button" aria-label="Notifications"
              title={unread ? unread + ' unread notifications' : 'Notifications'}
              disabled={modal?.type === 'spinning'} onClick={() => show({ type: 'inbox' })}>
              <Icon name="bell" size={23}/>{!!unread && <span className="unread" aria-hidden="true"/>}
            </button>
            <button className="avatar" aria-label="Your account" aria-description={partnerLabel} title={partnerLabel}
              disabled={modal?.type === 'spinning'} onClick={() => show({ type: 'account' })}>
              {account.avatar ? <Avatar name={account.avatar} size={40}/> : Array.from(account.username)[0].toUpperCase()}
              <span className="partner-badge" data-connected={!!account.partner} aria-hidden="true">
                {incoming || <Icon name="heart" size={12}/>}
              </span>
            </button>
          </div>
        </div>
      </header>
      {(offline || syncError) && (
        <button className="sync-message" onClick={refresh}>
          {offline ? 'Offline · Changes will sync on reconnect' : syncError + ' Retry'}
        </button>
      )}
      {error && !introducing && !modal && <p className="error" role="alert">{error}</p>}
      {page.id === 'picker' && <Picker {...shared} ideas={ideas} pool={pool} saved={saved} history={data.history ?? []} planIdea={planIdea}/>}
      {page.id === 'planner' && <Planner {...shared} day={day} setDay={setDay}
        modal={['add', 'plan'].includes(modal?.type) ? modal : null} plans={data.plans} saved={saved}/>}
      {page.id === 'places' && <Places {...shared} places={data.places}/>}
      {page.id === 'calendar' && <Calendar {...shared} day={day} select={setDay} store={store} introducing={introducing}/>}
      {['explore', 'admin'].includes(page.id) && <Explore key={page.id} {...shared} store={store} admin={page.id === 'admin'}/>}
      {introducing && <Introduction store={store}/>}
      {!introducing && modal?.type === 'inbox' && <Inbox store={store} show={show} close={shared.close}/>}
      {modal?.type === 'account' && <AccountDialog store={store} close={shared.close}/>}
      {toast && (
        <div className="toast" role="status">
          <Icon name="check"/>{toast.message}
          {toast.undo && <button onClick={() => { toast.undo(); setToast(null) }}>Undo</button>}
        </div>
      )}
    </SaveError.Provider>
  )
}

createRoot(document.getElementById('root')).render(<App/>)
