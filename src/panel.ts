import type { Editor } from 'artalk'
import type { EditorRefs } from './types'

export interface PanelController {
  refresh(): void
  dispose(): void
}

const PLACE_TOP_CLASS = 'atk-panel-place-top'
const PLACE_BOTTOM_CLASS = 'atk-panel-place-bottom'
const PREVIEW_PANEL_CLASS = 'atk-editor-plug-preview'
const PREVIEW_ACTIVE_CLASS = 'atk-preview-panel'
const PREVIEW_ACTIVE_BOX_CLASS = 'atk-preview-panel-open'
const SAFE_GAP = 8
const DEFAULT_PANEL_HEIGHT = 240

function warn(message: string, err?: unknown): void {
  if (err !== undefined) console.warn(`[artalk-plugin-disqus-ui] ${message}`, err)
  else console.warn(`[artalk-plugin-disqus-ui] ${message}`)
}

/**
 * Floating plug panel polyfills:
 * - smart placement above/below the toolbar based on viewport space
 * - close the emoticon panel after choosing an emoticon
 * - manages `.atk-preview-panel` on the wrap while the markdown preview is
 *   the visible panel (also acts as the CSS `:has()` fallback)
 */
export function setupPanel(editor: Editor, refs: EditorRefs): PanelController {
  const { $plugPanelWrap, $inputBox, $bottom } = refs
  let disposed = false
  let rafId: number | null = null
  let lastPlacement: 'top' | 'bottom' | null = null
  const panelDisplays = new WeakMap<HTMLElement, string>()

  const isPanelDisplayed = (): boolean => $plugPanelWrap.style.display !== 'none'

  const hasActivePreview = (): boolean => {
    if (!isPanelDisplayed()) return false
    return Array.from($plugPanelWrap.children).some((el) => {
      const child = el as HTMLElement
      return child.classList.contains(PREVIEW_PANEL_CLASS) && child.style.display !== 'none'
    })
  }

  const cachePanelDisplays = (): void => {
    Array.from($plugPanelWrap.children).forEach((el) => {
      const child = el as HTMLElement
      panelDisplays.set(child, child.style.display)
    })
  }

  const updatePreviewClass = (): void => {
    const active = hasActivePreview()
    $plugPanelWrap.classList.toggle(PREVIEW_ACTIVE_CLASS, active)
    $inputBox.classList.toggle(PREVIEW_ACTIVE_BOX_CLASS, active)
  }

  const isPanelVisible = (): boolean => {
    if (disposed) return false
    if (!isPanelDisplayed()) return false
    return $plugPanelWrap.offsetHeight > 0
  }

  const clearPanelState = (): void => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId)
      rafId = null
    }
    $plugPanelWrap.classList.remove(PLACE_TOP_CLASS, PLACE_BOTTOM_CLASS)
    lastPlacement = null
  }

  const updatePlacement = (): void => {
    if (disposed) return
    if (!isPanelDisplayed() || $plugPanelWrap.offsetHeight <= 0) return

    const panelHeight = $plugPanelWrap.offsetHeight || DEFAULT_PANEL_HEIGHT
    const boxRect = $inputBox.getBoundingClientRect()
    const toolbarHeight = $bottom ? $bottom.offsetHeight : 0
    const spaceAbove = boxRect.bottom - toolbarHeight
    const placeTop = spaceAbove >= panelHeight + SAFE_GAP

    const nextPlacement: 'top' | 'bottom' = placeTop ? 'top' : 'bottom'
    const targetClass = placeTop ? PLACE_TOP_CLASS : PLACE_BOTTOM_CLASS
    const alreadyApplied =
      lastPlacement === nextPlacement && $plugPanelWrap.classList.contains(targetClass)
    if (alreadyApplied) return

    $plugPanelWrap.classList.remove(PLACE_TOP_CLASS, PLACE_BOTTOM_CLASS)
    $plugPanelWrap.classList.add(targetClass)
    lastPlacement = nextPlacement
  }

  const schedulePlacement = (): void => {
    if (disposed || rafId !== null) return
    rafId = window.requestAnimationFrame(() => {
      rafId = null
      if (disposed) return
      if (!isPanelDisplayed() || $plugPanelWrap.offsetHeight <= 0) return
      updatePlacement()
    })
  }

  const observer = new MutationObserver((records) => {
    if (disposed) return

    let relevant = false
    for (const record of records) {
      if (record.target === $plugPanelWrap) {
        // Wrap shown/hidden (style) or direct panel children replaced.
        if (record.type === 'childList' || record.type === 'attributes') {
          relevant = true
          break
        }
        continue
      }

      // Only inspect style `display` transitions of direct panel children;
      // ignore preview height writes from preview-sync and deep DOM updates.
      if (record.type === 'attributes' && record.attributeName === 'style') {
        const target = record.target as HTMLElement
        if (
          target.parentElement === $plugPanelWrap &&
          panelDisplays.get(target) !== target.style.display
        ) {
          panelDisplays.set(target, target.style.display)
          relevant = true
          break
        }
      }
    }
    if (!relevant) return

    cachePanelDisplays()
    updatePreviewClass()
    if (!isPanelDisplayed()) {
      clearPanelState()
      return
    }
    schedulePlacement()
  })
  // Do not observe `class`: we toggle placement/preview classes ourselves.
  observer.observe($plugPanelWrap, {
    attributes: true,
    attributeFilter: ['style'],
    childList: true,
    subtree: true,
  })

  const onResize = () => {
    if (disposed) return
    if (!isPanelDisplayed() || $plugPanelWrap.offsetHeight <= 0) return
    schedulePlacement()
  }
  window.addEventListener('resize', onResize)

  const onClick = (e: MouseEvent) => {
    if (disposed) return
    const target = e.target as Element | null
    if (!target || typeof target.closest !== 'function') return
    const $item = target.closest<HTMLElement>('.atk-editor-plug-emoticons .atk-grp .atk-item')
    if (!$item) return
    if ($item.closest('.atk-grp-switcher')) return
    try {
      editor.getPlugins()?.closePluginPanel()
    } catch (err) {
      warn('failed to close plugin panel', err)
    }
  }
  $plugPanelWrap.addEventListener('click', onClick)

  cachePanelDisplays()
  updatePreviewClass()
  if (isPanelVisible()) schedulePlacement()

  return {
    refresh() {
      if (disposed) return
      cachePanelDisplays()
      updatePreviewClass()
      if (!isPanelDisplayed()) {
        clearPanelState()
        return
      }
      if (isPanelVisible()) schedulePlacement()
    },
    dispose() {
      if (disposed) return
      disposed = true
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      clearPanelState()
      $plugPanelWrap.classList.remove(PREVIEW_ACTIVE_CLASS)
      $inputBox.classList.remove(PREVIEW_ACTIVE_BOX_CLASS)
      observer.disconnect()
      window.removeEventListener('resize', onResize)
      $plugPanelWrap.removeEventListener('click', onClick)
    },
  }
}
