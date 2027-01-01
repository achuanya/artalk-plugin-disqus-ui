/// <reference path="./env.d.ts" />
import type { ArtalkPlugin, Context, Editor } from 'artalk'
import styles from './style/index.scss?inline'
import type { ArtalkDisqusUiPluginOptions, EditorRefs } from './types'
import { ensureEditorDom } from './editor-dom'
import { setupFocus, type FocusController } from './focus'
import { setupAvatar, type AvatarController } from './avatar'
import { setupSubmitBtn, type SubmitBtnController } from './submit-btn'
import { applyPlaceholders } from './placeholders'
import { setupCommentDate, type CommentDateController } from './comment-date'
import { setupPanel, type PanelController } from './panel'
import { setupPreviewSync, type PreviewSyncController } from './preview-sync'
import { setupCommentClosed, type CommentClosedController } from './comment-closed'

const STYLE_ID = 'artalk-plugin-disqus-ui-style'

function ensureStyleInjected() {
  if (typeof document === 'undefined') return
  if (document.getElementById(STYLE_ID)) return
  const $style = document.createElement('style')
  $style.id = STYLE_ID
  $style.setAttribute('data-artalk-plugin', 'disqus-ui')
  $style.textContent = styles
  document.head.appendChild($style)
}

function getEditor(ctx: Context): Editor | null {
  try {
    const editor = ctx.inject('editor')
    if (!editor) {
      console.warn('[artalk-plugin-disqus-ui] editor service is unavailable')
      return null
    }
    return editor
  } catch (err) {
    console.warn('[artalk-plugin-disqus-ui] failed to inject editor service', err)
    return null
  }
}

export const ArtalkDisqusUiPlugin: ArtalkPlugin<ArtalkDisqusUiPluginOptions> = (
  ctx,
  options,
) => {
  ensureStyleInjected()

  let refs: EditorRefs | null = null
  let focus: FocusController | null = null
  let avatar: AvatarController | null = null
  let submitBtn: SubmitBtnController | null = null
  let panel: PanelController | null = null
  let previewSync: PreviewSyncController | null = null
  let commentDate: CommentDateController | null = null
  let commentClosed: CommentClosedController | null = null
  let disposed = false

  const disposeEditorControllers = () => {
    focus?.dispose()
    focus = null
    avatar?.dispose()
    avatar = null
    submitBtn?.dispose()
    submitBtn = null
    panel?.dispose()
    panel = null
    previewSync?.dispose()
    previewSync = null
    commentClosed?.dispose()
    commentClosed = null
  }

  const syncEditorDom = (editor: Editor): EditorRefs | null => {
    const next = ensureEditorDom(editor)
    if (!next) return null

    // Normally the editor element is created once per Artalk instance. If it
    // was unexpectedly replaced, rebuild controllers against the new nodes so
    // no listener stays attached to a detached tree.
    if (refs && !sameEditorRefs(refs, next)) disposeEditorControllers()
    refs = next
    return refs
  }

  const setupEditorFeatures = (editor: Editor, editorRefs: EditorRefs) => {
    if (!focus) focus = setupFocus(editorRefs)
    if (!avatar) avatar = setupAvatar(ctx, editorRefs)
    if (!submitBtn) submitBtn = setupSubmitBtn(ctx, editor, editorRefs)
    if (!panel) panel = setupPanel(editor, editorRefs)
    if (!previewSync) previewSync = setupPreviewSync(ctx, editor, editorRefs)
    if (!commentClosed) commentClosed = setupCommentClosed(ctx, editorRefs)
  }

  const onMounted = () => {
    if (disposed) return

    if (!commentDate) {
      commentDate = setupCommentDate(ctx)
      commentDate.scan()
    }

    const editor = getEditor(ctx)
    if (!editor) return

    const editorRefs = syncEditorDom(editor)
    if (!editorRefs) return

    setupEditorFeatures(editor, editorRefs)
    applyPlaceholders(editorRefs, options)
    commentClosed?.refresh()
  }

  const onUpdated = () => {
    if (disposed) return

    commentDate?.scan()

    const editor = getEditor(ctx)
    if (!editor) return

    const editorRefs = syncEditorDom(editor)
    if (!editorRefs) return

    setupEditorFeatures(editor, editorRefs)
    applyPlaceholders(editorRefs, options)
    avatar?.refresh()
    submitBtn?.apply()
    panel?.refresh()
    previewSync?.onUpdated()
    commentClosed?.refresh()
  }

  const onUnmounted = () => {
    if (disposed) return
    disposed = true

    disposeEditorControllers()
    commentDate?.dispose()
    commentDate = null
    refs = null

    ctx.off('mounted', onMounted)
    ctx.off('updated', onUpdated)
    ctx.off('unmounted', onUnmounted)
  }

  ctx.watchConf(['sendBtn'], () => {
    if (disposed) return
    submitBtn?.apply()
  })
  ctx.on('mounted', onMounted)
  ctx.on('updated', onUpdated)
  ctx.on('unmounted', onUnmounted)
}

function sameEditorRefs(a: EditorRefs, b: EditorRefs): boolean {
  const keys = Object.keys(a) as (keyof EditorRefs)[]
  return keys.every((key) => a[key] === b[key])
}

// `@artalk/plugin-kit` injects this browser-global registration through its
// Vite transform hook, but that hook compares a backslash Windows path with
// Vite's forward-slash module id and skips it on Windows. Keep the same
// idempotent registration here so both `pnpm dev` and `.iife.js` work
// regardless of the platform (and double registration on other platforms is a
// harmless no-op because Artalk stores plugins in a Set).
if (typeof window !== 'undefined') {
  const win = window as typeof window & {
    ArtalkPlugins?: Record<string, unknown>
    Artalk?: { use?: (plugin: ArtalkPlugin<ArtalkDisqusUiPluginOptions>) => void }
  }
  if (!win.ArtalkPlugins) win.ArtalkPlugins = {}
  win.ArtalkPlugins.ArtalkDisqusUiPlugin = ArtalkDisqusUiPlugin
  if (typeof win.Artalk?.use === 'function') win.Artalk.use(ArtalkDisqusUiPlugin)
}
