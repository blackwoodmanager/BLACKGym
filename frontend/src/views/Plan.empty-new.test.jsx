// @vitest-environment happy-dom
// Home's "Build my own plan" lands on the Schedule. With no routines it said "Make one, or grab the
// starter plan" and only offered the starter plan: the way to make one was a tab away (QA 1.4.5).
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Plan from './Plan.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => {
  const state = { S: null }
  state.snapshot = () => ({
    S: state.S,
    user: null,
    update: mut => { const next = structuredClone(state.S); mut(next); state.S = next },
  })
  return state
})
vi.mock('../store/useStore.js', () => {
  const useStore = selector => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../lib/mobile.js', () => ({ MOBILE: false, isAndroid: () => Promise.resolve(false), shareExport: vi.fn(), syncReminder: vi.fn() }))
vi.mock('../sheets.jsx', () => ({ starterPlanSheet: vi.fn(), dayAssignSheet: vi.fn() }))

let host, root
const mountPlan = path => {
  const router = createMemoryRouter([
    { path: '/plan', element: <Plan /> },
    { path: '/plan/r/:id', element: null },
  ], { initialEntries: [path] })
  act(() => root.render(<RouterProvider router={router} />))
  return router
}

beforeEach(() => {
  mocks.S = { unit: 'kg', workouts: [], exWeights: {}, week: {}, dayPlan: {}, routines: [] }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('Plan with no routines', () => {
  it('offers New routine right in the empty state, and it opens the new routine\'s editor', () => {
    const router = mountPlan('/plan')
    const empty = host.querySelector('.plan-empty')
    const labels = [...empty.querySelectorAll('button')].map(b => b.textContent.trim())
    expect(labels).toEqual(['Load starter plan', 'New routine'])
    act(() => [...empty.querySelectorAll('button')][1].click())
    expect(mocks.S.routines.length).toBe(1)
    expect(mocks.S.routines[0].ex).toEqual([])
    expect(router.state.location.pathname).toBe('/plan/r/' + mocks.S.routines[0].id)
  })
})

describe('Plan leg day', () => {
  it('opens the level picker from the Plan button', () => {
    const router = mountPlan('/plan')
    const choose = [...host.querySelectorAll('button')].find(b => b.textContent.includes('Выбрать режим'))
    act(() => choose.click())
    expect(router.state.location.search).toBe('?legs=1')
    expect(host.querySelector('section h3')?.textContent).toBe('Ноги без приседа')
  })

  it('shows the level picker when arriving by a direct link', () => {
    mountPlan('/plan?legs=1')
    const card = host.querySelector('section')
    expect(card.querySelector('h3').textContent).toBe('Ноги без приседа')
    expect([...card.querySelectorAll('button')].map(b => b.textContent.trim())).toEqual([
      'Light', 'Medium', 'Hard', 'Начать · Light',
    ])
  })
})
