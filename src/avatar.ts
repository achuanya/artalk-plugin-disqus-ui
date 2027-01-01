import type { Context } from 'artalk'
import type { EditorRefs } from './types'
import { sha256Hex } from './utils/sha256'

export interface AvatarController {
  refresh(): void
  dispose(): void
}

const DEBOUNCE_MS = 250

function warn(message: string, err?: unknown): void {
  if (err !== undefined) console.warn(`[artalk-plugin-disqus-ui] ${message}`, err)
  else console.warn(`[artalk-plugin-disqus-ui] ${message}`)
}

/**
 * Editor Gravatar avatar driven by the email input.
 *
 * Uses SHA-256 (Web Crypto with pure JS fallback) and guards against races so
 * only the latest email's hash is written to the avatar image.
 */
export function setupAvatar(ctx: Context, refs: EditorRefs): AvatarController {
  const { $email, $avatarImg } = refs
  let timer: number | undefined
  let disposed = false
  let token = 0
  let warnedGravatar = false

  const applyUrl = (hash: string) => {
    if (disposed) return
    const gravatar = ctx.getConf().gravatar
    if (!gravatar) {
      if (!warnedGravatar) {
        warnedGravatar = true
        warn('gravatar config is missing, skip editor avatar refresh')
      }
      return
    }
    const mirror = String(gravatar.mirror || '')
    const params = String(gravatar.params || '')
    $avatarImg.src = `${mirror.replace(/\/$/, '')}/${hash}?${params.replace(/^\?/, '')}`
  }

  const refresh = () => {
    if (disposed) return
    const currentToken = ++token
    const email = ($email.value || '').trim().toLowerCase()
    if (!email) {
      applyUrl('')
      return
    }
    sha256Hex(email)
      .then((hash) => {
        if (disposed || currentToken !== token) return
        applyUrl(hash)
      })
      .catch((err) => {
        warn('failed to compute email hash for avatar', err)
      })
  }

  const clearTimer = () => {
    if (timer !== undefined) {
      window.clearTimeout(timer)
      timer = undefined
    }
  }

  const onInput = () => {
    clearTimer()
    timer = window.setTimeout(() => {
      timer = undefined
      refresh()
    }, DEBOUNCE_MS)
  }

  const onChange = () => {
    clearTimer()
    refresh()
  }

  $email.addEventListener('input', onInput)
  $email.addEventListener('change', onChange)
  refresh()

  return {
    refresh,
    dispose() {
      if (disposed) return
      disposed = true
      token++
      clearTimer()
      $email.removeEventListener('input', onInput)
      $email.removeEventListener('change', onChange)
    },
  }
}
