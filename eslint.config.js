import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import prettier from 'eslint-config-prettier'
import tseslint from 'typescript-eslint'

export default defineConfig(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      '.atk-vite-dts-temp/**',
      '.workbuddy-ai/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  prettier,
  {
    files: ['**/*.ts'],
    rules: {
      // The plugin logs through `warn()` in src/shared/logger.ts; `console.warn`
      // is the only allowed direct console call.
      'no-console': ['error', { allow: ['warn'] }],
    },
  },
  {
    files: ['src/main.ts'],
    rules: {
      // Required by @artalk/plugin-kit's d.ts rollup: it compiles main.ts as a
      // standalone program, so env.d.ts must be pulled in via a triple-slash
      // reference (a regular import cannot reference a .d.ts file).
      '@typescript-eslint/triple-slash-reference': 'off',
    },
  },
)
