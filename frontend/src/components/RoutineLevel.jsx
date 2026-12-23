// A routine's level and variant (lib/routine-levels.js): two rows in the routine editor. The level
// is light, medium or heavy; the variant is the name of a set of exercises inside its folder, one
// field with the variants already in use as chips to tap, and No variant.
import { useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { folderOf } from '../lib/routine-folders.js'
import { LEVELS, VARIANT_MAX, cleanVariant, levelOf, variantOf, variantsOf } from '../lib/routine-levels.js'
import { useSheetKeyboard } from '../lib/use-sheet-keyboard.js'
import { Button, Row, SelectRow } from './ui.jsx'

/** The name of a level, in the reader's language. */
export const levelName = l => (l === 'light' ? t('Light day') : l === 'medium' ? t('Medium day') : l === 'heavy' ? t('Heavy day') : t('None'))

function VariantSheet({ id, close }) {
  const routines = useStore(s => s.S.routines)
  const update = useStore(s => s.update)
  const r = routines.find(x => x.id === id)
  const [name, setName] = useState(variantOf(r))
  const inputRef = useRef(null)
  const onFocus = useSheetKeyboard(inputRef)
  const save = v => {
    const n = cleanVariant(v)
    update(s => {
      const x = s.routines.find(y => y.id === id)
      if (!x) return
      if (n) x.variant = n; else delete x.variant
    })
    close()
  }
  // The variants of the routines in the same folder: those are the ones to pick between.
  const folder = folderOf(r).toLowerCase()
  const used = variantsOf(routines.filter(x => folderOf(x).toLowerCase() === folder))
  return <>
    <h3>{t('Variant')}</h3>
    <p className="small muted" style={{ marginTop: 0 }}>{t('Name a set of exercises in this folder, like Upper back. In Plan you pick a variant and a level, then start.')}</p>
    <input ref={inputRef} className="input" type="text" maxLength={VARIANT_MAX} value={name} placeholder={t('Variant name')}
      aria-label={t('Variant name')} onFocus={onFocus} onChange={e => setName(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') save(name) }} />
    {used.length > 0 && <div className="folder-chips">
      {used.map(v => (
        <button key={v} type="button" className={'chip' + (cleanVariant(name).toLowerCase() === v.toLowerCase() ? ' on' : '')} onClick={() => save(v)}>{v}</button>
      ))}
    </div>}
    <Button variant="primary" disabled={!cleanVariant(name)} onClick={() => save(name)}>{t('Save')}</Button>
    <div style={{ height: 8 }} />
    {variantOf(r) && <Button onClick={() => save('')}>{t('No variant')}</Button>}
  </>
}
const variantSheet = id => useUI.getState().openSheet(close => <VariantSheet id={id} close={close} />)

export function RoutineLevelRows({ r }) {
  const update = useStore(s => s.update)
  const v = variantOf(r)
  return <>
    <SelectRow icon="gauge" iconTint="var(--orange)" title={t('Level')} sheetTitle={t('Level')} value={levelOf(r)}
      onChange={l => update(s => { const x = s.routines.find(y => y.id === r.id); if (!x) return; if (l) x.level = l; else delete x.level })}
      options={[{ value: '', label: t('None') }, ...LEVELS.map(l => ({ value: l, label: levelName(l) }))]} />
    <Row icon="layout" iconTint="var(--blue)" title={t('Variant')} accessory="chevron" value={v || t('None')} onClick={() => variantSheet(r.id)} />
  </>
}
