/// <reference path="./env.d.ts" />
// The reference above is required by @artalk/plugin-kit's d.ts rollup, which
// compiles `src/main.ts` as a standalone program: it pulls in `env.d.ts` so the
// `*.scss?inline` module declaration is visible outside the tsconfig include.
import type { ArtalkPlugin, Context, Editor } from 'artalk'
import styles from './style/index.scss?inline'
import type { ArtalkDisqusUiPluginOptions } from './options'
import type { PluginController } from './shared/controller'
import { warn } from './shared/logger'
import type { EditorRefs } from './shared/types'
import { setupFocus } from './editor/focus'
import { setupNotify } from './editor/notify'
import { setupAvatar } from './editor/avatar'
import { ensureEditorDom } from './editor/editor-dom'
import { setupSubmitBtn } from './editor/submit-btn'
import { applyPlaceholders } from './editor/placeholders'
import { setupCommentClosed } from './editor/comment-closed'
import { setupCommentDate } from './comment/comment-date'
import { setupPanel } from './panel/panel'
import { setupPreviewSync } from './panel/preview-sync'

export type { ArtalkDisqusUiPluginOptions } from './options'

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
      warn('editor service is unavailable')
      return null
    }
    return editor
  } catch (err) {
    warn('failed to inject editor service', err)
    return null
  }
}

const sameEditorRefs = (a: EditorRefs, b: EditorRefs): boolean =>
  (Object.keys(a) as (keyof EditorRefs)[]).every((key) => a[key] === b[key])

export const ArtalkDisqusUiPlugin: ArtalkPlugin<ArtalkDisqusUiPluginOptions> = (ctx, options) => {
  ensureStyleInjected()

  let refs: EditorRefs | null = null
  let editorControllers: PluginController[] = []
  let commentDate: PluginController | null = null
  let disposed = false

  const disposeEditorControllers = () => {
    for (const controller of editorControllers) controller.dispose()
    editorControllers = []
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
    if (editorControllers.length > 0) return
    editorControllers = [
      setupFocus(editorRefs),
      setupNotify(editorRefs),
      setupAvatar(ctx, editorRefs),
      setupSubmitBtn(ctx, editor, editorRefs),
      setupPanel(editor, editorRefs),
      setupPreviewSync(ctx, editor, editorRefs),
      setupCommentClosed(ctx, editorRefs),
    ]
  }

  const refreshEditorFeatures = () => {
    for (const controller of editorControllers) controller.refresh?.()
  }

  /** Shared handler for `mounted` and `updated`: re-sync DOM, then re-apply state. */
  const sync = () => {
    if (disposed) return

    if (!commentDate) commentDate = setupCommentDate(ctx)
    commentDate.refresh?.()

    const editor = getEditor(ctx)
    if (!editor) return

    const editorRefs = syncEditorDom(editor)
    if (!editorRefs) return

    setupEditorFeatures(editor, editorRefs)
    applyPlaceholders(editorRefs, options)
    refreshEditorFeatures()
  }

  const onUnmounted = () => {
    if (disposed) return
    disposed = true

    disposeEditorControllers()
    commentDate?.dispose()
    commentDate = null
    refs = null

    ctx.off('mounted', sync)
    ctx.off('updated', sync)
    ctx.off('unmounted', onUnmounted)
  }

  ctx.watchConf(['sendBtn'], () => {
    if (disposed) return
    refreshEditorFeatures()
  })
  ctx.on('mounted', sync)
  ctx.on('updated', sync)
  ctx.on('unmounted', onUnmounted)
}

// `@artalk/plugin-kit` injects this browser-global registration through its
// Vite transform hook, but that hook compares a backslash Windows path with
// Vite's forward-slash module id and skips it on Windows. Keep the same
// idempotent registration here so both `pnpm dev` and `.iife.js` work
// regardless of the platform (and double registration on other platforms is a
// harmless no-op because Artalk stores plugins in a Set).
if (typeof window !== 'undefined') {
  // `ArtalkPlugins` is typed by Artalk's global Window augmentation; Artalk
  // itself is only exposed as a global by the embed scripts, hence the cast.
  window.ArtalkPlugins = window.ArtalkPlugins ?? {}
  window.ArtalkPlugins.ArtalkDisqusUiPlugin = ArtalkDisqusUiPlugin
  const globalArtalk = (
    window as typeof window & {
      Artalk?: { use?: (plugin: ArtalkPlugin<ArtalkDisqusUiPluginOptions>) => void }
    }
  ).Artalk
  if (typeof globalArtalk?.use === 'function') globalArtalk.use(ArtalkDisqusUiPlugin)
}
