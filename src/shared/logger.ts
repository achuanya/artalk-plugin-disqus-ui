export const LOG_PREFIX = '[artalk-plugin-disqus-ui]'

/** Log a non-fatal plugin warning with an optional error cause. */
export function warn(message: string, err?: unknown): void {
  if (err !== undefined) console.warn(`${LOG_PREFIX} ${message}`, err)
  else console.warn(`${LOG_PREFIX} ${message}`)
}
