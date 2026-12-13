import { useEffect, useState } from 'react'
import { calendarItems, occurrence } from './calendar.js'
import { dateKey, time } from './schedule.js'
import { newId } from './store'
import { PlanForm } from './Planner'
import Dialog, { SubmitRow } from './Dialog'
import Icon from './Icon'
import './calendar.css'

const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const dateBounds = { type: 'date', min: '0001-01-01', max: '9999-12-31' }
const dateLabel = (day, options) => new Date(day + 'T12:00').toLocaleDateString('en-US', options)
const special = item => item.kind === 'holiday' || item.kind === 'special'

function SpecialDates({ account, save, close, notify, first }) {
  const { anniversary, birthdays = [] } = account.data.specialDates ?? {}
  const own = birthdays.find(entry => entry.username === account.username)
  const partner = birthdays.find(entry => entry.username !== account.username)
  function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    if (save({ type: 'specialDates', ...values })) {
      close()
      notify('Special dates saved')
    }
  }
  return (
    <Dialog title="Special dates" onClose={close}>
      <form onSubmit={submit}>
        <p>These dates repeat every year. {account.partner
          ? 'You and ' + account.partner.username + ' can both update them.'
          : 'Connect a partner to share your calendar.'} Fill in any you know.</p>
        <label>Our anniversary
          <input {...dateBounds} name="anniversary" defaultValue={anniversary}/>
        </label>
        <label>My birthday
          <input {...dateBounds} name="birthday" defaultValue={own?.date}/>
        </label>
        <label>Partner’s birthday
          <input {...dateBounds} name="partnerBirthday" defaultValue={partner?.date}/>
        </label>
        <div className="actions">
          <button type="button" className="text-link" onClick={close}>{first ? 'Skip for now' : 'Cancel'}</button>
          <button className="btn primary">Save dates</button>
        </div>
      </form>
    </Dialog>
  )
}

function EventForm({ day, initial, close, onSave, onDelete }) {
  function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    onSave({
      id: initial?.id ?? newId(), name: fields.get('name').trim(), description: fields.get('description').trim(),
      date: fields.get('date'), yearly: fields.has('yearly'),
    })
  }
  return (
    <Dialog title={initial ? 'Edit event' : 'Add an event'} onClose={close}>
      <form onSubmit={submit}>
        <label>Event name
          <input required name="name" maxLength={150} pattern=".*\S.*" defaultValue={initial?.name}/>
        </label>
        <label>Date
          <input required {...dateBounds} name="date" defaultValue={initial?.date ?? day}/>
        </label>
        <label className="repeat"><input type="checkbox" name="yearly" defaultChecked={initial?.yearly}/>Repeat every year</label>
        <label>Notes
          <textarea maxLength={2000} name="description" defaultValue={initial?.description}/>
        </label>
        <SubmitRow submit="Save event" onClose={close} onDelete={initial ? onDelete : null}/>
      </form>
    </Dialog>
  )
}

function Month({ day, select, entries, today }) {
  const month = day.slice(0, 7)
  const first = new Date(month + '-01T12:00')
  const last = new Date(first)
  last.setMonth(last.getMonth() + 1, 0)
  function move(amount) {
    const next = new Date(first)
    next.setMonth(next.getMonth() + amount)
    select(dateKey(next))
  }
  return (
    <section className="month panel" aria-label="Month">
      <div className="month-nav">
        <button className="icon-btn" aria-label="Previous month" onClick={() => move(-1)}
          disabled={month === '0001-01'}><Icon name="left"/></button>
        <label className="day-label">
          {dateLabel(day, { month: 'long', year: 'numeric' })}<Icon name="down" size={16}/>
          <input {...dateBounds} aria-label="Go to date" value={day} onChange={event => {
            if (event.target.value && event.target.validity.valid) select(event.target.value)
          }}/>
        </label>
        <button className="icon-btn" aria-label="Next month" onClick={() => move(1)}
          disabled={month === '9999-12'}><Icon name="right"/></button>
        <button className="btn today" onClick={() => select(today)}>Today</button>
      </div>
      <div className="month-grid">
        {dayNames.map(name => <small key={name}>{name}</small>)}
        {Array.from({ length: last.getDate() }, (_, offset) => {
          const key = month + '-' + String(offset + 1).padStart(2, '0')
          const items = entries.get(key) ?? []
          const marked = items.some(special)
          return <button key={key} style={offset === 0 ? { gridColumnStart: first.getDay() + 1 } : undefined}
            aria-label={[dateLabel(key, { dateStyle: 'long' }), ...items.map(item => item.name)].join(', ')}
            aria-pressed={day === key} aria-current={key === today ? 'date' : undefined}
            className={marked ? 'marked' : ''} onClick={() => select(key)}>
            {offset + 1}
            {marked ? <Icon name="heart" size={13} fill="var(--pink)"/>
              : !!items.length && <span className="date-dot"/>}
          </button>
        })}
      </div>
    </section>
  )
}

function AgendaItem({ item, onOpen, date }) {
  const info = item.kind === 'plan' ? time(item.start) + ' – ' + time(item.end)
    : item.yearly ? 'Every year' : 'All day'
  const content = <>
    {date && <span className="date-number">{Number(date.slice(-2))}</span>}
    <span>
      <strong className={item.done ? 'done' : ''}>{item.name}</strong>
      <small>{info}</small>
    </span>
    {special(item) ? <Icon name="heart" fill="var(--pink)"/> : <Icon name="right" size={17}/>}
  </>
  return onOpen ? <button className="agenda-item" onClick={onOpen}>{content}</button>
    : <div className="agenda-item">{content}</div>
}

export default function Calendar({ store, save, notify, modal, show, close, introducing }) {
  const { account, authenticate, offline } = store
  const { data } = account
  const today = dateKey(new Date())
  const [day, select] = useState(today)
  const [nonce] = useState(newId)
  const [dismissed, setDismissed] = useState(false)
  const first = !dismissed && data.calendarPrompt === nonce
  useEffect(() => {
    if (!introducing && !offline && !data.calendarPrompt) authenticate('calendar', { nonce })
  }, [introducing, offline, data.calendarPrompt, nonce])

  const month = day.slice(0, 7)
  const entries = new Map()
  for (const item of calendarItems(data)) {
    const key = occurrence(item, day.slice(0, 4))
    if (!key?.startsWith(month)) continue
    if (!entries.has(key)) entries.set(key, [])
    entries.get(key).push(item)
  }
  for (const items of entries.values()) items.sort((a, b) => (a.start ?? -1) - (b.start ?? -1))
  const selected = entries.get(day) ?? []
  const otherDays = [...entries.keys()].filter(key => key !== day).sort()
  const dates = () => show({ type: 'dates' })

  function edit(item) {
    if (item.kind === 'special') return dates()
    if (item.kind !== 'holiday') show({ type: item.kind, item })
  }
  function saveEntry(item) {
    const type = modal.type === 'plan' ? 'plan' : 'event'
    if (save({ type, item })) {
      select(occurrence(item, day.slice(0, 4)) ?? item.date)
      close()
      notify(type === 'plan' ? 'Plan saved' : 'Event saved')
    }
  }
  function remove() {
    const { type, item } = modal
    const plan = type === 'plan'
    if (save({ type: plan ? 'deletePlan' : 'deleteEvent', id: item.id })) {
      close()
      notify(plan ? 'Plan deleted' : 'Event deleted', () => save({ type, item }))
    }
  }
  return (
    <main id="content" tabIndex={-1} className="page dates">
      <div className="page-heading">
        <h1>Calendar</h1>
        <button className="btn" onClick={dates}><Icon name="heart" fill="var(--pink)"/>Special dates</button>
      </div>
      <div className="month-layout">
        <Month {...{ day, select, entries, today }}/>
        <aside className="agenda panel">
          <div className="agenda-heading">
            <h2>{dateLabel(day, { weekday: 'short', month: 'short', day: 'numeric' })}</h2>
            <button className="icon-btn" aria-label="Add event on selected day" onClick={() => show({ type: 'add' })}>
              <Icon name="plus"/>
            </button>
          </div>
          {selected.length ? selected.map(item => <AgendaItem key={item.kind + item.id} item={item}
            onOpen={item.kind === 'holiday' ? undefined : () => edit(item)}/>)
            : <p className="free-day">Nothing planned for this day.</p>}
          {!!otherDays.length && <>
            <h3>Also this month</h3>
            {otherDays.map(key => entries.get(key).map(item =>
              <AgendaItem key={item.kind + item.id} item={item} date={key} onOpen={() => select(key)}/>))}
          </>}
        </aside>
      </div>
      {(modal?.type === 'dates' || (!modal && first)) &&
        <SpecialDates {...{ account, save, notify, first }} close={() => { setDismissed(true); close() }}/>}
      {['add', 'event'].includes(modal?.type) && <EventForm day={day} initial={modal.item}
        onSave={saveEntry} close={close} onDelete={remove}/>}
      {modal?.type === 'plan' && <PlanForm initial={modal.item} saved={[]} day={day}
        onSave={saveEntry} close={close} onDelete={remove}/>}
    </main>
  )
}
