# AGENTS.md — artalk-plugin-disqus-ui

Developer guide and binding rules for AI coding agents (Codex, Claude Code,
Trae, etc.) working in this repository. Follow every MUST rule; deviations
require an explicit, documented reason.

---

## 1. Project Overview

- **Purpose**: `artalk-plugin-disqus-ui` is a standalone client plugin for
  [Artalk](https://artalk.js.org) that restyles the comment editor and comment
  list into the iDisqus look of
  [`achuanya/artalk-lite`](https://github.com/achuanya/artalk-lite).
- **Stack**: TypeScript (strict) + SCSS, built with Vite through
  [`@artalk/plugin-kit`](https://github.com/ArtalkJS/Artalk/tree/master/ui/plugin-kit).
  Package manager: pnpm (see `packageManager`). Node >= 22.
- **Runtime dependencies**: none. `artalk` is a `peerDependency` (`^2.11.0`)
  and is externalized in every bundle.
- **Artalk compatibility**: built and tested against `artalk@2.11.0`;
  `minAppVersion: "2.11.0"` in package.json. Always verify API usage against
  the types of the installed `artalk` version in `node_modules/artalk/dist/main.d.ts`,
  not against the docs alone.
- **How it runs**: it is a *pure external plugin* — it never replaces built-in
  templates or registers internal `EditorPlugin` classes. On `mounted`/`updated`
  it post-processes the existing editor DOM (moves existing nodes only, never
  clones/replaces them) and injects one shared `<style>` tag at runtime. Artalk
  core stays the source of truth for all state.

## 2. Project Architecture

```
src/
├── main.ts              # plugin entry: lifecycle orchestration + global registration
├── options.ts           # public options type (ArtalkDisqusUiPluginOptions)
├── env.d.ts             # vite/client + *.scss?inline module typing
├── shared/
│   ├── controller.ts    # PluginController contract { refresh?(), dispose() }
│   ├── logger.ts        # warn() with the [artalk-plugin-disqus-ui] prefix
│   └── types.ts         # EditorRefs / EditorUI (internal DOM references)
├── editor/              # editor-area features (one file per feature)
│   ├── editor-dom.ts    # idempotent DOM rearrangement (moves nodes only)
│   ├── focus.ts         # .atk-focus / .atk-editing state machine
│   ├── notify.ts        # adaptive notify stack placement + visible bounds
│   ├── avatar.ts        # Gravatar avatar bound to the email input
│   ├── submit-btn.ts    # paper-plane icon / sendBtn text / edit-state restore
│   ├── placeholders.ts  # default Chinese placeholders + option overrides
│   └── comment-closed.ts # closed-comments placeholder presentation
├── panel/               # plug-panel features
│   ├── panel.ts         # placement top/bottom, preview class, emoticon close
│   ├── emoticon-panel.ts # interruptible expand/collapse WAAPI motion
│   └── preview-sync.ts  # P2 preview height sync + textarea transition patch
├── comment/
│   └── comment-date.ts  # move date into footer actions + dot
├── utils/
│   └── sha256.ts        # Web Crypto SHA-256 + pure JS fallback
└── style/               # SCSS entry + partials (see index.scss for cascade order)
tests/
├── sha256.test.ts       # SHA-256 test vectors (sync + async + fallback)
├── avatar.test.ts       # empty-email default avatar + email switching
├── editor-dom.test.ts   # editor DOM rearrangement (jsdom)
└── notify.test.ts       # notify placement math + controller lifecycle (jsdom)
```

**Dependency direction** (MUST hold):

```
main.ts -> editor/*, panel/*, comment/*, shared/*, options.ts, utils/*
editor/*, panel/*, comment/* -> shared/*, options.ts, utils/*
shared/* -> (nothing except artalk types)
utils/* -> (nothing)
```

- Every DOM feature module exports a `setupX(...)` factory returning a
  `PluginController`. `main.ts` owns lifecycle; feature modules never touch
  `ctx.on`/`ctx.off` except `comment-date.ts` (list events).
- `main.ts` uses one unified `sync` handler for `mounted` and `updated`;
  controllers must therefore make `refresh()` idempotent.
- **Execution flow**: register → `mounted` → `ensureEditorDom` → setup feature
  controllers → apply placeholders → refresh; `updated` re-runs the same sync;
  `unmounted` disposes every controller, detaches all listeners, timers,
  observers and `window` handlers.

## 3. Coding Standards

- **Language**: code comments and identifiers in English; UI strings in the
  existing Chinese defaults. Keep the same term for one concept everywhere
  (e.g. `refs` for `EditorRefs`, `$`-prefixed names for DOM elements).
- **Naming**: `kebab-case` files and CSS classes; `camelCase` variables and
  functions; `PascalCase` types and exported constants; SCREAMING_SNAKE_CASE
  module-level constants. Plugin-owned DOM classes use the upstream
  `atk-*` scheme (e.g. `atk-comment-closed-mode`) to match Artalk conventions.
- **Formatting**: Prettier with `semi: false`, `singleQuote: true`,
  `trailingComma: all`, `printWidth: 100`, `endOfLine: lf` (`.editorconfig` and
  `.gitattributes` enforce LF). Run `pnpm format` before committing.
- **TypeScript**: strict mode is on; do not weaken it. No `any`, no unsafe
  casts (`as unknown as X` only in tests or for intentionally duck-typed
  third-party objects, with a comment explaining why). Prefer `unknown` +
  narrowing. Use `interface` for object shapes that may be extended, `type`
  for unions and aliases. Never disable a lint rule or type error to silence
  it — fix the root cause.
- **Comments**: explain *why*, not what. Non-obvious DOM/Artalk interactions
  (e.g. the inline `display` source-of-truth contract, observer feedback
  guards) MUST carry a comment, or the next change will break them.
- **Error handling**: plugin failures are non-fatal by design — catch at
  feature boundaries and report through `warn()` in
  `src/shared/logger.ts` (the only allowed `console` call is `console.warn`
  there). Never throw out of lifecycle handlers.
- **Async**: no framework; use plain promises + tokens (see the `token` race
  guard in `avatar.ts`). Clean up every timer/observer/event listener in
  `dispose()`.

## 4. Architecture Rules

- **Single responsibility**: one feature per module under `editor/`, `panel/`
  or `comment/`. Do not add a new top-level module for logic that belongs to an
  existing feature.
- **Dependency direction** as defined in section 2. No circular imports.
- **Communication between modules**: via the shared `EditorRefs` object and
  explicit controller calls from `main.ts` — never via hidden globals or
  cross-module DOM crawling beyond the refs handed over.
- **Public interface**: the only public API is the
  `ArtalkDisqusUiPlugin` export and the `ArtalkDisqusUiPluginOptions` type
  re-exported from `src/main.ts`. Keep it backward compatible; do not rename
  or remove either without an explicit breaking-change decision.
- **Global state**: the only module-level state allowed is
  `src/panel/preview-sync.ts`'s `adaptivePatches` WeakMap (cross-controller
  patch dedup) and the shared `<style>` tag guarded by id. Everything else is
  per-instance closure state.
- **Code reuse**: extract only when a rule/constant is used by at least two
  modules (see `shared/logger.ts`). Do not introduce abstractions for
  hypothetical future needs.
- **DOM ownership**: upstream nodes are moved/wrapped, never replaced.
  Artalk's inline styles are the source of truth; the plugin reads them and
  layers classes on top — it never fights them.

## 5. Artalk Plugin Rules

- **Registration**: export the plugin as a named `ArtalkPlugin` from
  `src/main.ts` (`ArtalkDisqusUiPlugin`); `@artalk/plugin-kit`'s export lint
  rejects default exports and requires this exact name derived from the package
  name. Users register via `Artalk.use(ArtalkDisqusUiPlugin, options)` before
  `Artalk.init()`. The `window.ArtalkPlugins` registration block at the end of
  `main.ts` MUST NOT be removed: the kit's transform hook misses on Windows
  paths, and `pluginURLs`/IIFE loading depends on it.
- **The triple-slash reference** `/// <reference path="./env.d.ts" />` at the
  top of `src/main.ts` MUST NOT be removed: the kit's d.ts rollup compiles
  `main.ts` as a standalone program and needs it to resolve `*.scss?inline`.
- **API usage**: prefer `ctx.inject('editor')` / `ctx.getConf()` /
  `ctx.getCommentNodes()`; the `ctx.editor` / `ctx.get()` style accessors are
  deprecated upstream. Verify every Artalk API against
  `node_modules/artalk/dist/main.d.ts` before using it. Unstable or internal
  APIs must not be imported; the one exception is the P2 best-effort
  `adaptiveHeightByContent()` duck-type in `preview-sync.ts`, which must stay
  duck-typed, warn once when missing, and restore the original on dispose.
- **Lifecycle**: all setup happens on `mounted`/`updated`; all resources
  (listeners, timers, `MutationObserver`s, `ResizeObserver`s, `window`
  handlers, WAAPI animations, patches) are released on `unmounted`. Each
  `dispose()` must be idempotent and guarded by a `disposed` flag.
- **Events**: `ctx.on` handlers registered in a controller MUST be removed in
  its `dispose()`. Do not register listeners on `window`/`document` that are
  not removed. Event names in use: `mounted`, `updated`, `unmounted`,
  `comment-rendered`, `list-loaded`.
- **UI extension**: style everything under the `.artalk` scope (or
  `:root .artalk` / `:root .atk-layer-wrap` for color tokens); never leak
  global styles. Any `atk-*` class used by TS must exist in SCSS and vice
  versa — keep the two in sync.
- **Compatibility**: multi-instance safe (all queries scoped to the instance
  root), repeat-load safe (`Artalk.use` dedupes via a Set), unload safe
  (dispose restores patched methods and DOM state where possible). Do not
  raise the minimum Artalk version without updating `minAppVersion`,
  `peerDependencies`, README and AGENTS.md together.

## 6. Development Workflow

Before changing code, an agent MUST:

1. Read the affected module(s) plus `src/main.ts` to understand orchestration.
2. Check the relevant Artalk types in `node_modules/artalk/dist/main.d.ts`.
3. Check the matching SCSS partial(s) and `src/style/index.scss` cascade order.
4. Determine the blast radius: which controllers, refs and CSS classes are
   touched; whether any `atk-*` class needs a matching style change.
5. Prefer the smallest change that fits the existing architecture.

After changing code, an agent MUST:

1. Run `pnpm typecheck`.
2. Run `pnpm lint`.
3. Run `pnpm format:check` (and `pnpm format` when needed).
4. Run `pnpm test`.
5. Run `pnpm build` and confirm all four bundles plus `.d.ts`/`.d.cts`
   generate (`[ArtalkPluginKit] Generate dts files successfully!`).
6. Review the diff for accidental behavior changes; update README/AGENTS.md
   if the public API, structure or commands changed.

## 7. Testing and Validation

All commands below are real `package.json` scripts — do not invent others.

```bash
pnpm dev            # Vite dev server with the built-in Artalk debug page
pnpm typecheck      # tsc --noEmit (src, tests, config files)
pnpm lint           # ESLint flat config + Stylelint (src/style/**/*.scss)
pnpm lint:fix       # auto-fix lint issues
pnpm format         # Prettier write
pnpm format:check   # Prettier check (run in CI/commit flow)
pnpm test           # Vitest (jsdom), tests/**/*.test.ts
pnpm test:watch     # Vitest watch mode
pnpm build          # tsc --noEmit && vite build (es/umd/cjs/iife + d.ts)
pnpm preview        # preview the production build
```

- **Test policy**: unit-test pure logic (see `sha256.test.ts`) and DOM
  rearrangement contracts (see `editor-dom.test.ts`). New deterministic
  transformations should get a test; animation/layout behavior stays
  browser-verified.
- **Commit gate** (also enforced by CI): `typecheck` → `lint` →
  `format:check` → `test` → `build`, all green.
- **Line endings**: LF is enforced by `.gitattributes`; if a Prettier check
  fails for every file on Windows, the working tree has CRLF — re-checkout or
  run `pnpm format`, and do not "fix" it by changing the Prettier config.
- **Browser-only verification**: visual behavior (panel motion, preview sync,
  closed-comments states) cannot be proven by unit tests alone; verify against
  the dev page (`pnpm dev`) or state clearly that browser verification is
  pending. Do not claim a fully verified UI without running it.

## 8. Forbidden Practices

- Using Artalk internal/unstable APIs without confirmation, or importing
  Artalk internals.
- Bypassing TypeScript checks, using `any`/`@ts-ignore`/`@ts-expect-error` to
  silence type problems, or disabling ESLint/Stylelint rules without cause.
- Adding dependencies without a concrete need and a compatibility check.
- Re-implementing features Artalk already provides (the plugin is a
  presentation layer).
- Introducing circular dependencies or cross-layer calls that violate section 2.
- Splitting modules or creating abstractions without a behavioral reason.
- Removing existing functionality without documenting why and migrating users.
- Touching unrelated files (formatting churn, unrelated refactors).
- Replacing upstream DOM nodes instead of moving them (breaks Artalk's cached
  references and plugin listeners).
- Claiming build/test success without running the commands.
- Removing the `main.ts` triple-slash reference or the `window.ArtalkPlugins`
  registration block (see section 5).

## 9. AI Agent Workflow

On every task:

1. Understand the current state first: read the relevant modules, the Artalk
   types and the SCSS before editing.
2. Follow the existing architecture; extend it, do not fight it.
3. Never change the public API (`ArtalkDisqusUiPlugin` /
   `ArtalkDisqusUiPluginOptions`) without explicit user approval.
4. Keep changes minimal and verifiable; fix the root cause rather than the
   symptom.
5. Run the full commit gate (section 7) and report actual command outputs.
6. State explicitly what could NOT be verified automatically (browser-only
   behavior, multi-instance runtime, real Artalk backend).
7. Keep README.md and this file in sync with the code.
8. Do not commit unless asked; when asked, follow section 10 and inspect
   `git diff --cached` to write the message from the actual staged changes.

---

# Git Commit Guidelines

This project follows the **Conventional Commits 1.0.0** specification.

All AI agents and contributors MUST follow these rules when creating Git commits.

## 1. Commit Message Format

Use the following format:

```text
<type>(<scope>): <subject>

<body>

<footer>
```

Rules:

- `type` is required.
- `scope` is optional.
- `subject` is required.
- `body` is optional.
- `footer` is optional.
- Use lowercase for `type`.
- Keep the subject concise and descriptive.
- Do not add a period at the end of the subject.
- Prefer Chinese or English consistently with the existing project history.
- Do not use vague subjects such as `update`, `fix bug`, `修改代码`, or `更新内容`.

## 2. Allowed Types

Only use these commit types:

| Type | Description |
|---|---|
| feat | Introduce a new feature |
| fix | Fix a bug |
| docs | Documentation changes |
| style | Formatting changes without logic changes |
| refactor | Code restructuring without behavior changes |
| perf | Performance improvements |
| test | Add or modify tests |
| build | Build system or dependency changes |
| ci | CI/CD configuration changes |
| chore | Maintenance tasks |
| revert | Revert a previous commit |

Choose the type based on the primary purpose of the change.

## 3. Scope

The scope identifies the affected module, component, or area.

Examples:

- `auth`
- `api`
- `database`
- `comments`
- `ui`
- `config`
- `deps`
- `readme`

Rules:

- Use a short, meaningful scope.
- Use lowercase.
- Use the existing project terminology whenever possible.
- Omit scope if the change affects the whole project or no meaningful scope exists.
- Do not invent unnecessary scopes.

## 4. Subject

The subject must:

- Describe the actual change.
- Be concise and specific.
- Use imperative wording where appropriate.
- Avoid unnecessary details.
- Avoid ending punctuation.
- Prefer a maximum length of 72 characters.

Examples:

Good:
- `feat(auth): add GitHub OAuth login`
- `fix(api): handle missing user identifiers`
- `docs: update installation instructions`
- `feat(comments): 添加 AI 评论审核功能`

Bad:
- `update: update code`
- `fix: bug`
- `chore: some changes`
- `feat: add many things and fix several bugs`

## 5. Body

Add a body when additional context is useful.

The body should explain:

- What changed.
- Why the change was necessary.
- Important implementation details.
- Relevant compatibility considerations.

Use bullet points when appropriate.

Do not repeat the subject in the body.

## 6. Footer

Use the footer for issue references and breaking changes.

Examples:

```text
Closes #123
Refs #456
```

Breaking changes MUST be explicitly marked:

```text
feat(api)!: change user API response format

BREAKING CHANGE: The user API now returns a different response structure.
```

## 7. AI Commit Workflow

Before creating a commit, AI agents MUST:

1. Inspect the current Git status.
2. Inspect the staged changes using `git diff --cached`.
3. Inspect unstaged changes using `git diff` when relevant.
4. Understand the actual purpose of the changes.
5. Determine the appropriate commit type and scope.
6. Generate a commit message following this document.
7. Ensure the message accurately represents the staged changes.
8. Never include unrelated changes in the commit.
9. Never claim a commit succeeded unless Git confirms success.

If there are no staged changes:

- Do not automatically stage all files.
- Do not execute `git add .` without explicit authorization.
- Ask the user whether the changes should be staged, or stage only explicitly authorized files.

## 8. Commit Separation

- Prefer one logical change per commit.
- Separate unrelated features, bug fixes, documentation, and formatting changes.
- Do not combine unrelated changes into one commit.
- Do not rewrite, amend, reset, or force-push existing commits without explicit authorization.

## 9. Safety Rules

- Never commit secrets, credentials, API keys, private keys, or environment files.
- Never bypass Git hooks using `--no-verify` unless explicitly authorized.
- Never modify Git history without explicit authorization.
- Do not commit automatically unless the user requests a commit.
- Do not assume that every modified file belongs to the current task.

## 10. Examples

```text
feat(comments): add AI-powered comment moderation

- Add moderation API integration
- Support configurable moderation policies
- Handle moderation failures safely
```

```text
fix(auth): prevent expired token refresh failures
```

```text
docs: update project setup instructions
```

```text
refactor(database): simplify connection management
```

## 11. Final Requirement

All AI-generated Git commit messages MUST comply with this document.

When asked to create a commit, inspect the actual staged changes first and generate the message from those changes rather than guessing from the task description.

If the changes do not fit a single logical commit, recommend splitting them before committing.
