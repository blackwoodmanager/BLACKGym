import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUI } from '../store/useUI.js'
import { useLang } from '../lib/i18n.js'
import { fmtAgo } from '../lib/format.js'
import { FEEDBACK_MAX_SHOTS, actFeedback, feedbackCopy, groupItems, pastedImageFiles, stageLabel, uploadFeedbackShot } from '../lib/feedback.js'
import { refreshFixes, useFixes } from '../lib/feedback-fixes.js'
import { confirmSheet } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import { Button } from '../components/ui.jsx'

// "My fixes": the requests made with the bug button, where each one stands, and the owner's part in
// them: an answer when the agent asks, a check when a fix is ready (accept it, or send it back with
// a reason). It asks the server every 30 seconds while it is open.
// The batch: a request that is not urgent is merged into the `next` branch, not the live app, and
// waits under "Batch" until the owner presses "Release the batch": one build for all of them.
const POLL_MS = 30000
const short = title => { const i = title.indexOf(' — '); return i > 0 && i < 40 ? title.slice(i + 3) : title }
const toast = msg => useUI.getState().toast(msg)

function Card({ it, c }) {
  const needs = it.stage === 'waiting' || it.stage === 'review'
  const [open, setOpen] = useState(needs)
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState(null)   // 'rework' while the reason is written
  const [note, setNote] = useState('')
  const [reply, setReply] = useState('')
  const [shots, setShots] = useState([])
  const shotsRef = useRef(shots)
  shotsRef.current = shots
  const seq = useRef(0)
  const clearShots = () => {
    shotsRef.current.forEach(s => { try { if (s.preview) URL.revokeObjectURL(s.preview) } catch { /* ignore */ } })
    setShots([])
  }
  useEffect(() => () => { shotsRef.current.forEach(s => { try { if (s.preview) URL.revokeObjectURL(s.preview) } catch { /* ignore */ } }) }, [])
  const addReworkFiles = files => {
    const imgs = Array.from(files || []).filter(f => f && String(f.type || '').toLowerCase().startsWith('image/'))
    if (!imgs.length) return
    const free = Math.max(0, FEEDBACK_MAX_SHOTS - shotsRef.current.length)
    if (!free) { toast(c.shotFull); return }
    for (const file of imgs.slice(0, free)) {
      let preview = null
      try { preview = URL.createObjectURL(file) } catch { /* ignore */ }
      const key = 'r' + (++seq.current)
      setShots(prev => [...prev, { key, name: file.name || 'screenshot.png', preview, state: 'up', id: null }])
      uploadFeedbackShot(file).then(
        res => setShots(prev => prev.map(s => s.key === key ? { ...s, state: 'ok', id: res.id, name: res.name } : s)),
        e => setShots(prev => prev.map(s => s.key === key ? { ...s, state: 'err', errKind: e?.kind || 'shotFail' } : s))
      )
    }
    if (imgs.length > free) toast(c.shotFull)
  }
  const removeReworkShot = key => setShots(prev => {
    const gone = prev.find(s => s.key === key)
    try { if (gone?.preview) URL.revokeObjectURL(gone.preview) } catch { /* ignore */ }
    return prev.filter(s => s.key !== key)
  })
  const onReworkPaste = e => {
    const files = pastedImageFiles(e.clipboardData)
    if (!files.length) return
    e.preventDefault()
    addReworkFiles(files)
  }

  const run = async (args, ok) => {
    if (busy) return
    setBusy(true)
    try {
      await actFeedback({ id: it.id, ...args })
      toast(ok); setMode(null); setNote(''); setReply(''); clearShots()
    } catch (e) {
      toast(e.kind === 'stage' ? c.changed : e.kind === 'busy' ? c.busy : e.kind === 'offline' ? c.offline : c.actFail)
    } finally {
      setBusy(false)
      refreshFixes()
    }
  }
  const live = ['queued', 'running', 'waiting', 'paused'].includes(it.stage)
  const cancel = () => confirmSheet({ title: c.cancelAsk, confirmText: c.cancelYes, cancelText: c.keep, danger: true, onConfirm: () => run({ action: 'cancel' }, c.cancelled) })

  return <div className={'fx-card st-' + it.stage + (needs ? ' needs' : '')} data-fix={it.id}>
    <button type="button" className="fx-head" aria-expanded={open} onClick={() => setOpen(o => !o)}>
      <span className="fx-kind" aria-hidden="true"><Icon name={it.kind === 'idea' ? 'sparkles' : 'bug'} /></span>
      <span className="grow"><span className="fx-title">{short(it.title) || it.title}</span>
        <span className="fx-sub"><span className={'fx-chip st-' + it.stage}>{stageLabel(c, it.stage)}</span>{live && it.urgent === false ? ' · ' + c.inBatch : ''}{it.createdAt ? ' · ' + fmtAgo(it.createdAt) : ''}</span></span>
      <Icon name={open ? 'chevronDown' : 'chevronRight'} className="chev" />
    </button>
    {open && <div className="fx-body">
      {it.stage === 'running' && <div className="fx-bar" role="progressbar" aria-valuenow={it.progress} aria-valuemin="0" aria-valuemax="100"><span style={{ width: it.progress + '%' }} /></div>}
      {it.summary && <p className="fx-sum"><b>{c.whatDone}: </b>{it.summary}</p>}

      {it.stage === 'waiting' && it.ask && <div className="fx-ask">
        <p>{it.ask}</p>
        <div className="fx-opts">
          {it.askOptions?.map(o => <Button key={o} variant="tinted" disabled={busy} onClick={() => run({ action: 'reply', choice: o }, c.answered)}>{o}</Button>)}
        </div>
        {it.askKind === 'question' && <div className="fx-reply">
          <textarea className="input" rows={2} maxLength={1000} placeholder={c.replyHint} aria-label={c.replyHint} value={reply} onChange={e => setReply(e.target.value)} />
          <Button variant="primary" disabled={busy || !reply.trim()} onClick={() => run({ action: 'reply', text: reply.trim() }, c.answered)}>{c.replySend}</Button>
        </div>}
      </div>}

      {(it.stage === 'review' || it.stage === 'staged') && <div className="fx-review">
        {it.stage === 'review' && <p className="muted small">{c.checkHint}</p>}
        {mode === 'rework' ? <>
          <textarea className="input" rows={3} maxLength={1000} autoFocus placeholder={c.reworkWhy} aria-label={c.reworkWhy} value={note} onPaste={onReworkPaste} onChange={e => setNote(e.target.value)} />
          <p className="fb-hint">{c.shotHint}</p>
          {shots.length > 0 && <ul className="fb-shots" aria-label={c.shots}>
            {shots.map(s => <li key={s.key} className={'fb-shot' + (s.state === 'err' ? ' is-err' : s.state === 'up' ? ' is-up' : '')}>
              {s.preview && <img src={s.preview} alt={s.name} />}
              {s.state === 'up' && <span className="fb-shot-st" role="status">{c.shotUp}</span>}
              {s.state === 'err' && <span className="fb-shot-st is-err" role="alert" title={c[s.errKind] || c.shotFail}>!</span>}
              <button type="button" className="fb-shot-rm" onClick={() => removeReworkShot(s.key)} aria-label={c.remove}><Icon name="xmark" /></button>
            </li>)}
          </ul>}
          {shots.some(s => s.state === 'err') && <p className="fb-err" role="alert">{c[shots.find(s => s.state === 'err')?.errKind] || c.shotFail}</p>}
          <div className="fx-opts">
            <Button variant="plain" disabled={busy} onClick={() => { setMode(null); setNote(''); clearShots() }}>{c.markStop}</Button>
            <Button variant="primary" disabled={busy || shots.some(s => s.state === 'up') || (!note.trim() && !shots.some(s => s.state === 'ok' && s.id))}
              onClick={() => run({ action: 'rework', note: note.trim(), attachments: shots.filter(s => s.state === 'ok' && s.id).map(s => s.id) }, c.sentBack)}>{c.reworkSend}</Button>
          </div>
        </> : <div className="fx-opts">
          {it.stage === 'review' && <Button variant="primary" icon="check" disabled={busy} onClick={() => run({ action: 'accept' }, c.accepted)}>{c.accept}</Button>}
          <Button variant="tinted" icon="undo" disabled={busy} onClick={() => setMode('rework')}>{c.rework}</Button>
        </div>}
      </div>}

      {it.review?.state === 'rework' && it.stage !== 'closed' && it.review.note && <p className="fx-note"><b>{c.rework}: </b>{it.review.note}</p>}
      {it.marks.length > 0 && <ol className="fb-marks fx-marks" aria-label={c.placesOf}>
        {it.marks.map(m => <li key={m.n}><span className="fb-pin" aria-hidden="true">{m.n}</span>
          <span className="grow"><b>{m.note}</b>{m.what && <span className="fb-what"> {m.what}</span>}{m.route && <span className="fb-what"> {m.route}</span>}</span></li>)}
      </ol>}
      {it.links.length > 0 && <div className="fx-links">
        {it.links.map(l => <a key={l.url} className="fb-link" href={l.url} target="_blank" rel="noopener noreferrer">{l.title || l.url.replace(/^https:\/\//, '')}</a>)}
      </div>}
      <div className="fx-foot">
        {it.link && <a className="fb-link" href={it.link} target="_blank" rel="noopener noreferrer">{c.board}</a>}
        {live && <button type="button" className="fx-urgent" disabled={busy}
          onClick={() => run({ action: 'urgent', urgent: it.urgent === false }, it.urgent === false ? c.nowUrgent : c.nowBatch)}>{it.urgent === false ? c.makeUrgent : c.toBatch}</button>}
        {live && <button type="button" className="fx-cancel" disabled={busy} onClick={cancel}>{c.cancelReq}</button>}
      </div>
    </div>}
  </div>
}

/** The batch's head: what it is, whether a release is going out, and the button that sends it live. */
function BatchHead({ c, count, release }) {
  const [busy, setBusy] = useState(false)
  const live = release?.live === true
  const go = async force => {
    if (busy) return
    setBusy(true)
    try { await actFeedback({ action: 'release', force }); toast(c.released) }
    catch (e) { toast(e.kind === 'stage' ? c.changed : e.kind === 'busy' ? c.busy : e.kind === 'offline' ? c.offline : c.actFail) }
    finally { setBusy(false); refreshFixes() }
  }
  return <div className="fx-batch">
    <p className="muted small">{c.batchHint}</p>
    {live && <p className="fx-live" role="status">{c.releaseLive}{release.startedAt ? ' · ' + fmtAgo(release.startedAt) : ''}</p>}
    {!live && release?.status === 'failed' && count > 0 && <p className="fx-note">{c.releaseFail}</p>}
    {count === 0 && <p className="muted small">{c.batchEmpty}</p>}
    <div className="fx-opts">
      <Button variant="primary" icon="check" disabled={busy || live || count === 0} onClick={() => go(false)}>{busy ? c.releasing : c.release + (count ? ' (' + count + ')' : '')}</Button>
      {live && <Button variant="plain" disabled={busy} onClick={() => go(true)}>{c.releaseStuck}</Button>}
    </div>
  </div>
}

export default function Fixes() {
  useLang()
  const nav = useNavigate()
  const c = feedbackCopy()
  const { items, release, error, loading } = useFixes()
  useEffect(() => {
    refreshFixes()
    const id = setInterval(() => { if (document.visibilityState === 'visible') refreshFixes() }, POLL_MS)
    return () => clearInterval(id)
  }, [])
  const groups = useMemo(() => groupItems(items), [items])
  const label = id => ({ attention: c.secAttention, batch: c.secBatch, progress: c.secProgress, closed: c.secClosed })[id]
  // The batch head shows while something waits in it or a release is going out.
  const staged = (items || []).filter(i => i.stage === 'staged').length
  const showBatch = staged > 0 || release?.live === true

  return <div className="narrow">
    <div className="hdr">
      <button className="iconbtn" data-back="/home" onClick={() => nav('/home')} aria-label={c.back}><Icon name="chevronLeft" /></button>
      <div style={{ flex: 1, marginInlineStart: 12 }}><h1>{c.myFixes}</h1></div>
      <button className={'iconbtn' + (loading ? ' spin' : '')} onClick={() => refreshFixes()} aria-label={c.refresh}><Icon name="reset" /></button>
    </div>
    {items === null && !error && <p className="muted" role="status">{c.fixesLoading}</p>}
    {error && <p className="fb-err" role="alert">{c.fixesFail}</p>}
    {items && items.length === 0 && <p className="muted">{c.fixesEmpty}</p>}
    {showBatch && staged === 0 && <section className="fx-sec" aria-label={c.secBatch}>
      <h2 className="fx-h">{c.secBatch}</h2>
      <BatchHead c={c} count={0} release={release} />
    </section>}
    {groups.map(g => <section key={g.id} className="fx-sec" aria-label={label(g.id)}>
      <h2 className="fx-h">{label(g.id)}<span className="fx-count">{g.items.length}</span></h2>
      {g.id === 'batch' && <BatchHead c={c} count={g.items.length} release={release} />}
      {g.items.map(it => <Card key={it.id + ':' + it.stage} it={it} c={c} />)}
    </section>)}
  </div>
}
