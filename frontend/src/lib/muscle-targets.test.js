import { describe, expect, test } from 'vitest'
import { weeklyMuscleSets, muscleSetsInDays, scaledTarget, targetOf, statusOf, mostRoom, withTarget, DEFAULT_TARGETS, ROLLING_DAYS } from './muscle-targets.js'

const BENCH = '0025', SQUAT = '0043'
const TODAY = '2026-10-28'   // a Wednesday
const wk = (d, id, n, extra = {}) => ({ id: d + id, d, start: 1, entries: [{ id, sets: Array.from({ length: n }, () => ({ w: 60, r: 8, done: true })), ...extra }] })

describe('weekly sets per muscle', () => {
  test('counts this week’s working sets, primary 1, supporting 0.4, warm-ups and last week left out', () => {
    const S = { weekStart: 1, workouts: [
      wk('2026-10-26', BENCH, 4),
      wk('2026-10-27', SQUAT, 3),
      wk('2026-10-20', BENCH, 10),
      { id: 'warm', d: '2026-10-27', start: 1, entries: [{ id: BENCH, sets: [{ w: 40, r: 5, done: true, phase: 'warmup' }, { w: 60, r: 8, done: false }] }] },
    ] }
    const rows = Object.fromEntries(weeklyMuscleSets(S, TODAY).map(r => [r.slug, r]))
    expect(rows.chest).toMatchObject({ sets: 4, lo: 10, hi: 20, status: 'below' })
    expect(rows.triceps.sets).toBeCloseTo(1.6)
    expect(rows.quadriceps.sets).toBe(3)
    expect(Object.keys(rows)).toEqual(Object.keys(DEFAULT_TARGETS))
  })
  test('in range and above it', () => {
    expect(statusOf(10, [10, 20])).toBe('in')
    expect(statusOf(20, [10, 20])).toBe('in')
    expect(statusOf(21, [10, 20])).toBe('above')
    expect(statusOf(9.6, [10, 20])).toBe('below')
  })
  test('your own range wins, a broken one falls back to the default', () => {
    expect(targetOf({ muscleTargets: { chest: [12, 16] } }, 'chest')).toEqual([12, 16])
    expect(targetOf({ muscleTargets: { chest: [16, 12] } }, 'chest')).toEqual([10, 20])
    expect(targetOf({}, 'nope')).toBe(null)
  })
  test('setting a range: put in order, and the default stored as no override', () => {
    expect(withTarget({}, 'chest', [18, 12])).toEqual({ chest: [12, 18] })
    expect(withTarget({ chest: [12, 18] }, 'chest', [10, 20])).toEqual({})
    expect(withTarget({ chest: [12, 18] }, 'chest', null)).toEqual({})
  })
  test('the most room is the muscle furthest under its low end, by share', () => {
    const rows = [{ slug: 'a', sets: 0, lo: 4, status: 'below' }, { slug: 'b', sets: 5, lo: 10, status: 'below' }, { slug: 'c', sets: 30, lo: 10, status: 'above' }]
    expect(mostRoom(rows).slug).toBe('a')
    expect(mostRoom([{ slug: 'c', status: 'in' }])).toBe(null)
  })
})

describe('rolling 30-day sets per muscle', () => {
  test('scales weekly target ranges proportionally to 30 days', () => {
    expect(ROLLING_DAYS).toBe(30)
    expect(scaledTarget([10, 20], 30)).toEqual([43, 86])
    expect(scaledTarget([6, 16], 30)).toEqual([26, 69])
    expect(scaledTarget([4, 12], 30)).toEqual([17, 51])
    expect(scaledTarget([10, 20], 7)).toEqual([10, 20])
    expect(scaledTarget(null, 30)).toBe(null)
  })

  test('counts the last 30 calendar days regardless of Monday week start, excludes day 31 and future', () => {
    const MONDAY = '2026-10-26' // a Monday: weeklyMuscleSets would drop Sunday and earlier
    const S = {
      weekStart: 1,
      workouts: [
        wk('2026-09-26', BENCH, 10), // 30 days before Monday -> outside the 30-day window (day 31)
        wk('2026-09-27', BENCH, 15), // 29 days before Monday -> first day inside the 30-day window
        wk('2026-10-12', BENCH, 20), // mid-window
        wk('2026-10-25', BENCH, 10), // Sunday before Monday -> included
        wk('2026-10-26', SQUAT, 30), // today (Monday)
        wk('2026-10-27', BENCH, 10), // future -> excluded
        { id: 'warm', d: '2026-10-25', start: 1, entries: [{ id: BENCH, sets: [{ w: 40, r: 5, done: true, phase: 'warmup' }, { w: 60, r: 8, done: false }] }] },
      ],
    }
    const rows = Object.fromEntries(muscleSetsInDays(S, { days: 30, today: MONDAY }).map(r => [r.slug, r]))
    // 15 + 20 + 10 = 45 chest sets against scaled 30-day target [43, 86] -> in range
    expect(rows.chest).toMatchObject({ sets: 45, lo: 43, hi: 86, status: 'in' })
    // 45 * 0.4 = 18 triceps sets against scaled [26, 69] -> below
    expect(rows.triceps).toMatchObject({ sets: 18, lo: 26, hi: 69, status: 'below' })
    // 30 quad sets against scaled [34, 77] -> below
    expect(rows.quadriceps).toMatchObject({ sets: 30, lo: 34, hi: 77, status: 'below' })
    expect(Object.keys(rows)).toEqual(Object.keys(DEFAULT_TARGETS))
  })

  test('scales custom profile targets and marks above-range muscles', () => {
    const S = {
      muscleTargets: { chest: [8, 12] }, // scaled for 30 days -> [34, 51]
      workouts: [
        wk('2026-10-05', BENCH, 30),
        wk('2026-10-20', BENCH, 25),
      ],
    }
    const rows = Object.fromEntries(muscleSetsInDays(S, { days: 30, today: '2026-10-26' }).map(r => [r.slug, r]))
    expect(rows.chest).toMatchObject({ sets: 55, lo: 34, hi: 51, status: 'above' })
  })

  test('reads start-only workouts and handles empty state cleanly', () => {
    const start = new Date('2026-10-10T10:00:00').getTime()
    const S = { workouts: [{ id: 's1', start, entries: [{ id: BENCH, sets: Array.from({ length: 5 }, () => ({ w: 60, r: 8, done: true })) }] }] }
    const rows = Object.fromEntries(muscleSetsInDays(S, { days: 30, today: '2026-10-26' }).map(r => [r.slug, r]))
    expect(rows.chest.sets).toBe(5)
    expect(muscleSetsInDays(null, { today: '2026-10-26' }).every(r => r.sets === 0)).toBe(true)
  })
})
