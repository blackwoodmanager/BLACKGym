import { describe, it, expect } from 'vitest'
import { workoutsCSV, WORKOUT_COLUMNS } from './export-csv.js'
import { parseWorkoutCSV, parseCSV } from './import-csv.js'
import { kindOf } from './workout-kind.js'
import { EXDB } from './exercises-data.js'

const ID = EXDB.find(e => e.eq === 'body weight').id
const set = (r, w = 0) => ({ r, w, done: true })
const wk = (id, d, name, extra = {}) => ({ id, d, start: Date.parse(d + 'T10:00:00'), end: Date.parse(d + 'T10:30:00'), name, entries: [{ id: ID, sets: [set(20), set(18)], target: {} }], ...extra })
const PLACES = [{ id: 'g1', name: 'Big gym' }, { id: 'h1', name: 'Flat', kind: 'home' }]
const S = { unit: 'kg', customEx: [], equipProfiles: PLACES, workouts: [
  wk('a', '2026-11-05', 'Gym push', { gym: { id: 'g1', name: 'Big gym' } }),
  wk('b', '2026-11-06', 'Дом · Отжимания на барах', { kind: 'home' }),
  wk('c', '2026-11-07', 'Home by place', { gym: { id: 'h1', name: 'Flat' } }),
  wk('d', '2026-11-08', 'No kind at all'),
] }

describe('home and gym in the workout CSV', () => {
  it('writes kind and place as the last two columns', () => {
    expect(WORKOUT_COLUMNS.slice(-2)).toEqual(['kind', 'place'])
    const rows = parseCSV(workoutsCSV(S).replace(/^﻿/, ''))
    const k = rows[0].indexOf('kind'), p = rows[0].indexOf('place')
    expect([k, p]).toEqual([WORKOUT_COLUMNS.length - 2, WORKOUT_COLUMNS.length - 1])
    const byName = Object.fromEntries(rows.slice(1).map(r => [r[rows[0].indexOf('workout')], [r[k], r[p]]]))
    expect(byName).toEqual({ 'Gym push': ['gym', 'Big gym'], 'Дом · Отжимания на барах': ['home', ''], 'Home by place': ['home', 'Flat'], 'No kind at all': ['gym', ''] })
  })

  it('comes back with every kind and place, the full round', () => {
    const back = parseWorkoutCSV(workoutsCSV(S), { unit: 'kg', places: PLACES })
    expect(back.error).toBeUndefined()
    const after = { ...S, workouts: back.workouts }
    expect(back.workouts.map(w => [w.name, kindOf(w, after), w.gym?.name || ''])).toEqual(S.workouts.map(w => [w.name, kindOf(w, S), w.gym?.name || '']))
    expect(back.workouts.map(w => w.kind)).toEqual(['gym', 'home', 'home', 'gym'])
    // A place the profile no longer has is not invented: the kind alone is kept.
    const noPlaces = parseWorkoutCSV(workoutsCSV(S), { unit: 'kg' })
    expect(noPlaces.workouts.map(w => [w.kind, w.gym])).toEqual([['gym', undefined], ['home', undefined], ['home', undefined], ['gym', undefined]])
  })

  it('reads a file from before the two columns exactly as before', () => {
    const rows = parseCSV(workoutsCSV(S).replace(/^﻿/, ''))
    const old = rows.map(r => r.slice(0, -2).map(c => (/[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c)).join(',')).join('\n')
    const back = parseWorkoutCSV(old, { unit: 'kg', places: PLACES })
    expect(back.workouts).toHaveLength(4)
    expect(back.workouts.every(w => !('kind' in w) && !('gym' in w))).toBe(true)
    expect(back.workouts.map(w => w.entries[0].sets.map(s => s.r))).toEqual([[20, 18], [20, 18], [20, 18], [20, 18]])
  })
})
