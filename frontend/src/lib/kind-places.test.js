import { describe, it, expect } from 'vitest'
import { addHomePlace, hasHomePlace } from './kind-places.js'
import { startKind, kindsOn, placeOfKind } from './workout-kind.js'

describe('a home place in one tap', () => {
  it('with no place yet, adds a gym too and keeps the gym the active one', () => {
    const S = { equipProfiles: [], routines: [], workouts: [] }
    const h = addHomePlace(S, { home: 'Home', gym: 'Gym' })
    expect(S.equipProfiles.map(p => [p.name, p.kind])).toEqual([['Gym', 'gym'], ['Home', 'home']])
    expect(S.activeEquipId).toBe(S.equipProfiles[0].id)
    expect(h.equipment).toEqual(['dumbbell'])
    expect(S.equipProfiles[0].equipment.length).toBeGreaterThan(10)
    // Sessions still start as gym, and home is a tap away.
    expect(startKind(S, [])).toBe('gym')
    expect(kindsOn(S)).toBe(true)
    expect(placeOfKind(S, 'home')).toBe(h)
  })
  it('beside existing places, adds only home and leaves the active one alone', () => {
    const S = { equipProfiles: [{ id: 'g1', name: 'Big gym', equipment: ['barbell'] }], activeEquipId: 'g1' }
    addHomePlace(S, { home: 'Home', gym: 'Gym' })
    expect(S.equipProfiles.map(p => p.name)).toEqual(['Big gym', 'Home'])
    expect(S.activeEquipId).toBe('g1')
  })
  it('does nothing when a home place exists', () => {
    const S = { equipProfiles: [{ id: 'h', name: 'Flat', kind: 'home' }] }
    expect(hasHomePlace(S)).toBe(true)
    expect(addHomePlace(S, { home: 'Home', gym: 'Gym' })).toBe(null)
    expect(S.equipProfiles).toHaveLength(1)
  })
})
