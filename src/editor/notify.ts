import type { NotifyLevel } from 'artalk'
import type { PluginController } from '../shared/controller'
import type { EditorRefs } from '../shared/types'

/** Keep in sync with `$notify-gap` / `$notify-safe-margin` in `_variables.scss`. */
const NOTIFY_GAP = 8
const SAFE_MARGIN = 8
const PLACED_CLASS = 'atk-notify-placed'
const TOP_PROPERTY = '--atk-notify-top'
const PLACE_ATTR = 'data-atk-notify-place'
const LEVEL_ATTR = 'data-atk-notify-level'

/**
 * Artalk core sets the level color as an inline `background-color` (hex in the
 * source, serialized as `rgb(...)` by the browser). Map both forms back to the
 * level so SCSS can replace it with theme-aware tokens.
 */
const NOTIFY_LEVEL_COLORS: Record<string, NotifyLevel> = {
  '#57d59f': 's',
  'rgb(87,213,159)': 's',
  '#ff6f6c': 'e',
  'rgb(255,111,108)': 'e',
  '#ffc721': 'w',
  'rgb(255,199,33)': 'w',
  '#2ebcfc': 'i',
  'rgb(46,188,252)': 'i',
}

export interface NotifyPlacementInput {
  /** Vertical visible range: viewport intersected with clipping ancestors. */
  boundsTop: number
  boundsBottom: number
  formTop: number
  /** Topmost edge of the area the toast must not cover (input box / floating panel). */
  anchorTop: number
  /** Bottommost edge of the area the toast must not cover (form incl. guest fields / panel). */
  anchorBottom: number
  notifyHeight: number
}

export interface NotifyPlacement {
  side: 'top' | 'bottom'
  /** Toast top edge in px, relative to the `.atk-editor-form` top edge. */
  top: number
}

/**
 * Pick a vertical slot for the toast stack without covering the editor's
 * interactive areas: prefer above the anchor, flip below when the visible
 * bounds have no room above, and clamp inside those bounds as a last resort
 * (e.g. very short viewports or an editor taller than the screen).
 */
export function computeNotifyPlacement(input: NotifyPlacementInput): NotifyPlacement {
  const { boundsTop, boundsBottom, formTop, anchorTop, anchorBottom, notifyHeight } = input
  const required = notifyHeight + NOTIFY_GAP + SAFE_MARGIN
  const spaceAbove = anchorTop - boundsTop
  const spaceBelow = boundsBottom - anchorBottom

  let side: 'top' | 'bottom'
  if (spaceAbove >= required) side = 'top'
  else if (spaceBelow >= required) side = 'bottom'
  else side = spaceAbove >= spaceBelow ? 'top' : 'bottom'

  const desiredViewportTop =
    side === 'top' ? anchorTop - NOTIFY_GAP - notifyHeight : anchorBottom + NOTIFY_GAP
  const minViewportTop = boundsTop + SAFE_MARGIN
  const maxViewportTop = Math.max(minViewportTop, boundsBottom - SAFE_MARGIN - notifyHeight)
  const viewportTop = Math.min(Math.max(desiredViewportTop, minViewportTop), maxViewportTop)

  return { side, top: viewportTop - formTop }
}

/**
 * Adaptive positioning for Artalk's built-in notify stack.
 *
 * `.atk-notify-wrap` is absolutely positioned inside `.atk-editor-form`, whose
 * top edge is the input box top in every editor state. The old fixed
 * `bottom: 40px` anchor resolved against the form's collapsed height (the
 * folded guest fields use a negative margin), so the tag floated ~30px above
 * the editor on desktop and overlapped the textarea/send button/guest fields
 * elsewhere. Here the toast is anchored to the actual input box edges, treats
 * a floating plug panel as part of the protected area, and flips below the
 * form (including expanded guest fields) when there is no room above.
 */
export function setupNotify(refs: EditorRefs): PluginController {
  const { $form, $inputBox, $plugPanelWrap, $notifyWrap } = refs
  let disposed = false
  let rafId: number | null = null
  let lastTop = ''
  let lastSide = ''

  const resetPlacement = (): void => {
    $notifyWrap.classList.remove(PLACED_CLASS)
    $notifyWrap.style.removeProperty(TOP_PROPERTY)
    $notifyWrap.removeAttribute(PLACE_ATTR)
    lastTop = ''
    lastSide = ''
  }

  const decorateNotifies = (): void => {
    for (const el of Array.from($notifyWrap.children)) {
      if (!(el instanceof HTMLElement)) continue
      const color = el.style.backgroundColor.trim().toLowerCase().replace(/\s+/g, '')
      const level = NOTIFY_LEVEL_COLORS[color]
      if (level) {
        if (el.getAttribute(LEVEL_ATTR) !== level) el.setAttribute(LEVEL_ATTR, level)
      } else if (el.hasAttribute(LEVEL_ATTR)) {
        el.removeAttribute(LEVEL_ATTR)
      }
    }
  }

  /** Only floating plug panels extend beyond the input box; in-flow ones don't. */
  const getFloatingPanelRect = (): DOMRect | null => {
    if ($plugPanelWrap.style.display === 'none') return null
    const style = window.getComputedStyle($plugPanelWrap)
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.position !== 'absolute'
    ) {
      return null
    }
    const rect = $plugPanelWrap.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    return rect
  }

  /**
   * Vertical visible bounds: the viewport narrowed by every clipping ancestor.
   * A comment widget is often wrapped in a card with `overflow: hidden`; a
   * toast above the editor would otherwise be cut off at the card's top edge.
   */
  const getVisibleBounds = (): { top: number; bottom: number } => {
    let top = 0
    let bottom = window.innerHeight
    let el: HTMLElement | null = $form.parentElement
    while (el) {
      const style = window.getComputedStyle(el)
      const clips = style.overflowX !== 'visible' || style.overflowY !== 'visible'
      if (clips) {
        const rect = el.getBoundingClientRect()
        if (rect.height > 0) {
          top = Math.max(top, rect.top)
          bottom = Math.min(bottom, rect.bottom)
        }
      }
      el = el.parentElement
    }
    return { top, bottom }
  }

  const updatePlacement = (): void => {
    if (disposed) return
    if ($notifyWrap.childElementCount === 0) {
      resetPlacement()
      return
    }
    decorateNotifies()

    const formRect = $form.getBoundingClientRect()
    const boxRect = $inputBox.getBoundingClientRect()
    const notifyHeight = $notifyWrap.offsetHeight
    // Skip hidden editors (display: none) where every rect collapses to zero.
    if (notifyHeight <= 0 || boxRect.width <= 0) return

    let anchorTop = boxRect.top
    // Collapsed guest fields make the form shorter than the input box, while
    // expanded guest fields make it taller — protect both edges.
    let anchorBottom = Math.max(boxRect.bottom, formRect.bottom)
    const panelRect = getFloatingPanelRect()
    if (panelRect) {
      anchorTop = Math.min(anchorTop, panelRect.top)
      anchorBottom = Math.max(anchorBottom, panelRect.bottom)
    }
    const bounds = getVisibleBounds()

    const placement = computeNotifyPlacement({
      boundsTop: bounds.top,
      boundsBottom: bounds.bottom,
      formTop: formRect.top,
      anchorTop,
      anchorBottom,
      notifyHeight,
    })
    const topValue = `${Math.round(placement.top * 100) / 100}px`
    if (lastTop !== topValue) {
      lastTop = topValue
      $notifyWrap.style.setProperty(TOP_PROPERTY, topValue)
    }
    if (lastSide !== placement.side) {
      lastSide = placement.side
      $notifyWrap.setAttribute(PLACE_ATTR, placement.side)
    }
    $notifyWrap.classList.add(PLACED_CLASS)
  }

  const scheduleUpdate = (): void => {
    if (disposed || rafId !== null) return
    rafId = window.requestAnimationFrame(() => {
      rafId = null
      if (disposed) return
      updatePlacement()
    })
  }

  // Artalk appends/removes `.atk-notify` nodes directly under the wrap.
  const notifyObserver = new MutationObserver(() => {
    if (disposed) return
    updatePlacement()
  })
  notifyObserver.observe($notifyWrap, { childList: true })

  // Floating panel visibility/placement can change without resizing the editor.
  const panelObserver = new MutationObserver(() => {
    if (disposed) return
    scheduleUpdate()
  })
  panelObserver.observe($plugPanelWrap, {
    attributes: true,
    attributeFilter: ['class', 'style'],
    childList: true,
  })

  let resizeObserver: ResizeObserver | null = null
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => scheduleUpdate())
    for (const el of [$form, $inputBox, $plugPanelWrap, $notifyWrap]) resizeObserver.observe(el)
  }

  const onViewportChange = (): void => {
    scheduleUpdate()
  }
  window.addEventListener('resize', onViewportChange)
  // Capture phase also catches scrolling inside clipping ancestors, whose
  // scroll events do not bubble.
  window.addEventListener('scroll', onViewportChange, { passive: true, capture: true })

  updatePlacement()

  return {
    refresh() {
      if (disposed) return
      updatePlacement()
    },
    dispose() {
      if (disposed) return
      disposed = true
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      notifyObserver.disconnect()
      panelObserver.disconnect()
      resizeObserver?.disconnect()
      resizeObserver = null
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('scroll', onViewportChange, true)
      resetPlacement()
      for (const el of Array.from($notifyWrap.children)) el.removeAttribute(LEVEL_ATTR)
    },
  }
}
