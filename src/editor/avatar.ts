import type { Context } from 'artalk'
import type { PluginController } from '../shared/controller'
import { warn } from '../shared/logger'
import type { EditorRefs } from '../shared/types'
import { sha256Hex, sha256HexSync } from '../utils/sha256'

const DEBOUNCE_MS = 250

/**
 * SHA-256 of the empty string. Gravatar never has an account for it, so with
 * Artalk's default `gravatar.params` (`d=mp`) the request resolves to the
 * configured default avatar — the same image a random non-existent email
 * yields. Used while the email input is empty instead of clearing `src`.
 */
const EMPTY_EMAIL_HASH = sha256HexSync('')

/**
 * Editor Gravatar avatar driven by the email input.
 *
 * Uses SHA-256 (Web Crypto with pure JS fallback) and guards against races so
 * only the latest email's hash is written to the avatar image.
 */
export function setupAvatar(ctx: Context, refs: EditorRefs): PluginController {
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
    const emailHash = hash || EMPTY_EMAIL_HASH
    const url = `${mirror.replace(/\/$/, '')}/${emailHash}?${params.replace(/^\?/, '')}`
    if ($avatarImg.getAttribute('src') !== url) $avatarImg.src = url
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
