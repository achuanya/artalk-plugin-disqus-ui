import type { Context } from 'artalk'

interface CommentNodeLike {
  getEl(): HTMLElement
}

export interface CommentDateController {
  scan(): void
  dispose(): void
}

function warn(message: string, err?: unknown): void {
  if (err !== undefined) console.warn(`[artalk-plugin-disqus-ui] ${message}`, err)
  else console.warn(`[artalk-plugin-disqus-ui] ${message}`)
}

/**
 * Move a comment's date into the footer actions bar and insert a dot after it.
 * Idempotent: comment re-renders trigger `comment-rendered` again and we always
 * query the node's latest element instead of caching old DOM references.
 */
function decorateComment(
  node: CommentNodeLike,
  warnedEls: WeakSet<HTMLElement>,
): void {
  let $el: HTMLElement
  try {
    $el = node.getEl()
  } catch (err) {
    warn('failed to get comment element, skip date decoration', err)
    return
  }
  if (!$el) return

  const $actions = $el.querySelector<HTMLElement>('.atk-actions')
  const $date = $el.querySelector<HTMLElement>('.atk-date')
  if (!$actions || !$date) {
    if (!warnedEls.has($el)) {
      warnedEls.add($el)
      warn('missing .atk-actions or .atk-date on comment, skip date decoration')
    }
    return
  }

  if ($date.parentElement !== $actions) {
    $actions.prepend($date)
  }

  const $next = $date.nextElementSibling as HTMLElement | null
  if (!$next || !$next.classList.contains('atk-dot')) {
    const $dot = document.createElement('span')
    $dot.className = 'atk-item atk-dot'
    $dot.textContent = '·'
    $date.after($dot)
  }
}

export function setupCommentDate(ctx: Context): CommentDateController {
  const warnedEls = new WeakSet<HTMLElement>()

  function scan(): void {
    try {
      ctx.getCommentNodes().forEach((node) => decorateComment(node, warnedEls))
    } catch (err) {
      warn('failed to scan comment nodes for date decoration', err)
    }
  }

  const onRendered = (node: CommentNodeLike) => decorateComment(node, warnedEls)
  const onListLoaded = () => scan()

  ctx.on('comment-rendered', onRendered)
  ctx.on('list-loaded', onListLoaded)

  return {
    scan,
    dispose() {
      ctx.off('comment-rendered', onRendered)
      ctx.off('list-loaded', onListLoaded)
    },
  }
}
