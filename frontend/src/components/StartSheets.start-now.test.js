// @vitest-environment happy-dom
// "Start workout" on a routine's row in Plan and on its page (components/StartSheets.jsx
// startRoutineNow): one tap starts that routine; with a workout running it starts nothing.
import { describe, it, expect, beforeEach, vi } from 'vitest'

const startFlow = vi.fn()
vi.mock('../sheets.jsx', () => ({ startFlow, menuSheet: vi.fn() }))

const { startRoutineNow } = await import('./StartSheets.jsx')
const { useStore } = await import('../store/useStore.js')
const { useUI } = await import('../store/useUI.js')

const R = { id: 'r1', name: 'Push', ex: [{ id: '0025', sets: 3, reps: 8 }] }

beforeEach(() => {
  startFlow.mockClear()
  useStore.setState(s => ({ S: { ...s.S, routines: [R], workouts: [], active: null, previewStart: false } }))
})

describe('starting a routine from where it is listed', () => {
  it('starts that routine alone', () => {
    expect(startRoutineNow('r1')).toBe(true)
    expect(startFlow).toHaveBeenCalledTimes(1)
    expect(startFlow).toHaveBeenCalledWith(['r1'])
  })
  it('starts nothing while a workout is running, and says why', () => {
    const toast = vi.fn()
    useUI.setState({ toast })
    useStore.setState(s => ({ S: { ...s.S, active: { id: 'a', entries: [] } } }))
    expect(startRoutineNow('r1')).toBe(false)
    expect(startFlow).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledTimes(1)
  })
})
