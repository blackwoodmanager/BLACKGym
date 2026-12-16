// The bug button (BlackGym): a request for the orchestrator, written in the app. The words are
// kept here and not in the language packs on purpose: the button exists for the owner alone, so
// it speaks English, Russian and Ukrainian and falls back to English, instead of adding a string
// to all 24 packs that nobody else will ever read.
import { api } from './api.js'
import { getLang } from './i18n.js'

export const FEEDBACK_MAX = 4000
export const FEEDBACK_KINDS = ['bug', 'idea']
export const FEEDBACK_MAX_SHOTS = 8
export const FEEDBACK_IMAGE_MAX = 3 * 1024 * 1024
export const FEEDBACK_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

const COPY = {
  en: {
    open: 'Report a bug or an idea', title: 'Bug or idea', bug: 'Bug', idea: 'Idea',
    bugHint: 'What went wrong? What did you tap, and what happened?', ideaHint: 'What would you change or add?',
    send: 'Send', sending: 'Sending…', sent: 'Sent. The orchestrator has it.', again: 'Sent again. It was already queued.',
    follow: 'Follow it', off: 'The bug button is not set up on this server.', busy: 'Too many requests this hour. Try later.',
    fail: 'Could not send. Your text is kept, try again.', offline: 'No connection. Your text is kept, try again.', close: 'Close',
    mark: 'Mark a place on the screen', marks: 'Marked places', markNote: 'What is wrong here?', markAdd: 'Add place', markOn: 'Tap the place to fix',
    markScroll: 'Scroll', markPick: 'Mark', markDone: 'Done', markStop: 'Cancel', markFull: 'That is the most places for one request. Send it, then mark more.',
    remove: 'Remove', optional: 'Optional when a place is marked', myFixes: 'My fixes', fixesEmpty: 'No requests yet. Tap the bug on the edge of the screen to make one.',
    fixesLoading: 'Loading…', fixesFail: 'Could not load the list. Pull to try again.', refresh: 'Refresh', back: 'Back',
    stageQueued: 'In the queue', stageRunning: 'Working on it', stageWaiting: 'Waiting for you', stageShipping: 'Going live', stageReview: 'Ready, please check', stageClosed: 'Closed', stageFailed: 'Failed', stageCancelled: 'Cancelled', stagePaused: 'Paused',
    secAttention: 'Needs you', secProgress: 'In progress', secClosed: 'Closed',
    accept: 'Accept', rework: 'Send back', reworkWhy: 'What still needs fixing?', reworkSend: 'Send back with this', cancelReq: 'Cancel request', cancelAsk: 'Cancel this request?', cancelYes: 'Cancel it', keep: 'Keep it',
    replyHint: 'Or write your own answer', replySend: 'Reply', board: 'Open on the board', changed: 'This request moved on meanwhile. The list is updated.', actFail: 'That did not go through. Try again.',
    accepted: 'Accepted. Closed.', sentBack: 'Sent back. It is in the queue again.', answered: 'Answered.', cancelled: 'Cancelled.', whatDone: 'What was done', checkHint: 'Check it, then accept or send it back.', placesOf: 'Places',
    urgent: 'Urgent', urgentOn: 'Goes live as soon as it is done.', urgentOff: 'Waits in the batch and goes live with the others when you release it.',
    stageStaged: 'In the batch', secBatch: 'Batch', batchHint: 'Done, but not live yet: the app is not rebuilt for every small change. Urgent ones go live at once.',
    batchEmpty: 'The batch is empty. A request that is not urgent lands here when it is done.', release: 'Release the batch', releasing: 'Going live…',
    releaseLive: 'The batch is going live. Its requests move to "Ready, please check" by themselves.', releaseStuck: 'Stuck? Release again',
    released: 'Release started. The batch goes live in one build.', releaseFail: 'The last release did not go through. The fixes are still in the batch.',
    toBatch: 'Move to the batch', makeUrgent: 'Make urgent', nowUrgent: 'Urgent now: it goes live as soon as it is done.', nowBatch: 'Moved to the batch.', inBatch: 'batch',
    shotAdd: 'Add screenshot', shots: 'Screenshots', shotHint: 'You can paste a screenshot right into this field.', shotUp: 'Uploading…',
    shotBad: 'Could not attach this image. Try PNG, JPEG or WebP up to 3 MB.', shotFail: 'Could not upload screenshot.', shotFull: 'That is the most screenshots for one request.'
  },
  ru: {
    open: 'Сообщить о баге или идее', title: 'Баг или идея', bug: 'Баг', idea: 'Идея',
    bugHint: 'Что пошло не так? Куда нажали и что случилось?', ideaHint: 'Что бы вы изменили или добавили?',
    send: 'Отправить', sending: 'Отправляю…', sent: 'Отправлено. Оркестратор принял.', again: 'Уже было отправлено, повторно не ставлю.',
    follow: 'Следить', off: 'Жучок не настроен на этом сервере.', busy: 'Слишком много заявок за час. Попробуйте позже.',
    fail: 'Не отправилось. Текст сохранён, попробуйте ещё раз.', offline: 'Нет связи. Текст сохранён, попробуйте ещё раз.', close: 'Закрыть',
    mark: 'Отметить место на экране', marks: 'Отмеченные места', markNote: 'Что здесь не так?', markAdd: 'Добавить место', markOn: 'Нажмите на место, которое нужно поправить',
    markScroll: 'Листаю', markPick: 'Отмечаю', markDone: 'Готово', markStop: 'Отмена', markFull: 'Это максимум мест для одной заявки. Отправьте её и отметьте остальное.',
    remove: 'Убрать', optional: 'Можно не писать, если отмечено место', myFixes: 'Мои правки', fixesEmpty: 'Заявок пока нет. Нажмите на жучок у края экрана, чтобы оставить первую.',
    fixesLoading: 'Загружаю…', fixesFail: 'Не удалось загрузить список. Потяните, чтобы повторить.', refresh: 'Обновить', back: 'Назад',
    stageQueued: 'В очереди', stageRunning: 'В работе', stageWaiting: 'Ждёт вас', stageShipping: 'Выкатывается', stageReview: 'Готово, проверьте', stageClosed: 'Закрыта', stageFailed: 'Не получилось', stageCancelled: 'Отменена', stagePaused: 'На паузе',
    secAttention: 'Ждут вас', secProgress: 'В работе', secClosed: 'Закрытые',
    accept: 'Принять', rework: 'Вернуть', reworkWhy: 'Что ещё нужно поправить?', reworkSend: 'Вернуть с этим', cancelReq: 'Отменить заявку', cancelAsk: 'Отменить эту заявку?', cancelYes: 'Отменить', keep: 'Оставить',
    replyHint: 'Или напишите свой ответ', replySend: 'Ответить', board: 'Открыть на пульте', changed: 'Заявка за это время изменилась. Список обновлён.', actFail: 'Не получилось. Попробуйте ещё раз.',
    accepted: 'Принято. Заявка закрыта.', sentBack: 'Возвращено. Заявка снова в очереди.', answered: 'Ответ отправлен.', cancelled: 'Заявка отменена.', whatDone: 'Что сделано', checkHint: 'Проверьте, потом примите или верните.', placesOf: 'Места',
    urgent: 'Срочно', urgentOn: 'Выйдет в приложение сразу, как будет готово.', urgentOff: 'Подождёт в пачке и выйдет вместе с остальными, когда вы её выпустите.',
    stageStaged: 'В пачке', secBatch: 'Пачка', batchHint: 'Готово, но ещё не в приложении: оно не пересобирается на каждую мелочь. Срочные выходят сразу.',
    batchEmpty: 'Пачка пуста. Несрочная заявка попадёт сюда, когда будет готова.', release: 'Выпустить пачку', releasing: 'Выпускаю…',
    releaseLive: 'Пачка выкладывается. Заявки сами перейдут в «Готово, проверьте».', releaseStuck: 'Застряло? Выпустить снова',
    released: 'Выпуск запущен: пачка выйдет одной сборкой.', releaseFail: 'Прошлый выпуск не удался. Правки остались в пачке.',
    toBatch: 'Перенести в пачку', makeUrgent: 'Сделать срочной', nowUrgent: 'Теперь срочная: выйдет сразу, как будет готова.', nowBatch: 'Перенесено в пачку.', inBatch: 'пачкой',
    shotAdd: 'Добавить скриншот', shots: 'Скриншоты', shotHint: 'В это поле можно вставить скриншот из буфера обмена.', shotUp: 'Загружаю…',
    shotBad: 'Не удалось прикрепить картинку. Нужен PNG, JPEG или WebP до 3 МБ.', shotFail: 'Не удалось загрузить скриншот.', shotFull: 'Это максимум скриншотов для одной заявки.'
  },
  uk: {
    open: 'Повідомити про баг чи ідею', title: 'Баг або ідея', bug: 'Баг', idea: 'Ідея',
    bugHint: 'Що пішло не так? Куди натиснули і що сталося?', ideaHint: 'Що б ви змінили чи додали?',
    send: 'Надіслати', sending: 'Надсилаю…', sent: 'Надіслано. Оркестратор прийняв.', again: 'Вже було надіслано, вдруге не ставлю.',
    follow: 'Стежити', off: 'Жучок не налаштований на цьому сервері.', busy: 'Забагато заявок за годину. Спробуйте пізніше.',
    fail: 'Не надіслалось. Текст збережено, спробуйте ще раз.', offline: 'Немає зв’язку. Текст збережено, спробуйте ще раз.', close: 'Закрити',
    mark: 'Позначити місце на екрані', marks: 'Позначені місця', markNote: 'Що тут не так?', markAdd: 'Додати місце', markOn: 'Натисніть на місце, яке треба виправити',
    markScroll: 'Гортаю', markPick: 'Позначаю', markDone: 'Готово', markStop: 'Скасувати', markFull: 'Це максимум місць для однієї заявки. Надішліть її й позначте решту.',
    remove: 'Прибрати', optional: 'Можна не писати, якщо позначено місце', myFixes: 'Мої правки', fixesEmpty: 'Заявок поки немає. Натисніть на жучок біля краю екрана, щоб залишити першу.',
    fixesLoading: 'Завантажую…', fixesFail: 'Не вдалося завантажити список. Потягніть, щоб повторити.', refresh: 'Оновити', back: 'Назад',
    stageQueued: 'У черзі', stageRunning: 'У роботі', stageWaiting: 'Чекає на вас', stageShipping: 'Викочується', stageReview: 'Готово, перевірте', stageClosed: 'Закрита', stageFailed: 'Не вийшло', stageCancelled: 'Скасована', stagePaused: 'На паузі',
    secAttention: 'Чекають на вас', secProgress: 'У роботі', secClosed: 'Закриті',
    accept: 'Прийняти', rework: 'Повернути', reworkWhy: 'Що ще треба виправити?', reworkSend: 'Повернути з цим', cancelReq: 'Скасувати заявку', cancelAsk: 'Скасувати цю заявку?', cancelYes: 'Скасувати', keep: 'Залишити',
    replyHint: 'Або напишіть свою відповідь', replySend: 'Відповісти', board: 'Відкрити на пульті', changed: 'Заявка за цей час змінилась. Список оновлено.', actFail: 'Не вийшло. Спробуйте ще раз.',
    accepted: 'Прийнято. Заявку закрито.', sentBack: 'Повернуто. Заявка знову в черзі.', answered: 'Відповідь надіслано.', cancelled: 'Заявку скасовано.', whatDone: 'Що зроблено', checkHint: 'Перевірте, потім прийміть або поверніть.', placesOf: 'Місця',
    urgent: 'Терміново', urgentOn: 'Вийде в застосунок одразу, як буде готово.', urgentOff: 'Почекає в пачці й вийде разом з іншими, коли ви її випустите.',
    stageStaged: 'У пачці', secBatch: 'Пачка', batchHint: 'Готово, але ще не в застосунку: він не перезбирається на кожну дрібницю. Термінові виходять одразу.',
    batchEmpty: 'Пачка порожня. Нетермінова заявка потрапить сюди, коли буде готова.', release: 'Випустити пачку', releasing: 'Випускаю…',
    releaseLive: 'Пачка викладається. Заявки самі перейдуть у «Готово, перевірте».', releaseStuck: 'Застрягло? Випустити знову',
    released: 'Випуск запущено: пачка вийде однією збіркою.', releaseFail: 'Минулий випуск не вдався. Правки лишились у пачці.',
    toBatch: 'Перенести в пачку', makeUrgent: 'Зробити терміновою', nowUrgent: 'Тепер термінова: вийде одразу, як буде готова.', nowBatch: 'Перенесено в пачку.', inBatch: 'пачкою',
    shotAdd: 'Додати скриншот', shots: 'Скриншоти', shotHint: 'У це поле можна вставити скриншот із буфера обміну.', shotUp: 'Завантажую…',
    shotBad: 'Не вдалося прикріпити картинку. Потрібен PNG, JPEG або WebP до 3 МБ.', shotFail: 'Не вдалося завантажити скриншот.', shotFull: 'Це максимум скриншотів для однієї заявки.'
  }
}

/** The words for a language code ("ru", "uk-UA", "pt-BR"…); English where there are none. */
export const feedbackCopy = (lang = getLang()) => COPY[String(lang || '').toLowerCase().split(/[-_]/)[0]] || COPY.en

/** Only an admin on a server where the orchestrator is wired is told `feedback` (api/server.js publicUser). */
export const canGiveFeedback = user => user?.feedback === true

/** Where the owner was: the screen, the build, the device. Short lines, nothing typed by the user. */
export function feedbackContext({ route, lang, theme, screen, userAgent, platform, version } = {}) {
  const out = {}
  const put = (k, v, max) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max); if (s) out[k] = s }
  put('route', route, 120); put('version', version, 40); put('platform', platform, 40); put('lang', lang, 20)
  put('theme', theme, 20); put('screen', screen, 20); put('userAgent', userAgent, 200)
  return out
}

/** The context of this very moment, read from the page. Never throws: a missing piece is left out. */
export function currentContext(route) {
  const safe = fn => { try { return fn() } catch { return undefined } }
  return feedbackContext({
    route,
    version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : undefined,
    platform: safe(() => (import.meta.env.VITE_MOBILE === '1' ? 'app' : 'web')),
    lang: safe(getLang),
    theme: safe(() => document.documentElement.dataset.theme),
    screen: safe(() => `${window.innerWidth}x${window.innerHeight}`),
    userAgent: safe(() => navigator.userAgent)
  })
}

/** One id per request, kept across retries so a second tap cannot queue a second task. */
export function newRequestId() {
  const c = globalThis.crypto
  if (c?.randomUUID) return c.randomUUID()
  return Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join('')
}

/** Sendable: it fits, no upload is in flight, and there is text, a marked place with a note, or an uploaded screenshot. */
export function feedbackReady(text, marks = [], shots = []) {
  const n = String(text ?? '').trim().length
  if (n > FEEDBACK_MAX) return false
  if ((shots || []).some(s => s?.state === 'up')) return false
  return n > 0 || (marks || []).some(m => String(m?.note ?? '').trim()) || (shots || []).some(s => s?.state === 'ok' && s?.id)
}

/** Image files pasted from the clipboard into a text field; returns [] for plain text. */
export function pastedImageFiles(clipboardData) {
  if (!clipboardData) return []
  const fromItems = []
  for (const item of Array.from(clipboardData.items || [])) {
    if (item?.kind === 'file' && String(item.type || '').toLowerCase().startsWith('image/')) {
      const f = item.getAsFile?.()
      if (f) fromItems.push(f)
    }
  }
  if (fromItems.length) return fromItems
  return Array.from(clipboardData.files || []).filter(f => f && String(f.type || '').toLowerCase().startsWith('image/'))
}

function bytesToBase64(bytes) {
  let out = ''
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(out)
}

async function blobToBase64(blob) {
  if (typeof blob?.arrayBuffer === 'function') return bytesToBase64(new Uint8Array(await blob.arrayBuffer()))
  return await new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result || '').split(',')[1] || '')
    r.onerror = () => reject(new Error('read failed'))
    r.readAsDataURL(blob)
  })
}

async function downscaleImage(file) {
  if (typeof document === 'undefined' || typeof URL?.createObjectURL !== 'function') return null
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('decode failed'))
      el.src = url
    })
    const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height
    if (!w0 || !h0) return null
    const attempts = [[2048, 'image/webp', 0.85], [2048, 'image/jpeg', 0.82], [1440, 'image/jpeg', 0.72]]
    for (const [maxSide, mime, quality] of attempts) {
      const scale = Math.min(1, maxSide / Math.max(w0, h0))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(w0 * scale))
      canvas.height = Math.max(1, Math.round(h0 * scale))
      const ctx = canvas.getContext?.('2d')
      if (!ctx) return null
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise(res => { try { canvas.toBlob(res, mime, quality) } catch { res(null) } })
      if (blob && FEEDBACK_IMAGE_TYPES.includes(blob.type) && blob.size > 0 && blob.size <= FEEDBACK_IMAGE_MAX) {
        return { blob, mime: blob.type }
      }
    }
    return null
  } finally {
    try { URL.revokeObjectURL(url) } catch { /* ignore */ }
  }
}

const shotName = (name, mime) => {
  const ext = mime === 'image/jpeg' ? 'jpg' : mime.slice('image/'.length)
  const base = String(name || '').trim().replace(/\.[^.]+$/, '')
  return `${base || 'screenshot'}.${ext}`
}

/** Prepares one image file for POST /api/feedback/upload, downscaling oversized or non-web clipboard images. */
export async function prepareFeedbackImage(file, { downscale = downscaleImage } = {}) {
  const rawMime = String(file?.type || '').toLowerCase().split(';')[0].trim()
  const bad = () => Object.assign(new Error('bad image'), { kind: 'shotBad' })
  if (!file || !rawMime.startsWith('image/') || rawMime === 'image/svg+xml') throw bad()
  let blob = file, mime = rawMime
  if (!FEEDBACK_IMAGE_TYPES.includes(mime) || !blob.size || blob.size > FEEDBACK_IMAGE_MAX) {
    const shrunk = await downscale(file).catch(() => null)
    if (!shrunk) throw bad()
    blob = shrunk.blob; mime = shrunk.mime
  }
  const data = await blobToBase64(blob)
  if (!data) throw bad()
  return { name: shotName(file.name, mime), mime, data }
}

/** Uploads one screenshot before the request or rework is sent. Resolves { id, name, mime, size }. */
export async function uploadFeedbackShot(file, post = api, opts) {
  const payload = await prepareFeedbackImage(file, opts)
  try {
    const r = await post('/api/feedback/upload', { method: 'POST', body: JSON.stringify(payload) })
    if (!r?.id) throw Object.assign(new Error('bad response'), { status: 502 })
    return { id: r.id, name: r.name || payload.name, mime: r.mime || payload.mime, size: r.size || 0 }
  } catch (e) {
    if (e?.kind) throw e
    const code = e?.data?.code
    const err = new Error(e?.message || 'upload failed')
    err.kind = code === 'feedback-off' ? 'off' : e?.status === 429 ? 'busy' : e?.status === 400 ? 'shotBad' : e?.status ? 'shotFail' : 'offline'
    throw err
  }
}

/** Sends it. Resolves { link, duplicate }; rejects with an Error whose `kind` names the words to show. */
/** Urgent unless chosen otherwise: a bug goes live at once, an idea waits in the batch. */
export const urgentByDefault = kind => kind !== 'idea'

export async function sendFeedback({ kind, text, requestId, context, marks = [], attachments = [], urgent }, post = api) {
  let r
  try {
    r = await post('/api/feedback', { method: 'POST', body: JSON.stringify({ kind, text: String(text ?? '').trim(), requestId, context, ...(typeof urgent === 'boolean' ? { urgent } : {}), ...(marks.length ? { marks: marks.map(wireMark) } : {}), ...(attachments.length ? { attachments } : {}) }) })
  } catch (e) {
    // api() carries the server's body on the error (`data`), and no `status` when nothing answered.
    const code = e?.data?.code
    const err = new Error(e?.message || 'failed')
    err.kind = code === 'feedback-off' ? 'off' : e?.status === 429 ? 'busy' : e?.status ? 'fail' : 'offline'
    throw err
  }
  return { link: typeof r?.link === 'string' && /^https:\/\//.test(r.link) ? r.link : null, duplicate: r?.duplicate === true }
}


/* ---------- places marked on the screen ---------- */

const ONE = v => String(v ?? '').replace(/\s+/g, ' ').trim()
const IGNORE = 'data-fb-ignore'
export const FEEDBACK_IGNORE = IGNORE

/** What goes to the server for a mark: the known fields only. The place's position in the page stays here. */
export const wireMark = m => ({ n: m.n, note: m.note, what: m.what, selector: m.selector, route: m.route, html: m.html, rect: m.rect, viewport: m.viewport })

/** The element under a point that is the page's own, never the marking layer's. */
export function targetAt(x, y, doc = document) {
  for (const el of doc.elementsFromPoint(x, y)) if (!el.closest(`[${IGNORE}]`)) return el
  return null
}

/** A short name for a place, the way a person would say it: the nearest element with a short label. */
export function describeElement(el) {
  if (!el) return ''
  const textOf = e => ONE(e.getAttribute?.('aria-label') || e.getAttribute?.('title') || e.innerText || e.textContent)
  let target = el
  for (let cur = el, depth = 0; cur && depth < 6; cur = cur.parentElement, depth++) {
    const label = textOf(cur)
    if (label && label.length <= 60) { target = cur; break }
  }
  const label = textOf(target)
  const tag = target.tagName.toLowerCase()
  const role = target.getAttribute('role')
  const kind = tag === 'button' || role === 'button' ? 'button' : tag === 'a' ? 'link' : /^h\d$/.test(tag) ? 'heading' : tag === 'input' || tag === 'textarea' ? 'field' : tag === 'img' || tag === 'svg' ? 'picture' : ''
  const shown = label.length > 60 ? label.slice(0, 57) + '…' : label
  return [kind, shown ? `"${shown}"` : ''].filter(Boolean).join(' ')
}

const part = el => {
  const tag = el.tagName.toLowerCase()
  if (el.id && /^[A-Za-z][\w-]{0,40}$/.test(el.id)) return `${tag}#${el.id}`
  const cls = [...(el.classList || [])].filter(c => /^[A-Za-z][\w-]{0,30}$/.test(c)).slice(0, 2)
  if (cls.length) return `${tag}.${cls.join('.')}`
  const same = el.parentElement ? [...el.parentElement.children].filter(c => c.tagName === el.tagName) : []
  return same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(el) + 1})` : tag
}

/** A CSS path to the element, up to its nearest id or four levels: enough for an agent to search the code for. */
export function selectorOf(el) {
  const parts = []
  for (let cur = el, depth = 0; cur && cur.nodeType === 1 && cur.tagName !== 'BODY' && depth < 4; cur = cur.parentElement, depth++) {
    parts.unshift(part(cur))
    if (cur.id) break
  }
  return parts.join(' > ').slice(0, 200)
}

/** A place, as the request will carry it. `x`, `y` are where it was tapped in the viewport; `docX`, `docY` in the page. */
export function markFrom(el, { x, y, route, note, win = window }) {
  const box = el?.getBoundingClientRect?.()
  const rect = box ? { x: Math.round(box.left), y: Math.round(box.top), w: Math.round(box.width), h: Math.round(box.height) } : undefined
  let html = ''
  try { html = ONE(el.cloneNode(false).outerHTML).slice(0, 400) } catch { /* detached */ }
  return {
    note: String(note ?? '').trim().slice(0, 500),
    what: describeElement(el), selector: el ? selectorOf(el) : '', route, html, rect,
    viewport: { w: win.innerWidth, h: win.innerHeight },
    docX: Math.round(x + (win.scrollX || 0)), docY: Math.round(y + (win.scrollY || 0))
  }
}

/** Too big to be a place a person means: a whole page or panel. The pin still lands, the outline is left out. */
export const isHuge = (box, win = window) => box.width * box.height > win.innerWidth * win.innerHeight * 0.45

/* ---------- "My fixes" ---------- */

/** Where a request sits on the screen: needs the owner, is being worked, or is over. */
export const SECTIONS = [
  { id: 'attention', stages: ['waiting', 'review'] },
  { id: 'batch', stages: ['staged'] },
  { id: 'progress', stages: ['queued', 'running', 'shipping', 'paused'] },
  { id: 'closed', stages: ['closed', 'failed', 'cancelled'] }
]
export const stageLabel = (c, stage) => c['stage' + stage.charAt(0).toUpperCase() + stage.slice(1)] || c.stageQueued
export const attentionCount = items => (items || []).filter(i => i.stage === 'waiting' || i.stage === 'review').length

/** The requests grouped for the screen, each group in the order the server sent them (newest first). */
export function groupItems(items) {
  return SECTIONS.map(sec => ({ id: sec.id, items: (items || []).filter(i => sec.stages.includes(i.stage)) })).filter(g => g.items.length)
}

export const listFeedback = (get = api) => get('/api/feedback').then(r => (Array.isArray(r?.items) ? r.items : []))
/** The list and the last batch release ({ live, status, startedAt, count, link } or null). */
export const listFixes = (get = api) => get('/api/feedback').then(r => ({ items: Array.isArray(r?.items) ? r.items : [], release: r?.release && typeof r.release === 'object' ? r.release : null }))

/**
 * accept | rework | reply | cancel | urgent on one request, or release (no id) for the batch;
 * rejects with `kind`: 'stage' (it moved on), 'busy', 'offline' or 'fail'.
 */
export async function actFeedback({ id, action, note, choice, text, attachments = [], urgent, force }, post = api) {
  try {
    const r = await post('/api/feedback/act', { method: 'POST', body: JSON.stringify({ ...(id ? { id } : {}), action, ...(note ? { note } : {}), ...(choice ? { choice } : {}), ...(text ? { text } : {}), ...(attachments.length ? { attachments } : {}), ...(typeof urgent === 'boolean' ? { urgent } : {}), ...(force ? { force: true } : {}) }) })
    return { stage: typeof r?.stage === 'string' ? r.stage : null }
  } catch (e) {
    const err = new Error(e?.message || 'failed')
    err.kind = e?.data?.code === 'wrong-stage' || e?.status === 404 ? 'stage' : e?.status === 429 ? 'busy' : e?.status ? 'fail' : 'offline'
    throw err
  }
}
