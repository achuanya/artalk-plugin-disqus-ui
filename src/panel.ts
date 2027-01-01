import type { Editor } from 'artalk'
import type { EditorRefs } from './types'
import {
  setupEmoticonPanelMotion,
  type EmoticonPanelTarget,
} from './emoticon-panel'

export interface PanelController {
  refresh(): void
  dispose(): void
}

const PLACE_TOP_CLASS = 'atk-panel-place-top'
const PLACE_BOTTOM_CLASS = 'atk-panel-place-bottom'
const PREVIEW_PANEL_CLASS = 'atk-editor-plug-preview'
const PREVIEW_ACTIVE_CLASS = 'atk-preview-panel'
const PREVIEW_ACTIVE_BOX_CLASS = 'atk-preview-panel-open'
const EMOTICON_PANEL_CLASS = 'atk-editor-plug-emoticons'
const SAFE_GAP = 8
const DEFAULT_PANEL_HEIGHT = 240

/** The plug panel Artalk currently displays inside `.atk-plug-panel-wrap`. */
type ActivePanel = 'emoticons' | 'preview' | 'other' | null

function warn(message: string, err?: unknown): void {
  if (err !== undefined) console.warn(`[artalk-plugin-disqus-ui] ${message}`, err)
  else console.warn(`[artalk-plugin-disqus-ui] ${message}`)
}

/**
 * Plug panel polyfills:
 * - emoticon panel expands in flow inside the bottom area, with an
 *   interruptible expand/collapse motion (see `emoticon-panel.ts`)
 * - markdown preview flows below the toolbar: `.atk-preview-panel` on the wrap
 *   (also acts as the CSS `:has()` fallback)
 * - any other panel floats above/below the toolbar, placed by viewport space
 * - close the emoticon panel after choosing an emoticon
 */
export function setupPanel(editor: Editor, refs: EditorRefs): PanelController {
  const { $plugPanelWrap, $inputBox, $bottom } = refs
  let disposed = false
  let rafId: number | null = null
  let lastPlacement: 'top' | 'bottom' | null = null
  const panelDisplays = new WeakMap<HTMLElement, string>()
  const motion = setupEmoticonPanelMotion(refs)

  const isPanelDisplayed = (): boolean => $plugPanelWrap.style.display !== 'none'

  /** Artalk displays exactly one panel at a time inside the wrap. */
  const getActivePanel = (): ActivePanel => {
    if (!isPanelDisplayed()) return null
    for (const el of Array.from($plugPanelWrap.children)) {
      const child = el as HTMLElement
      if (child.style.display === 'none') continue
      if (child.classList.contains(EMOTICON_PANEL_CLASS)) return 'emoticons'
      if (child.classList.contains(PREVIEW_PANEL_CLASS)) return 'preview'
      return 'other'
    }
    return null
  }

  const cachePanelDisplays = (): void => {
    Array.from($plugPanelWrap.children).forEach((el) => {
      const child = el as HTMLElement
      panelDisplays.set(child, child.style.display)
    })
  }

  const updatePreviewClass = (active: ActivePanel): void => {
    const preview = active === 'preview'
    $plugPanelWrap.classList.toggle(PREVIEW_ACTIVE_CLASS, preview)
    $inputBox.classList.toggle(PREVIEW_ACTIVE_BOX_CLASS, preview)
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
    // The emoticon panel is laid out in flow; it never floats.
    if (getActivePanel() === 'emoticons') {
      clearPanelState()
      return
    }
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

  /**
   * How the emoticon panel motion should read the current DOM state. Artalk
   * closes a panel by hiding the whole wrap and leaves the panel itself
   * displayed, so "wrap hidden + panel still displayed" is a plain close.
   */
  const getMotionTarget = (active: ActivePanel, rebuilt: boolean): EmoticonPanelTarget => {
    if (active === 'emoticons') return 'open'
    // Another panel took over, or the plug UI was rebuilt: nothing left to animate.
    if (active !== null || rebuilt) return 'reset'
    const $emoticons = $plugPanelWrap.querySelector<HTMLElement>(
      `:scope > .${EMOTICON_PANEL_CLASS}`,
    )
    return $emoticons && $emoticons.style.display !== 'none' ? 'close' : 'reset'
  }

  /** Bring layout classes, placement and the emoticon panel motion in line with the DOM. */
  const syncPanel = (animate: boolean, rebuilt = false): void => {
    cachePanelDisplays()
    const active = getActivePanel()

    // The preview class first: while it is present the wrap is laid out as the
    // preview, and the emoticon motion measures the wrap's in-flow height.
    updatePreviewClass(active)
    motion.sync(getMotionTarget(active, rebuilt), animate)

    // The emoticon panel is laid out in flow; it never floats.
    if (active && active !== 'emoticons') schedulePlacement()
    else clearPanelState()
  }

  const observer = new MutationObserver((records) => {
    if (disposed) return

    let relevant = false
    let rebuilt = false
    for (const record of records) {
      if (record.target === $plugPanelWrap) {
        // Wrap shown/hidden (style) or direct panel children replaced.
        if (record.type === 'childList') rebuilt = true
        if (record.type === 'childList' || record.type === 'attributes') {
          relevant = true
          continue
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
        }
      }
    }
    // Scan every record (no early exit): a wrap `childList` record anywhere in
    // the batch means the plug UI was rebuilt and nothing should be animated.
    if (!relevant) return

    syncPanel(true, rebuilt)
  })
  // Do not observe `class`: the layout/motion classes are toggled by ourselves.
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

  syncPanel(false)

  return {
    refresh() {
      if (disposed) return
      syncPanel(false)
    },
    dispose() {
      if (disposed) return
      disposed = true
      motion.dispose()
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
