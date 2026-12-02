import type { Team, WorkItem } from './types'

export const CURRENT_ITERATION = '@CurrentIteration'

export interface IterationOption {
  value: string
  label: string
  hint?: string
  count: number
}

export function iterationKey(item: WorkItem) {
  return item.iterationPath || item.iteration
}

export function iterationLabel(path: string) {
  return path.split('\\').pop() || path
}

export function matchesIterations(item: WorkItem, teamsById: Map<string, Team>, selected: string[]) {
  if (selected.length === 0) return true
  const path = iterationKey(item)
  if (selected.includes(path)) return true
  return selected.includes(CURRENT_ITERATION) && Boolean(path) && teamsById.get(item.teamId)?.currentIteration === path
}

export function buildIterationOptions(items: WorkItem[], allItems: WorkItem[], teamsById: Map<string, Team>, scopeTeam: string) {
  const counts = new Map<string, number>()
  for (const item of items) counts.set(iterationKey(item), (counts.get(iterationKey(item)) ?? 0) + 1)

  const paths = [...new Set(allItems.map(iterationKey).filter((p) => p && p !== '-'))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  )

  const currentCount = items.filter((i) => matchesIterations(i, teamsById, [CURRENT_ITERATION])).length
  const scopedTeam = scopeTeam === 'all' ? null : teamsById.get(scopeTeam)
  const currentHint = scopedTeam
    ? scopedTeam.currentIteration
      ? iterationLabel(scopedTeam.currentIteration)
      : 'sem sprint atual'
    : 'sprint atual de cada time'

  return [
    { value: CURRENT_ITERATION, label: CURRENT_ITERATION, hint: currentHint, count: currentCount },
    ...paths.map((path) => ({ value: path, label: iterationLabel(path), count: counts.get(path) ?? 0 })),
  ] satisfies IterationOption[]
}
