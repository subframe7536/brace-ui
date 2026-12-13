import { subfFmt } from '@subf/config/oxfmt'

export default subfFmt({
  ignorePatterns: [
    'ref/**',
    'docs/pages/**/types.md',
    'docs/pages/**/types.ts',
    'playwright-report/**',
    'test-results/**',
  ],
})
