import { useState } from 'react'
import { instagramUrl, pick, searchable } from './ideas'
import { newId } from './store'
import { Sticker } from './Stickers'
import Icon from './Icon'
import Dialog, { SubmitRow } from './Dialog'
import PlaceFilters from './PlaceFilters'
import './places.css'

function PlaceForm({ place, onSave, onDelete, close }) {
  const [invalid, setInvalid] = useState(false)

  function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const name = fields.get('name').trim()
    const instagram = instagramUrl(fields.get('instagram'))
    if (instagram === null) {
      setInvalid(true)
      return
    }
    if (name) onSave({
      id: place?.id ?? newId(),
      name,
      instagram,
      description: fields.get('description').trim(),
      type: fields.get('type'),
    })
  }

  return (
    <Dialog title={place ? 'Edit place' : 'Add a place'} onClose={close}>
      <form onSubmit={submit}>
        <label>Name
          <input required name="name" maxLength={120} pattern=".*\S.*" defaultValue={place?.name}/>
        </label>
        <label>Instagram link
          <input name="instagram" inputMode="url" maxLength={500} defaultValue={place?.instagram}
            autoCapitalize="none" onChange={() => setInvalid(false)} aria-invalid={invalid}/>
        </label>
        {invalid && <p className="error" role="alert">Use an instagram.com link or leave this field empty.</p>}
        <label>Description
          <textarea maxLength={2000} name="description" defaultValue={place?.description}/>
        </label>
        <label>Type
          <select name="type" defaultValue={place?.type} required>
            <option>Restaurant</option>
            <option>Café</option>
          </select>
        </label>
        <SubmitRow submit={place ? 'Save changes' : 'Add place'} onClose={close} onDelete={place ? onDelete : null}/>
      </form>
    </Dialog>
  )
}

function Details({ place }) {
  return (
    <>
      <Sticker name={place.type === 'Café' ? 'cafe' : 'pizza'} width={60} height={60}/>
      <div>
        <small>{place.type}</small>
        <h3>{place.name}</h3>
        {place.description && <p>{place.description}</p>}
        {place.instagram && <a className="instagram" href={place.instagram} target="_blank" rel="noopener noreferrer">
          <Icon name="instagram" size={18}/>Instagram
        </a>}
      </div>
    </>
  )
}

export default function Places({ places, modal, show, close, save, notify }) {
  const [type, setType] = useState('')
  const [query, setQuery] = useState('')
  const search = searchable(query.trim())
  const filtered = places.filter(place => (!type || place.type === type) &&
    searchable(place.name + ' ' + place.description).includes(search))
  const alternatives = modal?.type === 'choice' ? filtered.filter(place => place.id !== modal.place.id) : filtered
  const choose = () => show({ type: 'choice', place: pick(alternatives) })

  function savePlace(place) {
    if (save({ type: 'place', item: place })) {
      if (type) setType(place.type)
      setQuery('')
      close()
      notify('Place saved')
    }
  }

  function deletePlace() {
    const place = modal.place
    if (save({ type: 'deletePlace', id: place.id })) {
      close()
      notify('Place deleted', () => save({ type: 'place', item: place }))
    }
  }

  return (
    <main id="content" tabIndex={-1} className="page places">
      <div className="page-heading">
        <h1>Restaurants &amp; cafés</h1>
        {!!places.length && <button className="btn primary" disabled={!filtered.length} onClick={choose}>
          <Icon name="sparkle"/>Pick a place
        </button>}
      </div>
      {!!places.length && <PlaceFilters personal {...{ query, setQuery, type, setType }}/>}
      {!filtered.length
        ? <div className="no-places">
            <div className="place-art">
              <Sticker name="cafe" width={90} height={90}/>
              <Sticker name="pizza" width={90} height={90}/>
            </div>
            <h2>{places.length ? 'No matching places' : 'Where should we go?'}</h2>
            <p>{places.length ? 'Try a different search or type.' : 'Save your favorite spots and pick one at random.'}</p>
            {places.length
              ? <button className="btn" onClick={() => { setType(''); setQuery('') }}>Show all places</button>
              : <button className="btn primary" onClick={() => show({ type: 'add' })}><Icon name="plus"/>Add a place</button>}
          </div>
        : <ul className="place-list panel">
            {filtered.map(place => <li key={place.id}>
              <Details place={place}/>
              <button className="icon-btn" onClick={() => show({ type: 'edit', place })} aria-label={'Edit ' + place.name}>
                <Icon name="edit"/>
              </button>
            </li>)}
          </ul>}
      {['add', 'edit'].includes(modal?.type) && <PlaceForm place={modal.place} close={close} onSave={savePlace} onDelete={deletePlace}/>}
      {modal?.type === 'choice' && <Dialog title="Your pick" className="result place-result" onClose={close}>
        <Details place={modal.place}/>
        <div className="actions">
          {!!alternatives.length && <button className="btn" onClick={choose}>Pick again</button>}
          <button className="btn primary" onClick={close}>Done</button>
        </div>
      </Dialog>}
    </main>
  )
}
