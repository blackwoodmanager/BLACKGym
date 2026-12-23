// The picker inside a Plan folder (lib/routine-levels.js): choose a variant and a level, then
// start. Each choice is a routine of its own with its own weights; this only decides which one.
import { useState } from 'react'
import { t } from '../lib/i18n.js'
import { pickerOf, routineFor, settle, lastPick, rememberPick } from '../lib/routine-levels.js'
import { Button, Segmented } from './ui.jsx'
import { levelName } from './RoutineLevel.jsx'
import { startRoutineNow } from './StartSheets.jsx'

export default function FolderPicker({ folder, routines }) {
  const picker = pickerOf(routines, folder)
  const [want, setWant] = useState(() => lastPick(folder))
  if (!picker) return null
  const pick = settle(picker, want)
  const routine = routineFor(routines, folder, pick.variant, pick.level)
  const levels = picker.variants.find(v => v.name === pick.variant)?.levels || []
  const choose = next => { const p = { ...pick, ...next }; setWant(p); rememberPick(folder, settle(picker, p)) }
  return <div className="folder-pick" data-folder-pick={folder}>
    {(picker.variants.length > 1 || pick.variant) && <div className="folder-chips">
      {picker.variants.map(v => (
        <button key={v.name} type="button" className={'chip' + (v.name === pick.variant ? ' on' : '')} aria-pressed={v.name === pick.variant}
          onClick={() => choose({ variant: v.name, level: settle(picker, { variant: v.name, level: pick.level }).level })}>{v.name || t('None')}</button>
      ))}
    </div>}
    <Segmented options={levels.map(l => ({ value: l, label: levelName(l) }))} value={pick.level} onChange={level => choose({ level })} />
    <Button variant="primary" icon="play" disabled={!routine} onClick={() => routine && startRoutineNow(routine.id)}>{t('Start workout')}</Button>
    {routine && <div className="small muted folder-pick-name">{routine.name}</div>}
  </div>
}
