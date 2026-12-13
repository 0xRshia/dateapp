import { instagramUrl } from './ideas.js'

export class InvalidData extends Error {}

function requireValid(condition) {
  if (!condition) throw new InvalidData('Check the fields and try again.')
}

function text(value, limit, required = false) {
  requireValid(typeof value === 'string' && value.length <= limit && (!required || value.trim()))
  return value
}

function recordId(value) {
  requireValid(typeof value === 'string' && /^[a-f0-9]{32}$/.test(value))
  return value
}

function idea(item) {
  requireValid(item)
  return {
    id: recordId(item.id),
    name: text(item.name, 150, true),
    category: text(item.category, 48, true),
    description: '',
    tags: [],
  }
}

function plan(item) {
  requireValid(item)
  const { date, start, end, done } = item
  requireValid(typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= '0001-01-01')
  const day = new Date(date)
  requireValid(Number.isFinite(day.getTime()) && day.toISOString().startsWith(date))
  requireValid(Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end <= 1440 && start < end)
  requireValid(typeof done === 'boolean')
  return {
    id: recordId(item.id), name: text(item.name, 150, true),
    description: text(item.description, 2000), date, start, end, done,
  }
}

function place(item) {
  requireValid(item && ['Café', 'Restaurant'].includes(item.type))
  const instagram = instagramUrl(text(item.instagram, 2048))
  requireValid(instagram !== null)
  return {
    id: recordId(item.id), name: text(item.name, 120, true),
    description: text(item.description, 2000), type: item.type, instagram,
  }
}

function validateIdeaId(id, ideas, starter) {
  requireValid(typeof id === 'string')
  if (/^seed-([1-9]\d?|[12]\d{2}|300)$/.test(id)) return starter
  requireValid(ideas.some(item => item.id === id))
  return true
}

function validateList(items, validate) {
  requireValid(Array.isArray(items))
  const result = items.map(validate)
  requireValid(new Set(result.map(item => item.id)).size === result.length)
  return result
}

export function initialData(starter, legacy) {
  requireValid(typeof starter === 'boolean')
  if (!legacy) return { ideas: [], decisions: {}, plans: [], places: [] }
  const ideas = validateList(legacy.ideas, idea)
  const plans = validateList(legacy.plans, plan)
  const places = validateList(legacy.places, place)
  requireValid(legacy.decisions && typeof legacy.decisions === 'object' && !Array.isArray(legacy.decisions))
  const decisions = {}
  for (const [id, decision] of Object.entries(legacy.decisions)) {
    requireValid(['saved', 'deleted'].includes(decision))
    if (validateIdeaId(id, ideas, starter)) decisions[id] = decision
  }
  return { ideas, plans, places, decisions }
}

function put(items, item) {
  return [item, ...items.filter(entry => entry.id !== item.id)]
}

// Earlier versions only kept each idea's final decision, without a date.
export function withHistory(data, username) {
  if (!data || data.history) return data
  const history = Object.entries(data.decisions).map(([ideaId, result]) => ({
    id: 'legacy-' + username + '-' + ideaId, ideaId, result, by: username, at: null,
  }))
  return { ...data, history }
}

function recordPick(data, change, username, result) {
  const history = data.history ?? []
  const { id: ideaId, spinId, changeId } = change
  if (spinId) {
    const pick = history.find(entry => entry.id === spinId)
    if (pick?.decisionId === changeId) return history
    requireValid(pick && pick.by === username && pick.ideaId === ideaId && pick.result === 'picked')
    return history.map(entry => entry.id === spinId ? { ...entry, result, decisionId: changeId } : entry)
  }
  if (history.some(entry => entry.id === changeId)) return history
  const at = change.at ?? Date.now()
  requireValid(Number.isSafeInteger(at) && at > 0 && at <= 8640000000000000)
  return [{ id: changeId, by: username, ideaId, result, at }, ...history]
}

// Apply the same record-level edit to a cached copy and to the latest SQLite data.
export function applyChange(data, change, starter, username) {
  requireValid(change && typeof change === 'object')
  switch (change.type) {
    case 'idea':
      return { ...data, ideas: put(data.ideas, idea(change.item)) }
    case 'spin':
      requireValid(!change.spinId && validateIdeaId(change.id, data.ideas, starter))
      return { ...data, history: recordPick(data, change, username, 'picked') }
    case 'decision': {
      const { id, value } = change
      requireValid(validateIdeaId(id, data.ideas, starter))
      requireValid(['deleted', 'saved', 'skipped', null].includes(value))
      const history = recordPick(data, change, username, value ?? 'returned')
      if (value === 'skipped') return { ...data, history }
      const decisions = { ...data.decisions }
      if (value) decisions[id] = value
      else delete decisions[id]
      return { ...data, decisions, history }
    }
    case 'plan':
      return { ...data, plans: put(data.plans, plan(change.item)) }
    case 'place':
      return { ...data, places: put(data.places, place(change.item)) }
    case 'complete': {
      const id = recordId(change.id)
      requireValid(typeof change.done === 'boolean')
      const plans = data.plans.map(item => item.id === id ? { ...item, done: change.done } : item)
      return { ...data, plans }
    }
    case 'deletePlan':
    case 'deletePlace': {
      const id = recordId(change.id)
      const list = change.type === 'deletePlan' ? 'plans' : 'places'
      return { ...data, [list]: data[list].filter(item => item.id !== id) }
    }
    default:
      throw new InvalidData('Unrecognized edit. Reload the app and try again.')
  }
}
