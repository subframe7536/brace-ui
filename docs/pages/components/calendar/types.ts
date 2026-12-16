import { createMultipleTypes } from '../../../src/utils/createTypes'

import typesMd from './types.md?raw'

export const TypesCalendar = createMultipleTypes(typesMd, [
  'Root',
  'Header',
  'Heading',
  'ViewTrigger',
  'PrevTrigger',
  'NextTrigger',
  'Grid',
  'GridHead',
  'GridHeadRow',
  'HeadCell',
  'GridBody',
  'GridRow',
  'WeekNumber',
  'BodyCell',
  'BodyCellTrigger',
  'useCalendar',
] as const)
