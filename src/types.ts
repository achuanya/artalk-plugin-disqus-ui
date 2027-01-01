import type { Editor } from 'artalk'

export interface ArtalkDisqusUiPluginOptions {
  placeholders?: {
    name?: string
    email?: string
    link?: string
  }
}

export type EditorUI = ReturnType<Editor['getUI']>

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
