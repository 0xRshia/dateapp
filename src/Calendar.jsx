import { useEffect, useState } from 'react'
import { calendarItems, occurrence } from './calendar.js'
import { dateKey } from './schedule.js'
import { newId } from './store'
import { DateButton, DateField, DateNavigation, MonthGrid, dateLabel } from './DatePicker'
import Dialog, { SubmitRow } from './Dialog'
import Icon from './Icon'
import './calendar.css'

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
        <DateField label="Our anniversary" name="anniversary" defaultValue={anniversary} clearable/>
        <DateField label="My birthday" name="birthday" defaultValue={own?.date} clearable/>
        <DateField label="Partner’s birthday" name="partnerBirthday" defaultValue={partner?.date} clearable/>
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
        <DateField label="Date" name="date" defaultValue={initial?.date ?? day}/>
        <label className="repeat"><input type="checkbox" name="yearly" defaultChecked={initial?.yearly}/>Repeat every year</label>
        <label>Notes
          <textarea maxLength={2000} name="description" defaultValue={initial?.description}/>
        </label>
        <SubmitRow submit="Save event" onClose={close} onDelete={initial ? onDelete : null}/>
      </form>
    </Dialog>
  )
}

function Month({ day, select, events, planDays, today, openPlanner }) {
  return (
    <section className="month panel" aria-label="Month">
      <DateNavigation day={day} unit="month" onChange={select}>
        <DateButton label="Go to date" value={day} onChange={select}>
          {dateLabel(day, { month: 'long', year: 'numeric' })}
        </DateButton>
      </DateNavigation>
      <MonthGrid day={day} selected={day} today={today} events={events} planDays={planDays}
        onBrowse={select} onSelect={key => planDays.has(key) ? openPlanner(key) : select(key)}/>
      <div className="month-footer">
        <span><span className="plan-dot"/>Plans</span>
        <span><span className="event-dot"/>Events</span>
        <span><Icon name="heart" size={15} fill="var(--pink)"/>Special</span>
        <button className="btn today" onClick={() => select(today)}>Today</button>
      </div>
    </section>
  )
}

function AgendaItem({ item, onOpen, date }) {
  const info = item.yearly ? 'Every year' : 'All day'
  const content = <>
    {date && <span className="date-number">{Number(date.slice(-2))}</span>}
    <span>
      <strong>{item.name}</strong>
      <small>{info}</small>
    </span>
    {special(item) ? <Icon name="heart" fill="var(--pink)"/> : <Icon name="right" size={17}/>}
  </>
  return onOpen ? <button className="agenda-item" onClick={onOpen}>{content}</button>
    : <div className="agenda-item">{content}</div>
}

export default function Calendar({ day, select, store, save, notify, modal, show, close, introducing }) {
  const { account, authenticate, offline } = store
  const { data } = account
  const today = dateKey(new Date())
  const [nonce] = useState(newId)
  const [dismissed, setDismissed] = useState(false)
  const first = !dismissed && data.calendarPrompt === nonce
  useEffect(() => {
    if (!introducing && !offline && !data.calendarPrompt) authenticate('calendar', { nonce })
  }, [introducing, offline, data.calendarPrompt, nonce])

  const month = day.slice(0, 7)
  const events = new Map()
  const planDays = new Set()
  for (const item of calendarItems(data)) {
    const key = occurrence(item, day.slice(0, 4))
    if (!key?.startsWith(month)) continue
    if (item.kind === 'plan') {
      planDays.add(key)
      continue
    }
    if (!events.has(key)) events.set(key, [])
    events.get(key).push(item)
  }
  const selected = events.get(day) ?? []
  const otherDays = [...events.keys()].filter(key => key !== day).sort()
  const dates = () => show({ type: 'dates' })

  function openPlanner(key) {
    select(key)
    location.hash = 'planner'
  }
  function saveEntry(item) {
    if (save({ type: 'event', item })) {
      const keepYear = modal.item?.date === item.date
      select(keepYear ? occurrence(item, day.slice(0, 4)) ?? item.date : item.date)
      close()
      notify('Event saved')
    }
  }
  function remove() {
    const { item } = modal
    if (save({ type: 'deleteEvent', id: item.id })) {
      close()
      notify('Event deleted', () => save({ type: 'event', item }))
    }
  }
  function renderEvent(item, date) {
    const edit = item.kind === 'special' ? dates : () => show({ type: 'event', item })
    return <AgendaItem key={item.kind + item.id} item={item} date={date}
      onOpen={item.kind === 'holiday' ? undefined : edit}/>
  }
  return (
    <main id="content" tabIndex={-1} className="page dates">
      <div className="page-heading">
        <h1>Calendar</h1>
        <button className="btn" onClick={dates}><Icon name="heart" fill="var(--pink)"/>Special dates</button>
      </div>
      <div className="month-layout">
        <Month {...{ day, select, events, planDays, today, openPlanner }}/>
        <aside className="agenda panel">
          <div className="agenda-heading">
            <h2>{dateLabel(day, { weekday: 'short', month: 'short', day: 'numeric' })}</h2>
            <button className="icon-btn" aria-label="Add event on selected day" onClick={() => show({ type: 'add' })}>
              <Icon name="plus"/>
            </button>
          </div>
          {selected.length ? selected.map(item => renderEvent(item))
            : !planDays.has(day) && <p className="free-day">No events on this day.</p>}
          <a className="day-schedule-link" href="#planner">
            <Icon name="calendar" size={19}/>{planDays.has(day) ? 'View day’s plans' : 'Plan this day'}<Icon name="right" size={17}/>
          </a>
          {!!planDays.size && <>
            <h3>Plans this month</h3>
            {[...planDays].sort().map(key => (
              <a key={key} href="#planner" className="agenda-item plan-date" onClick={() => select(key)}
                aria-label={'Open ' + dateLabel(key) + ' in planner'}>
                <Icon name="calendar" size={22}/>
                <time dateTime={key}>{dateLabel(key, { weekday: 'long', month: 'short', day: 'numeric' })}</time>
                <Icon name="right"/>
              </a>
            ))}
          </>}
          {!!otherDays.length && <>
            <h3>Other events this month</h3>
            {otherDays.map(key => events.get(key).map(item => renderEvent(item, key)))}
          </>}
        </aside>
      </div>
      {(modal?.type === 'dates' || (!modal && first)) &&
        <SpecialDates {...{ account, save, notify, first }} close={() => { setDismissed(true); close() }}/>}
      {['add', 'event'].includes(modal?.type) && <EventForm day={day} initial={modal.item}
        onSave={saveEntry} close={close} onDelete={remove}/>}
    </main>
  )
}
