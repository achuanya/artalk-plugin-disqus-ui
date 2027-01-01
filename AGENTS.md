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