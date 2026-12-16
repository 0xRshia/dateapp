import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseIdeas, eligibleIdeas, instagramUrl } from '../src/ideas.js'
import { changeDay, changeMonth, layoutPlans, selection, slot, time, toMinutes } from '../src/schedule.js'

const ideas = parseIdeas(readFileSync(new URL('../date.txt', import.meta.url), 'utf8'))

test('source numbering, categories, notes and tags are preserved', () => {
  assert.equal(ideas.length, 300)
  assert.equal(new Set(ideas.map(item => item.id)).size, 300)
  assert.equal(new Set(ideas.map(item => item.category)).size, 17)
  assert.equal(ideas[23].name, 'Photography challenge')
  assert.equal(ideas[23].description, 'Explore the city, photograph each other, and create a small album.')
  assert.deepEqual(ideas[23].tags, ['Weather', 'Daylight'])
  assert.equal(ideas[299].name, 'Build a Rube Goldberg machine')
  assert.equal(eligibleIdeas(ideas, 'New additions').length, 45)
  assert.equal(eligibleIdeas(ideas, '').length, 300)
  assert.equal(eligibleIdeas(ideas, 'Entertainment').length, 15)
})

test('links allow Instagram with or without a scheme and reject other origins', () => {
  assert.equal(instagramUrl('instagram.com/instagram/'), 'https://instagram.com/instagram/')
  assert.equal(instagramUrl('http://www.instagram.com/instagram/'), 'https://www.instagram.com/instagram/')
  assert.equal(instagramUrl(''), '')
  assert.equal(instagramUrl('https://instagram.com.example.org/user'), null)
  assert.equal(instagramUrl('javascript:alert(1)'), null)
  assert.equal(instagramUrl('https://instagram.com@other.example/profile'), null)
})

test('times cover the full local day and date navigation crosses month boundaries', () => {
  assert.equal(time(0), '00:00')
  assert.equal(time(1440), '24:00')
  assert.equal(toMinutes('16:47'), 1007)
  assert.equal(changeDay('2028-03-01', -1), '2028-02-29')
  assert.equal(changeDay('2026-12-31', 1), '2027-01-01')
  assert.equal(changeMonth('2028-01-31', 1), '2028-02-29')
  assert.equal(changeMonth('2027-03-31', -1), '2027-02-28')
  assert.equal(changeMonth('0099-12-15', 1), '0100-01-15')
  assert.equal(changeMonth('9999-11-30', 1), '9999-12-30')
  assert.equal(slot(-20), 0)
  assert.equal(slot(2000), 1440)
  assert.deepEqual(selection(1440, 1440), { start: 1425, end: 1440 })
  assert.deepEqual(selection(60, 15), { start: 15, end: 60 })
})

test('nested and chained overlaps get separate lanes, abutting events can reuse them', () => {
  const ranges = [[60, 90], [0, 60], [45, 80], [5, 50], [90, 100]]
  const blocks = layoutPlans(ranges.map(([start, end]) => ({ start, end })))
  assert.deepEqual(blocks.map(item => item.column), [0, 1, 2, 0, 0])
  assert.deepEqual(blocks.map(item => item.columns), [3, 3, 3, 3, 1])
})
