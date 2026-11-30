import { describe, it, expect } from 'vitest'
import {
  kindOf, suggestedKind, suggestedRoutineKind, kindReview, kindsOn, workoutsOfKind, kindView, currentKind, currentKindView,
  startKind, cleanKind, nameSaysHome, kindsByDay, kindColor, kindIcon, workoutReps, repsSince, bestRepSets, dayStreak, restVsPlan,
  placeOfKind, withKind, kindsIn, SCOPE_ALL,
} from './workout-kind.js'
import { lastEntryFor } from './history.js'

const set = (r, w = 0, extra = {}) => ({ r, w, done: true, ...extra })
const wk = (id, d, name, extra = {}) => ({ id, d, start: Date.parse(d + 'T10:00:00Z'), end: Date.parse(d + 'T10:30:00Z'), name, entries: [{ id: 'pushup', sets: [set(20), set(20)], target: { sets: 2, reps: 20 } }], ...extra })
const base = (over = {}) => ({ unit: 'kg', workouts: [], routines: [], equipProfiles: [], bodyweight: [], ...over })

describe('kindOf', () => {
  const S = base({ equipProfiles: [{ id: 'g1', name: 'Big gym' }, { id: 'h1', name: 'Flat', kind: 'home' }] })
  it('reads the snapshot first', () => {
    expect(kindOf({ kind: 'home', gym: { id: 'g1' } }, S)).toBe('home')
    expect(kindOf({ kind: 'gym', gym: { id: 'h1' } }, S)).toBe('gym')
  })
  it('then the place it was done at', () => {
    expect(kindOf({ gym: { id: 'h1', name: 'Flat' } }, S)).toBe('home')
    expect(kindOf({ gym: { id: 'g1', name: 'Big gym' } }, S)).toBe('gym')
  })
  it('is gym for everything else: no place, a place that is gone, a bad value', () => {
    expect(kindOf({}, S)).toBe('gym')
    expect(kindOf({ gym: { id: 'gone' } }, S)).toBe('gym')
    expect(kindOf({ kind: 'ALL of it' }, S)).toBe('gym')
    expect(kindOf(null, null)).toBe('gym')
  })
  it('never takes a name for it: the history does not change kind before it was confirmed', () => {
    expect(kindOf({ name: 'Дом · Отжимания на барах' }, S)).toBe('gym')
    expect(suggestedKind({ name: 'Дом · Отжимания на барах' }, S)).toBe('home')
  })
  it('keeps a third kind as it is', () => {
    expect(cleanKind('outdoor')).toBe('outdoor')
    expect(kindOf({ kind: 'outdoor' }, S)).toBe('outdoor')
    expect(cleanKind('all')).toBe('')
  })
})

describe('the name that says home', () => {
  it('matches дом, дома, домашние and home as words', () => {
    for (const n of ['Дом · Лёгкие гантели (бицепс, махи)', 'Отжимания дома light', 'Домашние отжимания', 'дом', 'Home workout', 'At home']) expect(nameSaysHome(n), n).toBe(true)
  })
  it('does not match words that only contain it', () => {
    for (const n of ['Домкрат', 'Подъём', 'Homer', 'Upper A', '', null]) expect(nameSaysHome(n), String(n)).toBe(false)
  })
})

describe('the review of an old history', () => {
  // The owner's data: 51 workouts, no places, three of them at home by name.
  const names = ['Дом · Отжимания на барах', 'Дом · Лёгкие гантели (бицепс, махи)', 'Дом · Бицепс тяж и ролик пресс']
  const workouts = Array.from({ length: 48 }, (_, i) => wk('g' + i, '2026-0' + (3 + (i % 6)) + '-1' + (i % 9), 'Upper ' + i))
    .concat(names.map((n, i) => wk('h' + i, '2026-11-0' + (6 + i), n)))
  const S = base({ workouts, routines: [{ id: 'mrmx2dsqcky0z8', name: 'Отжимания дома light', emoji: 'house', ex: [] }, { id: 'r2', name: 'Push', emoji: 'dumbbell', ex: [] }] })
  it('offers exactly the three home workouts and the home routine', () => {
    const r = kindReview(S)
    expect(r.workouts.map(w => w.name)).toEqual(names)
    expect(r.routines.map(x => x.id)).toEqual(['mrmx2dsqcky0z8'])
    expect(suggestedRoutineKind(S.routines[1])).toBe('gym')
  })
  it('changes nothing until it is confirmed', () => {
    expect(kindsOn(S)).toBe(false)
    expect(workoutsOfKind(S, 'gym')).toBe(S.workouts)
    expect(kindView(S, 'gym')).toBe(S)
  })
  it('after it, gym is the history without those three and home is exactly them', () => {
    const done = { ...S, workouts: S.workouts.map(w => withKind(w, suggestedKind(w, S))) }
    expect(kindsOn(done)).toBe(true)
    expect(workoutsOfKind(done, 'home').map(w => w.name)).toEqual(names)
    expect(workoutsOfKind(done, 'gym')).toHaveLength(48)
    expect(workoutsOfKind(done, 'gym').some(w => names.includes(w.name))).toBe(false)
    expect(workoutsOfKind(done, SCOPE_ALL)).toBe(done.workouts)
    expect(kindReview(done).workouts).toEqual([])
    expect(kindsIn(done)).toEqual(['gym', 'home'])
  })
})

describe('kindView and the kind in force', () => {
  const S = base({
    equipProfiles: [{ id: 'g1', name: 'Gym' }, { id: 'h1', name: 'Home', kind: 'home', tint: 'purple' }], activeEquipId: 'g1',
    routines: [{ id: 'rh', name: 'Push-ups', kind: 'home' }, { id: 'rg', name: 'Push' }],
    workouts: [
      wk('a', '2026-11-01', 'Gym push', { entries: [{ id: 'pushup', sets: [set(8, 20)], target: {} }] }),
      wk('b', '2026-11-02', 'Home push', { kind: 'home', entries: [{ id: 'pushup', sets: [set(20)], target: {} }] }),
      wk('c', '2026-11-03', 'Gym push', { gym: { id: 'g1', name: 'Gym' }, entries: [{ id: 'pushup', sets: [set(9, 20)], target: {} }] }),
    ],
  })
  it('follows the active place, then the running session', () => {
    expect(currentKind(S)).toBe('gym')
    expect(currentKind({ ...S, activeEquipId: 'h1' })).toBe('home')
    expect(currentKind({ ...S, active: { gym: { id: 'h1' } } })).toBe('home')
    expect(currentKind({ ...S, activeEquipId: 'h1', active: { kind: 'gym', gym: { id: 'h1' } } })).toBe('gym')
  })
  it('a routine that says its kind starts as that, any other as the place', () => {
    expect(startKind(S, ['rh'])).toBe('home')
    expect(startKind(S, ['rg'])).toBe('gym')
    expect(startKind({ ...S, activeEquipId: 'h1' }, ['rg'])).toBe('home')
    expect(startKind(S, [])).toBe('gym')
  })
  it('a view holds only its kind and stays in it', () => {
    const h = kindView(S, 'home')
    expect(h.workouts.map(w => w.id)).toEqual(['b'])
    expect(currentKind(h)).toBe('home')
    expect(kindView(h, 'home')).toBe(h)
    expect(kindView(S, 'home').workouts).toBe(h.workouts)
    expect(kindView(S, SCOPE_ALL)).toBe(S)
    expect(currentKindView(S).workouts.map(w => w.id)).toEqual(['a', 'c'])
  })
  it('"last time" of the same exercise is two histories', () => {
    expect(lastEntryFor(S, 'pushup').sets[0]).toMatchObject({ r: 9, w: 20 })
    expect(lastEntryFor({ ...S, activeEquipId: 'h1' }, 'pushup').sets[0]).toMatchObject({ r: 20, w: 0 })
    expect(lastEntryFor(kindView(S, 'home'), 'pushup').d).toBe('2026-11-02')
  })
  it('a kind with no session of the exercise starts from nothing, not from the other kind', () => {
    const onlyGym = { ...S, workouts: S.workouts.filter(w => w.id !== 'b') }
    expect(lastEntryFor(kindView(onlyGym, 'home'), 'pushup')).toBe(null)
  })
  it('finds a place of a kind, the active one first', () => {
    expect(placeOfKind(S, 'home').id).toBe('h1')
    expect(placeOfKind(S, 'outdoor')).toBe(null)
  })
  it('colours a kind by its place, else by the theme, and always names an icon', () => {
    expect(kindColor(S, 'home')).toBe('var(--purple)')
    expect(kindColor(S, 'gym')).toBe('var(--kind-gym)')
    expect(kindColor(base(), 'home')).toBe('var(--kind-home)')
    expect(kindIcon('home')).toBe('house')
    expect(kindIcon('gym')).toBe('dumbbell')
  })
  it('a day with both kinds shows both, gym first', () => {
    const two = { ...S, workouts: [...S.workouts, wk('d', '2026-11-02', 'Gym legs')] }
    expect(kindsByDay(two)['2026-11-02']).toEqual(['gym', 'home'])
    expect(kindsByDay(two)['2026-11-01']).toEqual(['gym'])
  })
})

describe('the home overview counts reps', () => {
  const S = base({ workouts: [
    wk('a', '2026-11-06', 'Home', { kind: 'home', entries: [{ id: 'pushup', target: { restSec: 150 }, sets: [set(5, 0, { warmup: true }), set(20, 0, { at: 0 }), set(20, 0, { at: 160000 }), set(18, 0, { at: 300000 })] }] }),
    wk('b', '2026-11-07', 'Home', { kind: 'home', entries: [{ id: 'pushup', sets: [set(22)] }, { id: 'curl', sets: [set(12, 16), set(12, 14), { r: 10, w: 16, done: false }] }] }),
    wk('c', '2026-11-09', 'Home', { kind: 'home', entries: [{ id: 'curl', sets: [{ sides: { L: { r: 8, w: 16, done: true }, R: { r: 7, w: 16, done: true } }, w: 16 }] }] }),
    wk('g', '2026-11-08', 'Gym', { entries: [{ id: 'pushup', sets: [set(50, 40)] }] }),
  ] })
  it('reps of a workout leave warm-ups and open rows out', () => {
    expect(workoutReps(S.workouts[0])).toBe(58)
    expect(workoutReps(S.workouts[1])).toBe(46)
    expect(workoutReps(S.workouts[2])).toBe(15)
  })
  it('sums one kind only', () => {
    expect(repsSince(S, 'home', '2026-11-07')).toEqual({ reps: 61, workouts: 2 })
    expect(repsSince(S, 'home')).toEqual({ reps: 119, workouts: 3 })
    expect(repsSince(S, 'gym')).toEqual({ reps: 50, workouts: 1 })
  })
  it('best set per exercise is the most reps, with the load only when there is one', () => {
    const best = bestRepSets(S, 'home')
    expect(best.find(x => x.id === 'pushup')).toMatchObject({ reps: 22, w: 0, d: '2026-11-07', n: 2 })
    expect(best.find(x => x.id === 'curl')).toMatchObject({ reps: 15, w: 16, n: 2 })
    expect(bestRepSets(S, 'gym')).toEqual([{ id: 'pushup', reps: 50, w: 40, d: '2026-11-08', n: 1 }])
  })
  it('days in a row, for one kind', () => {
    expect(dayStreak(S, 'home', '2026-11-09')).toEqual({ current: 1, best: 2 })
    expect(dayStreak(S, 'home', '2026-11-12')).toEqual({ current: 0, best: 2 })
    expect(dayStreak(S, 'gym', '2026-11-09')).toEqual({ current: 1, best: 1 })
    expect(dayStreak(base(), 'home', '2026-11-09')).toEqual({ current: 0, best: 0 })
  })
  it('rest against the plan, where the sets were timed', () => {
    expect(restVsPlan(S, 'home')).toEqual({ avg: 150, plan: 150, n: 2 })
    expect(restVsPlan(S, 'gym')).toBe(null)
  })
})
