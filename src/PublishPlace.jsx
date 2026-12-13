import { useState } from 'react'
import { maxPhotos, placeTypes, webLink } from './catalog'
import { instagramUrl } from './ideas'
import Dialog from './Dialog'
import Icon from './Icon'

async function resizePhoto(file) {
  const image = new Image()
  image.src = URL.createObjectURL(file)
  try {
    await image.decode()
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1, 1500 / Math.max(image.naturalWidth, image.naturalHeight))
    canvas.width = Math.round(image.naturalWidth * ratio)
    canvas.height = Math.round(image.naturalHeight * ratio)
    const context = canvas.getContext('2d')
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    // Keep eight images plus form fields inside the API's 5 MB JSON limit.
    for (const quality of [0.85, 0.72, 0.55, 0.4]) {
      const photo = canvas.toDataURL('image/jpeg', quality)
      if (photo.startsWith('data:image/jpeg;base64,') && photo.length < 630000) return photo
    }
    throw new Error('Photo too large')
  } finally {
    URL.revokeObjectURL(image.src)
  }
}

function Photos({ photos, setPhotos, converting, setConverting }) {
  const [problem, setProblem] = useState('')
  async function upload(event) {
    const files = Array.from(event.target.files)
    event.target.value = ''
    setProblem('')
    if (files.length + photos.length > maxPhotos) {
      setProblem('Choose up to eight photos in total.')
      return
    }
    setConverting(true)
    try {
      const next = [...photos]
      for (const file of files) next.push(await resizePhoto(file))
      setPhotos(next)
    } catch {
      setProblem('Couldn’t read these photos. Try smaller JPEG, PNG or WebP files.')
    } finally {
      setConverting(false)
    }
  }
  const without = index => photos.filter((_, position) => position !== index)

  return (
    <div className="photo-fields">
      <label>Photos
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={converting || photos.length >= maxPhotos}
          onChange={upload}/>
      </label>
      <small>{converting ? 'Preparing photos…' : 'Up to 8 photos. The first is the cover.'}</small>
      {problem && <p className="error" role="alert">{problem}</p>}
      <div className="previews">
        {photos.map((src, index) => <div key={index}>
          <img src={src} alt={'Photo ' + (index + 1)} referrerPolicy="no-referrer"/>
          <button type="button" className="icon-btn" disabled={converting} aria-label={'Remove photo ' + (index + 1)}
            onClick={() => setPhotos(without(index))}><Icon name="close"/></button>
          {index === 0 ? <b>Cover</b> :
            <button type="button" className="text-link" disabled={converting}
              onClick={() => setPhotos([src, ...without(index)])}>Make cover</button>}
        </div>)}
      </div>
    </div>
  )
}

export default function PublishPlace({ place, store, close, notify }) {
  const [type, setType] = useState(place?.type ?? placeTypes[0])
  const [photos, setPhotos] = useState(place?.photos ?? [])
  const [converting, setConverting] = useState(false)
  const [menus, setMenus] = useState(place?.menus.length ? place.menus : [''])
  const [errors, setErrors] = useState({})
  const food = ['Restaurant', 'Café'].includes(type)
  const { busy, authenticate, offline } = store
  async function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const issues = {}
    if (!values.description.trim()) issues.description = 'Add a description.'
    if (instagramUrl(values.instagram) === null) issues.instagram = 'Use an instagram.com link.'
    if (values.location && !webLink(values.location)) issues.location = 'Use an HTTPS location link.'
    if (food && menus.some(value => !webLink(value))) issues.menu = 'Enter an HTTPS link for each menu.'
    setErrors(issues)
    if (Object.keys(issues).length) return
    const item = { ...values, type, photos, menus: food ? menus : [] }
    if (await authenticate('catalog', { action: 'publish', id: place?.id, item })) {
      close()
      notify(place ? 'Place updated' : 'Published to Explore')
    }
  }
  return (
    <Dialog title={place ? 'Edit place' : 'Publish a place'} className="place-editor" onClose={close}>
      <form onSubmit={submit}>
        <p>Everyone on Datepop can see this place in Explore.</p>
        <div className="place-basics">
          <label>Name
            <input required name="name" maxLength={120} pattern=".*\S.*" defaultValue={place?.name}/>
          </label>
          <label>Type
            <select value={type} onChange={event => setType(event.target.value)}>
              {placeTypes.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <label>Description
          <textarea required name="description" maxLength={2000} defaultValue={place?.description}/>
          {errors.description && <small role="alert">{errors.description}</small>}
        </label>
        <Photos {...{ photos, setPhotos, converting, setConverting }}/>
        {food && <div className="menus">
          {menus.map((menu, index) => <div className="menu-field" key={index}>
            <label>Menu link {index + 1}
              <input required inputMode="url" maxLength={2048} value={menu} autoCapitalize="none"
                onChange={event => setMenus(menus.map((link, i) => index === i ? event.target.value : link))}/>
            </label>
            {!!index && <button className="icon-btn" type="button" aria-label={'Remove menu ' + (index + 1)}
              onClick={() => setMenus(menus.filter((_, i) => index !== i))}><Icon name="close"/></button>}
          </div>)}
          {errors.menu && <small role="alert">{errors.menu}</small>}
          {menus.length < 5 && <button className="text-link" type="button"
            onClick={() => setMenus([...menus, ''])}>Add another menu</button>}
        </div>}
        <label>Location link (optional)
          <input name="location" inputMode="url" maxLength={2048} defaultValue={place?.location} autoCapitalize="none"/>
          {errors.location && <small role="alert">{errors.location}</small>}
        </label>
        <label>Instagram link (optional)
          <input name="instagram" inputMode="url" maxLength={2048} defaultValue={place?.instagram} autoCapitalize="none"/>
          {errors.instagram && <small role="alert">{errors.instagram}</small>}
        </label>
        {offline && <p>Reconnect to publish changes.</p>}
        <div className="actions">
          <button type="button" className="btn" onClick={close}>Cancel</button>
          <button className="btn primary" disabled={busy || offline || converting}>
            {place ? 'Save changes' : 'Publish place'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
