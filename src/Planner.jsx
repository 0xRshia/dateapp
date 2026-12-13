import { useState } from 'react'
import { changeDay, dateKey, dayLength, layoutPlans, time, toMinutes } from './schedule'
import { newId } from './store'
import Dialog, { SubmitRow } from './Dialog'
import Icon from './Icon'
import Timeline from './Timeline'
import './planner.css'

export function PlanForm({ day, initial, saved, onSave, onDelete, close }) {
  const [name, setName] = useState(initial.name ?? '')
  const [description, setDescription] = useState(initial.description ?? '')
  const [start, setStart] = useState(time(initial.start ?? 1080))
  const [end, setEnd] = useState(time((initial.end ?? 1140) % dayLength))
  const [date, setDate] = useState(day)
  const endMinute = toMinutes(end) || dayLength
  const invalid = start && end && endMinute <= toMinutes(start)

  function submit(event) {
    event.preventDefault()
    if (invalid || !name.trim()) return
    onSave({
      id: initial.id ?? newId(),
      name: name.trim(), description: description.trim(), date,
      start: toMinutes(start), end: endMinute, done: initial.done ?? false,
    })
  }

  return (
    <Dialog title={initial.id ? 'Edit plan' : 'Add a plan'} onClose={close}>
      <form onSubmit={submit}>
        {!!saved.length && !initial.id && <label>From Will do
          <select value="" onChange={event => {
            const idea = saved.find(item => item.id === event.target.value)
            setName(idea.name)
            setDescription(idea.description)
          }}>
            <option value="" disabled>Choose a saved idea</option>
            {saved.map(idea => <option key={idea.id} value={idea.id}>{idea.name}</option>)}
          </select>
        </label>}
        <label>Plan name
          <input required maxLength={150} pattern=".*\S.*" value={name} onChange={event => setName(event.target.value)}/>
        </label>
        <label>Description
          <textarea maxLength={2000} value={description} onChange={event => setDescription(event.target.value)}/>
        </label>
        <label>Date
          <input type="date" required min="0001-01-01" max="9999-12-31" value={date} onChange={event => setDate(event.target.value)}/>
        </label>
        <div className="times">
          <label>Start time
            <input type="time" required value={start} onChange={event => setStart(event.target.value)}/>
          </label>
          <label>End time
            <input type="time" required value={end} onChange={event => setEnd(event.target.value)}/>
          </label>
        </div>
        {end === '00:00' && <small>Ends at midnight, at the end of this day.</small>}
        {invalid && <p role="alert" className="error">Choose an end time after the start, or midnight.</p>}
        <SubmitRow submit="Save plan" onClose={close} onDelete={initial.id ? onDelete : null}/>
      </form>
    </Dialog>
  )
}

function DayNavigation({ day, selectDay }) {
  const date = new Date(day + 'T12:00')
  return (
    <div className="day-nav">
      <button className="btn today" onClick={() => selectDay(dateKey(new Date()))}>Today</button>
      <button className="icon-btn" aria-label="Previous day" disabled={day === '0001-01-01'}
        onClick={() => selectDay(changeDay(day, -1))}><Icon name="left"/></button>
      <label className="day-label">
        {date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
        <Icon name="down" size={17}/>
        <input aria-label="Choose day" type="date" value={day} min="0001-01-01" max="9999-12-31"
          onChange={event => {
            if (event.target.value && event.target.validity.valid) selectDay(event.target.value)
          }}/>
      </label>
      <button className="icon-btn" aria-label="Next day" disabled={day === '9999-12-31'}
        onClick={() => selectDay(changeDay(day, 1))}><Icon name="right"/></button>
    </div>
  )
}

function Checklist({ blocks, saved, onToggle, onEdit, onAdd }) {
  const done = blocks.filter(({ plan }) => plan.done).length
  return (
    <aside className="checklist panel">
      <div className="check-heading">
        <h2>Checklist</h2><small>{done} / {blocks.length} done</small>
      </div>
      {!blocks.length && <div className="empty-day">
        <Icon name="calendar" size={34}/>
        <h3>No plans yet</h3>
        <button className="btn" onClick={() => onAdd({})}><Icon name="plus"/>Add a plan</button>
      </div>}
      <ul className="tasks">
        {blocks.map(({ plan }, index) => (
          <li key={plan.id} className={'tint-' + index % 5}>
            <label>
              <input type="checkbox" checked={plan.done} aria-label={'Complete ' + plan.name} onChange={() => onToggle(plan)}/>
            </label>
            <button onClick={() => onEdit(plan)}>
              <strong className={plan.done ? 'done' : ''}>{plan.name}</strong>
              <small>{time(plan.start)} – {time(plan.end)}</small>
            </button>
          </li>
        ))}
      </ul>
      {!!saved.length && (
        <div className="saved-plans">
          <h3>Will do</h3>
          {saved.map(idea => <button key={idea.id} onClick={() => onAdd({ name: idea.name, description: idea.description })}>
            {idea.name}<Icon name="plus"/>
          </button>)}
        </div>
      )}
    </aside>
  )
}

export default function Planner({ plans, saved, save, notify, modal, show, close }) {
  const [day, setDay] = useState(() => dateKey(new Date()))
  const [listView, setListView] = useState(false)
  const blocks = layoutPlans(plans.filter(plan => plan.date === day))
  const [focusTime, setFocusTime] = useState(() => ({ minute: blocks[0]?.plan.start ?? 600 }))

  function selectDay(date, minute) {
    setDay(date)
    const starts = plans.filter(plan => plan.date === date).map(plan => plan.start)
    setFocusTime({ minute: minute ?? (starts.length ? Math.min(...starts) : 600) })
  }

  function savePlan(plan) {
    if (save({ type: 'plan', item: plan })) {
      selectDay(plan.date, plan.start)
      setListView(false)
      close()
      notify('Plan saved')
    }
  }

  function deletePlan(plan) {
    if (save({ type: 'deletePlan', id: plan.id })) {
      close()
      notify('Plan deleted', () => save({ type: 'plan', item: plan }))
    }
  }

  function toggle(plan) {
    save({ type: 'complete', id: plan.id, done: !plan.done })
  }

  function openForm(plan) {
    show({ type: 'plan', plan })
  }

  return (
    <main id="content" tabIndex={-1} className="page planner">
      <div className="page-heading">
        <h1>Date planner</h1>
        <DayNavigation day={day} selectDay={selectDay}/>
      </div>
      <div className="switch">
        <button aria-pressed={!listView} onClick={() => {
          setListView(false)
          setFocusTime({ ...focusTime })
        }}>Schedule</button>
        <button aria-pressed={listView} onClick={() => setListView(true)}>Checklist ({blocks.length})</button>
      </div>
      <div className={'day-layout ' + (listView ? 'show-list' : 'show-schedule')}>
        <Timeline key={day} blocks={blocks} focusTime={focusTime} onSelect={openForm} onEdit={openForm}/>
        <Checklist blocks={blocks} saved={saved} onEdit={openForm} onAdd={openForm} onToggle={toggle}/>
      </div>
      {modal && <PlanForm initial={modal.plan ?? {}} saved={saved} day={day} onSave={savePlan}
        onDelete={() => deletePlan(modal.plan)} close={close}/>}
    </main>
  )
}
