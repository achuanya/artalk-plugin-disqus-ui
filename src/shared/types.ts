import type { Editor } from 'artalk'

export type EditorUI = ReturnType<Editor['getUI']>

/** Stable references to the editor DOM nodes rearranged by `ensureEditorDom`. */
export interface EditorRefs {
  $el: HTMLElement
  $avatar: HTMLElement
  $avatarImg: HTMLImageElement
  $form: HTMLElement
  $inputBox: HTMLElement
  $header: HTMLElement
  $name: HTMLInputElement
  $email: HTMLInputElement
  $link: HTMLInputElement
  $textareaWrap: HTMLElement
  $textarea: HTMLTextAreaElement
  $plugPanelWrap: HTMLElement
  $bottom: HTMLElement
  $submitBtn: HTMLButtonElement
  $notifyWrap: HTMLElement
  $stateWrap: HTMLElement
  $plugBtnWrap: HTMLElement
}
