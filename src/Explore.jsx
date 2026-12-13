import { useEffect, useRef, useState } from 'react'
import { placeTypes } from './catalog'
import { request } from './store'
import Dialog from './Dialog'
import Avatar from './Avatar'
import Icon from './Icon'
import PublishPlace from './PublishPlace'
import { Sticker } from './Stickers'
import './explore.css'

function useCatalog(path, revision, offline) {
  const [items, setItems] = useState()
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (offline) return
    let current = true
    setFailed(false)
    request(path).then(result => {
      if (current) setItems(result)
    }).catch(() => {
      if (current) setFailed(true)
    })
    return () => { current = false }
  }, [path, revision, offline, attempt])

  let status
  if (offline) status = <p role="status">Reconnect to load the latest places and comments.</p>
  else if (failed) status = <p role="alert">Couldn’t load the latest changes.{' '}
    <button className="text-link" onClick={() => retry(attempt + 1)}>Try again</button></p>
  else if (!items) status = <p role="status">Loading…</p>
  return { items, status }
}

function Photo({ src, alt }) {
  const [broken, setBroken] = useState(false)
  return broken ? <span className="bad-photo">Photo unavailable</span> :
    <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)}/>
}

function Gallery({ place }) {
  const { photos, name } = place
  const [position, setPosition] = useState(0)
  const touch = useRef()
  const index = Math.min(position, photos.length - 1)
  function move(amount) {
    setPosition((index + amount + photos.length) % photos.length)
  }
  function swipe(event) {
    if (!touch.current) return
    const end = event.changedTouches[0]
    const dx = end.clientX - touch.current.clientX
    const dy = end.clientY - touch.current.clientY
    if (Math.abs(dx) > Math.max(50, Math.abs(dy))) move(dx < 0 ? 1 : -1)
    touch.current = null
  }
  return (
    <div className="gallery" role="group" aria-label="Place photos"
      onTouchStart={event => { touch.current = event.touches[0] }} onTouchEnd={swipe}
      onKeyDown={event => {
        if (event.key === 'ArrowRight') move(1)
        if (event.key === 'ArrowLeft') move(-1)
      }}>
      <Photo key={photos[index]} src={photos[index]} alt={name + ', photo ' + (index + 1)}/>
      {photos.length > 1 && <>
        <button className="icon-btn" aria-label="Previous photo" onClick={() => move(-1)}><Icon name="left"/></button>
        <span aria-live="polite">{index + 1} / {photos.length}</span>
        <button className="icon-btn" aria-label="Next photo" onClick={() => move(1)}><Icon name="right"/></button>
      </>}
    </div>
  )
}

function Comments({ place, store }) {
  const { account, offline, busy, authenticate } = store
  const [comment, setComment] = useState('')
  const [older, setOlder] = useState([])
  const [loading, setLoading] = useState(false)
  const [problem, setProblem] = useState(false)
  const path = 'catalog/' + place.id
  const { items, status } = useCatalog(path, place.comments, offline)
  useEffect(() => { setOlder([]) }, [place.comments])
  const comments = [...(items ?? []), ...older]
  async function more() {
    setProblem(false)
    setLoading(true)
    try {
      const results = await request(path + '?before=' + comments.at(-1).id)
      setOlder([...older, ...results])
    } catch {
      setProblem(true)
    } finally {
      setLoading(false)
    }
  }
  async function post(event) {
    event.preventDefault()
    if (await authenticate('catalog', { action: 'comment', id: place.id, comment })) {
      setComment('')
      setOlder([])
    }
  }
  return (
    <section className="comments">
      <h3>Comments ({place.comments})</h3>
      <form onSubmit={post}>
        <label>Comment as <bdi>{account.username}</bdi>
          <textarea maxLength={1000} value={comment} disabled={busy} onChange={event => setComment(event.target.value)} required/>
        </label>
        <div>
          <small>Visible to everyone on Datepop</small>
          <button className="btn primary" disabled={busy || offline || !comment.trim()}>Post comment</button>
        </div>
      </form>
      {status}
      <ul>{comments.map(entry => <li key={entry.id}>
        <Avatar name={entry.avatar} size={28}/><bdi>{entry.username}</bdi> <small>{new Date(entry.created).toLocaleDateString()}</small>
        <p>{entry.body}</p>
      </li>)}</ul>
      {problem && <p role="alert">Couldn’t load older comments. Try again.</p>}
      {comments.length > 0 && comments.length < place.comments &&
        <button className="text-link" disabled={loading || offline} onClick={more}>Older comments</button>}
    </section>
  )
}

function SaveSpot({ place, saved, save, compact }) {
  return (
    <button className={compact ? 'icon-btn save-spot' : 'btn save-spot'} aria-pressed={saved}
      aria-label={(saved ? 'Unsave ' : 'Save ') + place.name} title={saved ? 'Remove from saved places' : 'Save for later'}
      onClick={() => save({ type: 'saveSpot', id: place.id, saved: !saved })}>
      <Icon name="heart" fill={saved ? 'var(--pink)' : 'none'}/>{!compact && (saved ? 'Saved' : 'Save')}
    </button>
  )
}

function PlaceDetails({ place, close, store, saved }) {
  const { authenticate, save, busy, offline } = store
  function vote(value) {
    authenticate('catalog', { action: 'vote', id: place.id, vote: place.vote === value ? 0 : value })
  }
  return (
    <Dialog title={place.name} className="spot" onClose={close}>
      <div className="spot-body">
        {!!place.photos.length && <Gallery place={place}/>}
        <div>
          <small>{place.type}</small>
          <p>{place.description}</p>
        </div>
        <div className="spot-links">
          {place.menus.map((link, index) => <a key={index} target="_blank" rel="noopener noreferrer" href={link}>
            <Icon name="food" size={18}/>Menu{place.menus.length > 1 ? ' ' + (index + 1) : ''}
          </a>)}
          {place.location && <a target="_blank" rel="noopener noreferrer" href={place.location}><Icon name="pin" size={18}/>Location</a>}
          {place.instagram && <a target="_blank" rel="noopener noreferrer" href={place.instagram}>Instagram</a>}
        </div>
        <div className="reactions">
          <SaveSpot {...{ place, saved, save }}/>
          <button className="btn" aria-label="Like" aria-pressed={place.vote === 1}
            onClick={() => vote(1)} disabled={busy || offline}><Icon name="like"/>{place.likes}</button>
          <button className="btn dislike" aria-label="Dislike" aria-pressed={place.vote === -1}
            onClick={() => vote(-1)} disabled={busy || offline}><Icon name="like"/>{place.dislikes}</button>
        </div>
        <Comments place={place} store={store}/>
      </div>
    </Dialog>
  )
}

const searchable = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export default function Explore({ store, admin, modal, show, close, notify, save }) {
  const { account, offline } = store
  const { items, status } = useCatalog('catalog', account.catalogVersion, offline)
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [savedOnly, setSavedOnly] = useState(false)
  const saved = new Set(account.data.savedSpots)
  const search = searchable(query.trim())
  const filtered = items?.filter(place => (!type || type === place.type) && (!savedOnly || saved.has(place.id)) &&
    searchable([place.name, place.type, place.description].join(' ')).includes(search))
  const selected = items?.find(place => place.id === modal?.id)

  return (
    <main id="content" tabIndex={-1} className="page explore">
      <div className="page-heading">
        <h1>{admin ? 'Manage places' : 'Explore places'}</h1>
        {!admin && <button className="btn saved-filter" aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)}>
          <Icon name="heart" fill="var(--pink)"/>Saved ({saved.size})
        </button>}
      </div>
      <div className="discover">
        <label>Search places
          <span className="search-field"><Icon name="search"/>
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Name or description"/>
          </span>
        </label>
        <label>Type
          <select className="filter" value={type} onChange={event => setType(event.target.value)}>
            <option value="">All types</option>
            {placeTypes.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
      </div>
      {status}
      {filtered?.length === 0 && <div className="no-places">
        <div className="place-art"><Sticker name="cafe" width="82" height="82"/><Sticker name="mountains" width="82" height="82"/></div>
        <h2>{!items.length ? 'No places published yet' : savedOnly && !saved.size ? 'No saved places yet' : 'No matching places'}</h2>
        {!items.length ? <p>{admin ? 'Use Add place to publish the first one.' : 'You can still add your own restaurants and cafés in Places.'}</p> :
          <>
            <p>{savedOnly && !saved.size ? 'Tap a heart to save a place for later.' : 'Try a different search or type.'}</p>
            <button className="btn" onClick={() => { setType(''); setQuery(''); setSavedOnly(false) }}>Show all places</button>
          </>}
      </div>}
      <ul className="spots">
        {filtered?.map(place => <li className="panel card" key={place.id}>
          <button className="spot-open" aria-label={(admin ? 'Edit ' : 'Open ') + place.name}
            onClick={() => show({ type: admin ? 'publish' : 'details', id: place.id })}>
            {!!place.photos.length && <span className="cover m-zoom">
              <Photo key={place.photos[0]} src={place.photos[0]} alt={place.name}/>
            </span>}
            <span className="spot-copy">
              <small>{place.type}</small>
              <strong>{place.name}</strong>
              <span className="preview-text">{place.description}</span>
              <span className="counts">
                <Icon name="like" size={17}/>{place.likes}
                <Icon name="comment" size={17}/>{place.comments}
                {admin && <span><Icon name="edit" size={16}/> Edit</span>}
              </span>
            </span>
          </button>
          {!admin && <SaveSpot place={place} saved={saved.has(place.id)} compact save={save}/>}
        </li>)}
      </ul>
      {selected && modal.type === 'details' &&
        <PlaceDetails place={selected} store={store} saved={saved.has(selected.id)} close={close}/>}
      {admin && (modal?.type === 'add' || modal?.type === 'publish' && selected) &&
        <PublishPlace place={selected} {...{ store, close, notify }}/>}
    </main>
  )
}
