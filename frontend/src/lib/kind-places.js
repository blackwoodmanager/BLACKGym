// A place for home, in one tap (lib/workout-kind.js): an equipment profile of kind 'home'.
//
// A place says where you are, and the kind of a session follows it. With no place at all there
// would be nothing to say "I am at the gym" with once home exists, so the first home place comes
// with a gym beside it: the gym takes everything (it is where you trained so far) and stays the
// active one, home starts with dumbbells and whatever needs no equipment.
import { newProfile, ALL_EQUIPMENT, ACC_V } from './equipment.js'
import { KIND_HOME, KIND_GYM, placeKind } from './workout-kind.js'

const list = v => (Array.isArray(v) ? v : [])

/** Whether a home place exists. */
export const hasHomePlace = S => list(S?.equipProfiles).some(p => p && placeKind(p) === KIND_HOME)

/**
 * Adds a home place named `home` (and, when there is no place yet, a gym named `gym`, made the
 * active one). Mutates S (inside an update); returns the home place, or null when there is one.
 */
export function addHomePlace(S, { home, gym }) {
  if (hasHomePlace(S)) return null
  if (!Array.isArray(S.equipProfiles)) S.equipProfiles = []
  if (!S.equipProfiles.some(p => p && p.id != null)) {
    const g = newProfile(gym)
    g.equipment = [...ALL_EQUIPMENT]
    g.accV = ACC_V
    g.kind = KIND_GYM
    S.equipProfiles.push(g)
    if (!S.activeEquipId) S.activeEquipId = g.id
  }
  const h = newProfile(home)
  h.equipment = ['dumbbell']
  h.accV = ACC_V
  h.kind = KIND_HOME
  S.equipProfiles.push(h)
  return h
}
