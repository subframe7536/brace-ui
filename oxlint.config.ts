import { subfLint } from '@subf/config/oxlint'

export default subfLint(
  {
    ignorePatterns: [
      'dist/**',
      'node_modules/**',
      'docs/dist/**',
      'docs/routes.d.ts',
      'ref/**',
      'playwright-report/**',
      'test-results/**',
    ],
    solid: true,
    rules: {
      // Ported Base UI generics (`Value = any`, `Item = any`) and `noUncheckedIndexedAccess`
      // index reads keep upstream's public type surface, so these two stay off project-wide.
      'typescript/no-explicit-any': 'off',
      'typescript/no-non-null-assertion': 'off',
    },
  },
  {
    // Tests read signals outside any reactive owner on purpose to assert settled state.
    files: ['**/*.test.{ts,tsx}', 'e2e/**/*.spec.ts'],
    rules: { 'subf/solid-reactivity': 'off' },
  },
)
