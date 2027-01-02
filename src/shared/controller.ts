/**
 * Lifecycle contract shared by every DOM feature module.
 *
 * `refresh` re-applies the feature's DOM state after Artalk rebuilds or updates
 * the editor. It is optional because event-driven features (such as focus)
 * have nothing to re-apply.
 */
export interface PluginController {
  refresh?(): void
  dispose(): void
}
