import type { EditorRefs } from './types'

export interface FocusController {
  dispose(): void
}

/**
 * iDisqus-style focus state machine.
 *
 * focus -> .atk-editing + .atk-focus
 * blur  -> remove .atk-focus only (keep .atk-editing so the box stays expanded)
 * mousedown on toolbar / plug panel -> preventDefault to avoid stealing focus
 * from the textarea, except for real form controls inside the panel.
 */
export function setupFocus(refs: EditorRefs): FocusController {
  const { $textarea, $inputBox, $bottom, $plugPanelWrap } = refs

  const onFocus = () => {
    $inputBox.classList.add('atk-editing')
    $inputBox.classList.add('atk-focus')
  }

  const onBlur = () => {
    $inputBox.classList.remove('atk-focus')
  }

  const onToolMouseDown = (e: MouseEvent) => {
    const target = e.target as Element | null
    if (
      target &&
      typeof target.closest === 'function' &&
      target.closest('input, textarea, [contenteditable="true"]')
    ) {
      return
    }
    e.preventDefault()
  }

  $textarea.addEventListener('focus', onFocus)
  $textarea.addEventListener('blur', onBlur)
  $bottom.addEventListener('mousedown', onToolMouseDown)
  $plugPanelWrap.addEventListener('mousedown', onToolMouseDown)

  return {
    dispose() {
      $textarea.removeEventListener('focus', onFocus)
      $textarea.removeEventListener('blur', onBlur)
      $bottom.removeEventListener('mousedown', onToolMouseDown)
      $plugPanelWrap.removeEventListener('mousedown', onToolMouseDown)
    },
  }
}
