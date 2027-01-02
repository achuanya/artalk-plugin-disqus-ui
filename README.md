# artalk-plugin-disqus-ui

Bring the iDisqus-style comment box and comment-list UI from
[`achuanya/artalk-lite`](https://github.com/achuanya/artalk-lite) to upstream
[Artalk](https://artalk.js.org) (`artalk@^2.11.0`) as a standalone client plugin.

The visual design originates from commit
[`dcfd942c1edeb64a036c40b304b078c08e737466`](https://github.com/achuanya/artalk-lite/commit/dcfd942c1edeb64a036c40b304b078c08e737466)
(`feat(editor, comment): 重构编辑器与评论区UI`) and the follow-up fixes up to
`99f15874d4549182f49dff5530bc914eac8f6c77`.

## What it does

- **iDisqus-style editor**: left Gravatar avatar (follows the email field),
  compact 50px input box, focus-to-expand state machine, guest fields that
  slide out on editing, paper-plane send icon (or custom `sendBtn` text), and
  the floating plug panel (emoticons / preview) anchored to the input box.
- **Smart floating panel**: opens above the toolbar by default and flips below
  when there is not enough viewport space; choosing an emoticon closes the
  panel; the markdown preview flows below the toolbar and syncs its height
  with the textarea.
- **Comment-list polish**: date moved into the footer actions bar followed by
  a `·` dot, larger nick/header typography, smaller action buttons, 25px
  inline emoticon images and the fork's light/dark color tokens.
- **Adaptive notifications**: Artalk's popup notices anchor above the comment
  box, flip below the editor when the viewport or a clipping ancestor leaves no
  room, clamp inside the visible bounds, center on narrow screens and stay
  above the floating plug panel.
- **Responsive**: avatar shrinks to 36px under 768px and is hidden under
  820px, where the form fills the row.

Everything is implemented with public Artalk plugin APIs only: DOM
post-processing after `mounted` plus a runtime-injected `<style>` tag. Artalk
core files are never modified, and existing editor nodes are only moved or
wrapped, never replaced.

## Installation

### npm / bundler

```bash
npm install artalk-plugin-disqus-ui
```

```ts
import Artalk from 'artalk'
import 'artalk/dist/Artalk.css'
import { ArtalkDisqusUiPlugin } from 'artalk-plugin-disqus-ui'

// Must be called before Artalk.init()
Artalk.use(ArtalkDisqusUiPlugin)

const artalk = Artalk.init({
  // ...your Artalk options
})
```

`Artalk.use(ArtalkDisqusUiPlugin)` must run **before** `Artalk.init()`. To pass
options, use the second argument: `Artalk.use(ArtalkDisqusUiPlugin, options)`.

### Script tag / `pluginURLs` (IIFE)

Deploy the built `dist/artalk-plugin-disqus-ui.iife.js` to a static host and
add it to Artalk's `pluginURLs`:

```ts
Artalk.init({
  server: 'https://your.artalk.server',
  site: 'YourSite',
  pluginURLs: ['https://your.cdn/artalk-plugin-disqus-ui.iife.js'],
})
```

The IIFE bundle registers itself as
`window.ArtalkPlugins.ArtalkDisqusUiPlugin`, which is what Artalk reads after
loading `pluginURLs`. It also calls `window.Artalk.use(...)` when the global
`Artalk` is already present, so the plugin works in both load orders.

## Options

```ts
interface ArtalkDisqusUiPluginOptions {
  placeholders?: {
    name?: string
    email?: string
    link?: string
  }
}
```

The interface is exported for TypeScript consumers:

```ts
import type { ArtalkDisqusUiPluginOptions } from 'artalk-plugin-disqus-ui'
```

Example:

```ts
Artalk.use(ArtalkDisqusUiPlugin, {
  placeholders: {
    name: '昵称（必填）',
    email: '邮箱（必填）',
    link: '站点地址（可选）',
  },
})
```

Defaults match the fork:

| Field   | Default          |
| ------- | ---------------- |
| `name`  | `名字（必填）`   |
| `email` | `邮箱（必填）`   |
| `link`  | `网址（可选）`   |

Placeholders are re-applied on `updated`, so locale changes that rebuild the
built-in header plugins do not overwrite them.

## Notifications

Artalk core renders popup notices (`editor.showNotify()` / `ctx.editorShowNotify()`)
into `.atk-notify-wrap`; the plugin only styles and positions them, it does not
add new triggers. Built-in notices in `artalk@2.11.0` (zh-CN defaults):

| Level | Color     | Message                             | Trigger                                                                 |
| ----- | --------- | ----------------------------------- | ----------------------------------------------------------------------- |
| `i`   | `#2ebcfc` | `内容已自动恢复` (`restoredMsg`)     | LocalStorage plugin restores a non-empty draft on editor mount          |
| `w`   | `#ffc721` | `填入你的名字邮箱才能上传哦` (`uploadLoginMsg`) | Upload plugin: select/drop/paste an image without name + email |
| `e`   | `#ff6f6c` | `上传失败: <message>` (`uploadFail`) | Upload plugin: upload request or custom uploader fails                 |
| `w`   | `#ffc721` | `图片上传中，请稍后再发送。` (`uploadPending`) | Submit plugin: send clicked while image uploads are pending |
| `e`   | `#ff6f6c` | `评论失败: <message>` (`commentFail`) | Submit plugin: comment submission fails                               |
| `e`   | `#ff6f6c` | `修改失败: <message>` (`editFail`)   | List plugin: admin open/close comment request fails                     |
| `s`   | `#57d59f` | —                                   | Success level defined by `NotifyLevel`; no built-in trigger in 2.11.0   |

Shared display rules (Artalk core): 3000ms auto-dismiss, click to dismiss,
HTML-escaped message with newlines as `<br>`, 3px stack gap, `.atk-fade-in` /
`.atk-fade-out` classes. Plugin additions:

- Anchored to the input box (above by default); flips below the form
  (including expanded guest fields) when viewport or clipping-ancestor bounds
  leave no room above, and clamps inside those bounds as a last resort.
- 225px width capped at `max-width: 100%`; right-aligned above 768px, centered
  at 768px and below.
- `z-index: 2100`, above the floating plug panel (2000) and editor loading
  layer (4), below Artalk's global layers (99998+).
- Theme-matched surfaces: Artalk's inline level colors are mapped to the
  fork palette (tinted background, 1px semantic border, 3px left accent bar and
  readable semantic text) with separate light/dark `--atk-notify-*` tokens.
- 220ms fade + 4px slide-in and 160ms fade-out; honors
  `prefers-reduced-motion: reduce`.

## Development

```bash
pnpm install
pnpm dev
```

`pnpm dev` starts Vite; `@artalk/plugin-kit` serves a built-in Artalk debug
page and auto-registers the plugin (`window.Artalk.use(ArtalkDisqusUiPlugin)`).
It needs a reachable Artalk backend — edit `artalkInitOptions` in
`vite.config.ts` (defaults to `pageKey: '/'`,
`server: 'http://localhost:23366'`, `site: 'ArtalkDev'`).

### Checks

```bash
pnpm typecheck   # tsc --noEmit for src, tests and config files
pnpm lint        # ESLint (flat config) + Stylelint (SCSS)
pnpm format      # Prettier write
pnpm format:check
pnpm test        # Vitest (jsdom)
```

CI runs `typecheck`, `lint`, `test` and `build` on every push to `main` and
on pull requests (`.github/workflows/ci.yml`).

### Build

```bash
pnpm build
```

The build runs `tsc --noEmit` and `vite build` through `@artalk/plugin-kit`.
Artifacts in `dist/`:

- `artalk-plugin-disqus-ui.js` (UMD)
- `artalk-plugin-disqus-ui.mjs` (ESM)
- `artalk-plugin-disqus-ui.cjs` (CommonJS)
- `artalk-plugin-disqus-ui.iife.js` (IIFE for `pluginURLs` / `<script>`)
- `artalk-plugin-disqus-ui.d.ts` / `artalk-plugin-disqus-ui.d.cts`

Styles are bundled inline from `src/style/index.scss?inline` and injected at
runtime as a single `<style id="artalk-plugin-disqus-ui-style"
data-artalk-plugin="disqus-ui">` tag, shared by all instances on the page.
There are no runtime dependencies and no separate CSS file to load.

## Project structure

```
src/
├── main.ts              # ArtalkDisqusUiPlugin entry, lifecycle orchestration
├── options.ts           # public plugin options (ArtalkDisqusUiPluginOptions)
├── env.d.ts             # vite/client + *.scss?inline typing
├── shared/
│   ├── controller.ts    # PluginController { refresh?(), dispose() }
│   ├── logger.ts        # warn() with the plugin log prefix
│   └── types.ts         # internal editor element refs (EditorRefs / EditorUI)
├── editor/
│   ├── editor-dom.ts    # idempotent editor DOM rearrangement (moves nodes only)
│   ├── focus.ts         # .atk-focus/.atk-editing state + mousedown guard
│   ├── notify.ts        # adaptive notify stack placement + visible bounds
│   ├── avatar.ts        # Gravatar avatar bound to the email input
│   ├── submit-btn.ts    # paper-plane icon / sendBtn text / edit-state restore
│   ├── placeholders.ts  # hard-coded Chinese placeholders + overrides
│   └── comment-closed.ts # closed-comments placeholder presentation
├── panel/
│   ├── panel.ts         # panel top/bottom placement, emoticon close, preview class
│   ├── emoticon-panel.ts # emoticon panel expand/collapse motion
│   └── preview-sync.ts  # P2 preview height sync + textarea transition patch
├── comment/
│   └── comment-date.ts  # move date to footer actions + insert dot
├── utils/
│   └── sha256.ts        # Web Crypto SHA-256 + pure JS fallback
└── style/
    ├── index.scss       # @use entry (cascade order)
    ├── _variables.scss  # shared metrics and breakpoints
    ├── _tokens.scss     # fork color tokens scoped with :root
    ├── _mixins.scss     # atk-preview-flow / atk-emoticon-flow
    ├── _editor.scss     # editor shell, avatar, input box, guest fields, states
    ├── _closed.scss     # closed-comments presentation
    ├── _notify.scss     # notify stack placement, motion and reduced motion
    ├── _panel.scss      # floating plug panel + emoticon/preview flow includes
    ├── _toolbar.scss    # actions bar (toolbar)
    ├── _comment.scss    # comment-list delta
    ├── _common.scss     # common button / emoticon delta
    ├── _emoticons.scss  # emoticon panel
    └── _preview.scss    # preview panel
tests/
├── sha256.test.ts       # SHA-256 vectors (sync + async + fallback)
├── editor-dom.test.ts   # editor DOM rearrangement (jsdom)
├── avatar.test.ts       # empty-email default avatar + email switching
└── notify.test.ts       # notify placement math + controller lifecycle (jsdom)
```

## Compatibility & implementation notes

- Built and tested against `artalk@2.11.0` (`minAppVersion: "2.11.0"`).
  `artalk` is only a `peerDependency` / `devDependency`; it is external in all
  bundles.
- This is a **pure external plugin**: it does not replace built-in templates
  or register internal `EditorPlugin` classes. On `mounted`/`updated` it wraps
  the existing editor elements in `.atk-editor-form` / `.atk-input-box` and
  inserts the avatar; all built-in cached element references stay valid.
- All queries are scoped to the current Artalk instance (`editor.getEl()` /
  `ctx.getEl()` / comment element), so multiple instances on one page do not
  interfere. Listeners, timers, `MutationObserver`s, `ResizeObserver`s and
  `window` handlers are removed on `unmounted`; the shared `<style>` tag is
  kept for other instances.
- Styling is scoped under `.artalk` and the fork's color tokens use `:root`
  prefixes so the plugin wins over upstream CSS regardless of load order.
- **P2 best-effort**: preview height sync is implemented via observers and
  `ResizeObserver`; the textarea transition tweak wraps the built-in
  `adaptiveHeightByContent()` method found by duck typing on
  `editor.getPlugins().getPlugins()`.
  - On browsers without `ResizeObserver` (or if the preview panel /
    `adaptiveHeightByContent` is absent in a future Artalk version), height
    sync / the transition tweak degrades gracefully with a console warning;
    the rest of the UI keeps working.
  - Preview height is recalculated on textarea resize, preview content
    mutations, panel visibility changes and image load/error events. Layouts
    changed by third-party scripts without resizing the textarea or mutating
    the preview DOM may need a manual resize/typing event to re-sync.
  - On very old browsers without CSS `:has()`, the preview layout falls back
    to the `.atk-preview-panel` class maintained by `panel.ts`; browsers with
    `:has()` get the CSS rule immediately.
  - The panel placement logic mirrors the fork (`spaceAbove = inputBox.bottom
    - toolbarHeight`, panel above when `spaceAbove >= panelHeight + 8`).
    A preview panel is always laid out in-flow below the toolbar, so its
    placement class is neutralized by CSS.
- SHA-256 prefers `crypto.subtle.digest` and falls back to a self-implemented
  pure JS implementation for non-secure (`http://`) contexts.

## Design source & commits

Source repository: [`achuanya/artalk-lite`](https://github.com/achuanya/artalk-lite)
(HEAD `99f15874d4549182f49dff5530bc914eac8f6c77`).

| Commit | Change | Plugin handling |
| --- | --- | --- |
| `dcfd942c` | Rebuild editor & comment UI (core design) | Ported SCSS, DOM rearrange, focus, avatar, submit icon, placeholders, comment date |
| `87c54b3a` | Smart panel placement, keep focus on toolbar/panel click, panel CSS, hidden emoticon scrollbar | `panel.ts` + CSS, `focus.ts` mousedown guard, `emoticons.scss` |
| `e458db1c` | Emoticon size/alignment, 25px `img[atk-emoticon]`, common action button font | CSS (`_common.scss`) |
| `de58b703` | Preview/textarea height sync, image load listeners, textarea transition patch | `preview-sync.ts` (P2) |
| `41e29d66` | Collapsed height 48px → 50px | CSS (`_editor.scss`) |
| `822f560f` | Comment actions spacing 1px → 6px | CSS (`_comment.scss`) |
| `1c4202d2` | Close panel after selecting an emoticon | `panel.ts` click delegation |
| `99f15874` | ≤820px: hide avatar, full-width form, min-height fallback | CSS (`_editor.scss`) |

The demo-only background changes in `ui/artalk/index.html` were intentionally
not ported.

## License

MIT
