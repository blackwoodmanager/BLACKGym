// Home and gym workouts, kept apart.
//
// Light sets at home (push-ups on bars, a pair of dumbbells) and a session at the gym are not the
// same kind of work: in one history the home sets bend the gym's volume, its frequency and its
// "last time". So every workout has a kind, 'gym' or 'home' (a plain string, so another kind can
// come later without a rewrite):
//
//   equipProfile.kind / .tint   the kind of a place (a gym is an equipment profile,
//                               lib/gym-inventory.js) and the colour it shows in; no kind = gym
//   routine.kind                the kind a routine starts as, when it says so
//   active.kind / workout.kind  the kind of a session, kept with the saved workout: a snapshot,
//                               like the gym's name in `w.gym`, so renaming or removing the place
//                               later does not rewrite the history
//
// All three sync with their entry, field by field (lib/sync-merge.js); an older app keeps them as
// it keeps any key it does not know.
//
// Reading back, a kind only ever sees its own workouts: "last time", the rows a session opens
// with, the progression and the records all go through kindView, next to the per-gym split of
// lib/gym-split.js. Nothing compares one kind with the other.
//
// With no home place, no home routine and no home workout, every workout is 'gym' and every view
// is S itself: nothing here changes anything until a kind is used.

import { isWarmupRow } from './workout-model.js'

const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v)
const list = v => (Array.isArray(v) ? v : [])

export const KIND_GYM = 'gym'
export const KIND_HOME = 'home'
/** The kinds the app offers, in the order it shows them. */
export const KINDS = [KIND_GYM, KIND_HOME]
/** The stats and history scope that is every kind together. */
export const SCOPE_ALL = 'all'

/** A kind as stored: a short lowercase word, or '' for anything else. */
export const cleanKind = v => (typeof v === 'string' && /^[a-z][a-z0-9-]{0,23}$/.test(v) && v !== SCOPE_ALL ? v : '')

/** The colours a place can show in: names of the theme's colour tokens (index.css). */
export const TINTS = ['acc', 'blue', 'green', 'orange', 'purple', 'pink']
export const cleanTint = v => (TINTS.includes(v) ? v : '')

const places = S => list(S?.equipProfiles).filter(p => p && p.id != null)
const placeById = (S, id) => (id == null ? null : places(S).find(p => p.id === id) || null)

/** The kind of a place: its own, else gym. */
export const placeKind = p => cleanKind(p?.kind) || KIND_GYM

/** The kind a routine starts as, or '' when it does not say. */
export const routineKind = r => cleanKind(r?.kind)

// "Дом · Отжимания", "Домашняя", "тренировка дома", "Home workout": a name that says home.
const HOME_NAME = /(^|[^\p{L}\p{N}])(дом|дома|домашн\p{L}*|home)(?![\p{L}\p{N}])/iu
/** Whether a workout's or a routine's name says it was done at home. */
export const nameSaysHome = name => typeof name === 'string' && HOME_NAME.test(name)

/**
 * The kind of a saved workout: its own snapshot, else the kind of the place it was done at, else
 * gym. A name is never enough here: nothing in the history changes kind before you said so
 * (suggestedKind is the guess the review screen offers).
 */
export function kindOf(w, S) {
  const own = cleanKind(w?.kind)
  if (own) return own
  const p = isMap(w?.gym) ? placeById(S, w.gym.id) : null
  return p ? placeKind(p) : KIND_GYM
}

/**
 * The kind a workout without one looks like: its own, its place's, then a name that says home.
 * For the review screen only, which writes `kind` once you confirmed it.
 */
export function suggestedKind(w, S) {
  const own = cleanKind(w?.kind)
  if (own) return own
  const p = isMap(w?.gym) ? placeById(S, w.gym.id) : null
  if (p) return placeKind(p)
  return nameSaysHome(w?.name) ? KIND_HOME : KIND_GYM
}

/** The kind a routine without one looks like: a house for its icon, or a name that says home. */
export const suggestedRoutineKind = r => routineKind(r) || (r?.emoji === 'house' || r?.emoji === '🏠' || nameSaysHome(r?.name) ? KIND_HOME : KIND_GYM)

/**
 * What the review screen asks about: the workouts and routines with no kind of their own that
 * look like home, `{ workouts, routines }`. Empty once each has been answered.
 */
export function kindReview(S) {
  return {
    workouts: list(S?.workouts).filter(w => w && !cleanKind(w.kind) && suggestedKind(w, S) !== kindOf(w, S)),
    routines: list(S?.routines).filter(r => r && !routineKind(r) && suggestedRoutineKind(r) !== KIND_GYM),
  }
}

/** Whether any kind but gym is in use: a place, a routine, a workout or the running session. */
export function kindsOn(S) {
  const other = k => !!k && k !== KIND_GYM
  return places(S).some(p => other(cleanKind(p.kind)))
    || list(S?.routines).some(r => other(routineKind(r)))
    || other(cleanKind(S?.active?.kind))
    || byKind(S).size > 1 || (byKind(S).size === 1 && !byKind(S).has(KIND_GYM))
}

// The workouts of each kind, worked out once per (workouts list, places list).
const split = new WeakMap()
const NO_PLACES = []
function byKind(S) {
  const ws = S?.workouts
  if (!Array.isArray(ws)) return new Map()
  const ps = Array.isArray(S?.equipProfiles) ? S.equipProfiles : NO_PLACES
  let per = split.get(ws)
  if (!per) { per = new WeakMap(); split.set(ws, per) }
  let m = per.get(ps)
  // The store never changes a list in place, but a caller that pushes onto one must not be read
  // a stale split: the length and the last workout are checked.
  if (m && (m.n !== ws.length || m.last !== ws[ws.length - 1])) m = null
  if (!m) {
    m = new Map()
    for (const w of ws) {
      const k = kindOf(w, S)
      const at = m.get(k)
      if (at) at.push(w); else m.set(k, [w])
    }
    m.n = ws.length
    m.last = ws[ws.length - 1]
    per.set(ps, m)
  }
  return m
}

/** The kinds the history holds, gym and home first. */
export function kindsIn(S) {
  const have = [...byKind(S).keys()]
  return [...KINDS.filter(k => have.includes(k)), ...have.filter(k => !KINDS.includes(k))]
}

const EMPTY = []
/** The workouts of one kind, in their order; every workout for SCOPE_ALL. */
export function workoutsOfKind(S, kind) {
  const ws = list(S?.workouts)
  if (kind === SCOPE_ALL || !kind) return ws
  const m = byKind(S)
  const got = m.get(kind)
  if (!got) return ws.length ? EMPTY : ws
  return got.length === ws.length ? ws : got
}

/**
 * The kind numbers are read for right now: a view's own (kindView), the running session's, the
 * active place's, else gym.
 */
export function currentKind(S) {
  const scoped = cleanKind(S?.kindScope)
  if (scoped) return scoped
  const a = isMap(S?.active) ? S.active : null
  const own = cleanKind(a?.kind)
  if (own) return own
  // A saved workout open in the editor is the kind it was saved as, wherever you are now.
  if (a && a.editingWorkoutId != null) return kindOf(a, S)
  if (a && isMap(a.gym)) { const p = placeById(S, a.gym.id); if (p) return placeKind(p) }
  const p = placeById(S, S?.activeEquipId)
  return p ? placeKind(p) : KIND_GYM
}

/** The kind a session of these routines starts as: the first routine that says, else the place's. */
export function startKind(S, routineIds) {
  const ids = [].concat(routineIds || [])
  for (const id of ids) {
    const k = routineKind(list(S?.routines).find(r => r && r.id === id))
    if (k) return k
  }
  const p = placeById(S, S?.activeEquipId)
  return p ? placeKind(p) : KIND_GYM
}

/**
 * S as one kind sees it: only that kind's workouts, and marked (`kindScope`) so everything read
 * from it stays in that kind. S itself for SCOPE_ALL, and when that kind is the current one and
 * holds every workout (the history of someone who only trains at the gym). The workouts list of a
 * view is the same array every time (workoutsOfKind), which is what the readers' own caches key on.
 */
export function kindView(S, kind) {
  if (!S || kind === SCOPE_ALL || !cleanKind(kind)) return S
  if (S.kindScope === kind) return S
  const workouts = workoutsOfKind(S, kind)
  if (workouts === S.workouts && currentKind(S) === kind) return S
  return { ...S, workouts, kindScope: kind }
}

/** S as the kind in force sees it (currentKind): what "last time" and the progression read. */
export const currentKindView = S => kindView(S, currentKind(S))

/** The saved workout `w` with its kind set, or the same object when it has that kind already. */
export function withKind(w, kind) {
  const k = cleanKind(kind)
  if (!w || !k || w.kind === k) return w
  return { ...w, kind: k }
}

/** The first place of a kind, the active one when it is of that kind; null when there is none. */
export function placeOfKind(S, kind) {
  const all = places(S).filter(p => placeKind(p) === kind)
  return all.find(p => p.id === S?.activeEquipId) || all[0] || null
}

/**
 * The colour a kind shows in, as a CSS value: the tint of its first place that picked one, else
 * the theme's own for the kind (index.css --kind-gym, --kind-home).
 */
export function kindColor(S, kind) {
  const tinted = places(S).find(p => placeKind(p) === kind && cleanTint(p.tint))
  if (tinted) return `var(--${tinted.tint})`
  return KINDS.includes(kind) ? `var(--kind-${kind})` : 'var(--grey)'
}

/** The icon a kind goes by (components/Icon.jsx): never the colour alone. */
export const kindIcon = kind => (kind === KIND_HOME ? 'house' : 'dumbbell')

/* ---------- a day on the calendar ---------- */
/** The kinds trained on each day: `{ 'YYYY-MM-DD': ['gym', 'home'] }`, gym first. */
export function kindsByDay(S, dayOf = w => w?.d) {
  const out = {}
  for (const w of list(S?.workouts)) {
    const d = dayOf(w)
    if (!d) continue
    const k = kindOf(w, S)
    const at = out[d] || (out[d] = [])
    if (!at.includes(k)) at.push(k)
  }
  for (const d in out) if (out[d].length > 1) out[d].sort((a, b) => (KINDS.indexOf(a) + 1 || 9) - (KINDS.indexOf(b) + 1 || 9))
  return out
}

/* ---------- the home overview: reps, not tonnage ---------- */
const doneRows = e => list(e?.sets).filter(s => s && !isWarmupRow(s))
const repsOfRow = s => {
  if (isMap(s.sides) && isMap(s.sides.L) && isMap(s.sides.R)) return (s.sides.L.done ? Number(s.sides.L.r) || 0 : 0) + (s.sides.R.done ? Number(s.sides.R.r) || 0 : 0)
  return s.done ? Number(s.r) || 0 : 0
}
/** The reps done in a workout, warm-ups aside. */
export const workoutReps = w => list(w?.entries).reduce((n, e) => n + doneRows(e).reduce((m, s) => m + repsOfRow(s), 0), 0)

/**
 * The reps of one kind since day `from` (inclusive, 'YYYY-MM-DD') and over all time, with the
 * number of workouts: `{ reps, workouts }`.
 */
export function repsSince(S, kind, from) {
  let reps = 0, workouts = 0
  for (const w of workoutsOfKind(S, kind)) {
    if (from && !(String(w?.d || '') >= from)) continue
    reps += workoutReps(w); workouts++
  }
  return { reps, workouts }
}

/**
 * The best set of every exercise of one kind, by reps: `[{ id, reps, w, d, n }]`, most trained
 * first. `reps` is the most in one set, `w` the load of that set (0 for body weight, so nothing
 * here reads "0 kg"), `n` how many workouts it was in. A heavier set wins a tie.
 */
export function bestRepSets(S, kind) {
  const out = new Map()
  for (const w of workoutsOfKind(S, kind)) {
    const seen = new Set()
    for (const e of list(w?.entries)) {
      if (!e || e.id == null) continue
      let got = out.get(e.id)
      if (!got) { got = { id: e.id, reps: 0, w: 0, d: null, n: 0 }; out.set(e.id, got) }
      if (!seen.has(e.id)) { seen.add(e.id); got.n++ }
      for (const s of doneRows(e)) {
        const r = repsOfRow(s), load = Number(s.w) > 0 ? Number(s.w) : 0
        if (r > got.reps || (r === got.reps && r > 0 && load > got.w)) { got.reps = r; got.w = load; got.d = w.d || null }
      }
    }
  }
  return [...out.values()].filter(x => x.reps > 0).sort((a, b) => b.n - a.n || b.reps - a.reps)
}

/**
 * Days in a row with a workout of one kind, ending today or yesterday: `{ current, best }`.
 * `today` is 'YYYY-MM-DD'.
 */
export function dayStreak(S, kind, today) {
  const days = [...new Set(workoutsOfKind(S, kind).map(w => w?.d).filter(Boolean))].sort()
  if (!days.length) return { current: 0, best: 0 }
  const next = iso => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10) }
  let best = 1, run = 1
  const runs = [1]
  for (let i = 1; i < days.length; i++) {
    run = days[i] === next(days[i - 1]) ? run + 1 : 1
    runs.push(run)
    if (run > best) best = run
  }
  const last = days[days.length - 1]
  const live = today && (last === today || next(last) === today)
  return { current: live ? runs[runs.length - 1] : 0, best }
}

/**
 * Rest between sets against the plan, for the workouts of one kind whose sets carry the time they
 * were ticked (`at`): `{ avg, plan, n }` in seconds, or null when nothing can be measured. `plan`
 * is the average of the planned rests (`target.restSec`) of the same gaps.
 */
export function restVsPlan(S, kind) {
  let sum = 0, plan = 0, n = 0
  for (const w of workoutsOfKind(S, kind)) {
    for (const e of list(w?.entries)) {
      const want = Number(e?.target?.restSec)
      if (!(want > 0)) continue
      const at = doneRows(e).filter(s => s.done && Number.isFinite(s.at)).map(s => s.at).sort((a, b) => a - b)
      for (let i = 1; i < at.length; i++) {
        const gap = (at[i] - at[i - 1]) / 1000
        // A gap past 15 minutes is a break, not a rest.
        if (gap > 0 && gap < 900) { sum += gap; plan += want; n++ }
      }
    }
  }
  return n ? { avg: Math.round(sum / n), plan: Math.round(plan / n), n } : null
}

/* ---------- confirming the kinds of an old history ---------- */
/**
 * Writes the answers of the review: every workout and routine it asked about gets a kind of its
 * own, home for the ids in `home` and gym for the rest, so none is asked about twice. Workouts
 * are stamped with `stamp(w)` (lib/sync-merge.js stampWorkout) so the answer wins a sync. Mutates
 * S (inside an update); returns how many entries changed. Nothing else in the history is touched.
 */
export function applyKindReview(S, { home = [], homeRoutines = [] } = {}, stamp = () => {}) {
  const asked = kindReview(S)
  const hw = new Set(home), hr = new Set(homeRoutines)
  let n = 0
  for (const w of asked.workouts) { w.kind = hw.has(w.id) ? KIND_HOME : KIND_GYM; stamp(w); n++ }
  for (const r of asked.routines) { r.kind = hr.has(r.id) ? KIND_HOME : KIND_GYM; n++ }
  return n
}
