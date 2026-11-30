// @vitest-environment happy-dom
// Home and gym apart in Stats (lib/stats-scope.js): the switch, Gym without home workouts, Home
// in reps, and All as counters with no load, record or 1RM anywhere on the page.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
vi.mock('../lib/api.js', async importOriginal => ({ ...(await importOriginal()), api: vi.fn(() => Promise.resolve({})) }))

const { default: Stats } = await import('./Stats.jsx')
const { useStore } = await import('../store/useStore.js')
const { setLang } = await import('../lib/i18n.js')
const { pickStatsScope } = await import('../lib/stats-scope.js')
const { EXDB } = await import('../lib/exercises-data.js')

const BENCH = EXDB.find(e => /barbell bench press/i.test(e.n) && e.eq === 'barbell').id
const PUSHUP = EXDB.find(e => /^push-up$/i.test(e.n))?.id || EXDB.find(e => /push-up/i.test(e.n) && e.eq === 'body weight').id
const set = (r, w = 0) => ({ r, w, done: true })
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) }
const wk = (id, n, name, entries, extra = {}) => ({ id, d: day(n), start: Date.parse(day(n) + 'T10:00:00Z'), end: Date.parse(day(n) + 'T10:40:00Z'), name, routineIds: [], entries, ...extra })
const workouts = [
  wk('g1', 9, 'Gym push', [{ id: BENCH, sets: [set(5, 100), set(5, 100)], target: { mode: 'reps' } }]),
  wk('g2', 5, 'Gym push', [{ id: BENCH, sets: [set(5, 105), set(5, 105)], target: { mode: 'reps' } }], { prs: [BENCH] }),
  wk('h1', 3, 'Home push-ups', [{ id: PUSHUP, sets: [set(20), set(20), set(18)], target: { mode: 'reps' } }], { kind: 'home' }),
  wk('h2', 2, 'Home push-ups', [{ id: PUSHUP, sets: [set(22), set(20)], target: { mode: 'reps' } }], { kind: 'home' }),
]

let host, root
const mount = async () => {
  host = document.createElement('div'); document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => { root.render(<MemoryRouter><Stats /></MemoryRouter>) })
}
const seg = label => [...host.querySelectorAll('.stats-scope .seg button')].find(b => b.textContent.trim() === label)
const pick = async label => { await act(async () => { seg(label).click() }) }

beforeEach(() => {
  setLang('en')
  pickStatsScope(null)
  useStore.setState(s => ({ S: { ...s.S, unit: 'kg', workouts, routines: [], equipProfiles: [], bodyweight: [], active: null } }))
})
afterEach(() => { act(() => root?.unmount()); host?.remove(); host = root = null })

describe('Stats, home and gym apart', () => {
  it('has no switch while every workout is a gym workout', async () => {
    useStore.setState(s => ({ S: { ...s.S, workouts: workouts.filter(w => w.kind !== 'home') } }))
    await mount()
    expect(host.querySelector('.stats-scope')).toBe(null)
    expect(host.querySelector('[data-stats-all]')).toBe(null)
  })

  it('opens on Gym, which counts not one home workout', async () => {
    await mount()
    expect(host.querySelector('[data-stats-scope]').dataset.statsScope).toBe('gym')
    const tiles = [...host.querySelectorAll('.kpis .tile')]
    expect(tiles.find(x => x.querySelector('.l').textContent === 'Workouts').querySelector('.v').textContent).toBe('2')
    expect(host.querySelector('[data-home-overview]')).toBe(null)
    expect(host.textContent).not.toContain('Home push-ups')
  })

  it('the activity map shows the home days too, in their own colour, on Gym and on Home', async () => {
    const cell = d => [...host.querySelectorAll('.hm-grid .hm-c')].find(c => (c.getAttribute('title') || '').startsWith(d))
    await mount()
    expect(cell(day(3)).dataset.kind).toBe('home')
    expect(cell(day(2)).dataset.kind).toBe('home')
    expect(cell(day(5)).dataset.kind).toBe('gym')
    expect(cell(day(3)).classList.contains('l0')).toBe(false)
    expect(cell(day(3)).getAttribute('title')).not.toMatch(/\b0 kg/)
    expect(host.querySelector('[data-kind-legend]')).not.toBe(null)
    await pick('At home')
    expect(cell(day(9)).dataset.kind).toBe('gym')
    expect(cell(day(2)).dataset.kind).toBe('home')
  })

  it('Home is its own set, led by reps, and a push-up never reads 0 kg', async () => {
    await mount()
    await pick('At home')
    expect(host.querySelector('[data-stats-scope]').dataset.statsScope).toBe('home')
    const card = host.querySelector('[data-home-overview]')
    expect(card).not.toBe(null)
    expect(card.textContent).toContain('100 reps')        // 58 + 42, all time
    expect(card.querySelector('[data-home-best]').textContent).toContain('22 reps')
    expect(card.textContent).not.toMatch(/\b0 kg/)
    const tiles = [...host.querySelectorAll('.kpis .tile')]
    expect(tiles.find(x => x.querySelector('.l').textContent === 'Workouts').querySelector('.v').textContent).toBe('2')
    expect(host.textContent).not.toContain('Gym push')
  })

  it('All is counters only: no volume, no record, no 1RM, no progress chart', async () => {
    await mount()
    await pick('All')
    const page = host.querySelector('[data-stats-all]')
    expect(page).not.toBe(null)
    expect([...page.querySelectorAll('[data-stats-counters] .l')].map(x => x.textContent)).toEqual(['Workouts', 'Sets', 'Minutes', 'Days per week'])
    expect(page.querySelector('[data-stats-counters] .v').textContent).toBe('4')
    // Both kinds are listed together…
    expect(page.textContent).toContain('Gym push')
    expect(page.textContent).toContain('Home push-ups')
    // …and nothing on the page weighs one against the other (R7).
    const text = host.textContent
    expect(text).not.toMatch(/\d\s?(kg|lb)\b/)
    expect(text).not.toMatch(/1RM|\bPR\b|Lifted in total|Exercise progress|Best:/)
    expect(host.querySelector('[data-lifetime-volume]')).toBe(null)
    expect(host.querySelector('.chart')).toBe(null)
    expect([...host.querySelectorAll('.hm-c')].some(c => /kg|lb/.test(c.getAttribute('title') || ''))).toBe(false)
  })
})
