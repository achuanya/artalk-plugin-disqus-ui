import type { Editor } from 'artalk'
import type { EditorRefs, EditorUI } from './types'

function warn(message: string): void {
  console.warn(`[artalk-plugin-disqus-ui] ${message}`)
}

function createDiv(className: string): HTMLDivElement {
  const el = document.createElement('div')
  el.className = className
  return el
}

function ensureOrder(parent: HTMLElement, children: HTMLElement[]): void {
  const current = Array.from(parent.children)
  const inOrder = children.every((child, index) => current[index] === child)
  if (inOrder) return
  children.forEach((child) => parent.appendChild(child))
}

/**
 * Rearrange the built-in editor DOM into the iDisqus-style layout.
 *
 * Only moves existing nodes (never clones/replaces them) so all cached
 * references and built-in editor plugin listeners remain valid. Idempotent:
 * safe to call again after config updates.
 */
export function ensureEditorDom(editor: Editor): EditorRefs | null {
  const ui: EditorUI = editor.getUI()
  const $el = editor.getEl()
  if (!ui || !$el) {
    warn('editor UI is unavailable, skip DOM rearranging')
    return null
  }

  const {
    $textareaWrap,
    $plugPanelWrap,
    $bottom,
    $header,
    $notifyWrap,
    $submitBtn,
    $textarea,
    $name,
    $email,
    $link,
    $stateWrap,
    $plugBtnWrap,
  } = ui

  if (
    !$textareaWrap ||
    !$plugPanelWrap ||
    !$bottom ||
    !$header ||
    !$notifyWrap ||
    !$submitBtn ||
    !$textarea ||
    !$name ||
    !$email ||
    !$link ||
    !$stateWrap ||
    !$plugBtnWrap
  ) {
    warn('missing expected editor elements, skip DOM rearranging')
    return null
  }

  let $form = $el.querySelector<HTMLElement>(':scope > .atk-editor-form')
  let $avatar = $el.querySelector<HTMLElement>(':scope > .atk-editor-avatar')
  let $avatarImg = $avatar?.querySelector<HTMLImageElement>(':scope > .atk-editor-avatar-img') ?? null
  let $inputBox = $form?.querySelector<HTMLElement>(':scope > .atk-input-box') ?? null

  if (!$avatar) {
    $avatar = createDiv('atk-editor-avatar')
  }
  if (!$avatarImg) {
    $avatarImg = document.createElement('img')
    $avatarImg.className = 'atk-editor-avatar-img'
    $avatarImg.alt = 'avatar'
  }
  if ($avatarImg.parentElement !== $avatar) {
    $avatar.appendChild($avatarImg)
  }

  if (!$form) {
    $form = createDiv('atk-editor-form')
  }
  if (!$inputBox) {
    $inputBox = createDiv('atk-input-box')
  }

  // Order inside .atk-input-box: textarea wrap -> plug panel wrap -> bottom bar.
  ensureOrder($inputBox, [$textareaWrap, $plugPanelWrap, $bottom])

  const $bottomRight = $bottom.querySelector<HTMLElement>(
    ':scope > .atk-item:not(.atk-bottom-left)',
  )
  if ($bottomRight) {
    $bottomRight.classList.add('atk-bottom-right')
  } else {
    warn('missing send button container in .atk-bottom, skip .atk-bottom-right class')
  }

  // Guest fields header moves to the end of the form.
  $header.classList.add('atk-editor-guest')

  // Order inside .atk-editor-form: input box -> guest fields -> notify wrap.
  const formChildren = Array.from($form.children)
  if (
    formChildren[0] !== $inputBox ||
    formChildren[1] !== $header ||
    formChildren[2] !== $notifyWrap
  ) {
    $form.appendChild($inputBox)
    $form.appendChild($header)
    $form.appendChild($notifyWrap)
  }

  // Order inside .atk-main-editor: avatar -> form.
  if ($el.firstElementChild !== $avatar || $avatar.nextElementSibling !== $form) {
    $el.appendChild($avatar)
    $el.appendChild($form)
  }

  return {
    $el,
    $avatar,
    $avatarImg,
    $form,
    $inputBox,
    $header,
    $name,
    $email,
    $link,
    $textareaWrap,
    $textarea,
    $plugPanelWrap,
    $bottom,
    $submitBtn,
    $notifyWrap,
    $stateWrap,
    $plugBtnWrap,
  }
}
