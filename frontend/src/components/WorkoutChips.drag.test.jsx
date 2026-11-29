// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import WorkoutChips from './WorkoutChips.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const entry = id => ({ id, sets: [{ w: 10, r: 5, done: false }] })
const wait = ms => act(async () => { await new Promise(r => setTimeout(r, ms)) })
const fire = (el, type, props = {}) => act(() => {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(e, { pointerId: 1, button: 0, clientY: 10, ...props })
  el.dispatchEvent(e)
})

let host, root
// Three chips 28 wide with 6 between them: centres at 14, 48, 82.
const lay = () => host.querySelectorAll('.wchip').forEach((c, i) => {
  c.getBoundingClientRect = () => ({ left: i * 34, right: i * 34 + 28, top: 0, bottom: 28, width: 28, height: 28 })
})
const strip = () => host.querySelector('nav')

beforeEach(() => {
  host = document.createElement('div'); document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const mount = (props = {}) => {
  const onPick = vi.fn(), onMove = vi.fn()
  act(() => root.render(<WorkoutChips entries={[entry('a'), entry('b'), entry('c')]} cur={0} onPick={onPick} onMove={onMove} {...props} />))
  lay()
  return { onPick, onMove }
}

describe('WorkoutChips drag to re-order', () => {
  it('a held chip dragged past its neighbour asks for one move to the right, then another', async () => {
    const { onMove, onPick } = mount()
    const chips = host.querySelectorAll('.wchip')
    fire(chips[0], 'pointerdown', { clientX: 14 })
    await wait(360)
    expect(chips[0].classList.contains('lift')).toBe(true)
    expect(strip().hasAttribute('data-reordering')).toBe(true)
    fire(strip(), 'pointermove', { clientX: 60 })
    await wait(60)
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove.mock.calls[0][1]).toBe(1)
    expect(onMove.mock.calls[0][0].unit).toEqual([0])
    // the row now reads: b, a, c; a is the second chip and the finger goes on to the third
    fire(strip(), 'pointermove', { clientX: 90 })
    await wait(160)
    expect(onMove).toHaveBeenCalledTimes(2)
    expect(onMove.mock.calls[1][1]).toBe(1)
    fire(strip(), 'pointerup', { clientX: 90 })
    expect(strip().hasAttribute('data-reordering')).toBe(false)
    // the release is not a tap on a chip
    act(() => { chips[2].click() })
    expect(onPick).not.toHaveBeenCalled()
    await wait(10)
    act(() => { chips[2].click() })
    expect(onPick).toHaveBeenCalledTimes(1)
  })

  it('a drag to the left moves the chip left', async () => {
    const { onMove } = mount()
    const chips = host.querySelectorAll('.wchip')
    fire(chips[2], 'pointerdown', { clientX: 82 })
    await wait(360)
    fire(strip(), 'pointermove', { clientX: 40 })
    await wait(60)
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove.mock.calls[0][1]).toBe(-1)
    expect(onMove.mock.calls[0][0].unit).toEqual([2])
    fire(strip(), 'pointerup', {})
  })

  it('moving before the hold is up is a scroll: nothing lifts, nothing moves', async () => {
    const { onMove } = mount()
    const chips = host.querySelectorAll('.wchip')
    fire(chips[0], 'pointerdown', { clientX: 14 })
    fire(strip(), 'pointermove', { clientX: 40 })
    await wait(380)
    expect(chips[0].classList.contains('lift')).toBe(false)
    expect(strip().hasAttribute('data-reordering')).toBe(false)
    fire(strip(), 'pointermove', { clientX: 90 })
    await wait(60)
    expect(onMove).not.toHaveBeenCalled()
  })

  it('a plain tap still picks the chip, and no onMove means no drag at all', async () => {
    const { onPick } = mount({ onMove: undefined })
    const chips = host.querySelectorAll('.wchip')
    fire(chips[1], 'pointerdown', { clientX: 48 })
    await wait(360)
    expect(chips[1].classList.contains('lift')).toBe(false)
    fire(strip(), 'pointerup', {})
    act(() => { chips[1].click() })
    expect(onPick).toHaveBeenCalledTimes(1)
  })
})
