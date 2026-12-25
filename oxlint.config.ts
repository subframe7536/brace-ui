import { subfLint } from '@subf/config/oxlint'

export default subfLint(
  {
    ignorePatterns: [
      'dist/**',
      'node_modules/**',
      'docs/dist/**',
      'docs/routes.d.ts',
      'ref/**',
      'test-results/**',
    ],
    solid: true,
    typeAware: true,
    rules: {
      // Ported Base UI generics (`Value = any`, `Item = any`) and `noUncheckedIndexedAccess`
      // index reads keep upstream's public type surface, so these stay off project-wide.
      'typescript/no-explicit-any': 'off',
      'typescript/no-non-null-assertion': 'off',
      'typescript/no-unsafe-type-assertion': 'off',
      'typescript/no-unsafe-assignment': 'off',
      'typescript/no-unsafe-argument': 'off',
      'typescript/no-unsafe-return': 'off',
      'typescript/no-unsafe-call': 'off',
      'typescript/no-unsafe-member-access': 'off',
      // Intentional legacy browser/IME/Safari fallbacks (`keyCode`/`which`, `addListener`,
      // CSS `clip`, `webkitUserSelect`).
      'typescript/no-deprecated': 'off',
      // Generic value/label serializers and DOM input coercion intentionally call `String(value)` on `unknown`.
      'typescript/no-base-to-string': 'off',
    },
  },
  {
    // Tests read signals outside any reactive owner on purpose to assert settled state,
    // and test titles keep proper casing for acronyms (SSR, ARIA), component names, and IDs.
    files: ['**/*.test.{ts,tsx}'],
    plugins: ['vitest'],
    rules: {
      'subf/solid-reactivity': 'off',
      'vitest/prefer-lowercase-title': 'off',
    },
  },
  {
    // AGENTS.md: `mergeClass` / `mergeStyles` in `internals/utils.ts` are private to `<Render>`.
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: String.raw`(^|/)internals/utils(\.ts)?$`,
              importNamePattern: '^(mergeClass|mergeStyles)$',
              message:
                '`mergeClass` / `mergeStyles` are private to `<Render>` (`src/internals/render.tsx`). Use native JSX `class` / `style` props directly, or route custom `render` props through `<Render>`.',
            },
          ],
        },
      ],
    },
  },
  {
    // Same restriction for sibling modules inside `src/internals/` (e.g. `from './utils'`).
    files: ['src/internals/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: String.raw`(^|/)internals/utils(\.ts)?$|^\./utils(\.ts)?$`,
              importNamePattern: '^(mergeClass|mergeStyles)$',
              message:
                '`mergeClass` / `mergeStyles` are private to `<Render>` (`src/internals/render.tsx`). Use native JSX `class` / `style` props directly, or route custom `render` props through `<Render>`.',
            },
          ],
        },
      ],
    },
  },
  {
    // `<Render>` is the sole authorized consumer of `mergeClass` / `mergeStyles`.
    files: ['src/internals/render.tsx', 'src/internals/utils.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
)
