import { createMultipleTypes } from '../../../src/utils/createTypes'

import typesMd from './types.md?raw'

export const TypesListbox = createMultipleTypes(typesMd, [
  'Root',
  'Label',
  'List',
  'Item',
  'ItemIndicator',
  'Group',
  'GroupLabel',
] as const)
