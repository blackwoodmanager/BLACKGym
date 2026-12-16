// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FeedbackSheet } from './FeedbackSheet.jsx'
import { resetDraft } from '../lib/feedback-draft.js'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({ calls: [] }))
vi.mock('../lib/api.js', () => ({
  api: vi.fn(async (path, init) => {
    const body = init?.body ? JSON.parse(init.body) : null
    mocks.calls.push({ path, body })
    if (path === '/api/feedback/upload') return { ok: true, id: 'a-1700000000000-12345678', name: body.name, mime: body.mime, size: 67 }
    if (path === '/api/feedback' && init?.method === 'POST') return { ok: true, id: 'fa-1', link: 'https://orch.example.com/#task-fa-1' }
    if (path === '/api/feedback') return { ok: true, items: [], release: null }
    return { ok: true }
  })
}))

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
let host, root, createUrl, revokeUrl
const settle = async () => { for (let i = 0; i < 8; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)) }) }

describe('FeedbackSheet screenshot paste', () => {
  beforeEach(() => {
    mocks.calls.length = 0
    resetDraft()
    createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:shot/1')
    revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    resetDraft()
    createUrl.mockRestore()
    revokeUrl.mockRestore()
  })

  it('pastes an image into the textarea, shows a preview, and sends its attachment id', async () => {
    act(() => root.render(<FeedbackSheet route="/home" close={() => {}} />))
    await settle()
    const ta = host.querySelector('textarea')
    const file = new File([PNG], 'paste.png', { type: 'image/png' })
    const ev = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(ev, 'clipboardData', {
      value: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }], files: [file] }
    })
    await act(async () => { ta.dispatchEvent(ev) })
    await settle()

    expect(ev.defaultPrevented).toBe(true)
    expect(host.querySelector('.fb-shots img')?.getAttribute('src')).toBe('blob:shot/1')
    expect(mocks.calls.some(c => c.path === '/api/feedback/upload')).toBe(true)

    const sendBtn = [...host.querySelectorAll('button')].at(-1)
    expect(sendBtn.disabled).toBe(false)
    await act(async () => { sendBtn.click() })
    await settle()

    const submit = mocks.calls.find(c => c.path === '/api/feedback' && c.body)
    expect(submit.body.attachments).toEqual(['a-1700000000000-12345678'])
  })

  it('leaves plain text paste alone and removes a screenshot cleanly', async () => {
    act(() => root.render(<FeedbackSheet route="/home" close={() => {}} />))
    await settle()
    const ta = host.querySelector('textarea')
    const textPaste = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(textPaste, 'clipboardData', {
      value: { items: [{ kind: 'string', type: 'text/plain' }], files: [] }
    })
    await act(async () => { ta.dispatchEvent(textPaste) })
    expect(textPaste.defaultPrevented).toBe(false)
    expect(host.querySelector('.fb-shots')).toBe(null)

    const file = new File([PNG], 'paste.png', { type: 'image/png' })
    const imgPaste = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(imgPaste, 'clipboardData', {
      value: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }], files: [file] }
    })
    await act(async () => { ta.dispatchEvent(imgPaste) })
    await settle()
    expect(host.querySelectorAll('.fb-shot')).toHaveLength(1)

    await act(async () => { host.querySelector('.fb-shot-rm').click() })
    expect(host.querySelector('.fb-shots')).toBe(null)
    expect(revokeUrl).toHaveBeenCalledWith('blob:shot/1')
  })
})
