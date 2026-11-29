// Home workouts in an old history (lib/workout-kind.js kindReview): the ones whose name says
// home, and the routines with a house for an icon. Nothing changes kind before it is confirmed
// here; each can be switched off first. Shown on Home while there is something to ask.
import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, tn } from '../lib/i18n.js'
import { fmtDate } from '../lib/format.js'
import { kindReview, applyKindReview, KIND_HOME } from '../lib/workout-kind.js'
import { stampWorkout } from '../lib/sync-merge.js'
import { glyphOf } from '../lib/glyphs.js'
import { Button, Row, Switch } from './ui.jsx'
import CardHead from './CardHead.jsx'
import { KindTag } from './KindTag.jsx'

// "Not now" holds until the app is opened again; the answer itself is kept with the entries.
let later = false

function Review({ close }) {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const asked = kindReview(S)
  const [off, setOff] = useState(() => new Set())
  const flip = key => setOff(s => { const n = new Set(s); n.has(key) ? n.delete(key) : n.add(key); return n })
  const confirm = () => {
    const home = asked.workouts.filter(w => !off.has('w' + w.id)).map(w => w.id)
    const homeRoutines = asked.routines.filter(r => !off.has('r' + r.id)).map(r => r.id)
    update(s => { applyKindReview(s, { home, homeRoutines }, stampWorkout) })
    close()
    useUI.getState().toast(tn('{0} home workout marked.', '{0} home workouts marked.', home.length))
  }
  return <div className="kind-review">
    <h3 style={{ marginBottom: 2 }}>{t('Home workouts')}</h3>
    <div className="muted small" style={{ marginBottom: 12 }}>{t('These look like they were done at home. Confirm, and home gets its own colour, history and stats. Switch off any that were at the gym.')}</div>
    {asked.workouts.length > 0 && <div className="list" style={{ marginBottom: 14 }}>
      {asked.workouts.map(w => <Row key={'w' + w.id} icon="house" iconTint="var(--kind-home)" title={w.name || t('Workout')} subtitle={fmtDate(w.d, true)}>
        <Switch checked={!off.has('w' + w.id)} onChange={() => flip('w' + w.id)} /></Row>)}
    </div>}
    {asked.routines.length > 0 && <>
      <h4 className="sec">{t('Routines')}</h4>
      <div className="list" style={{ marginBottom: 14 }}>
        {asked.routines.map(r => <Row key={'r' + r.id} icon={glyphOf(r.emoji)} iconTint="var(--kind-home)" title={r.name}>
          <Switch checked={!off.has('r' + r.id)} onChange={() => flip('r' + r.id)} /></Row>)}
      </div>
    </>}
    <Button variant="primary" icon="check" onClick={confirm}>{t('Confirm')}</Button>
    <div style={{ height: 8 }} />
    <Button variant="ghost" className="dim" onClick={() => { later = true; close() }}>{t('Not now')}</Button>
  </div>
}
export const kindReviewSheet = () => useUI.getState().openSheet(close => <Review close={close} />)

/** Home's card: only while the history holds something that looks like home and was not answered. */
export function KindReviewCard({ S }) {
  const [, bump] = useState(0)
  const asked = kindReview(S)
  const n = asked.workouts.length + asked.routines.length
  if (!n || later) return null
  return <div className="card" data-kind-review>
    <CardHead icon="house" title={t('Home workouts')} />
    <div className="small muted" style={{ marginBottom: 10 }}><KindTag kind={KIND_HOME} word={false} /> {tn('{0} entry looks like a home workout. Keep home apart from the gym?', '{0} entries look like home workouts. Keep home apart from the gym?', n)}</div>
    <div className="row" style={{ gap: 8 }}>
      <Button size="sm" variant="tinted" onClick={kindReviewSheet}>{t('Review')}</Button>
      <Button size="sm" variant="ghost" className="dim" onClick={() => { later = true; bump(x => x + 1) }}>{t('Not now')}</Button>
    </div>
  </div>
}
