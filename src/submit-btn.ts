import type { Context, Editor } from 'artalk'
import type { EditorRefs } from './types'

const PAPER_PLANE_ICON =
  `<svg class="atk-send-icon" aria-hidden="true" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">` +
  `<path fill="currentColor" d="M565.747623 792.837176l260.819261 112.921839 126.910435-845.424882L66.087673 581.973678l232.843092 109.933785 562.612725-511.653099-451.697589 563.616588-5.996574 239.832274L565.747623 792.837176z"/>` +
  `</svg>`

export interface SubmitBtnController {
  apply(): void
  dispose(): void
}

/**
 * Submit button icon polyfill.
 *
 * Empty `sendBtn` config renders the paper-plane SVG; non-empty text renders
 * the configured label. Observes the button to restore the icon after the
 * built-in StateEdit plugin exits edit mode (which restores captured innerText
 * as an empty string when the icon was active).
 */
export function setupSubmitBtn(
  ctx: Context,
  editor: Editor,
  refs: EditorRefs,
): SubmitBtnController {
  const $submitBtn = refs.$submitBtn
  let applying = false
  let disposed = false
  let observer: MutationObserver | null = null

  const writeIcon = () => {
    applying = true
    try {
      $submitBtn.innerHTML = PAPER_PLANE_ICON
      observer?.takeRecords()
    } finally {
      applying = false
    }
  }

  const writeText = (text: string) => {
    applying = true
    try {
      $submitBtn.textContent = text
      observer?.takeRecords()
    } finally {
      applying = false
    }
  }

  const getButtonText = () => ($submitBtn.textContent ?? '').trim()

  const apply = () => {
    if (disposed) return
    const sendBtn = ctx.getConf().sendBtn

    if (sendBtn) {
      const hasIcon = !!$submitBtn.querySelector('.atk-send-icon')
      const currentText = getButtonText()
      // Do not clobber edit-state "save" text while editing.
      if (editor.getState() === 'edit' && !hasIcon && currentText !== '') return
      if (hasIcon) {
        writeText(sendBtn)
        return
      }
      if (currentText !== sendBtn) {
        writeText(sendBtn)
      }
      return
    }

    if ($submitBtn.querySelector('.atk-send-icon')) return
    const hasText = getButtonText() !== ''
    if (hasText && editor.getState() === 'edit') return
    writeIcon()
  }

  observer = new MutationObserver(() => {
    if (applying || disposed) return
    const sendBtn = ctx.getConf().sendBtn
    if (!sendBtn && getButtonText() === '' && !$submitBtn.querySelector('.atk-send-icon')) {
      writeIcon()
    }
  })
  observer.observe($submitBtn, { childList: true, subtree: true, characterData: true })

  apply()

  return {
    apply,
    dispose() {
      if (disposed) return
      disposed = true
      observer?.disconnect()
      observer = null
    },
  }
}
