import { describe, it, expect } from 'vitest'
import { activityDays, levelScale } from './heatmap-days.js'

const w = (d, kind, min, vol = 0) => ({ d, kind, min, vol })
const opts = extra => ({
  dayOf: x => x.d, kindOf: x => x.kind || 'gym', order: ['gym', 'home'],
  minutesOf: x => x.min, volumeOf: x => x.vol, ...extra,
})

describe('levelScale', () => {
  it('shades by quartile and gives a day with nothing to measure the lightest level', () => {
    const level = levelScale([10, 20, 30, 40, 0])
    expect([0, 10, 20, 30, 40].map(level)).toEqual([1, 1, 2, 3, 4])
  })
})

describe('activityDays', () => {
  it('keeps every home day, with its kind, next to the gym days', () => {
    const days = activityDays([w('2026-11-02', 'gym', 60), w('2026-11-04', 'home', 15), w('2026-11-06', 'home', 20)], opts())
    expect(Object.keys(days).sort()).toEqual(['2026-11-02', '2026-11-04', '2026-11-06'])
    expect(days['2026-11-04'].kinds).toEqual(['home'])
    expect(days['2026-11-02'].kinds).toEqual(['gym'])
  })

  it('shades each kind on its own scale: short home sessions are not all pale next to long gym ones', () => {
    const days = activityDays([
      w('2026-11-02', 'gym', 90), w('2026-11-03', 'gym', 60),
      w('2026-11-04', 'home', 10), w('2026-11-05', 'home', 20),
    ], opts())
    expect(days['2026-11-02'].level).toBe(4)
    expect(days['2026-11-05'].level).toBe(4)   // the longest home day, though shorter than any gym day
    expect(days['2026-11-04'].level).toBeLessThan(4)
  })

  it('a day with both kinds lists gym first and sums the day', () => {
    const days = activityDays([w('2026-11-02', 'home', 10), w('2026-11-02', 'gym', 50, 2000)], opts())
    expect(days['2026-11-02']).toMatchObject({ n: 2, min: 60, vol: 2000, kinds: ['gym', 'home'] })
  })

  it('shades by volume when asked, a body-weight day at the lightest level', () => {
    const days = activityDays([w('2026-11-02', 'gym', 50, 1000), w('2026-11-03', 'gym', 50, 3000), w('2026-11-04', 'home', 30, 0)], opts({ metric: 'vol' }))
    expect(days['2026-11-03'].level).toBe(4)
    expect(days['2026-11-04'].level).toBe(1)
  })

  it('without kinds every workout is one scale and no kind is named', () => {
    const days = activityDays([w('2026-11-02', 'home', 10), w('2026-11-03', 'gym', 60)], opts({ kindOf: null }))
    expect(days['2026-11-02'].kinds).toEqual([])
    expect(days['2026-11-03'].level).toBe(4)
    expect(days['2026-11-02'].level).toBeLessThan(4)
  })

  it('leaves out a workout with no day and reads nothing but a list', () => {
    expect(activityDays([w(null, 'home', 10)], opts())).toEqual({})
    expect(activityDays(null, opts())).toEqual({})
  })
})
