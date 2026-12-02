import type { WorkItemType } from './types'

export const TYPE_ICON_PATTERN: Record<WorkItemType, string[]> = {
  Epic: [
    '.......',
    'w..w..w',
    'ww.w.ww',
    'wwwwwww',
    'wwwwwww',
    '.......',
    'wwwwwww',
  ],
  Feature: [
    'wwwwwww',
    'w.www.w',
    '.wwwww.',
    '..www..',
    '...w...',
    '..www..',
    '.wwwww.',
  ],
  'User Story': [
    '.......',
    'www.www',
    'w.w.w.w',
    'www.www',
    'w.w.w.w',
    'www.www',
    '.......',
  ],
}
