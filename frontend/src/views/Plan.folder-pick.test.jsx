// @vitest-environment happy-dom
// A folder whose routines carry a level and a variant shows a picker: choose a variant and a level,
// then start the routine for that choice. The choice is remembered on the device.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useStore } from '../store/useStore.js'
import Plan from './Plan.jsx'

const start = vi.hoisted(() => vi.fn())
vi.mock('../components/StartSheets.jsx', () => ({ startRoutineNow: start, startOrPreview: vi.fn() }))
vi.mock('react-router-dom', () => ({ useLocation: () => ({ search: '' }), useNavigate: () => vi.fn() }))
vi.mock('../sheets.jsx', () => ({
  dayAssignSheet: vi.fn(), starterPlanSheet: vi.fn(), confirmSheet: vi.fn(), menuSheet: vi.fn(),
  planHasRoutines: () => true, exportPlanFile: vi.fn(), printWholePlan: vi.fn(), importPlanFile: vi.fn(),
}))

const routine = (id, name, folder, variant, level) => ({ id, name, emoji: null, ex: [{ id: '0025' }], ...(folder ? { folder } : {}), ...(variant ? { variant } : {}), ...(level ? { level } : {}) })
let host, root
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  localStorage.clear()
  localStorage.setItem('gym_plan_view', 'routines')
  start.mockClear()
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
  useStore.setState(s => ({ S: { ...s.S, week: {}, dayPlan: {}, routines: [
    routine('u-l', 'Back upper light', 'Back', 'Upper', 'light'),
    routine('u-h', 'Back upper heavy', 'Back', 'Upper', 'heavy'),
    routine('l-m', 'Back lower medium', 'Back', 'Lower', 'medium'),
    routine('plain', 'Mobility'),
  ] }, user: null }))
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const mount = () => act(() => root.render(<Plan />))
const click = el => act(() => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
const pick = () => host.querySelector('[data-folder-pick]')
const chip = name => [...pick().querySelectorAll('.chip')].find(b => b.textContent === name)
const seg = name => [...pick().querySelectorAll('.seg button')].find(b => b.textContent === name)
const go = () => pick().querySelector('button.btn-primary, .btn.primary, button[class*="primary"]')

describe('the picker in a Plan folder', () => {
  it('shows only for a folder with leveled routines, and starts the routine for the choice', () => {
    mount()
    expect(host.querySelectorAll('[data-folder-pick]')).toHaveLength(1)
    expect(chip('Upper').getAttribute('aria-pressed')).toBe('true')
    // Upper has light and heavy: medium is not offered, the lightest is the nearest start.
    expect([...pick().querySelectorAll('.seg button')].map(b => b.textContent)).toEqual(['Light day', 'Heavy day'])
    click(seg('Heavy day'))
    click(go())
    expect(start).toHaveBeenCalledWith('u-h')
  })

  it('switches variant to the nearest level it has and remembers the choice', () => {
    mount()
    click(seg('Heavy day'))
    click(chip('Lower'))
    expect([...pick().querySelectorAll('.seg button')].map(b => b.textContent)).toEqual(['Medium day'])
    click(go())
    expect(start).toHaveBeenCalledWith('l-m')
    act(() => root.unmount())
    root = createRoot(host)
    mount()
    expect(chip('Lower').getAttribute('aria-pressed')).toBe('true')
  })
})
