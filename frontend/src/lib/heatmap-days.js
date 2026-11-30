// The days of the activity heatmap (components/Heatmap.jsx): what was trained on each day and how
// dark its square is.
//
// The heatmap is a calendar of the days you trained, like the month calendar in History: every
// workout is on it, home and gym each in its own colour (lib/workout-kind.js), whichever scope
// Stats is on. So that one kind is never measured against the other, each kind is shaded on its
// own scale: a light day at home is light among the home days, not against a long gym session.

/**
 * The shading level, 1 to 4, of a value among `values` (each day's value, the empty ones too):
 * quartiles of the days that have something, and 1 for a day with nothing to measure.
 */
export function levelScale(values) {
  const sorted = values.filter(v => v > 0).sort((a, b) => a - b)
  const q = p => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : 0)
  const t1 = q(0.25), t2 = q(0.5), t3 = q(0.75)
  return v => (!v ? 1 : v >= t3 ? 4 : v >= t2 ? 3 : v >= t1 ? 2 : 1)
}

/**
 * Each day trained: `{ 'YYYY-MM-DD': { n, vol, min, kinds, level } }`. `kinds` lists the kinds
 * of that day's workouts in the order of `order` (unknown kinds after), `level` is 1 to 4 by
 * `metric` ('vol' or 'time'), worked out within each kind and the highest of the day's kinds.
 * Without `kindOf` every workout is one kind and `kinds` is empty.
 */
export function activityDays(workouts, { dayOf, kindOf = null, volumeOf = () => 0, minutesOf = () => 0, metric = 'time', order = [] } = {}) {
  const key = metric === 'vol' ? 'vol' : 'min'
  const days = {}
  const perKind = new Map()   // kind -> { day -> value }
  for (const w of Array.isArray(workouts) ? workouts : []) {
    const day = dayOf(w)
    if (!day) continue
    const k = kindOf ? kindOf(w) : ''
    const vol = Number(volumeOf(w)) || 0
    const min = Math.max(0, Number(minutesOf(w)) || 0)
    const a = days[day] || (days[day] = { n: 0, vol: 0, min: 0, kinds: [], level: 1 })
    a.n++; a.vol += vol; a.min += min
    if (kindOf && !a.kinds.includes(k)) a.kinds.push(k)
    let m = perKind.get(k)
    if (!m) { m = {}; perKind.set(k, m) }
    m[day] = (m[day] || 0) + (key === 'vol' ? vol : min)
  }
  const rank = k => { const i = order.indexOf(k); return i < 0 ? order.length : i }
  for (const m of perKind.values()) {
    const level = levelScale(Object.values(m))
    for (const day in m) days[day].level = Math.max(days[day].level, level(m[day]))
  }
  for (const day in days) if (days[day].kinds.length > 1) days[day].kinds.sort((a, b) => rank(a) - rank(b))
  return days
}
