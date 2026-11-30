// Home or gym, shown (lib/workout-kind.js): always the colour, the icon and the word together,
// never the colour alone.
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { kindColor, kindIcon, KINDS, SCOPE_ALL, KIND_HOME, KIND_GYM } from '../lib/workout-kind.js'
import Icon from './Icon.jsx'
import { Segmented } from './ui.jsx'

/** The word for a kind; a kind the app does not know yet goes by its own name. */
export const kindLabel = kind => (kind === KIND_HOME ? t('At home') : kind === KIND_GYM ? t('Gym') : kind === SCOPE_ALL ? t('All') : String(kind || ''))

const TINT_NAMES = { acc: 'Accent', blue: 'Blue', green: 'Green', orange: 'Orange', purple: 'Purple', pink: 'Pink' }
/** A place's colour by name, for a screen reader and the tooltip. */
export const tintName = tint => t(TINT_NAMES[tint] || 'Default')

/** The kind as a small tag: icon and word in the kind's colour. `word={false}` keeps the name for screen readers only. */
export function KindTag({ kind, word = true, className = '' }) {
  const color = useStore(s => kindColor(s.S, kind))
  return <span className={'kind-tag ' + className} data-kind={kind} style={{ '--kind': color }} title={word ? undefined : kindLabel(kind)}>
    <Icon name={kindIcon(kind)} />{word ? <span>{kindLabel(kind)}</span> : <span className="vh">{kindLabel(kind)}</span>}
  </span>
}

/** A dot in the kind's colour with the icon inside, for a calendar day or a list row. */
export function KindDot({ kind }) {
  const color = useStore(s => kindColor(s.S, kind))
  return <span className="kind-dot" data-kind={kind} style={{ '--kind': color }} role="img" aria-label={kindLabel(kind)} title={kindLabel(kind)}><Icon name={kindIcon(kind)} /></span>
}

/** The legend under a calendar: each kind with its colour, icon and word. */
export function KindLegend({ kinds = KINDS }) {
  return <div className="kind-legend" data-kind-legend>{kinds.map(k => <KindTag key={k} kind={k} />)}</div>
}

/**
 * The switch between kinds: Gym, Home and, with `all`, every kind together ('first' puts it in
 * front, as the history's filter has it; 'last' behind, as the stats' scope has it).
 */
export function KindSwitch({ value, onChange, all = false, of, kinds = KINDS }) {
  const one = kinds.map(k => ({ value: k, label: kindLabel(k), icon: kindIcon(k) }))
  const every = { value: SCOPE_ALL, label: t('All') }
  const options = all === 'first' ? [every, ...one] : all ? [...one, every] : one
  return <Segmented className="kind-switch" value={value} onChange={onChange} of={of} options={options} />
}
