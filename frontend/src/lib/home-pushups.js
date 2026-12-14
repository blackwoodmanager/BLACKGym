export const levels = { Light: 5, Medium: 10, Hard: 15 }

export function homePushups(routine) {
  return routine?.ex?.length === 1 && /^отжимани[ея]\s+дом(?:а)?(?:[\s·:()—–-]+(?:light|лайт)\)?)?$/iu.test(routine.name?.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').trim())
}

const starts = { Light: 24, Medium: 22, Hard: 20 }

// Only saved sessions created with this rule count. Opening the picker,
// resuming a workout or finishing a pre-upgrade session cannot advance it.
export function pushupReps(workouts, routine, level) {
  let reps = starts[level]
  if (!routine?.id) return reps
  for (const workout of workouts || []) {
    for (const entry of workout.entries || []) {
      if (entry.rid !== routine.id || entry.id !== routine.ex[0].id) continue
      const step = entry.planned?.pushupStep || entry.target?.pushupStep
      if (step?.level === level && Number.isInteger(step.reps) && entry.sets?.some(row => row.done)) {
        reps = Math.max(reps, step.reps + 1)
      }
    }
  }
  return reps
}

export function withPushups(built, level, workouts) {
  if (!Object.hasOwn(levels, level) || built.routines.length !== 1 ||
      !homePushups(built.routines[0]) || built.entries.length !== 1) return built
  const count = levels[level]
  const entry = built.entries[0]
  const reps = pushupReps(workouts, built.routines[0], level)
  const target = { ...entry.target, pushupStep: { level, reps }, sets: count, reps, weight: 0, restSec: 120, restOff: false }
  delete target.rowReps
  const sets = Array.from({ length: count }, () => ({ w: 0, r: reps, done: false }))
  const name = built.routines[0].name.trim().replace(/[\s·:()—–-]+(?:light|лайт)\)?$/iu, '')
  return { ...built, routines: [{ ...built.routines[0], name: name + ' · ' + level }],
    entries: [{ ...entry, target, sets, plan: null, planned: target, noProg: true }] }
}
