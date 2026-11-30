import { describe, it, expect, beforeEach } from 'vitest'
import { statsScope, scopedStats, scopedLifts, scopeCounters, pickStatsScope } from './stats-scope.js'
import { kindOf, SCOPE_ALL } from './workout-kind.js'
import { lifetimeVolume } from './history.js'
import { best1RM } from './onerm.js'

const NOW = Date.parse('2026-11-29T18:00:00Z')
const set = (r, w = 0) => ({ r, w, done: true })
const wk = (id, d, entries, extra = {}) => ({ id, d, start: Date.parse(d + 'T10:00:00Z'), end: Date.parse(d + 'T10:40:00Z'), name: id, entries, ...extra })
const gym = (id, d) => wk(id, d, [{ id: 'bench', sets: [set(5, 100), set(5, 100)], target: {} }])
const home = (id, d) => wk(id, d, [{ id: 'bench', sets: [set(20, 10), set(20, 10), { r: 5, w: 5, done: true, warmup: true }], target: {} }], { kind: 'home' })
const state = () => ({ unit: 'kg', bodyweight: [], routines: [], equipProfiles: [], workouts: [gym('g1', '2026-11-03'), home('h1', '2026-11-06'), home('h2', '2026-11-07'), gym('g2', '2026-11-10'), home('h3', '2026-11-09')] })

beforeEach(() => pickStatsScope(null))

describe('the scope of the statistics', () => {
  it('is nothing at all while one kind is in use: the statistics are as they were', () => {
    const S = { ...state(), workouts: [gym('g1', '2026-11-03')] }
    expect(statsScope(S)).toBe(null)
    expect(scopedStats(S)).toBe(S)
    expect(scopedLifts(S)).toBe(S)
  })
  it('starts on the kind you train as, and keeps the one picked', () => {
    const S = state()
    expect(statsScope(S)).toBe('gym')
    pickStatsScope('home')
    expect(statsScope(S)).toBe('home')
    pickStatsScope(SCOPE_ALL)
    expect(statsScope(S)).toBe(SCOPE_ALL)
    expect(scopedStats(S)).toBe(S)
  })
  it('Gym holds not one home workout, and Home not one gym workout', () => {
    const S = state()
    expect(scopedStats(S, 'gym').workouts.map(w => w.id)).toEqual(['g1', 'g2'])
    expect(scopedStats(S, 'gym').workouts.some(w => kindOf(w, S) === 'home')).toBe(false)
    expect(scopedStats(S, 'home').workouts.every(w => kindOf(w, S) === 'home')).toBe(true)
  })
  it('Gym is the old statistics minus the home workouts', () => {
    const S = state()
    const before = { ...S, workouts: S.workouts.filter(w => w.kind !== 'home') }
    expect(lifetimeVolume(scopedStats(S, 'gym'))).toBe(lifetimeVolume(before))
    expect(best1RM(scopedStats(S, 'gym'), 'bench')?.est).toBe(best1RM(before, 'bench')?.est)
    // The light home sets no longer bend the gym's total.
    expect(lifetimeVolume(scopedStats(S, 'gym'))).toBeLessThan(lifetimeVolume(S))
  })
  it('the pages behind Stats never read All', () => {
    const S = state()
    pickStatsScope(SCOPE_ALL)
    expect(scopedLifts(S).workouts.map(w => w.id)).toEqual(['g1', 'g2'])
    pickStatsScope('home')
    expect(scopedLifts(S).workouts).toHaveLength(3)
  })
})

describe('the counters of All', () => {
  it('count workouts, sets, minutes and days a week, and nothing about load', () => {
    const c = scopeCounters(state(), SCOPE_ALL, NOW)
    expect(c).toEqual({ workouts: 5, sets: 10, minutes: 200, daysPerWeek: 1.3 })
    // R7: no volume, record, 1RM or progress in what All is given to show.
    expect(Object.keys(c).sort()).toEqual(['daysPerWeek', 'minutes', 'sets', 'workouts'])
  })
  it('count one kind when asked', () => {
    expect(scopeCounters(state(), 'home', NOW)).toEqual({ workouts: 3, sets: 6, minutes: 120, daysPerWeek: 0.8 })
    expect(scopeCounters(state(), 'gym', NOW).workouts).toBe(2)
  })
  it('leave a clock left running out of the minutes', () => {
    const S = { ...state(), workouts: [{ ...gym('g1', '2026-11-03'), end: Date.parse('2026-11-04T10:00:00Z') }] }
    expect(scopeCounters(S, SCOPE_ALL, NOW).minutes).toBe(0)
  })
})
