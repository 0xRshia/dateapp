import { useEffect, useEffectEvent, useState } from 'react'
import { eligibleIdeas, illustrationFor, pick, searchable } from './ideas'
import { newId } from './store'
import Icon from './Icon'
import IdeaCheckbox from './IdeaCheckbox'
import Dialog, { SubmitRow } from './Dialog'
import Wheel from './Wheel'
import { Sticker, themes } from './Stickers'

function AddIdea({ categories, category, onAdd, close }) {
  const [custom, setCustom] = useState(!categories.length)
  const [name, setName] = useState('')
  const [group, setGroup] = useState(category)
  const [newCategory, setNewCategory] = useState('')

  function submit(event) {
    event.preventDefault()
    const input = custom ? newCategory.trim() : group
    const existing = categories.find(item => item.toLowerCase() === input.toLowerCase())
    if (name.trim() && input) {
      onAdd({ id: newId(), name: name.trim(), category: existing ?? input, tags: [], description: '' })
    }
  }

  return (
    <Dialog title="Add a date idea" onClose={close}>
      <form onSubmit={submit}>
        <label>Name
          <input required value={name} onChange={event => setName(event.target.value)} maxLength={150} pattern=".*\S.*"/>
        </label>
        <label>Category
          <select required value={custom ? 'new' : group ? categories.indexOf(group) : ''} onChange={event => {
            const value = event.target.value
            setCustom(value === 'new')
            if (value !== 'new') setGroup(categories[value])
          }}>
            <option value="" disabled>Choose a category</option>
            {categories.map((item, index) => <option key={item} value={index}>{item}</option>)}
            <option value="new">+ New category</option>
          </select>
        </label>
        {custom && <label>New category
          <input required value={newCategory} onChange={event => setNewCategory(event.target.value)} maxLength={48} pattern=".*\S.*"/>
        </label>}
        <SubmitRow submit="Add idea" onClose={close}/>
      </form>
    </Dialog>
  )
}

function Library({ savedList, items, close, decide, save, planIdea }) {
  const [query, setQuery] = useState('')
  const [removed, setRemoved] = useState(null)
  const search = searchable(query.trim())
  const results = items.filter(idea => searchable([idea.name, idea.category, idea.description, ...idea.tags].join(' ')).includes(search))
  return (
    <Dialog title={savedList ? 'Will do' : 'Idea pool'} onClose={close} className="library">
      {savedList && !!items.length && <p>Plan a date or check off ideas you’ve tried.</p>}
      {items.length > 0 && <div className="search-field">
        <Icon name="search"/>
        <input type="search" aria-label="Search ideas" placeholder="Search ideas, categories or tags"
          value={query} onChange={event => setQuery(event.target.value)}/>
      </div>}
      {removed && <div className="pool-undo" role="status">
        <span>Removed <strong>{removed.name}</strong></span>
        <button onClick={() => { if (decide(removed, null)) setRemoved(null) }}>Undo</button>
      </div>}
      <ul className="idea-list">
        {results.map(idea => (
          <li key={idea.id}>
            {savedList && <IdeaCheckbox idea={idea} save={save}/>}
            <div className="idea-info">
              <strong className={idea.done ? 'done' : ''}>{idea.name}</strong>
              <small>{idea.category}</small>
              {idea.description && <p>{idea.description}</p>}
              {savedList && <button className="plan-idea" aria-label={'Plan — ' + idea.name}
                onClick={() => planIdea(idea)}><Icon name="calendar" size={17}/>Plan</button>}
            </div>
            {savedList
              ? <button className="icon-btn" title="Return to pool" aria-label={'Return to pool — ' + idea.name}
                  onClick={() => decide(idea, null)}><Icon name="restore"/></button>
              : <div className="idea-actions">
                  <button className="icon-btn" title="Will do" aria-label={'Will do — ' + idea.name}
                    onClick={() => decide(idea, 'saved')}><Icon name="heart"/></button>
                  <button className="icon-btn danger" title="Delete idea" aria-label={'Delete idea — ' + idea.name}
                    onClick={() => { if (decide(idea, 'deleted')) setRemoved(idea) }}><Icon name="delete"/></button>
                </div>}
          </li>
        ))}
      </ul>
      {!results.length && <p className="no-results">
        {items.length ? 'No matching ideas.' : savedList ? 'Choose “Will do” after a spin to save an idea here.' : 'Add an idea to refill your pool.'}
      </p>}
    </Dialog>
  )
}

const outcomes = { picked: 'Picked', skipped: 'Skipped', saved: 'Will do', deleted: 'Deleted', returned: 'Returned to pool' }
const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function History({ history, ideas, close }) {
  const names = new Map(ideas.map(idea => [idea.id, idea.name]))
  const [limit, setLimit] = useState(50)
  return (
    <Dialog title="Picker history" onClose={close} className="library">
      {!history.length && <p className="no-results">Your spins and choices will appear here.</p>}
      <ul className="idea-list">
        {history.slice(0, limit).map(entry => (
          <li key={entry.id}>
            <div>
              <strong>{names.get(entry.ideaId)}</strong>
              <small><bdi>{entry.by}</bdi> · {entry.at ? timestamp.format(entry.at) : 'Earlier choice'}</small>
            </div>
            <span className="pick-outcome" data-result={entry.result}>{outcomes[entry.result]}</span>
          </li>
        ))}
      </ul>
      {history.length > limit && <button className="text-link" onClick={() => setLimit(limit + 50)}>Show older picks</button>}
    </Dialog>
  )
}

function Result({ idea, sticker, decide }) {
  function skip() {
    decide(idea, 'skipped')
  }
  return (
    <Dialog title="Your date idea" className="result" onClose={skip}>
      <Sticker name={sticker} width={78} height={78}/>
      <small>{idea.category}</small>
      <h3>{idea.name}</h3>
      {idea.description && <p>{idea.description}</p>}
      {!!idea.tags.length && <div className="tags">{idea.tags.map(tag => <span key={tag}>{tag}</span>)}</div>}
      <div className="actions">
        <button className="btn" onClick={skip}><Icon name="skip"/>Skip</button>
        <button className="btn primary" onClick={() => decide(idea, 'saved')}><Icon name="heart"/>Will do</button>
        <button className="btn" onClick={() => decide(idea, 'deleted')}><Icon name="delete"/>Delete</button>
      </div>
    </Dialog>
  )
}

export default function Picker({ ideas, pool, saved, history, modal, show, close, save, notify, planIdea }) {
  const [category, setCategory] = useState('')
  const [angle, setAngle] = useState(0)
  const categories = [...new Set(ideas.map(idea => idea.category))].sort()
  const available = eligibleIdeas(pool, category)
  const spinning = modal?.type === 'spinning'
  const disabled = !available.length || spinning

  function spin() {
    if (disabled) return
    const idea = pick(available)
    const spinId = newId()
    if (!save({ type: 'spin', id: idea.id, changeId: spinId })) return
    const sticker = illustrationFor(idea) ?? pick(themes)
    const slice = themes.indexOf(sticker)
    const turn = 360 / themes.length
    setAngle(angle - (angle % 360) + 360 * 5 - slice * turn)
    show({ type: 'spinning', idea, sticker, spinId })
  }

  function stop() {
    if (!spinning) return
    if (pool.some(item => item.id === modal.idea.id)) show({ ...modal, type: 'result' })
    else {
      close()
      notify('This idea has already left the pool.')
    }
  }

  // Browsers can drop transitionend if motion is disabled or interrupted.
  const finishSpin = useEffectEvent(stop)
  useEffect(() => {
    if (!spinning) return
    const timer = setTimeout(finishSpin, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 2400)
    return () => clearTimeout(timer)
  }, [spinning])

  function addIdea(idea) {
    if (save({ type: 'idea', item: idea })) {
      if (category) setCategory(idea.category)
      close()
      notify('Added to your idea pool')
    }
  }

  function decide(idea, decision) {
    function record(value, spinId) {
      return save({ type: 'decision', id: idea.id, value, spinId })
    }
    const recorded = record(decision, modal.spinId)
    if (!recorded || modal.type !== 'result') return recorded
    close()
    if (decision === 'skipped') return
    notify(decision === 'saved' ? 'Saved to Will do' : 'Removed from the pool', () => record(null))
  }

  return (
    <main id="content" tabIndex={-1} className="picker">
      <div className="wheel-space">
        <Wheel angle={angle} spinning={spinning} onSpin={spin} onStop={stop} disabled={disabled}/>
      </div>
      <div className="intro">
        <h1>Date roulette<svg viewBox="0 0 46 48" aria-hidden="true">
          <path d="M5 22 10 5m7 23L32 10M23 39l19-5" stroke="currentColor" fill="none" strokeLinecap="round" strokeWidth="5.5"/>
        </svg></h1>
        <p>What should we do together?</p>
      </div>
      <div className="controls">
        <div className="field-label">
          <div>
            <label htmlFor="category">Category</label>
            <small> · {available.length} {available.length === 1 ? 'idea' : 'ideas'}</small>
          </div>
          <button className="history-link" onClick={() => show({ type: 'history' })} disabled={spinning}>
            <Icon name="history" size={17}/>History
          </button>
        </div>
        <div className="category-select">
          <Icon name="category" size={23}/>
          <select id="category" value={category} disabled={spinning} onChange={event => setCategory(event.target.value)}>
            <option value="">All categories</option>
            {categories.map(name => <option key={name}>{name}</option>)}
          </select>
          <Icon name="down" size={23}/>
        </div>
        {!available.length && <div className="pool-empty">
          <p>{pool.length ? 'No ideas left in this category.' : 'Your idea pool is empty.'}</p>
          {pool.length ? <button className="text-link" onClick={() => setCategory('')}>Show all categories</button>
            : <button className="text-link" onClick={() => show({ type: 'add' })}>Add a date idea</button>}
        </div>}
        <button className="btn spin" disabled={disabled} onClick={spin}>
          <Icon name="sparkle" size={27}/>{spinning ? 'Spinning…' : 'Spin the wheel'}
        </button>
        <div className="library-links">
          <button onClick={() => show({ type: 'pool' })} disabled={spinning}>
            <Icon name="stack" size={21}/>Idea pool <span>{pool.length}</span>
          </button>
          <button onClick={() => show({ type: 'saved' })} disabled={spinning}>
            <Icon name="heart" size={21} fill="var(--pink)"/>Will do <span>{saved.length}</span>
          </button>
        </div>
      </div>

      {modal?.type === 'add' && <AddIdea {...{ categories, category, close }} onAdd={addIdea}/>}
      {modal?.type === 'result' && <Result {...modal} decide={decide}/>}
      {modal?.type === 'history' && <History {...{ history, ideas, close }}/>}
      {['pool', 'saved'].includes(modal?.type) && <Library items={modal.type === 'pool' ? pool : saved}
        savedList={modal.type === 'saved'} close={close} decide={decide} save={save} planIdea={planIdea}/>}
    </main>
  )
}
