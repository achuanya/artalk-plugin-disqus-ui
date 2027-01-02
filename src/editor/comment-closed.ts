import type { Context } from 'artalk'
import type { PluginController } from '../shared/controller'
import type { EditorRefs } from '../shared/types'

/** Placeholder shown in the comment box while comments are closed. */
const CLOSED_PLACEHOLDER = '仅管理员可评论'

const CLOSED_MODE_CLASS = 'atk-comment-closed-mode'
const LOCKED_CLASS = 'atk-comment-closed-locked'
const LOCKED_HAS_CONTENT_CLASS = 'atk-comment-closed-locked-has-content'
const CLOSED_PLACEHOLDER_ATTR = 'data-atk-closed-placeholder'

/**
 * Closed-comments presentation.
 *
 * Artalk's built-in comment-closed plugin prepends a `.atk-comment-closed`
 * notice bar (with a divider line) into `.atk-textarea-wrap`, and hides the
 * textarea for non-admins. Instead of that bar the plugin shows the notice as
 * the textarea placeholder:
 * - admin: the textarea stays usable, placeholder reads "仅管理员可评论"
 * - non-admin: the hidden textarea is brought back as a read-only box so the
 *   same placeholder is visible inside the comment box
 *
 * Artalk drives the state through the DOM (`editor-open` / `editor-close`), so
 * a MutationObserver on `.atk-textarea-wrap` keeps everything in sync no
 * matter in which order the built-in plugins and this plugin run.
 *
 * `apply` is idempotent and only writes on a mismatch, so the observer can
 * simply re-run it without an "ignore my own mutations" flag.
 */
export function setupCommentClosed(ctx: Context, refs: EditorRefs): PluginController {
  const { $inputBox, $textareaWrap, $textarea } = refs
  let disposed = false
  let timer: number | null = null
  let observer: MutationObserver | null = null
  let savedReadOnly: boolean | null = null
  let savedTabIndex: number | null = null

  const isClosed = (): boolean =>
    $textareaWrap.querySelector(':scope > .atk-comment-closed') !== null

  // Artalk keeps the textarea inline `display: none` for non-admins when
  // comments are closed; our CSS only overrides the rendering, so the inline
  // style stays the source of truth for the locked state.
  const isLocked = (closed: boolean): boolean => closed && $textarea.style.display === 'none'

  const getDefaultPlaceholder = (): string => ctx.getConf().placeholder || ctx.$t('placeholder')

  const lockTextarea = (): void => {
    if (savedReadOnly !== null) return
    savedReadOnly = $textarea.readOnly
    savedTabIndex = $textarea.tabIndex
    $textarea.readOnly = true
    $textarea.tabIndex = -1
    if (document.activeElement === $textarea) $textarea.blur()
    $inputBox.classList.remove('atk-editing', 'atk-focus')
  }

  const unlockTextarea = (): void => {
    if (savedReadOnly === null || savedTabIndex === null) return
    $textarea.readOnly = savedReadOnly
    $textarea.tabIndex = savedTabIndex
    savedReadOnly = null
    savedTabIndex = null
  }

  const apply = (): void => {
    if (disposed) return
    const closed = isClosed()
    const locked = isLocked(closed)

    $inputBox.classList.toggle(CLOSED_MODE_CLASS, closed)
    $inputBox.classList.toggle(LOCKED_CLASS, locked)

    if (closed) {
      if ($textareaWrap.getAttribute(CLOSED_PLACEHOLDER_ATTR) !== CLOSED_PLACEHOLDER) {
        $textareaWrap.setAttribute(CLOSED_PLACEHOLDER_ATTR, CLOSED_PLACEHOLDER)
      }
      if ($textarea.placeholder !== CLOSED_PLACEHOLDER) {
        $textarea.placeholder = CLOSED_PLACEHOLDER
      }
      if (locked) lockTextarea()
      else unlockTextarea()
    } else {
      unlockTextarea()
      $textareaWrap.removeAttribute(CLOSED_PLACEHOLDER_ATTR)
      if ($textarea.placeholder === CLOSED_PLACEHOLDER) {
        const placeholder = getDefaultPlaceholder()
        if ($textarea.placeholder !== placeholder) {
          $textarea.placeholder = placeholder
        }
      }
    }

    const hasContent = $textarea.value.trim() !== ''
    $inputBox.classList.toggle(LOCKED_HAS_CONTENT_CLASS, locked && hasContent)
  }

  observer = new MutationObserver(() => {
    if (disposed) return
    apply()
  })
  observer.observe($textareaWrap, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['style', 'placeholder'],
  })

  const refresh = (): void => {
    if (disposed) return
    apply()
    // Editor plugins are rebuilt asynchronously after `updated` and may reset
    // the placeholder or restore a draft right after this call; re-check on the
    // next task so the closed state always wins.
    if (timer !== null) window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      timer = null
      if (disposed) return
      apply()
    }, 0)
  }

  refresh()

  return {
    refresh,
    dispose() {
      if (disposed) return
      disposed = true
      if (timer !== null) {
        window.clearTimeout(timer)
        timer = null
      }
      observer?.disconnect()
      observer = null
      unlockTextarea()
      if ($textarea.placeholder === CLOSED_PLACEHOLDER) {
        const placeholder = getDefaultPlaceholder()
        if ($textarea.placeholder !== placeholder) {
          $textarea.placeholder = placeholder
        }
      }
      $inputBox.classList.remove(CLOSED_MODE_CLASS, LOCKED_CLASS, LOCKED_HAS_CONTENT_CLASS)
      $textareaWrap.removeAttribute(CLOSED_PLACEHOLDER_ATTR)
    },
  }
}
