import { useLayoutEffect, useRef, useState } from 'react'
import { changeDay, changeMonth, dateKey } from './schedule'
import Dialog from './Dialog'
import Icon from './Icon'
import './date-picker.css'

const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const monthNames = Array.from({ length: 12 }, (_, index) =>
  new Date(2000, index, 1).toLocaleDateString('en-US', { month: 'long' }))
const daySteps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

export function dateLabel(day, options = { dateStyle: 'long' }) {
  return new Date(day + 'T12:00').toLocaleDateString('en-US', options)
}

export function DateNavigation({ day, unit, onChange, children }) {
  const monthly = unit === 'month'
  const move = monthly ? changeMonth : changeDay
  const key = monthly ? day.slice(0, 7) : day
  return (
    <div className={unit + '-nav date-nav'}>
      <button type="button" className="btn date-arrow" aria-label={'Previous ' + unit}
        disabled={key === (monthly ? '0001-01' : '0001-01-01')} onClick={() => onChange(move(day, -1))}>
        <Icon name="left" size={26}/>
      </button>
      {children}
      <button type="button" className="btn date-arrow" aria-label={'Next ' + unit}
        disabled={key === (monthly ? '9999-12' : '9999-12-31')} onClick={() => onChange(move(day, 1))}>
        <Icon name="right" size={26}/>
      </button>
    </div>
  )
}

export function MonthGrid({ day, selected, today, onSelect, onBrowse, events, planDays }) {
  const month = day.slice(0, 7)
  const first = new Date(month + '-01T12:00')
  const last = new Date(first)
  last.setMonth(last.getMonth() + 1, 0)
  const grid = useRef(null)
  const pendingFocus = useRef(null)

  useLayoutEffect(() => {
    if (pendingFocus.current) {
      grid.current.querySelector('[data-day="' + pendingFocus.current + '"]')?.focus()
      pendingFocus.current = null
    }
  }, [month])

  function navigate(event) {
    const step = daySteps[event.key]
    if (!step) return
    event.preventDefault()
    const next = changeDay(event.target.dataset.day, step)
    if (next < '0001-01-01' || next.length !== 10) return
    if (next.startsWith(month)) grid.current.querySelector('[data-day="' + next + '"]').focus()
    else {
      pendingFocus.current = next
      onBrowse(next)
    }
  }

  return (
    <div className="month-grid" ref={grid} onKeyDown={navigate}>
      {dayNames.map(name => <small key={name}>{name}</small>)}
      {Array.from({ length: last.getDate() }, (_, offset) => {
        const key = month + '-' + String(offset + 1).padStart(2, '0')
        const items = events?.get(key) ?? []
        const special = items.some(item => item.kind !== 'event')
        const planned = planDays?.has(key)
        const label = [dateLabel(key), ...items.map(item => item.name)]
        if (planned) label.push('Open in planner')
        return (
          <button type="button" key={key} data-day={key} tabIndex={key === day ? 0 : -1}
            style={offset === 0 ? { gridColumnStart: first.getDay() + 1 } : undefined}
            aria-label={label.join(', ')} aria-pressed={selected === key} aria-current={key === today ? 'date' : undefined}
            className={planned ? 'planned' : special ? 'marked' : ''} onClick={() => onSelect(key)}>
            {offset + 1}
            <span className="day-marks">
              {planned && <span className="plan-dot"/>}
              {items.some(item => item.kind === 'event') && <span className="event-dot"/>}
              {special && <Icon name="heart" size={13} fill="var(--pink)"/>}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function DateDialog({ value, clearable, choose, close }) {
  const today = dateKey(new Date())
  const [day, setDay] = useState(value || today)
  const [year, setYear] = useState(day.slice(0, 4))
  function browse(next) {
    setDay(next)
    setYear(next.slice(0, 4))
  }

  return (
    <Dialog title="Choose date" className="date-picker" onClose={close}>
      <DateNavigation day={day} unit="month" onChange={browse}>
        <div className="month-fields">
          <select aria-label="Month" value={day.slice(5, 7)}
            onChange={event => browse(day.slice(0, 5) + event.target.value + '-01')}>
            {monthNames.map((name, index) => <option key={name} value={String(index + 1).padStart(2, '0')}>{name}</option>)}
          </select>
          <input aria-label="Year" inputMode="numeric" maxLength={4} value={year}
            onFocus={event => event.target.select()} onBlur={() => setYear(day.slice(0, 4))}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault()
                event.currentTarget.blur()
              }
            }}
            onChange={event => {
              const next = event.target.value
              if (!/^\d{0,4}$/.test(next)) return
              setYear(next)
              if (Number(next)) setDay(next.padStart(4, '0') + day.slice(4, 7) + '-01')
            }}/>
        </div>
      </DateNavigation>
      <MonthGrid day={day} selected={value} today={today} onBrowse={browse} onSelect={choose}/>
      <div className="actions">
        {clearable && value && <button type="button" className="text-link" onClick={() => choose('')}>Clear date</button>}
        <button type="button" className="btn" onClick={() => choose(today)}>Today</button>
      </div>
    </Dialog>
  )
}

export function DateButton({ label, value, onChange, clearable, className = 'day-label', children }) {
  const [open, setOpen] = useState(false)
  function choose(day) {
    onChange(day)
    setOpen(false)
  }
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" aria-label={label}
        aria-description={value ? dateLabel(value) : 'No date selected'} onClick={() => setOpen(true)}>
        {children}<Icon name="down" size={18}/>
      </button>
      {open && <DateDialog {...{ value, clearable, choose }} close={() => setOpen(false)}/>}
    </>
  )
}

export function DateField({ label, name, defaultValue = '', clearable }) {
  const [value, setValue] = useState(defaultValue)
  return (
    <div className="date-field">
      {label}
      <input type="hidden" name={name} value={value}/>
      <DateButton className="date-trigger" label={label} value={value} onChange={setValue} clearable={clearable}>
        <Icon name="month"/>{value ? dateLabel(value) : 'Choose date'}
      </DateButton>
    </div>
  )
}
