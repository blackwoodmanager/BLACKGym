import { describe, expect, it } from 'vitest'
import { entryProgress, exerciseChips, chipDragStep } from './exercise-chips.js'

const ex = (sets, extra = {}) => ({ id: 'x', sets: sets.map(done => ({ w: 60, r: 5, done })), ...extra })

describe('exercise chips (#323)', () => {
  it('reads an exercise as waiting, started or finished', () => {
    expect(entryProgress(ex([false, false]))).toBe('todo')
    expect(entryProgress(ex([true, false]))).toBe('partial')
    expect(entryProgress(ex([true, true]))).toBe('done')
    expect(entryProgress(ex([]))).toBe('todo')
    expect(entryProgress(undefined)).toBe('todo')
  })

  it('calls an exercise finished once its work sets are, whatever a skipped warm-up says', () => {
    const e = { id: 'x', sets: [{ w: 20, r: 8, phase: 'warmup', done: false }, { w: 60, r: 5, done: true }] }
    expect(entryProgress(e)).toBe('done')
    // a ticked warm-up alone is a start
    expect(entryProgress({ id: 'x', sets: [{ w: 20, r: 8, phase: 'warmup', done: true }, { w: 60, r: 5, done: false }] })).toBe('partial')
  })

  it('counts one side of a per-side set as a start', () => {
    const e = { id: 'x', sets: [{ done: false, w: 10, r: 16, sides: { L: { w: 10, r: 8, done: true }, R: { w: 10, r: 8, done: false } } }] }
    expect(entryProgress(e)).toBe('partial')
  })

  it('gives a superset one chip, done only when every member is, and marks the current unit', () => {
    const entries = [ex([true]), ex([true], { sg: 'a' }), ex([false], { sg: 'a' }), ex([false])]
    const chips = exerciseChips(entries, 2)
    expect(chips.map(c => [c.key, c.n, c.state, c.current])).toEqual([
      ['0', 1, 'done', false],
      ['1-2', 2, 'partial', true],
      ['3', 3, 'todo', false],
    ])
    expect(exerciseChips([ex([true], { sg: 'a' }), ex([true], { sg: 'a' })], 0)[0].state).toBe('done')
    expect(exerciseChips(null, 0)).toEqual([])
  })

  it('gives each chip a fill: ticked work sets over work sets, warm-ups left out', () => {
    const fills = entries => exerciseChips(entries, 0).map(c => c.fill)
    expect(fills([ex([false, false, false])])).toEqual([0])
    expect(fills([ex([true, false, false])])[0]).toBeCloseTo(1 / 3)
    expect(fills([ex([true, true, false])])[0]).toBeCloseTo(2 / 3)
    expect(fills([ex([true, true, true])])).toEqual([1])
    // a warm-up counts neither as a set to do nor as one done
    const warm = [{ w: 20, r: 8, phase: 'warmup', done: true }, { w: 60, r: 5, done: false }, { w: 60, r: 5, done: true }]
    expect(fills([{ id: 'x', sets: warm }])).toEqual([0.5])
    // a superset counts every member's sets
    expect(fills([ex([true, true], { sg: 'a' }), ex([false, false, false, false], { sg: 'a' })])[0]).toBeCloseTo(1 / 3)
    expect(fills([ex([])])).toEqual([0])
  })

  it('steps a dragged chip one place once the finger passes the neighbour centre, not before', () => {
    const rects = [{ left: 0, right: 28 }, { left: 34, right: 62 }, { left: 68, right: 108 }]
    expect(chipDragStep(rects, 0, 10)).toBe(0)
    expect(chipDragStep(rects, 0, 40)).toBe(0)       // inside the next chip, not past its centre (48)
    expect(chipDragStep(rects, 0, 49)).toBe(1)
    expect(chipDragStep(rects, 1, 13)).toBe(-1)      // past the first chip's centre (14) going left
    expect(chipDragStep(rects, 1, 20)).toBe(0)
    expect(chipDragStep(rects, 2, 500)).toBe(0)      // nothing to the right of the last chip
    expect(chipDragStep(rects, 0, -50)).toBe(0)      // nothing to the left of the first one
  })

  it('does not flip straight back after a swap of two chips of different width', () => {
    // [28 wide, 40 wide]: drag the first one right past the second one's centre (54).
    const before = [{ left: 0, right: 28 }, { left: 34, right: 74 }]
    expect(chipDragStep(before, 0, 55)).toBe(1)
    // After the swap the wide chip is first and the dragged one second; the finger is still at 55.
    const after = [{ left: 0, right: 40 }, { left: 46, right: 74 }]
    expect(chipDragStep(after, 1, 55)).toBe(0)
  })

  it('gives no step for bad input', () => {
    expect(chipDragStep(null, 0, 5)).toBe(0)
    expect(chipDragStep([], 0, 5)).toBe(0)
    expect(chipDragStep([{ left: 0, right: 10 }], 0, NaN)).toBe(0)
  })
})
