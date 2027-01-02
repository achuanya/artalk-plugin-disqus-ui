import type { ArtalkDisqusUiPluginOptions } from '../options'
import type { EditorRefs } from '../shared/types'

const DEFAULT_PLACEHOLDERS = {
  name: '名字（必填）',
  email: '邮箱（必填）',
  link: '网址（可选）',
} as const

/**
 * Apply the Chinese placeholders (or user-provided overrides) to the guest
 * fields. Replayed on `mounted` and `updated` because the built-in HeaderUser
 * plugin resets placeholders when editor plugins are rebuilt.
 */
export function applyPlaceholders(refs: EditorRefs, options?: ArtalkDisqusUiPluginOptions): void {
  const placeholders = options?.placeholders ?? {}
  const name = placeholders.name ?? DEFAULT_PLACEHOLDERS.name
  const email = placeholders.email ?? DEFAULT_PLACEHOLDERS.email
  const link = placeholders.link ?? DEFAULT_PLACEHOLDERS.link

  if (refs.$name.placeholder !== name) refs.$name.placeholder = name
  if (refs.$email.placeholder !== email) refs.$email.placeholder = email
  if (refs.$link.placeholder !== link) refs.$link.placeholder = link
}
