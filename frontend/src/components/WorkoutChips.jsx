import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { exOr } from '../lib/exercises.js'
import { exerciseNameText } from '../lib/format.js'
import { exerciseChips, chipDragStep } from '../lib/exercise-chips.js'
import { revealChip } from '../lib/use-sheet-keyboard.js'
import { t } from '../lib/i18n.js'

// The chip row at the top of a running workout (#323, the "coloured dots" of #163): one numbered
// chip per exercise, a superset as one chip, filled in as far as its work sets are ticked (the fill
// rises and falls with them), so the state reads without the colour too. The current one wears the accent ring. A tap jumps
// there; what "there" means is the view's call (onPick), since Cards, List and Focus each go to
// an exercise differently.
//
// The row has one fixed height whatever happens in it, so ticking a set or typing a weight never
// moves the page under your thumb, and it scrolls sideways on its own (the .chips strip rules in
// index.css), never the page.
//
// Hold a chip for a moment and it lifts; slide it left or right to move that exercise (or
// superset) along the queue (onMove(chip, ±1), one place per call). A quick swipe still scrolls
// the strip and a tap still picks.
// Functions, so each word is a literal t() call the string checks can see.
const STATE_WORD = { done: () => t('Finished'), partial: () => t('Started'), todo: () => t('Not started yet') }

const HOLD_MS = 320      // how long a press waits before it becomes a drag
const SLOP = 6           // px of travel inside that wait that makes it a scroll, not a hold
const EDGE = 32          // px from the strip's edge where a drag starts to scroll it

export default function WorkoutChips({ entries, cur, onPick, onMove }) {
  const strip = useRef(null)
  const chips = exerciseChips(entries, cur)
  const chipsRef = useRef(chips)
  chipsRef.current = chips
  const moveRef = useRef(onMove)
  moveRef.current = onMove
  // Row position of the chip being dragged (null when none). State for the lift styling, a ref
  // for the handlers, which run between renders.
  const [lifted, setLifted] = useState(null)
  const drag = useRef({ timer: 0, raf: 0, id: null, ord: null, x: 0, y: 0, x0: 0, y0: 0, active: false, busy: false, justDragged: false })
  const curKey = chips.find(c => c.current)?.key
  // Keep the current chip in view along the strip, as the filter strips do (useRevealActiveChip):
  // after a tap, a swipe to the next card, or the marker moving on. Only the strip scrolls.
  useEffect(() => {
    const el = strip.current
    const chip = el?.querySelector?.('[aria-current]')
    if (chip) revealChip(el, chip)
  }, [curKey, chips.length])
  // Every render is the moment a step has landed: the next one may go.
  useEffect(() => { drag.current.busy = false })
  // A held chip must not let the page scroll under the finger: a touchmove is only cancellable
  // from a non-passive listener, and React's are passive.
  useEffect(() => {
    const el = strip.current
    if (!el) return undefined
    const stop = e => { if (drag.current.active && e.cancelable) e.preventDefault() }
    el.addEventListener('touchmove', stop, { passive: false })
    return () => el.removeEventListener('touchmove', stop)
  }, [chips.length > 0])
  useEffect(() => () => { const d = drag.current; clearTimeout(d.timer); if (d.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(d.raf) }, [])

  const end = () => {
    const d = drag.current
    clearTimeout(d.timer)
    if (d.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(d.raf)
    const el = strip.current
    if (d.active) {
      d.justDragged = true
      setTimeout(() => { d.justDragged = false }, 0)
      if (el) delete el.dataset.reordering
    }
    try { if (el && d.id != null) el.releasePointerCapture?.(d.id) } catch { /* already gone */ }
    d.active = false; d.id = null; d.ord = null; d.busy = false
    setLifted(null)
  }

  // One animation frame: scroll the strip when the finger sits at its edge, and take one swap
  // step if the finger has passed the neighbour's centre. One step per render (busy), so the
  // measurements below are always of the row as it now is.
  const tick = () => {
    const d = drag.current
    const el = strip.current
    if (!d.active || !el) return
    const box = el.getBoundingClientRect()
    if (d.x < box.left + EDGE) el.scrollLeft -= Math.ceil((box.left + EDGE - d.x) / 4)
    else if (d.x > box.right - EDGE) el.scrollLeft += Math.ceil((d.x - (box.right - EDGE)) / 4)
    if (!d.busy && d.ord != null) {
      const rects = [...el.querySelectorAll('.wchip')].map(c => c.getBoundingClientRect())
      const step = chipDragStep(rects, d.ord, d.x)
      const chip = chipsRef.current[d.ord]
      if (step && chip && moveRef.current) {
        d.busy = true
        d.ord += step
        setLifted(d.ord)
        moveRef.current(chip, step)
        // No render follows a refused move (an edge, a running set timer): do not wait for one.
        setTimeout(() => { d.busy = false }, 90)
      }
    }
    d.raf = requestAnimationFrame(tick)
  }

  const onPointerDown = e => {
    if (!moveRef.current || (e.button != null && e.button !== 0)) return
    const node = e.target?.closest?.('.wchip')
    if (!node) return
    const ord = [...strip.current.querySelectorAll('.wchip')].indexOf(node)
    if (ord < 0) return
    const d = drag.current
    clearTimeout(d.timer)
    d.id = e.pointerId; d.x = d.x0 = e.clientX; d.y0 = e.clientY; d.ord = ord; d.active = false
    d.timer = setTimeout(() => {
      d.active = true
      strip.current.dataset.reordering = ''
      try { strip.current.setPointerCapture?.(d.id) } catch { /* the pointer is gone */ }
      try { navigator.vibrate?.(12) } catch { /* no haptics here */ }
      setLifted(d.ord)
      d.raf = requestAnimationFrame(tick)
    }, HOLD_MS)
  }
  const onPointerMove = e => {
    const d = drag.current
    if (e.pointerId !== d.id) return
    d.x = e.clientX
    if (!d.active && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > SLOP) {
      clearTimeout(d.timer)   // moved before the hold was up: a scroll, leave it alone
      d.id = null
    }
  }
  const onPointerEnd = e => { if (e.pointerId === drag.current.id) end() }

  if (!chips.length) return null
  return <nav ref={strip} className="chips wchips" aria-label={t('Exercises in this workout')}
    onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}
    onLostPointerCapture={onPointerEnd} onContextMenu={e => { if (onMove) e.preventDefault() }}>
    {chips.map((c, ord) => {
      const names = c.unit.map(idx => exerciseNameText(exOr(entries[idx].id))).join(' + ')
      const label = c.unit.length > 1
        ? t('Superset {0}: {1} ({2})', c.n, names, STATE_WORD[c.state]())
        : t('Exercise {0}: {1} ({2})', c.n, names, STATE_WORD[c.state]())
      return <button key={c.key} type="button" className={'wchip ' + c.state + (c.current ? ' cur' : '') + (lifted === ord ? ' lift' : '')}
        data-unit-key={c.key} aria-current={c.current ? 'step' : undefined} aria-label={label} title={names}
        style={{ '--f': c.fill }} onClick={() => { if (!drag.current.justDragged) onPick(c) }}>
        <span>{c.n}</span>{c.unit.length > 1 && <Icon name="link" />}
      </button>
    })}
  </nav>
}
