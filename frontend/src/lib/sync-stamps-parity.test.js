/* api/sync-stamps.js is a hand copy of the stamping rules here (sync-merge.js), for the server's
   PUT /api/data. The two must agree; and what the server stamps for a writer that does not stamp
   its own changes (an older app, an API planner) must hold in this side's merge. */
import { describe, expect, it } from 'vitest'
import * as S from '../../../api/sync-stamps.js'
import { highestStamp, mergeDeletions, mergeEdits, mergeStates, stampChange, stampEntry, stampEdits, stampRestore, stampWorkout } from './sync-merge.js'

const clone = v => JSON.parse(JSON.stringify(v))
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 } }

describe('api/sync-stamps.js matches sync-merge.js', () => {
  it('on random records and entries', () => {
    for (let seed = 1; seed < 300; seed++) {
      const R = rng(seed)
      const n = () => Math.floor(R() * 1000) * (R() < 0.3 ? -1 : 1)
      const recs = () => ({ workouts: { a: n(), b: n() }, favEx: { x: n() }, bodyweight: R() < 0.5 ? { '2026-10-01': n() } : undefined })
      const a = recs(), b = recs()
      expect(S.mergeDeletions(a, b)).toEqual(mergeDeletions(a, b))
      const ea = { restSec: n(), 'week.1': n() }, eb = { restSec: n(), queue: n() }
      expect(S.mergeEdits(ea, eb)).toEqual(mergeEdits(ea, eb))
      const doc = { _ts: n(), edited: ea, deleted: a, routines: [{ id: 'r', _ts: n(), _f: { name: n() } }], plates: { kg: { _ts: n() } } }
      expect(S.highestStamp(doc)).toBe(highestStamp(doc))
      const old = { id: 'r', name: 'A', ex: [1], _f: { ex: 5 }, ...(R() < 0.5 ? { _u: { ex: [1, 5, 5] } } : {}) }
      const x = { id: 'r', name: R() < 0.5 ? 'A' : 'B', ex: [1, R() < 0.5 ? 2 : 1], ...(R() < 0.3 ? { _u: { name: [0, 4], ex: [1, 5, 5] } } : {}) }
      expect(S.stampEntry(clone(old), clone(x), 99)).toEqual(stampEntry(clone(old), clone(x), 99))
    }
  })
})

describe('a removal and an add-back with the same stamp', () => {
  // QA round 2 (2026-10-06): two phones lifted their clocks from one highest stamp, so one's Undo
  // (-H-2) and the other's removal (+H-2) tied, and the first argument won: the device (local
  // first) and the server (stored first) kept opposite records.
  const H = 1_800_000_000_000
  it('merges the same in either order, on both sides: the add-back wins', () => {
    const a = { routines: { R: -(H + 2) } }, b = { routines: { R: H + 2 } }
    for (const f of [mergeDeletions, S.mergeDeletions]) {
      expect(f(a, b)).toEqual({ routines: { R: -(H + 2) } })
      expect(f(b, a)).toEqual({ routines: { R: -(H + 2) } })
    }
  })
  it('the routine put back with Undo is kept whichever phone merges first', () => {
    const R = { id: 'R', name: 'Push', ex: [], _ts: H - 10 }
    const base = { _ts: H, unit: 'kg', workouts: [], routines: [R], week: { 1: ['R'] } }
    const A = { ...clone(base), routines: [{ ...R, _ts: H + 2 }], deleted: { routines: { R: -(H + 2) } } }
    const B = { ...clone(base), routines: [], week: {}, deleted: { routines: { R: H + 2 } } }
    const ab = mergeStates(A, B), ba = mergeStates(B, A)
    expect(ab.deleted).toEqual(ba.deleted)
    expect(ab.routines.map(r => r.id)).toEqual(['R'])
    expect(ba.routines.map(r => r.id)).toEqual(['R'])
  })
})

describe('what the server stamps holds in the merge', () => {
  const T = 1_800_000_000_000
  const change = (prev, wall, mut) => { const n = clone(prev); mut(n); n._ts = stampChange(prev, n, wall); return n }
  const doc0 = () => ({ _ts: T, restSec: 90, queue: { label: 'US W1' }, edited: { queue: T },
    routines: [{ id: 'r1', name: 'A', ex: [], _ts: T }, { id: 'r2', name: 'B', ex: [], _ts: T }],
    workouts: [{ id: 'w1', d: '2026-10-01', start: T - 2e6, end: T - 1e6 }], favEx: [] })

  it('a planner\'s new week and removed routine survive a phone that reconnects with an older change', () => {
    const cur = doc0()
    const phone = change(cur, T + 60e3, S2 => { S2.workouts.push({ id: 'w2', d: '2026-10-06', start: T, end: T + 60e3 }) })   // offline
    const planned = clone(cur)
    planned.queue = { label: 'US W2' }
    planned.routines = planned.routines.filter(r => r.id !== 'r2')
    planned._ts = T + 30e3
    S.stampPut(cur, planned, { overRead: true, now: T + 30e3 })
    // the phone's later push gets the 409 and merges (phone's _ts is newer)
    const m = mergeStates(phone, planned)
    expect(m.queue).toEqual({ label: 'US W2' })
    expect(m.routines.map(r => r.id)).toEqual(['r1'])
    expect(m.workouts.map(w => w.id).sort()).toEqual(['w1', 'w2'])
  })

  it('an older app\'s offline delete and setting hold against an older change from an updated device', () => {
    const cur = doc0()
    const rc = change(cur, T + 5000, S2 => { S2.restSec = 60 })        // updated device, offline, not pushed yet
    const old = clone(cur); delete old.edited
    old.restSec = 180; old.workouts = []; old._ts = T + 9000              // v1.3.9, later
    S.stampPut(cur, old, { overRead: true, now: T + 9000 })
    const m = mergeStates(rc, old)
    expect(m.restSec).toBe(180)
    expect(m.workouts).toEqual([])
  })

  it('an older app\'s push keeps the removals on record, and an entry it brings back stays', () => {
    const cur = change(doc0(), T + 1000, S2 => { S2.workouts = [] })    // the RC deleted w1
    const old = clone(doc0()); delete old.edited                       // v1.3.9 offline, union brings w1 back
    old.favEx = []; old._ts = T + 2000
    S.stampPut(cur, old, { overRead: true, now: T + 2000 })
    expect(Object.keys(old.deleted.workouts)).toEqual(['w1'])
    expect(old.deleted.workouts.w1).toBeLessThan(0)   // kept, as added back: never flips back and forth
    const rcAgain = change(cur, T + 1500, S2 => { S2.restSec = 70 })
    expect(mergeStates(rcAgain, old).workouts.map(w => w.id)).toEqual(['w1'])
    expect(mergeStates(old, rcAgain).workouts.map(w => w.id)).toEqual(['w1'])
  })

  // RC review 2026-10-07: v1.3.9's exercise sheet saved a routine without the pyramid it does not
  // know, and the updated phone took that on its next merge.
  it('an older app\'s routine save keeps the pyramid on the updated phone too', () => {
    const cur = doc0()
    cur.routines[0].ex = [{ id: 'sq', sets: 4, reps: 12, weight: 40, pyramid: [12, 10, 8, 'max'] }]
    const rc = change(cur, T + 5000, S2 => { S2.restSec = 75 })   // the updated phone, not pushed yet
    const old = clone(cur); delete old.edited
    old.routines[0].ex = [{ id: 'sq', sets: 4, reps: 12, weight: 45 }]; old._ts = T + 9000
    S.stampPut(cur, old, { overRead: true, now: T + 9000 })
    for (const m of [mergeStates(rc, old), mergeStates(old, rc)]) {
      expect(m.routines[0].ex).toEqual([{ id: 'sq', sets: 4, reps: 12, weight: 45, pyramid: [12, 10, 8, 'max'] }])
      expect(m.restSec).toBe(75)
    }
  })

  // RC review 2026-10-07: an older app back from offline set the rest timer back on every device.
  it('an older app\'s older copy after a dead spot does not undo a setting the updated phone changed since', () => {
    const cur = change(doc0(), T + 1000, S2 => { S2.restSec = 60 })     // the updated phone, pushed
    const old = clone(doc0()); old.restSec = 90; old._ts = T + 9000         // v1.3.9 merged its older copy
    old.workouts.push({ id: 'w9', d: '2026-10-07', start: T + 8000, end: T + 9000 })
    S.stampPut(cur, old, { overRead: true, now: T + 9000 })
    expect(old.restSec).toBe(60)
    const later = change(cur, T + 2000, S2 => { S2.queue = { label: 'US W3' } })   // the phone, offline meanwhile
    for (const m of [mergeStates(later, old), mergeStates(old, later)]) {
      expect(m.restSec).toBe(60)
      expect(m.workouts.map(w => w.id).sort()).toEqual(['w1', 'w9'])
    }
  })
})

describe('the write ids are no setting', () => {
  it('neither a change nor a restored backup stamps them', () => {
    const prev = { _ts: 1, _wid: 'a', _wids: ['x'], restSec: 90 }
    const next = { ...clone(prev), _wid: 'b', _wids: ['x', 'a'] }
    expect(stampEdits(prev, next, 5).edited).toBeUndefined()
    expect(Object.keys(stampRestore({ _wid: 'b', _wids: ['a'], restSec: 60 }, [], 9).edited)).not.toContain('_wid')
  })
})


// Home and gym (lib/workout-kind.js): `kind` on a workout, a routine and a place, `tint` on a
// place. They are plain fields of their entry, so they ride the same field-by-field stamps as
// every other: both sides stamp them alike, and the merge keeps a kind set on one device beside
// an edit made on the other.
describe('kind and tint are stamped and merged like any field of their entry', () => {
  const T = 1_800_000_000_000
  // A saved workout is stamped by the screen that changes it (stampWorkout), as the app does for a kind.
  const change = (prev, wall, mut) => { const n = clone(prev); mut(n); n._ts = stampChange(prev, n, wall); return n }
  const doc0 = () => ({ _ts: T, unit: 'kg', favEx: [],
    workouts: [{ id: 'w1', d: '2026-11-06', start: T - 2e6, end: T - 1e6, name: 'Дом · Отжимания на барах', entries: [] }],
    routines: [{ id: 'r1', name: 'Отжимания дома light', ex: [], _ts: T }],
    equipProfiles: [{ id: 'p1', name: 'Home', equipment: [], _ts: T }] })

  it('both sides stamp the field the same way', () => {
    for (const [old, x] of [
      [{ id: 'w1', name: 'A', _f: { name: 5 } }, { id: 'w1', name: 'A', kind: 'home' }],
      [{ id: 'r1', name: 'A', kind: 'gym', _f: { kind: 5 } }, { id: 'r1', name: 'A', kind: 'home' }],
      [{ id: 'p1', name: 'Home', kind: 'home' }, { id: 'p1', name: 'Home', kind: 'home', tint: 'purple' }],
      [{ id: 'p1', name: 'Home', kind: 'home', tint: 'purple', _f: { tint: 7 } }, { id: 'p1', name: 'Home', kind: 'home' }],
    ]) expect(S.stampEntry(clone(old), clone(x), 99)).toEqual(stampEntry(clone(old), clone(x), 99))
  })

  it('a kind set on one device and an edit on the other both survive, in either order', () => {
    const base = doc0()
    const A = change(base, T + 10, n => { n.workouts[0].kind = 'home'; stampWorkout(n.workouts[0], T + 10); n.routines[0].kind = 'home'; n.equipProfiles[0].kind = 'home'; n.equipProfiles[0].tint = 'purple' })
    const B = change(base, T + 20, n => { n.workouts[0].note = 'easy'; stampWorkout(n.workouts[0], T + 20); n.routines[0].name = 'Push-ups'; n.equipProfiles[0].name = 'Flat' })
    for (const m of [mergeStates(A, B), mergeStates(B, A)]) {
      expect(m.workouts[0]).toMatchObject({ kind: 'home', note: 'easy' })
      expect(m.routines[0]).toMatchObject({ kind: 'home', name: 'Push-ups' })
      expect(m.equipProfiles[0]).toMatchObject({ kind: 'home', tint: 'purple', name: 'Flat' })
    }
  })

  it('the kind picked last wins, whichever copy is the newer overall', () => {
    const base = change(doc0(), T + 5, n => { n.workouts[0].kind = 'home'; stampWorkout(n.workouts[0], T + 5) })
    const A = change(base, T + 10, n => { n.workouts[0].kind = 'gym'; stampWorkout(n.workouts[0], T + 10) })
    const B = change(base, T + 30, n => { n.workouts[0].note = 'later, and about something else'; stampWorkout(n.workouts[0], T + 30) })
    expect(mergeStates(A, B).workouts[0].kind).toBe('gym')
    expect(mergeStates(B, A).workouts[0].kind).toBe('gym')
  })

  it('a copy from an app that never heard of kinds does not take them away', () => {
    const withKind = change(doc0(), T + 10, n => { n.workouts[0].kind = 'home'; stampWorkout(n.workouts[0], T + 10); n.routines[0].kind = 'home' })
    // The older app holds the copy from before, and changes something of its own later.
    const older = change(doc0(), T + 40, n => { n.restSec = 120 })
    for (const m of [mergeStates(withKind, older), mergeStates(older, withKind)]) {
      expect(m.workouts[0].kind).toBe('home')
      expect(m.routines[0].kind).toBe('home')
      expect(m.restSec).toBe(120)
    }
  })
})
