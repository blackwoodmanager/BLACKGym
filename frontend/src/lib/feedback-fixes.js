// The "My fixes" list, kept for the whole app: the screen shows it, and the bug tab's dot and the
// sheet's badge count what in it waits for the owner. One copy, refreshed when asked: the screen
// every 30 seconds while it is open, the rest when the app comes back to the front.
import { useSyncExternalStore } from 'react'
import { listFixes } from './feedback.js'

let state = { items: null, release: null, error: false, loading: false, at: 0 }
const subs = new Set()
const set = patch => { state = { ...state, ...patch }; subs.forEach(fn => fn()) }

export const getFixes = () => state
export const subscribeFixes = fn => { subs.add(fn); return () => subs.delete(fn) }
export const useFixes = () => useSyncExternalStore(subscribeFixes, getFixes)
export const _resetFixesForTests = () => { state = { items: null, release: null, error: false, loading: false, at: 0 }; subs.clear() }

let inflight = null
/** Fetches the list. Two asks at once share one call; a failure keeps the list that was there and says so. */
export function refreshFixes(get = listFixes, now = Date.now) {
  if (inflight) return inflight
  set({ loading: true })
  // A plain list is fine too (no batch release then).
  inflight = get().then(r => { set({ items: Array.isArray(r) ? r : r.items, release: Array.isArray(r) ? null : r.release, error: false, loading: false, at: now() }) })
    .catch(() => { set({ error: true, loading: false }) })
    .finally(() => { inflight = null })
  return inflight
}
