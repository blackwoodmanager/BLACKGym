export const legLevels = {
  Light: { press: [[65,30],[100,25],[125,25],[125,25]], lunges: [6,24], calves: [6,25] },
  Medium: { press: [[100,20],[125,15],[150,15],[175,12]], lunges: [8,20], calves: [8,20] },
  Hard: { press: [[100,20],[150,15],[175,12],[175,12]], lunges: [10,16], calves: [10,16] },
}

export function legSession(level) {
  const preset = legLevels[level]
  const entry = (id, rows, warm = false) => {
    const sets = rows.map(([w,r],i) => ({ w, r, done:false, ...(warm && !i ? { phase:'warmup', warmup:true } : {}) }))
    const first = sets[warm ? 1 : 0]
    const target = { id, mode:'reps', sets:sets.length - Number(warm), reps:first.r, weight:first.w,
      restSec:120, warmupRestSec:120, prog:'off', ...(warm ? {warmupSets:1} : {dbLoad:'each'}) }
    return { id, sets, target, plan:null, noProg:true }
  }
  return [
    entry('0739', preset.press, true),
    entry('0336', Array(3).fill(preset.lunges)),
    entry('0417', Array(3).fill(preset.calves)),
  ]
}
