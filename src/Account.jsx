import { useEffect, useState } from 'react'
import { legacyData } from './store'
import { WheelFace } from './Wheel'
import Avatar, { AvatarPicker } from './Avatar'
import Icon from './Icon'
import Dialog from './Dialog'
import './account.css'

function Credentials({ heading, register, switchMode, authenticate, busy, error }) {
  const [visible, setVisible] = useState(false)
  function submit(event) {
    event.preventDefault()
    authenticate(register ? 'register' : 'login', Object.fromEntries(new FormData(event.currentTarget)))
  }

  return (
    <form className={register ? 'credentials registration' : 'credentials'} onSubmit={submit} aria-busy={busy}>
      <div>
        <h1>{register ? heading : <>Date night <span>for two</span></>}</h1>
        {!register && <p className="account-lead">Pick from 300 date ideas, save your favorite spots and plan your next date together.</p>}
        <label htmlFor="username">Username</label>
        <div className="entry-field">
          <Icon name="user"/>
          <input id="username" required name="username" autoComplete="username" autoCapitalize="none" spellCheck={false}
            placeholder={register ? 'Choose a username' : 'Your username'} minLength={3} maxLength={32}/>
        </div>
        <label htmlFor="password">Password</label>
        <div className="entry-field">
          <Icon name="lock"/>
          <input id="password" required type={visible ? 'text' : 'password'} name="password" autoComplete={register ? 'new-password' : 'current-password'}
            autoCapitalize="none" spellCheck={false} autoCorrect="off" placeholder={register ? 'Choose a password' : 'Your password'}
            aria-describedby={register ? 'password-hint' : undefined} minLength={register ? 12 : 1} maxLength={256}/>
          <button type="button" className="icon-btn" aria-label={visible ? 'Hide characters' : 'Show characters'} title={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible(!visible)}><Icon name={visible ? 'eyeOff' : 'eye'} size={22}/></button>
        </div>
        {register && <small id="password-hint">Use at least 12 characters.</small>}
      </div>
      {register && <AvatarPicker disabled={busy}/>}
      <div>
        {error && <p role="alert" className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Please wait…' : register ? 'Create account' : 'Log in'}<Icon name="arrow" size={23}/>
        </button>
        <div className="account-switch">
          {register ? 'Already have an account?' : 'New to Datepop?'}{' '}
          <button type="button" className="text-link" disabled={busy} onClick={switchMode}>
            {register ? 'Log in' : 'Create account'}
          </button>
        </div>
      </div>
    </form>
  )
}

function Setup({ authenticate, busy, error, account }) {
  const [includeLocal, setIncludeLocal] = useState(false)
  const [legacy] = useState(() => {
    try { return legacyData() } catch { return null }
  })
  function choose(starter) {
    authenticate('setup', { starter, legacy: includeLocal ? legacy : undefined })
  }
  return (
    <div className="setup">
      <p>Start with 300 date ideas or build your own list. You can add ideas either way.</p>
      {legacy && <label className="import">
        <input type="checkbox" checked={includeLocal} onChange={event => setIncludeLocal(event.target.checked)}/>
        <span>Move my old ideas, plans and places from this browser to <b>{account.username}</b>.
          <small>Choose the 300 ideas to keep your previous picks from that list.</small>
        </span>
      </label>}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="btn primary" disabled={busy} onClick={() => choose(true)}><Icon name="sparkle"/>Use 300 ideas</button>
      <button className="btn" disabled={busy} onClick={() => choose(false)}>Start empty</button>
      <button className="text-link" disabled={busy} onClick={() => authenticate('logout')}>Log out</button>
    </div>
  )
}

export function AccountScreen({ store }) {
  const [register, setRegister] = useState(false)
  const setup = !!store.account
  const heading = setup ? 'Fill your wheel' : register ? 'Create account' : 'Date night for two'
  function switchMode() {
    setRegister(!register)
    store.clearError()
  }
  useEffect(() => {
    document.title = 'Datepop · ' + heading
    window.scrollTo(0, 0)
  }, [heading])

  return (
    <main id="content" className="account-screen" tabIndex={-1}>
      <div className="brand"><img width="44" height="44" src="/cherries.svg" alt=""/>Datepop</div>
      <div className="account-layout">
        {setup ? <div className="account-art setup-wheel"><WheelFace/></div>
          : !register && <img className="account-art" src="/cafe-date.svg" width="440" height="270" alt=""/>}
        {setup ? <div className="credentials">
          <h1>{heading}</h1>
          <Setup {...store}/>
        </div> : <Credentials key={register} heading={heading} register={register} switchMode={switchMode} {...store}/>}
      </div>
    </main>
  )
}

export function Partner({ store }) {
  const { account, busy, offline, authenticate } = store
  const { partner, invites = [] } = account
  const disabled = busy || offline
  const outgoing = invites.find(invite => invite.outgoing)
  const [confirm, setConfirm] = useState(false)

  function invite(event) {
    event.preventDefault()
    const username = new FormData(event.currentTarget).get('partner')
    authenticate('partner', { action: 'invite', username })
  }
  function respond(action, id) {
    authenticate('partner', { action, id })
  }

  if (partner) return (
    <section className="partner connected" aria-label="Connected partner">
      <h3><Avatar name={partner.avatar}/>Connected with <bdi>{partner.username}</bdi></h3>
      <p>Your calendar, plans, saved places, ideas and picker history sync automatically.</p>
      {confirm ? <>
        <p>Disconnect now? You’ll both keep a copy of everything shared so far. Future changes will be private.</p>
        <div className="partner-actions">
          <button className="btn" disabled={busy} onClick={() => setConfirm(false)}>Cancel</button>
          <button className="btn danger" disabled={disabled}
            onClick={() => respond('disconnect', partner.id)}>Disconnect</button>
        </div>
      </> : <button className="text-link" disabled={disabled} onClick={() => setConfirm(true)}>Disconnect partner</button>}
    </section>
  )

  return (
    <section className="partner" aria-label="Partner invitations">
      <h3><Icon name="heart"/>Connect a partner</h3>
      <p>Once accepted, you’ll both see and edit your calendars, plans, saved places, ideas and picker history.
        You’ll each keep a copy if you disconnect.</p>
      {invites.filter(item => !item.outgoing).map(item =>
        <div className="invitation" key={item.id}>
          <b><Avatar name={item.avatar}/><bdi>{item.username}</bdi> invited you</b>
          <div className="partner-actions">
            <button className="btn" disabled={disabled} onClick={() => respond('dismiss', item.id)}>Decline</button>
            <button className="btn primary" disabled={disabled}
              onClick={() => respond('accept', item.id)}>Accept &amp; share</button>
          </div>
        </div>
      )}
      {outgoing ? <div className="invitation">
        <b role="status"><Avatar name={outgoing.avatar}/>Waiting for <bdi>{outgoing.username}</bdi></b>
        <button className="text-link" disabled={disabled} onClick={() => respond('dismiss', outgoing.id)}>
          Cancel invitation
        </button>
      </div> : <form onSubmit={invite}>
        <label>Partner’s username
          <input required name="partner" autoComplete="off" autoCapitalize="none" spellCheck={false}
            minLength={3} maxLength={32}/>
        </label>
        <button className="btn primary" disabled={disabled}>Send invitation</button>
      </form>}
      <small>Invitations expire after 24 hours.</small>
    </section>
  )
}

export function AccountDialog({ store, close }) {
  const { account, busy, authenticate, offline, refresh, syncError, clearError } = store
  const [editing, setEditing] = useState(false)

  async function saveAvatar(event) {
    event.preventDefault()
    const avatar = new FormData(event.currentTarget).get('avatar')
    if (await authenticate('avatar', { avatar })) setEditing(false)
  }

  return (
    <Dialog title="Your account" onClose={close}>
      {editing ? <form onSubmit={saveAvatar}>
        <AvatarPicker current={account.avatar} disabled={busy || offline}/>
        <div className="partner-actions">
          <button type="button" className="btn" disabled={busy} onClick={() => {
            clearError()
            setEditing(false)
          }}>Cancel</button>
          <button className="btn primary" disabled={busy || offline}>Save avatar</button>
        </div>
      </form> : <div className="profile">
        <div className="profile-heading">
          <Avatar name={account.avatar} size={64}/>
          <div>
            <strong><bdi>{account.username}</bdi></strong>
            <button className="text-link" disabled={busy || offline} onClick={() => {
              clearError()
              setEditing(true)
            }}>Change avatar</button>
            <p>{account.pending.length ? 'Changes are waiting to sync.' : 'Your changes are saved.'}</p>
          </div>
        </div>
        <Partner key={account.partner?.id} store={store}/>
        <div className="partner-actions">
          <button className="btn" disabled={busy || offline} onClick={refresh}>Sync now</button>
          <button className="btn" disabled={busy || offline} onClick={() => authenticate('logout')}>Log out</button>
        </div>
        {syncError && <p role="alert">{syncError}</p>}
      </div>}
      {offline && <small>Reconnect to change your avatar, manage your partner, sync or log out.</small>}
    </Dialog>
  )
}
