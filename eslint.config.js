import { defineConfig, globalIgnores } from 'eslint/config'
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import pluginVue from 'eslint-plugin-vue'
import prettier from 'eslint-config-prettier'

// Browser storage belongs to src/storage only (CLAUDE.md, architecture rules).
const storageGlobals = ['localStorage', 'sessionStorage', 'indexedDB'].map((name) => ({
  name,
  message: 'Only src/storage/ may touch browser storage.',
}))
const storageProperties = ['localStorage', 'sessionStorage', 'indexedDB'].map((property) => ({
  object: 'window',
  property,
  message: 'Only src/storage/ may touch browser storage.',
}))

export default defineConfig(
  globalIgnores(['dist/', 'dist-trial/', 'coverage/', 'test-results/', 'playwright-report/']),

  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  pluginVue.configs['flat/recommended'],

  {
    files: ['**/*.{ts,vue}'],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        projectService: true,
        extraFileExtensions: ['.vue'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // TypeScript reports undefined names itself, including in .vue files.
      'no-undef': 'off',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'vue/block-lang': ['error', { script: { lang: 'ts' } }],
      'vue/component-api-style': ['error', ['script-setup']],
      'vue/define-props-declaration': ['error', 'type-based'],
      'vue/define-emits-declaration': ['error', 'type-based'],
      // Single-word names (App, Button, Dialog) are part of the planned structure.
      'vue/multi-word-component-names': 'off',
    },
  },

  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },

  // Layering: components → stores → domain, stores → storage (PLAN.md §5.1).
  {
    files: ['src/**/*.{ts,vue}'],
    ignores: ['src/storage/**'],
    rules: {
      'no-restricted-globals': ['error', ...storageGlobals],
      'no-restricted-properties': ['error', ...storageProperties],
    },
  },
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'vue', message: 'src/domain/ is pure TypeScript.' },
            { name: 'pinia', message: 'src/domain/ is pure TypeScript.' },
            { name: 'idb', message: 'src/domain/ is pure TypeScript.' },
          ],
          patterns: [
            {
              group: ['@/storage', '@/storage/*', '../storage', '../storage/*'],
              message: 'src/domain/ must not depend on storage.',
            },
            {
              group: ['@/stores', '@/stores/*', '@/components/*', '@/composables/*'],
              message: 'src/domain/ must not depend on app layers.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        ...storageGlobals,
        ...['window', 'document', 'navigator'].map((name) => ({
          name,
          message: 'src/domain/ must not use the DOM or browser APIs.',
        })),
      ],
    },
  },
  {
    files: ['src/components/**/*.{ts,vue}', 'src/composables/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/storage', '@/storage/*', '**/storage/*'],
              message: 'Components and composables go through the stores, not storage.',
            },
          ],
        },
      ],
    },
  },

  // Last, so Prettier owns formatting.
  prettier,
)
