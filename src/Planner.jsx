import { useState } from 'react'
import { dateKey, dayLength, layoutPlans, time, toMinutes } from './schedule'
import { DateButton, DateField, DateNavigation, dateLabel } from './DatePicker'
import { newId } from './store'
import Dialog, { SubmitRow } from './Dialog'
import Icon from './Icon'
import IdeaCheckbox from './IdeaCheckbox'
import Timeline from './Timeline'
import './planner.css'

function PlanForm({ day, initial, saved, onSave, onDelete, close }) {
  const [ideaId, setIdeaId] = useState(initial.ideaId ?? '')
  const [name, setName] = useState(initial.name ?? '')
  const [description, setDescription] = useState(initial.description ?? '')
  const [start, setStart] = useState(time(initial.start ?? 1080))
  const [end, setEnd] = useState(time((initial.end ?? 1140) % dayLength))
  const endMinute = toMinutes(end) || dayLength
  const invalid = start && end && endMinute <= toMinutes(start)

  function submit(event) {
    event.preventDefault()
    if (invalid || !name.trim()) return
    onSave({
      id: initial.id ?? newId(),
      name: name.trim(), description: description.trim(), date: new FormData(event.currentTarget).get('date'),
      start: toMinutes(start), end: endMinute, done: initial.done ?? false,
    })
  }

  return (
    <Dialog title={initial.id ? 'Edit plan' : 'Add a plan'} className="plan-form" onClose={close}>
      <form onSubmit={submit}>
        {!!saved.length && !initial.id && <label>From Will do
          <select value={ideaId} onChange={event => {
            const idea = saved.find(item => item.id === event.target.value)
            setIdeaId(idea.id)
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
        <DateField label="Date" name="date" defaultValue={day}/>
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
        <label>Description
          <textarea maxLength={2000} value={description} onChange={event => setDescription(event.target.value)} placeholder="Add a note (optional)"/>
        </label>
        <SubmitRow submit="Save plan" onClose={close} onDelete={initial.id ? onDelete : null}/>
      </form>
    </Dialog>
  )
}

function Checklist({ blocks, saved, save, onToggle, onEdit, onAdd }) {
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
          {saved.map(idea => (
            <div className="saved-idea" key={idea.id}>
              <IdeaCheckbox idea={idea} save={save}/>
              <button onClick={() => onAdd({ ideaId: idea.id, name: idea.name, description: idea.description })}>
                <span className={idea.done ? 'done' : ''}>{idea.name}</span><Icon name="plus"/>
              </button>
            </div>
          ))}
        </div>
      )}
    </aside>
  )
}

export default function Planner({ day, setDay, plans, saved, save, notify, modal, show, close }) {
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
        <button className="btn today" onClick={() => selectDay(dateKey(new Date()))}>Today</button>
        <DateNavigation day={day} unit="day" onChange={selectDay}>
          <DateButton label="Choose day" value={day} onChange={selectDay}>
            {dateLabel(day, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
          </DateButton>
        </DateNavigation>
      </div>
      <div className="switch">
        <button aria-pressed={!listView} onClick={() => {
          setListView(false)
          setFocusTime({ ...focusTime })
        }}><Icon name="month" size={18}/>Schedule</button>
        <button aria-pressed={listView} onClick={() => setListView(true)}><Icon name="calendar" size={18}/>Checklist ({blocks.length})</button>
      </div>
      <div className={'day-layout ' + (listView ? 'show-list' : 'show-schedule')}>
        <Timeline key={day} blocks={blocks} focusTime={focusTime} onSelect={openForm} onEdit={openForm}/>
        <Checklist blocks={blocks} saved={saved} save={save} onEdit={openForm} onAdd={openForm} onToggle={toggle}/>
      </div>
      {modal && <PlanForm initial={modal.plan ?? {}} saved={saved} day={day} onSave={savePlan}
        onDelete={() => deletePlan(modal.plan)} close={close}/>}
    </main>
  )
}
