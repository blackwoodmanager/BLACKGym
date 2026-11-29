// "Repeat today" (#58): a saved workout's exercises, in its order and with its supersets, as the
// entries of a new freestyle session — every row the one logged in THAT workout, copied as it was
// (weight, reps, warm-ups), not rebuilt and not taken from the latest time the exercise was done.
// The source record is never touched; it stays what was logged that day.
//
// The exercise setup is the one "Save as routine" copies (routineFromSession: per-side, time,
// cardio, warm-up count, the superset groups renumbered, session-only fields gone). The rows are
// built the way a freestyle exercise added mid-workout builds them (Workout.jsx), with history
// narrowed to this one entry of this one workout, so "last time" is that day.
import { EXIDX } from './exercises.js'
import { routineFromSession } from './session-routines.js'
import { buildSets, applyIntensifierPlan, modeOf, setsFromRows } from './history.js'
import { isWarmupRow } from './workout-model.js'
import { dropGrid } from './plates.js'
import { weightIncrement, defaultIncrement } from './progression.js'

const sourceEntries = w => (Array.isArray(w?.entries) ? w.entries : []).filter(entry => entry?.sets?.length)

/**
 * @returns {{ entries: object[], skipped: number }} the new session's entries (every row
 *   unchecked), and how many exercises were left out because they no longer exist (a deleted
 *   custom exercise).
 */
export function repeatSessionEntries(st, w, { exists = id => !!EXIDX[id] } = {}) {
  const src = sourceEntries(w)
  let ex
  try { ex = routineFromSession(w, w?.name, st?.routines).ex }
  catch { return { entries: [], skipped: 0 } }
  const entries = []
  let skipped = 0
  ex.forEach((copied, i) => {
    const source = src[i]
    if (!exists(copied.id)) { skipped++; return }
    const { sg, ...setup } = copied
    // As many work sets as were logged that day, done ones — the copy for a routine takes the
    // plan's count, but repeating a day means the day: the bonus set, or the set skipped.
    // A per-side timed hold logs a left and a right row per set (setsFromRows).
    const done = setsFromRows(setup, (source?.sets || []).filter(row => row?.done && !isWarmupRow(row)).length)
    const cfg = { ...setup, ...(done ? { sets: done } : {}) }
    // The rows are the ones that were logged, copied as they are: the same weight and reps in the
    // same order, a warm-up still a warm-up. Rebuilding them (buildSets) steered the first set
    // through the warm-up ramp and the progression rules, so a lunge logged 10 × 20, 16 × 16, 20 × 15
    // came back as 5 × 16 (warm-up), 16 × 16, 20 × 15: a repeat has to be the day, not a new plan.
    // Only a source with no logged rows at all (nothing to copy) falls back to building them.
    const logged = exactRows(source)
    const sets = logged.length ? logged : buildFrom(st, w, source, cfg)
    entries.push({ id: cfg.id, ...(sg ? { sg } : {}), target: { ...cfg }, plan: null, sets })
  })
  return { entries: regroup(entries), skipped }
}

// What a ticked row carries only because it was done: when, its id, an edit mark, a failure mark.
// Everything else (weight, reps, time, distance, the warm-up phase, the sides, the drops) is the
// set itself and stays.
const DONE_ONLY = ['at', 'sid', 'edited', 'failure']

// A row as it was logged, ready to be done again: a deep copy with every done flag cleared (the
// row's, each side's, each drop's) and what only a finished row has left off.
function freshRow(row) {
  const out = JSON.parse(JSON.stringify(row))
  const walk = node => {
    if (Array.isArray(node)) { node.forEach(walk); return }
    if (!node || typeof node !== 'object') return
    if ('done' in node) node.done = false
    for (const key of DONE_ONLY) delete node[key]
    Object.values(node).forEach(walk)
  }
  walk(out)
  out.done = false
  return out
}

const isDoneSides = row => !!(row?.sides && (row.sides.L?.done || row.sides.R?.done))

/** The rows a workout's entry logged and finished (warm-ups included), in order, as fresh rows. */
export function exactRows(source) {
  const rows = Array.isArray(source?.sets) ? source.sets : []
  return rows.filter(row => row && (row.done || isDoneSides(row))).map(freshRow)
}

// The old way, for an entry with no finished row to copy: rows built from this entry as history.
function buildFrom(st, w, source, cfg) {
  const step = modeOf(cfg) === 'reps' ? weightIncrement(cfg, st?.unit) : defaultIncrement(cfg.id, st?.unit)
  const only = { ...st, workouts: [{ ...w, entries: [source] }] }
  return applyIntensifierPlan(buildSets(only, cfg, { step, preferLast: true }), cfg, dropGrid(st, cfg))
    .map(row => ({ ...row, done: false }))
}

// A superset whose other half was skipped is one exercise on its own, not a group of one.
function regroup(entries) {
  return entries.map((entry, i) => {
    if (!entry.sg) return entry
    const paired = entries[i - 1]?.sg === entry.sg || entries[i + 1]?.sg === entry.sg
    if (paired) return entry
    const { sg, ...rest } = entry
    return rest
  })
}
