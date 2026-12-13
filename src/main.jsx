import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/caprasimo/latin-400.css'
import './styles.css'
import source from '../date.txt?raw'
import { parseIdeas } from './ideas'
import { useStore } from './store'
import { AccountScreen, AccountDialog } from './Account'
import { SaveError } from './Dialog'
import Icon from './Icon'
import Picker from './Picker'
import Planner from './Planner'
import Places from './Places'

const originalIdeas = parseIdeas(source)
const pages = [
  { id: 'picker', name: 'Date picker', icon: 'wheel', add: 'Add idea' },
  { id: 'planner', name: 'Date planner', icon: 'calendar', add: 'Add plan' },
  { id: 'places', name: 'Restaurants & cafés', icon: 'food', add: 'Add place' },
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
  const [page, setPage] = useState(currentPage)
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState()
  const timer = useRef()

  useEffect(() => {
    function navigate() {
      setPage(currentPage())
      setModal(null)
      setToast(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  useEffect(() => {
    document.title = 'Datepop · ' + page.name
  }, [page])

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

  const ideas = account.starter ? [...data.ideas, ...originalIdeas] : data.ideas
  const pool = ideas.filter(idea => !data.decisions[idea.id])
  const saved = ideas.filter(idea => data.decisions[idea.id] === 'saved')
  const incoming = account.invites?.filter(invite => !invite.outgoing).length ?? 0
  const partnerLabel = account.partner ? 'Connected to ' + account.partner.username
    : incoming ? 'Partner invitation received' : 'Connect a partner'
  const shared = { save, notify, modal, show, close: () => show(null) }

  return (
    <SaveError.Provider value={error}>
      <header className="top">
        <div className="top-inner">
          <a className="brand" href="#picker"><img width="44" height="44" src="/cherries.svg" alt=""/>Datepop</a>
          <nav aria-label="Main">
            {pages.map(item => (
              <a href={'#' + item.id} key={item.id} aria-current={page.id === item.id ? 'page' : undefined}>
                <Icon name={item.icon} size={21}/>
                {item.id === 'places'
                  ? <><span className="wide-label">{item.name}</span><span className="short-label">Places</span></>
                  : item.name}
              </a>
            ))}
          </nav>
          <div className="account-actions">
            <button className="btn add" onClick={() => show({ type: 'add' })} disabled={modal?.type === 'spinning'}>
              <Icon name="plus" size={21}/>{page.add}
            </button>
            <button className="avatar" aria-label="Your account" aria-description={partnerLabel} title={partnerLabel}
              disabled={modal?.type === 'spinning'} onClick={() => show({ type: 'account' })}>
              {Array.from(account.username)[0].toUpperCase()}
              <span className="partner-badge" data-connected={!!account.partner} aria-hidden="true">
                {incoming || <Icon name="heart" size={12}/>}
              </span>
            </button>
          </div>
        </div>
      </header>
      {error && !modal && <p className="error" role="alert">{error}</p>}
      {page.id === 'picker' && <Picker {...shared} ideas={ideas} pool={pool} saved={saved} history={data.history ?? []}/>}
      {page.id === 'planner' && <Planner {...shared} modal={modal?.type === 'account' ? null : modal} plans={data.plans} saved={saved}/>}
      {page.id === 'places' && <Places {...shared} places={data.places}/>}
      {modal?.type === 'account' && <AccountDialog store={store} close={shared.close}/>}
      {!modal && !toast && (offline || syncError) && (
        <button className="sync-message" onClick={refresh}>
          {offline ? 'Offline · Changes will sync on reconnect' : syncError + ' Retry'}
        </button>
      )}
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
