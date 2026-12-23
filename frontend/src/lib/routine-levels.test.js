// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { cleanVariant, levelOf, variantsOf, pickerOf, routineFor, settle, lastPick, rememberPick } from './routine-levels.js'

const r = (id, folder, variant, level) => ({ id, name: id, ex: [], folder, ...(variant ? { variant } : {}), ...(level ? { level } : {}) })
const list = [
  r('a', 'Back', 'Upper', 'heavy'), r('b', 'Back', 'Upper', 'light'), r('c', 'Back', 'Lower', 'medium'),
  r('d', 'Back', undefined, 'medium'), r('e', 'Back'), r('f', 'Chest', 'Upper', 'heavy'),
]

describe('routine levels and variants', () => {
  beforeEach(() => { try { localStorage.clear() } catch (e) { /* none */ } })
  it('cleans a typed variant and ignores an unknown level', () => {
    expect(cleanVariant('  Upper   back ')).toBe('Upper back')
    expect(cleanVariant('x'.repeat(80))).toHaveLength(40)
    expect(levelOf({ level: 'heavy' })).toBe('heavy')
    expect(levelOf({ level: 'extreme' })).toBe('')
    expect(levelOf({})).toBe('')
  })
  it('lists the variants in order of first use, matched without case', () => {
    expect(variantsOf([r('a', 'B', 'Upper'), r('b', 'B', 'upper'), r('c', 'B', 'Lower'), r('d', 'B')])).toEqual(['Upper', 'Lower'])
  })
  it('offers only the folder, only routines with a level, lightest level first', () => {
    const p = pickerOf(list, 'back')
    expect(p.variants).toEqual([
      { name: '', levels: ['medium'] },
      { name: 'Upper', levels: ['light', 'heavy'] },
      { name: 'Lower', levels: ['medium'] },
    ])
    expect(pickerOf(list, 'Legs')).toBeNull()
    expect(pickerOf([r('x', 'Back')], 'Back')).toBeNull()
  })
  it('finds the routine for a choice', () => {
    expect(routineFor(list, 'Back', 'upper', 'heavy').id).toBe('a')
    expect(routineFor(list, 'Back', '', 'medium').id).toBe('d')
    expect(routineFor(list, 'Back', 'Lower', 'heavy')).toBeUndefined()
    expect(routineFor(list, 'Chest', 'Upper', 'heavy').id).toBe('f')
  })
  it('settles a wanted choice onto one that exists', () => {
    const p = pickerOf(list, 'Back')
    expect(settle(p, { variant: 'Upper', level: 'heavy' })).toEqual({ variant: 'Upper', level: 'heavy' })
    expect(settle(p, { variant: 'Lower', level: 'heavy' })).toEqual({ variant: 'Lower', level: 'medium' })
    expect(settle(p, { variant: 'Gone', level: 'light' })).toEqual({ variant: '', level: 'medium' })
    expect(settle(p, {})).toEqual({ variant: '', level: 'medium' })
    expect(settle(null, {})).toBeNull()
    const two = pickerOf([r('a', 'B', 'U', 'light'), r('b', 'B', 'U', 'heavy')], 'B')
    expect(settle(two, { variant: 'U', level: 'medium' })).toEqual({ variant: 'U', level: 'light' })
  })
  it('remembers the last choice per folder on this device', () => {
    expect(lastPick('Back')).toEqual({})
    rememberPick('Back', { variant: 'Upper', level: 'heavy' })
    expect(lastPick('back')).toEqual({ variant: 'Upper', level: 'heavy' })
    expect(lastPick('Chest')).toEqual({})
  })
})
