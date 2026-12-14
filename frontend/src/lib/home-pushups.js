export const levels = { Light: 5, Medium: 10, Hard: 15 }

export function homePushups(routine) {
  return routine?.ex?.length === 1 && /^отжимани[ея]\s+дом(?:а)?(?:[\s·:()—–-]+(?:light|лайт)\)?)?$/iu.test(routine.name?.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').trim())
}

export function withPushups(built, level) {
  if (!Object.hasOwn(levels, level) || built.routines.length !== 1 ||
      !homePushups(built.routines[0]) || built.entries.length !== 1) return built
  const count = levels[level]
  const entry = built.entries[0]
  const target = { ...entry.target, sets: count, reps: 20, weight: 0, restSec: 120, restOff: false }
  delete target.rowReps
  const sets = Array.from({ length: count }, () => ({ w: 0, r: 20, done: false }))
  const name = built.routines[0].name.trim().replace(/[\s·:()—–-]+(?:light|лайт)\)?$/iu, '')
  return { ...built, routines: [{ ...built.routines[0], name: name + ' · ' + level }],
    entries: [{ ...entry, target, sets, plan: null, planned: target, noProg: true }] }
}
