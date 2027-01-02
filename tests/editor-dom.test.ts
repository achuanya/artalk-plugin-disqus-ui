import type { Editor } from 'artalk'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ensureEditorDom } from '../src/editor/editor-dom'

function div(className = ''): HTMLDivElement {
  const el = document.createElement('div')
  if (className) el.className = className
  return el
}

function textInput(className: string): HTMLInputElement {
  const el = document.createElement('input')
  el.className = className
  return el
}

function buildEditor() {
  const $el = div('atk-main-editor')
  const $textareaWrap = div('atk-textarea-wrap')
  const $textarea = document.createElement('textarea')
  $textarea.className = 'atk-textarea'
  $textareaWrap.appendChild($textarea)

  const $plugPanelWrap = div('atk-plug-panel-wrap')

  const $bottom = div('atk-bottom')
  const $bottomLeft = div('atk-item atk-bottom-left')
  const $stateWrap = div('atk-state-wrap')
  const $plugBtnWrap = div('atk-plug-btn-wrap')
  $bottomLeft.append($stateWrap, $plugBtnWrap)
  const $bottomRight = div('atk-item')
  const $submitBtn = document.createElement('button')
  $submitBtn.className = 'atk-send-btn'
  $bottomRight.appendChild($submitBtn)
  $bottom.append($bottomLeft, $bottomRight)

  const $header = div('atk-header')
  const $name = textInput('atk-name')
  const $email = textInput('atk-email')
  const $link = textInput('atk-link')
  $header.append($name, $email, $link)

  const $notifyWrap = div('atk-notify-wrap')

  // Deliberately start from a different order than the target layout.
  $el.append($header, $notifyWrap, $bottom, $plugPanelWrap, $textareaWrap)

  const ui = {
    $el,
    $name,
    $email,
    $link,
    $textarea,
    $submitBtn,
    $textareaWrap,
    $plugPanelWrap,
    $bottom,
    $header,
    $notifyWrap,
    $stateWrap,
    $plugBtnWrap,
  }
  const editor = {
    getUI: () => ui,
    getEl: () => $el,
  } as unknown as Editor

  return { editor, ui, $bottomRight }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ensureEditorDom', () => {
  it('rearranges the editor into the iDisqus layout using the existing nodes', () => {
    const { editor, ui, $bottomRight } = buildEditor()

    const refs = ensureEditorDom(editor)
    expect(refs).not.toBeNull()
    if (!refs) return

    // .atk-main-editor: avatar -> form
    expect(Array.from(ui.$el.children)).toEqual([refs.$avatar, refs.$form])
    expect(refs.$avatarImg.parentElement).toBe(refs.$avatar)

    // .atk-editor-form: input box -> guest fields -> notify wrap
    expect(Array.from(refs.$form.children)).toEqual([refs.$inputBox, ui.$header, ui.$notifyWrap])

    // .atk-input-box: textarea wrap -> plug panel wrap -> bottom bar
    expect(Array.from(refs.$inputBox.children)).toEqual([
      ui.$textareaWrap,
      ui.$plugPanelWrap,
      ui.$bottom,
    ])

    expect(ui.$header.classList.contains('atk-editor-guest')).toBe(true)
    expect($bottomRight.classList.contains('atk-bottom-right')).toBe(true)

    // Nodes are moved, never cloned or replaced.
    expect(refs.$textarea).toBe(ui.$textarea)
    expect(refs.$plugPanelWrap).toBe(ui.$plugPanelWrap)
    expect(refs.$notifyWrap).toBe(ui.$notifyWrap)
  })

  it('is idempotent across repeated calls', () => {
    const { editor, ui } = buildEditor()

    const first = ensureEditorDom(editor)
    const orderAfterFirst = Array.from(ui.$el.querySelectorAll('*'))
    const second = ensureEditorDom(editor)

    expect(second).toEqual(first)
    expect(Array.from(ui.$el.querySelectorAll('*'))).toEqual(orderAfterFirst)
    expect(ui.$el.querySelectorAll('.atk-editor-avatar').length).toBe(1)
    expect(ui.$el.querySelectorAll('.atk-editor-form').length).toBe(1)
  })

  it('returns null and warns when a required editor element is missing', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ui } = buildEditor()
    const uiWithoutPanel = { ...ui, $plugPanelWrap: undefined }

    const brokenEditor = {
      getUI: () => uiWithoutPanel,
      getEl: () => ui.$el,
    } as unknown as Editor

    expect(ensureEditorDom(brokenEditor)).toBeNull()
    expect(warnSpy).toHaveBeenCalledOnce()
  })
})
