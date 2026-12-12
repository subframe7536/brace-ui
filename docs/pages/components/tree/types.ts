import { createMultipleTypes } from '../../../src/utils/createTypes'

import typesMd from './types.md?raw'

export const TypesTree = createMultipleTypes(typesMd, [
  'Root',
  'Item',
  'ItemRow',
  'Group',
  'IndentGuide',
  'ItemTrigger',
  'ItemIndicator',
  'ItemCheckbox',
  'ItemLabel',
  'ItemAction',
  'useItem',
  'useFlattenedItems',
  'createTree',
] as const)
