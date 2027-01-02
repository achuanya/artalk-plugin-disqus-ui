import type { Context, Editor } from 'artalk'
import type { PluginController } from '../shared/controller'
import { warn } from '../shared/logger'
import type { EditorRefs } from '../shared/types'

interface AdaptivePlugin {
  adaptiveHeightByContent?: (...args: unknown[]) => unknown
}

interface AdaptivePatch {
  original: (...args: unknown[]) => unknown
  wrapped: (...args: unknown[]) => unknown
}

/**
 * Patches are tracked module-wide so a plugin instance is never wrapped twice,
 * even if a controller is torn down and rebuilt while a wrap is still active.
 */
const adaptivePatches = new WeakMap<object, AdaptivePatch>()

/**
 * P2 best-effort preview height sync:
 * - ResizeObserver on the textarea
 * - MutationObserver on the preview panel content / display
 * - image load/error listeners inside preview
 * - wraps the built-in Textarea plugin's adaptiveHeightByContent() to disable
 *   the CSS height transition while measuring (duck typing, no internal import).
 *   The wrapper is removed again on `dispose`.
 */
export function setupPreviewSync(ctx: Context, editor: Editor, refs: EditorRefs): PluginController {
  const { $plugPanelWrap, $textarea } = refs
  const warnedKeys = new Set<string>()
  const warnOnce = (key: string, message: string, err?: unknown) => {
    if (warnedKeys.has(key)) return
    warnedKeys.add(key)
    warn(message, err)
  }

  let disposed = false
  let rafId: number | null = null
  let repatchTimer: number | null = null
  let currentPreview: HTMLElement | null = null
  let lastPreviewDisplay = ''
  let contentObserver: MutationObserver | null = null
  let wrapObserver: MutationObserver | null = null
  let resizeObserver: ResizeObserver | null = null
  const imageCleanups = new Map<HTMLImageElement, () => void>()
  const patchedHere: object[] = []

  const getPreviewElement = (): HTMLElement | null => {
    for (const child of Array.from($plugPanelWrap.children)) {
      if (child.classList.contains('atk-editor-plug-preview')) {
        return child as HTMLElement
      }
    }
    return null
  }

  const isPreviewVisible = (): boolean => {
    if (disposed) return false
    if ($plugPanelWrap.style.display === 'none') return false
    if (!currentPreview || !currentPreview.isConnected) return false
    if (currentPreview.parentElement !== $plugPanelWrap) return false
    if (currentPreview.style.display === 'none') return false
    return true
  }

  const scanImages = (): void => {
    if (!currentPreview || disposed) return
    const imgs = currentPreview.querySelectorAll<HTMLImageElement>('img')
    imgs.forEach((img) => {
      if (img.complete || imageCleanups.has(img)) return
      const onSettle = () => {
        cleanup()
        if (disposed) return
        if (isPreviewVisible()) scheduleSync()
      }
      const cleanup = () => {
        img.removeEventListener('load', onSettle)
        img.removeEventListener('error', onSettle)
        imageCleanups.delete(img)
      }
      imageCleanups.set(img, cleanup)
      img.addEventListener('load', onSettle)
      img.addEventListener('error', onSettle)
    })
  }

  const clearImageListeners = (): void => {
    imageCleanups.forEach((cleanup) => cleanup())
    imageCleanups.clear()
  }

  const refreshPreviewTarget = (): void => {
    if (disposed) return
    const next = getPreviewElement()
    if (next === currentPreview) return

    contentObserver?.disconnect()
    currentPreview = next
    lastPreviewDisplay = next?.style.display ?? ''
    if (contentObserver && next) {
      contentObserver.observe(next, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['style'],
      })
    }
    scanImages()
  }

  const syncHeight = (): void => {
    if (disposed) return
    if (!isPreviewVisible() || !currentPreview) return
    const preview = currentPreview
    const prevInlineHeight = preview.style.height
    preview.style.height = 'auto'
    const previewNatural = preview.scrollHeight
    preview.style.height = prevInlineHeight
    const target = Math.max(previewNatural, $textarea.offsetHeight)
    if (target <= 0) return
    const targetHeight = `${target}px`
    if (preview.style.height !== targetHeight || preview.offsetHeight !== target) {
      preview.style.height = targetHeight
    }
  }

  const scheduleSync = (): void => {
    if (disposed || rafId !== null) return
    rafId = window.requestAnimationFrame(() => {
      rafId = null
      if (disposed) return
      refreshPreviewTarget()
      if (!isPreviewVisible()) return
      syncHeight()
    })
  }

  const getPlugins = (): unknown[] => {
    try {
      const manager = editor.getPlugins()
      if (!manager || typeof manager.getPlugins !== 'function') return []
      const list = manager.getPlugins()
      return Array.isArray(list) ? list : []
    } catch (err) {
      warnOnce('plugins-access', 'failed to read editor plugins for preview height patch', err)
      return []
    }
  }

  const patchAdaptiveHeight = (): void => {
    if (disposed) return
    const plugins = getPlugins()
    let candidates = 0
    for (const plug of plugins) {
      if (!plug || typeof plug !== 'object') continue
      const candidate = plug as AdaptivePlugin
      if (typeof candidate.adaptiveHeightByContent !== 'function') continue
      candidates++
      if (adaptivePatches.has(plug)) continue
      const original = candidate.adaptiveHeightByContent
      const wrapped = function (this: unknown, ...args: unknown[]): unknown {
        const prevTransition = $textarea.style.transition
        $textarea.style.transition = 'none'
        let result: unknown
        try {
          result = original.apply(this, args)
        } catch (err) {
          warn('adaptiveHeightByContent() failed during patched call', err)
          result = undefined
        } finally {
          // Force reflow before restoring the CSS transition.
          void $textarea.offsetHeight
          $textarea.style.transition = prevTransition
        }
        scheduleSync()
        return result
      }
      candidate.adaptiveHeightByContent = wrapped
      adaptivePatches.set(plug, { original, wrapped })
      patchedHere.push(plug)
    }
    if (candidates === 0) {
      warnOnce(
        'adaptive-missing',
        'adaptiveHeightByContent() not found on editor plugins; textarea transition patch skipped',
      )
    }
  }

  const unpatchAdaptiveHeight = (): void => {
    for (const plug of patchedHere) {
      const patch = adaptivePatches.get(plug)
      const candidate = plug as AdaptivePlugin
      if (patch && candidate.adaptiveHeightByContent === patch.wrapped) {
        candidate.adaptiveHeightByContent = patch.original
      }
      adaptivePatches.delete(plug)
    }
    patchedHere.length = 0
  }

  const refresh = (): void => {
    if (disposed) return
    if (repatchTimer !== null) window.clearTimeout(repatchTimer)
    repatchTimer = window.setTimeout(() => {
      repatchTimer = null
      if (disposed) return
      refreshPreviewTarget()
      patchAdaptiveHeight()
      if (isPreviewVisible()) scheduleSync()
    }, 0)
  }

  // Observe preview panel content + display style changes.
  contentObserver = new MutationObserver((records) => {
    if (disposed || !currentPreview) return
    let shouldSync = false
    for (const record of records) {
      if (record.type === 'attributes') {
        // Ignore our own inline height writes; only react to display changes.
        if (currentPreview.style.display !== lastPreviewDisplay) {
          lastPreviewDisplay = currentPreview.style.display
          shouldSync = true
        }
        continue
      }
      shouldSync = true
    }
    if (!shouldSync) return
    scanImages()
    if (isPreviewVisible()) scheduleSync()
  })

  // Observe plug panel wrap style (show/hide) and direct children (panel swap).
  wrapObserver = new MutationObserver(() => {
    if (disposed) return
    refreshPreviewTarget()
    if (isPreviewVisible()) scheduleSync()
  })
  wrapObserver.observe($plugPanelWrap, {
    attributes: true,
    attributeFilter: ['style'],
    childList: true,
  })

  if (typeof ResizeObserver === 'undefined') {
    warnOnce('resize-observer', 'ResizeObserver is unavailable; preview height sync is degraded')
  } else {
    resizeObserver = new ResizeObserver(() => {
      if (disposed) return
      if (isPreviewVisible()) scheduleSync()
    })
    resizeObserver.observe($textarea)
  }

  refreshPreviewTarget()
  patchAdaptiveHeight()
  if (ctx.getConf().preview !== false && !currentPreview) {
    warnOnce(
      'preview-missing',
      'preview panel (.atk-editor-plug-preview) not found; preview height sync waits for it',
    )
  }
  if (isPreviewVisible()) scheduleSync()

  return {
    refresh,
    dispose() {
      if (disposed) return
      disposed = true
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      if (repatchTimer !== null) {
        window.clearTimeout(repatchTimer)
        repatchTimer = null
      }
      contentObserver?.disconnect()
      wrapObserver?.disconnect()
      resizeObserver?.disconnect()
      clearImageListeners()
      unpatchAdaptiveHeight()
      contentObserver = null
      wrapObserver = null
      resizeObserver = null
      currentPreview = null
    },
  }
}
