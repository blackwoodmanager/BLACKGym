// Levels and variants inside a folder (Plan). A folder is a muscle group ("Back"). Inside it,
// two optional names on a routine pick one workout: `level` (light, medium or heavy: the same
// exercises with their own weights) and `variant` (a named set of exercises: "Lower back",
// "Upper back"). Every combination is a routine of its own, so each one keeps its own weights
// and history; the picker only chooses which routine starts. A routine without the keys is
// unchanged, and an older app keeps the keys as it keeps any other it does not know.
import { cleanFolder, folderOf } from './routine-folders.js'

export const LEVELS = ['light', 'medium', 'heavy']
export const VARIANT_MAX = 40

/** A typed variant name as it is stored: trimmed, single spaces, at most VARIANT_MAX; '' for none. */
export function cleanVariant(v) {
  return cleanFolder(v).slice(0, VARIANT_MAX)
}

export const variantOf = r => cleanVariant(r?.variant)
export const levelOf = r => (LEVELS.includes(r?.level) ? r.level : '')

/** The variants used by the routines of a folder, in the order they first appear. */
export function variantsOf(routines) {
  const seen = []
  for (const r of routines || []) {
    const v = variantOf(r)
    if (v && !seen.some(x => x.toLowerCase() === v.toLowerCase())) seen.push(v)
  }
  return seen
}

/** The routines of one folder that carry a level: these are what the picker chooses from. */
export function pickable(routines, folder) {
  const key = cleanFolder(folder).toLowerCase()
  return (routines || []).filter(r => folderOf(r).toLowerCase() === key && levelOf(r))
}

/**
 * What the picker offers for a folder: its variants (`['']` when none is named, so one unnamed
 * set still works) and, for each, the levels that have a routine, lightest first. Null when the
 * folder has no routine with a level, so Plan shows no picker.
 */
export function pickerOf(routines, folder) {
  const list = pickable(routines, folder)
  if (!list.length) return null
  const names = variantsOf(list)
  const hasUnnamed = list.some(r => !variantOf(r))
  const variants = [...(hasUnnamed ? [''] : []), ...names].map(name => ({
    name,
    levels: LEVELS.filter(l => list.some(r => levelOf(r) === l && variantOf(r).toLowerCase() === name.toLowerCase())),
  }))
  return { variants }
}

/** The routine for a choice, or undefined. The first one in list order wins a tie. */
export function routineFor(routines, folder, variant, level) {
  const v = cleanVariant(variant).toLowerCase()
  return pickable(routines, folder).find(r => levelOf(r) === level && variantOf(r).toLowerCase() === v)
}

/**
 * A choice that exists: the wanted variant and level when they are there, else the nearest. A
 * variant that is gone falls back to the first; a level the variant lacks falls back to the
 * wanted one's neighbour (medium, then the lighter, then the heavier), else its first level.
 */
export function settle(picker, want = {}) {
  if (!picker) return null
  const v = picker.variants.find(x => x.name.toLowerCase() === cleanVariant(want.variant).toLowerCase()) || picker.variants[0]
  const have = v.levels
  const level = have.includes(want.level) ? want.level : have.includes('medium') ? 'medium' : have[0]
  return { variant: v.name, level }
}

const KEY = 'og_plan_picks'
function readPicks() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {} } catch (e) { return {} }
}
/** What was last chosen in a folder on this device (its own, like which folders are open). */
export function lastPick(folder) {
  const v = readPicks()[cleanFolder(folder).toLowerCase()]
  return v && typeof v === 'object' ? { variant: String(v.variant ?? ''), level: String(v.level ?? '') } : {}
}
export function rememberPick(folder, pick) {
  const all = readPicks()
  all[cleanFolder(folder).toLowerCase()] = { variant: pick.variant, level: pick.level }
  try { localStorage.setItem(KEY, JSON.stringify(all)) } catch (e) { /* not remembered then */ }
}
