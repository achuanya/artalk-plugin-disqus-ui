import { warn } from '../shared/logger'
import type { EditorRefs } from '../shared/types'

/**
 * What the plug panel wrap currently presents. Decided by `panel.ts` from the
 * DOM state that Artalk core maintains (inline `display` of the wrap and of
 * its direct panel children).
 */
export type EmoticonPanelTarget =
  /** The emoticon panel is the displayed plug panel. */
  | 'open'
  /** Artalk hid the wrap while the emoticon panel is still mounted and displayed. */
  | 'close'
  /** Anything else: another plug panel took over or the plug UI was rebuilt. */
  | 'reset'

export interface EmoticonPanelMotion {
  /**
   * Reconcile the presented state with `target`. With `animate` false the
   * panel jumps straight to the target state (used when re-syncing after a
   * config update, where any difference is a leftover and not a transition).
   */
  sync(target: EmoticonPanelTarget, animate: boolean): void
  dispose(): void
}

type Phase = 'closed' | 'opening' | 'open' | 'closing'

/** The wrap is laid out in flow between the textarea and the toolbar. */
const LAYOUT_CLASS = 'atk-emoticon-panel'
/** Keep the wrap rendered while Artalk's inline style already says `display: none`. */
const CLOSING_CLASS = 'atk-panel-closing'
const DURATION = 220
// Point-symmetric curve, so playing it backwards retraces the forward motion
// and an interrupted expand/collapse reverses without a hitch.
const EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'

/**
 * Expand / collapse motion of the emoticon panel.
 *
 * The panel is laid out in flow above the editor toolbar (`.atk-emoticon-panel`
 * in _mixins.scss), so its height pushes the toolbar and everything below it
 * down. A single height animation (collapsed -> expanded) drives both
 * directions: playing it backwards collapses the panel from wherever it
 * currently is, which keeps interrupted motions continuous.
 *
 * Only `height` is animated, never `opacity`: the panel's top divider is part
 * of the wrap, and fading the wrap would fade that divider while the toolbar
 * (with its own border-top) slides away, making the line under the textarea
 * look like it jumps down and back up.
 *
 * Artalk core stays the source of truth: it opens a panel by displaying the
 * wrap and closes it by hiding the wrap inline. The inline style is never
 * written here; while the collapse plays, `.atk-panel-closing` keeps the wrap
 * rendered on top of that inline `display: none`. Both classes are owned here
 * and removed once the panel has settled closed.
 */
export function setupEmoticonPanelMotion(refs: EditorRefs): EmoticonPanelMotion {
  const { $plugPanelWrap } = refs
  let disposed = false
  let phase: Phase = 'closed'
  let anim: Animation | null = null
  const reduceMotion =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null

  const detach = (): void => {
    if (!anim) return
    const stale = anim
    anim = null
    stale.onfinish = null
    stale.cancel()
  }

  /** Drop any running motion and land on a settled state. */
  const settle = (open: boolean): void => {
    detach()
    phase = open ? 'open' : 'closed'
    if (open) $plugPanelWrap.classList.remove(CLOSING_CLASS)
    else $plugPanelWrap.classList.remove(LAYOUT_CLASS, CLOSING_CLASS)
  }

  /** Start a fresh motion; `fromEnd` plays it backwards from the full height. */
  const play = (fromEnd: boolean): Animation | null => {
    if (typeof $plugPanelWrap.animate !== 'function' || reduceMotion?.matches) return null

    // Fractional on high-DPI screens when `60vh` caps the height; the exact
    // value makes the end of the motion match the resting style.
    const height = $plugPanelWrap.getBoundingClientRect().height
    if (!(height > 0)) return null

    try {
      const created = $plugPanelWrap.animate([{ height: '0px' }, { height: `${height}px` }], {
        duration: DURATION,
        easing: EASING,
        fill: 'both',
      })
      created.onfinish = () => {
        // Ignore a stale `finish`: if the motion was already turned around
        // before this event got dispatched, the animation is running again.
        if (disposed || anim !== created || created.playState !== 'finished') return
        settle(created.playbackRate >= 0)
      }
      anim = created
      if (fromEnd) {
        created.playbackRate = -1
        created.currentTime = DURATION
      }
      return created
    } catch (err) {
      detach()
      warn('failed to animate the emoticon panel', err)
      return null
    }
  }

  /** Move the panel to the open or closed state. */
  const travel = (open: boolean, animate: boolean): void => {
    $plugPanelWrap.classList.add(LAYOUT_CLASS)
    $plugPanelWrap.classList.toggle(CLOSING_CLASS, !open)
    if (!animate) {
      settle(open)
      return
    }

    // A motion heading the other way is turned around: flipping the playback
    // rate of a running animation reverses it from wherever it currently is.
    // `play()` is deliberately never called here — on an animation that has
    // not started ticking yet it would rewind to the opposite end.
    const current = anim
    if (current && phase === (open ? 'closing' : 'opening')) {
      current.playbackRate = open ? 1 : -1
      // Not running means `finished`, i.e. already at the end it was sent to.
      if (current.playState !== 'running') {
        settle(open)
        return
      }
      phase = open ? 'opening' : 'closing'
      return
    }

    if (play(!open)) phase = open ? 'opening' : 'closing'
    else settle(open)
  }

  const onClickCapture = (e: MouseEvent) => {
    // The toolbar slides ~240px while the panel moves, so the second click of
    // an accidental double-click lands on an emoticon instead of the button.
    // Swallow clicks until the motion has settled.
    if (phase !== 'opening' && phase !== 'closing') return
    e.stopPropagation()
    e.preventDefault()
  }
  $plugPanelWrap.addEventListener('click', onClickCapture, true)

  return {
    sync(target, animate) {
      if (disposed) return

      switch (target) {
        case 'open':
          if (phase !== 'opening' && phase !== 'open') travel(true, animate)
          break

        case 'close':
          if (phase === 'opening' || phase === 'open') travel(false, animate)
          break

        case 'reset':
          settle(false)
          break
      }
    },

    dispose() {
      if (disposed) return
      settle(false)
      disposed = true
      $plugPanelWrap.removeEventListener('click', onClickCapture, true)
    },
  }
}
