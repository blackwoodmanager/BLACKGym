import { homePushups, levels, pushupReps, withPushups } from '../lib/home-pushups.js'
import { favRoutinesFirst, isFavRoutine } from '../lib/routine-favs.js'
import Icon from './Icon.jsx'
import { useMemo, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { startFlow, menuSheet } from '../sheets.jsx'
import { t, tn, exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'
import { exCount, todayISO, DAYN, fmtDaysAgo } from '../lib/format.js'
import { setLabel } from '../lib/history.js'
import { isWarmupRow } from '../lib/workout-model.js'
import { buildCombinedEntries, deriveSessionName } from '../lib/session-merge.js'
import { daySessionsStatus } from '../lib/day-sessions.js'
import { exOr } from '../lib/exercises.js'
import { speedUnitOf } from '../lib/speed.js'
import { glyphOf } from '../lib/glyphs.js'
import { leftoversBefore } from '../lib/leftovers.js'
import { Button, Row } from './ui.jsx'
import MiniBodyMap from './MiniBodyMap.jsx'
import { kindsOn, startKind, kindColor, kindView, placeOfKind } from '../lib/workout-kind.js'
import { gymLabel, activeGym } from '../lib/gym-inventory.js'
import { KindSwitch, KindTag, kindLabel } from './KindTag.jsx'

const ui = () => useUI.getState()
const S = () => useStore.getState().S

// Settings → Workout → "Preview before starting" (#976): a planned session opens on what it
// holds, with Start at its foot, instead of starting on the tap. Off (the default) starts at once,
// the way it always did. Every start of a planned session goes through here.
// `opts.kind` (lib/workout-kind.js): home or gym, when the start picker's switch said so; without
// it the routine's own kind, else the active place's, decides.
export function startOrPreview(routineIds, opts = {}) {
  const ids = [].concat(routineIds || [])
  // #985: the last session ended before its routine did. Asked once per such session, then the
  // answer is remembered (S.leftoverSeen) and Start goes back to one tap.
  const left = ids.length ? leftoversBefore(S(), todayISO(), ids) : null
  if (left) return askLeftovers(left, ids, opts)
  const pushups = ids.length === 1 && homePushups(S().routines?.find(r => r.id === ids[0]))
  if ((pushups && !opts.pushupLevel) || (S().previewStart === true && ids.length)) { previewSheet(ids, opts); return }
  if (Object.keys(opts).length) startFlow(ids, opts); else startFlow(ids)
}

/**
 * Starts one routine now, from wherever it is listed (Plan's row, the routine's own page). With a
 * workout already running it says so and starts nothing: starting would replace that session.
 * False when nothing was started.
 */
export function startRoutineNow(id, opts = {}) {
  if (S().active) { ui().toast(t('Finish the current workout first.')); return false }
  startOrPreview([id], opts)
  return true
}

const answered = left => useStore.getState().update(s => { s.leftoverSeen = left.key })
const leftFrom = left => t('From {0}, {1}', deriveSessionName(left.routines.map(r => r.name)), fmtDaysAgo(left.d))
/** Starts the leftovers first, then `ids` (today's plan, or nothing). */
export function startWithLeftovers(left, ids = [], opts = {}) {
  answered(left)
  const next = { ...opts, lead: left }
  if (ids.length === 1 && homePushups(S().routines?.find(r => r.id === ids[0]))) return previewSheet(ids, next)
  startFlow(ids, next)
}
function askLeftovers(left, ids, opts = {}) {
  const n = left.ex.length
  menuSheet({
    title: tn('You didn’t get to {0} exercise last time', 'You didn’t get to {0} exercises last time', n),
    subtitle: leftFrom(left),
    items: [
      { icon: 'play', label: tn('Start with the {0} exercise you didn’t get to', 'Start with the {0} exercises you didn’t get to', n), sub: t('Then today’s plan, as usual'), onClick: () => startWithLeftovers(left, ids, opts) },
      { icon: 'skipForward', label: t('Just today’s plan'), sub: t('Let them go. No one’s counting.'), onClick: () => { answered(left); startOrPreview(ids, opts) } },
    ],
  })
}

/* ---------- the start picker (#930) ---------- */
// Which workout to start, straight from the Start button (a long press, or every tap with
// Settings → Workout → Start button → "Lets you pick"), and from Home's "Choose a different
// workout": today's plan on top, every other routine below it (scheduled on another day or on
// none), and a freestyle session last. One tap starts it, or opens its preview.
function StartPicker({ close }) {
  const st = useStore(s => s.S)
  const today = todayISO()
  const sessions = daySessionsStatus(st, today).filter(x => x.routines.length)
  const planned = new Set(sessions.flatMap(x => x.ids))
  // Starred routines first (lib/routine-favs.js, #327), each half in Plan's order.
  const others = favRoutinesFirst((st.routines || []).filter(r => !planned.has(r.id)))
  // Home or gym (lib/workout-kind.js), once both are in use: where you are and the kind a session
  // starts as, one tap to change. Left alone, a routine starts as its own kind; touched, the
  // switch decides for whatever is started from this sheet.
  const kinds = kindsOn(st)
  const [picked, setPicked] = useState(null)
  const kindNow = picked || startKind(st, [])
  const place = kinds ? (picked ? placeOfKind(st, picked) : activeGym(st)) : null
  const withKind = picked ? { kind: picked } : {}
  const kindFor = ids => picked || startKind(st, ids)
  const go = ids => { close(); startOrPreview(ids, withKind) }
  const nameOf = s => deriveSessionName(s.routines.map(r => r.name))
  const firstOpen = sessions.find(x => !x.done)
  const left = leftoversBefore(st, today, firstOpen ? firstOpen.ids : [])
  return <>
    <h3 style={{ marginBottom: 2 }}>{t('What are we training?')}</h3>
    <div className="muted small" style={{ marginBottom: 12 }}>
      {sessions.length ? t('Today is {0}. Or pick anything else.', sessions.map(nameOf).join(', ')) : t('Rest day, but no one’s stopping you.')}
    </div>
    {kinds && <div data-start-kind>
      <KindSwitch value={kindNow} onChange={setPicked} of={t('Where are you training?')} />
      {place && <div className="muted small" style={{ margin: '-6px 0 12px' }}><Icon name="mapPin" style={{ marginInlineEnd: 4, verticalAlign: '-2px' }} />{gymLabel(place)}</div>}
    </div>}
    {left && <div className="list menu-list" style={{ marginBottom: 14 }}>
      <Row icon="history" iconTint="var(--orange)" title={tn('Start with the {0} exercise you didn’t get to', 'Start with the {0} exercises you didn’t get to', left.ex.length)}
        subtitle={leftFrom(left) + (firstOpen ? ' · ' + t('then {0}', nameOf(firstOpen)) : '')} accessory="chevron"
        onClick={() => { close(); startWithLeftovers(left, firstOpen ? firstOpen.ids : [], withKind) }} />
    </div>}
    {sessions.length > 0 && <>
      <h4 className="sec">{t('Today')} · {t(DAYN[new Date(today + 'T12:00:00').getDay()])}</h4>
      <div className="list menu-list start-today" style={{ marginBottom: 14 }}>
        {sessions.map((s, i) => <Row key={s.ids.join('+')} icon={s.done ? 'checkCircle' : glyphOf(s.routines[0].emoji)}
          iconTint={s.done ? 'var(--green)' : kinds ? kindColor(st, kindFor(s.ids)) : 'var(--acc)'} title={nameOf(s)}
          subtitle={(kinds ? kindLabel(kindFor(s.ids)) + ' · ' : '') + (s.done ? t('Done today. Again?') : exCount(s.routines.reduce((n, r) => n + (r.ex || []).length, 0)))}
          accessory="chevron" className={!s.done && i === sessions.findIndex(x => !x.done) ? 'start-first' : ''}
          onClick={() => go(s.ids)} />)}
      </div>
    </>}
    {others.length > 0 && <>
      <h4 className="sec">{sessions.length ? t('Other routines') : t('Your routines')}</h4>
      <div className="list menu-list" style={{ marginBottom: 14 }}>
        {others.map(r => <Row key={r.id} icon={glyphOf(r.emoji)} iconTint={kinds ? kindColor(st, kindFor([r.id])) : undefined} title={isFavRoutine(r) ? <><Icon name="starFill" className="fav-star" />{r.name}</> : r.name}
          subtitle={(kinds ? kindLabel(kindFor([r.id])) + ' · ' : '') + exCount((r.ex || []).length)}
          accessory="chevron" onClick={() => go([r.id])} />)}
      </div>
    </>}
    <div className="list menu-list" style={{ marginBottom: 14 }}>
      <Row icon="shuffle" iconTint={kinds ? kindColor(st, kindNow) : undefined} title={t('Freestyle workout (pick as you go)')} subtitle={kinds ? kindLabel(kindNow) : undefined} accessory="chevron"
        onClick={() => { close(); startFlow([], kinds ? { kind: kindNow } : {}) }} />
    </div>
    <Button variant="ghost" className="dim" onClick={close}>{t('Cancel')}</Button>
  </>
}
export const startPickerSheet = () => ui().openSheet(close => <StartPicker close={close} />)

/* ---------- the preview (#976) ---------- */
// What the session will put on screen, built the way Start builds it (lib/session-merge.js), so
// the weights shown are the ones you will get: each exercise with its work sets, and the warm-ups
// counted. Nothing is started or stored until Start.
function setsLine(entry, speedUnit) {
  const sets = entry.sets || []
  const work = sets.filter(s => !isWarmupRow(s))
  const warm = sets.length - work.length
  const labels = work.map(s => setLabel(entry.id, s, entry.target, speedUnit))
  const same = labels.length > 0 && labels.every(l => l === labels[0])
  const body = !labels.length ? '' : same ? `${tn('{0} set', '{0} sets', labels.length)} · ${labels[0]}` : labels.join(', ')
  return [body, warm ? t('warm-ups: {0}', String(warm)) : ''].filter(Boolean).join(' · ')
}

function Preview({ ids, close, opts = {} }) {
  const all = useStore(s => s.S)
  // Built from the kind it will start as (lib/workout-kind.js), so the numbers are the ones you get.
  const kind = opts.kind || startKind(all, ids)
  const st = useMemo(() => kindView(all, kind), [all, kind])
  const base = useMemo(() => buildCombinedEntries(st, ids), [st, ids])
  const [level, select] = useState(opts.pushupLevel || 'Light')
  const built = withPushups(base, level, all.workouts)
  const choosing = built !== base
  const name = built.routines.length ? deriveSessionName(built.routines.map(r => r.name)) : t('Freestyle')
  const speedUnit = speedUnitOf(st)
  const start = () => { close(); startFlow(built.routineIds, choosing ? { ...opts, pushupLevel: level } : opts) }
  const other = () => { close(); startPickerSheet() }
  return <>
    <div className="row between" style={{ gap: 12, marginBottom: 4 }}>
      <div style={{ minWidth: 0 }}>
        <h3 style={{ marginBottom: 2 }}>{name}</h3>
        <div className="muted small">{kindsOn(all) && <><KindTag kind={kind} /> · </>}{exCount(built.entries.length)}</div>
      </div>
      <MiniBodyMap routines={built.routines} body={st.body} />
    </div>
    {choosing && <PushupPicker routine={base.routines[0]} level={level} select={select} />}
    {built.entries.length
      ? <ol className="list preview-list" style={{ margin: '12px 0 16px' }} aria-label={t('In this workout')}>
        {built.entries.map((e, i) => {
          const ex = exOr(e.id)
          return <li key={e.id + ':' + i} className="lrow">
            <span className="lrow-m">
              <span className={'lrow-t ' + exerciseNameClass(ex)}>{exerciseNameFor(ex)}</span>
              <span className="lrow-s">{setsLine(e, speedUnit) || t('Pick sets as you go')}</span>
            </span>
          </li>
        })}
      </ol>
      : <div className="muted small" style={{ margin: '12px 0 16px' }}>{t('No exercises in it yet. You can add them once it runs.')}</div>}
    <Button variant="primary" icon="play" onClick={start}>{t('Start {0}', name)}</Button>
    <div style={{ height: 8 }} />
    <Button variant="ghost" className="dim" icon="swap" onClick={other}>{t('Choose a different workout')}</Button>
  </>
}
export const previewSheet = (ids, opts = {}) => ui().openSheet(close => <Preview ids={[].concat(ids || [])} close={close} opts={opts} />)

export function PushupPicker({ routine, level, select }) {
  const workouts = useStore(s => s.S.workouts)
  const reps = label => pushupReps(workouts, routine, label)
  return <div style={{ marginBottom: 16 }}>
      <div role="group" aria-label="Сложность" style={{ display: 'flex', gap: 6, margin: '16px 0 8px' }}>
        {Object.entries(levels).map(([label, count]) =>
          <button key={label} type="button" aria-pressed={level === label} onClick={() => select(label)}
            style={{ flex: 1, padding: '12px 0', borderRadius: 14, border: '1px solid currentColor',
              background: level === label ? 'var(--green, #b2eb46)' : 'transparent',
              color: level === label ? '#101510' : 'inherit', fontSize: 15, minWidth: 0, fontWeight: 650 }}>
            {label}<br /><span style={{ fontWeight: 400 }}>{count} × {reps(label)}</span>
          </button>)}
      </div>
      <div className="muted small" aria-live="polite">{levels[level] * reps(level)} всего · Отдых 2:00 между подходами</div>
  </div>
}
