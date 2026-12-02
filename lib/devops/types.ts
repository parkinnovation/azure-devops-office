export const WORK_ITEM_STATES = [
  'New',
  'Active',
  'Resolved',
  'Ready for QA',
  'Testing',
  'Closed',
] as const

export type WorkItemState = (typeof WORK_ITEM_STATES)[number]

export const WORK_ITEM_TYPES = ['Epic', 'Feature', 'User Story'] as const

export type WorkItemType = (typeof WORK_ITEM_TYPES)[number]

export interface Team {
  id: string
  name: string
  area: string
  currentIteration?: string
}

export interface WorkItem {
  id: number
  title: string
  type: WorkItemType
  state: WorkItemState
  teamId: string
  assignee: string
  createdBy?: string
  changedBy?: string
  iteration: string
  iterationPath?: string
  priority: 1 | 2 | 3 | 4
  effort: number
  tags: string[]
  createdAt: string
  progress: number
  url?: string
  changedAt?: string
  unresolvedBugs?: number
}

export interface BoardPayload {
  mode: 'azure'
  org: string
  project: string
  teams: Team[]
  items: WorkItem[]
  canWrite: boolean
  fetchedAt: string
}

export interface StateTheme {
  label: string
  color: string
  wall: string
  floor: string
  sign: string
}

export const STATE_THEME: Record<WorkItemState, StateTheme> = {
  New: { label: 'New', color: '#9aa4b5', wall: '#dde2ea', floor: '#b9c1cf', sign: '#4b5567' },
  Active: { label: 'Active', color: '#2f8cff', wall: '#c4e1ff', floor: '#8fc0f0', sign: '#1c66d1' },
  Resolved: { label: 'Resolved', color: '#9b6bff', wall: '#e5d8ff', floor: '#c3a8f2', sign: '#7444d6' },
  'Ready for QA': { label: 'Ready for QA', color: '#f5b400', wall: '#ffecaa', floor: '#f1cd68', sign: '#c08200' },
  Testing: { label: 'Testing', color: '#ff7a2f', wall: '#ffd7bc', floor: '#f3ab80', sign: '#d4531a' },
  Closed: { label: 'Closed', color: '#34c759', wall: '#d1f3d2', floor: '#9ddb9f', sign: '#2b9a45' },
}

export const TYPE_THEME: Record<WorkItemType, { color: string; short: string }> = {
  Epic: { color: '#ff7b00', short: 'Epic' },
  Feature: { color: '#a45fd6', short: 'Feature' },
  'User Story': { color: '#00a2d6', short: 'Story' },
}

export const NEXT_STATE: Record<WorkItemState, WorkItemState | null> = {
  New: 'Active',
  Active: 'Resolved',
  Resolved: 'Ready for QA',
  'Ready for QA': 'Testing',
  Testing: 'Closed',
  Closed: null,
}
