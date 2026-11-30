// Which workouts the statistics count (lib/workout-kind.js): Gym, Home, or All.
//
// Gym and Home are each a full, independent set of statistics over that kind's workouts only. All
// holds counters and nothing else (workouts, sets, minutes, days a week): no volume, no record,
// no 1RM, no progress, since those would put a light set at home beside a heavy one at the gym.
// Nothing anywhere compares one kind with the other.
//
// The scope is applied once, where a statistics screen takes its state (scopedStats), not in each
// card: a card handed a scoped state cannot read the other kind by accident.
import { kindsOn, kindView, currentKind, workoutsOfKind, cleanKind, SCOPE_ALL } from './workout-kind.js'
import { isWarmupRow } from './workout-model.js'

// The scope picked last, for as long as the app is open. Stats and the pages behind it share it.
let picked = null
/** Picks the scope: a kind, or SCOPE_ALL. */
export const pickStatsScope = scope => { picked = scope === SCOPE_ALL ? SCOPE_ALL : cleanKind(scope) || null }

/**
 * The scope in force: null while only one kind is in use (the statistics are simply everything,
 * as before), else the one picked, else the kind you are training as now.
 */
export const statsScope = S => (kindsOn(S) ? picked || currentKind(S) : null)

/** The state a statistics screen reads: one kind's workouts, or S itself (All, or one kind in use). */
export function scopedStats(S, scope = statsScope(S)) {
  return scope && scope !== SCOPE_ALL ? kindView(S, scope) : S
}

/**
 * The state the pages behind Stats read (structural balance, muscles): never All, which has no
 * loads to show, so All falls back to the kind you are training as.
 */
export function scopedLifts(S) {
  const scope = statsScope(S)
  return scope ? kindView(S, scope === SCOPE_ALL ? currentKind(S) : scope) : S
}

const DAY = 86400000
/**
 * The counters, the only thing All shows: `{ workouts, sets, minutes, daysPerWeek }` for a scope
 * (a kind or SCOPE_ALL). `daysPerWeek` is the days trained a week over the last four weeks up to
 * `now`, to one decimal. A session longer than six hours is a clock left running and adds no minutes.
 */
export function scopeCounters(S, scope = SCOPE_ALL, now = Date.now()) {
  const ws = workoutsOfKind(S, scope)
  let sets = 0, ms = 0
  const days = new Set()
  for (const w of ws) {
    for (const e of w?.entries || []) for (const s of e?.sets || []) {
      if (!s || isWarmupRow(s)) continue
      if (s.sides && s.sides.L && s.sides.R) sets += (s.sides.L.done ? 1 : 0) + (s.sides.R.done ? 1 : 0)
      else if (s.done) sets++
    }
    const d = Math.max(0, (Number(w?.end) || Number(w?.start) || 0) - (Number(w?.start) || 0))
    if (d >= 60000 && d <= 6 * 3600e3) ms += d
    const at = Number(w?.start) || Date.parse((w?.d || '') + 'T12:00:00')
    if (w?.d && at > now - 28 * DAY && at <= now + DAY) days.add(w.d)
  }
  return { workouts: ws.length, sets, minutes: Math.round(ms / 60000), daysPerWeek: Math.round((days.size / 4) * 10) / 10 }
}
