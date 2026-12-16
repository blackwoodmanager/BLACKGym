// The bug button's draft: what is typed and the places marked, kept between the sheet and the
// marking layer (they are separate screens). It outlives both, so closing the sheet, or going off
// to mark a place, never costs the text; it is cleared only when a request has gone.
import { useSyncExternalStore } from 'react'

export const MAX_MARKS = 10
export const MAX_SHOTS = 8
// urgent: null follows the kind (a bug is urgent, an idea waits in the batch) until the owner flips it.
const fresh = () => ({ kind: 'bug', text: '', marks: [], shots: [], requestId: null, urgent: null })
let draft = fresh()
let shotSeq = 0
const subs = new Set()
const emit = () => subs.forEach(fn => fn())
const revoke = s => { try { if (s?.preview) URL.revokeObjectURL(s.preview) } catch { /* ignore */ } }

export const getDraft = () => draft
export const subscribeDraft = fn => { subs.add(fn); return () => subs.delete(fn) }
export const useDraft = () => useSyncExternalStore(subscribeDraft, getDraft)

export function setDraft(patch) { draft = { ...draft, ...patch }; emit() }
export function resetDraft() { draft.shots.forEach(revoke); draft = fresh(); emit() }

/** Adds a screenshot to the draft; returns its local key or null when full. */
export function addShot(shot) {
  if (draft.shots.length >= MAX_SHOTS) return null
  const key = 's' + (++shotSeq)
  draft = { ...draft, shots: [...draft.shots, { key, state: 'up', id: null, ...shot }] }
  emit()
  return key
}

/** Updates one screenshot if it is still in the draft (ignores late results after removal or reset). */
export function updateShot(key, patch) {
  if (!draft.shots.some(s => s.key === key)) return
  draft = { ...draft, shots: draft.shots.map(s => s.key === key ? { ...s, ...patch } : s) }
  emit()
}

/** Removes one screenshot and frees its preview URL. */
export function removeShot(key) {
  const gone = draft.shots.find(s => s.key === key)
  if (!gone) return
  revoke(gone)
  draft = { ...draft, shots: draft.shots.filter(s => s.key !== key) }
  emit()
}

/** Adds a place, numbered after the last one; false when the request is full. */
export function addMark(mark) {
  if (draft.marks.length >= MAX_MARKS) return false
  draft = { ...draft, marks: [...draft.marks, { ...mark, n: draft.marks.length + 1 }] }
  emit()
  return true
}

/** Takes a place out; the ones after it move up, so the numbers on screen and in the request stay 1, 2, 3. */
export function removeMark(n) {
  draft = { ...draft, marks: draft.marks.filter(m => m.n !== n).map((m, i) => ({ ...m, n: i + 1 })) }
  emit()
}

// The sheet starts the marking layer by an event: the layer is mounted for good (App.jsx) and the sheet is not.
export const MARKUP_EVENT = 'bg:markup-start'
export const startMarkup = () => window.dispatchEvent(new Event(MARKUP_EVENT))
