import 'server-only'

import {
  NEXT_STATE,
  WORK_ITEM_STATES,
  type BoardPayload,
  type Team,
  type WorkItem,
  type WorkItemState,
  type WorkItemType,
} from '@/lib/devops/types'

const API_VERSION = '7.1'
const CACHE_TTL_MS = 20_000
const MAX_TEAMS = 40
const MAX_PER_ROOM = 14
const BATCH_SIZE = 200

const SOURCE_TYPES: Record<string, WorkItemType> = {
  epic: 'Epic',
  feature: 'Feature',
  'user story': 'User Story',
  'product backlog item': 'User Story',
  requirement: 'User Story',
}

const FIELDS = [
  'System.Id',
  'System.Parent',
  'System.Title',
  'System.WorkItemType',
  'System.State',
  'System.AssignedTo',
  'System.CreatedBy',
  'System.ChangedBy',
  'System.IterationPath',
  'System.AreaPath',
  'System.Tags',
  'System.CreatedDate',
  'System.ChangedDate',
  'Microsoft.VSTS.Common.Priority',
  'Microsoft.VSTS.Scheduling.StoryPoints',
  'Microsoft.VSTS.Scheduling.Effort',
  'Microsoft.VSTS.Scheduling.Size',
]

export class AzureDevOpsError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

interface Config {
  baseUrl: string
  org: string
  project: string
  auth: string
  teamFilter: string[]
  canWrite: boolean
}

const NAME_PATTERN = /^[^/\\?#%"<>|:*]{1,128}$/

export function readConfig(): Config | null {
  const org = process.env.AZURE_DEVOPS_ORG?.trim()
  const project = process.env.AZURE_DEVOPS_PROJECT?.trim()
  const pat = process.env.AZURE_DEVOPS_PAT?.trim()
  if (!org || !project || !pat) return null
  if (!NAME_PATTERN.test(org) || !NAME_PATTERN.test(project)) {
    throw new AzureDevOpsError('AZURE_DEVOPS_ORG ou AZURE_DEVOPS_PROJECT inválido', 500)
  }
  const baseUrl = (process.env.AZURE_DEVOPS_BASE_URL?.trim() || `https://dev.azure.com/${encodeURIComponent(org)}`).replace(/\/+$/, '')
  if (!baseUrl.startsWith('https://')) throw new AzureDevOpsError('AZURE_DEVOPS_BASE_URL deve usar https', 500)
  return {
    baseUrl,
    org,
    project,
    auth: `Basic ${Buffer.from(`:${pat}`).toString('base64')}`,
    teamFilter: (process.env.AZURE_DEVOPS_TEAMS ?? '')
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean),
    canWrite: process.env.AZURE_DEVOPS_ALLOW_WRITES === 'true',
  }
}

async function request<T>(config: Config, path: string, init?: { method?: string; body?: unknown; contentType?: string }): Promise<T> {
  const url = `${config.baseUrl}/${path}${path.includes('?') ? '&' : '?'}api-version=${API_VERSION}`
  const res = await fetch(url, {
    method: init?.method ?? 'GET',
    headers: {
      Authorization: config.auth,
      Accept: 'application/json',
      ...(init?.body !== undefined ? { 'Content-Type': init.contentType ?? 'application/json' } : {}),
    },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
    redirect: 'manual',
    signal: AbortSignal.timeout(15_000),
  })
  if (res.status === 203 || res.status === 302 || res.status === 401) {
    throw new AzureDevOpsError('Falha de autenticação no Azure DevOps. Verifique o PAT.', 502)
  }
  if (res.status === 403) throw new AzureDevOpsError('O PAT não tem permissão para esta operação.', 502)
  if (res.status === 404) throw new AzureDevOpsError('Organização, projeto ou recurso não encontrado no Azure DevOps.', 502)
  if (!res.ok) throw new AzureDevOpsError(`Azure DevOps respondeu com status ${res.status}.`, 502)
  return (await res.json()) as T
}

const seg = (value: string) => encodeURIComponent(value)

export function toCanonicalState(raw: string): WorkItemState | null {
  const s = raw.trim().toLowerCase()
  const exact = WORK_ITEM_STATES.find((state) => state.toLowerCase() === s)
  if (exact) return exact
  if (s === 'removed' || s === 'cut') return null
  if (/(ready for qa|ready for test|ready to test|awaiting qa|qa ready)/.test(s)) return 'Ready for QA'
  if (/(test|qa|verif|validat)/.test(s)) return 'Testing'
  if (/(resolved|code review|review|ready for release|implemented)/.test(s)) return 'Resolved'
  if (/(done|closed|complete|released|deployed)/.test(s)) return 'Closed'
  if (/(active|progress|doing|committed|development|dev)/.test(s)) return 'Active'
  if (/(new|to do|todo|proposed|approved|backlog|open)/.test(s)) return 'New'
  return 'Active'
}

const PROGRESS_BY_STATE: Record<WorkItemState, number> = {
  New: 0,
  Active: 25,
  Resolved: 50,
  'Ready for QA': 65,
  Testing: 80,
  Closed: 100,
}

function wiqlLiteral(value: string) {
  return `'${value.replace(/'/g, "''")}'`
}

interface AdoTeam {
  id: string
  name: string
  description?: string
}

interface TeamFieldValues {
  defaultValue: string
  values: { value: string; includeChildren: boolean }[]
}

interface AdoWorkItem {
  id: number
  fields: Record<string, unknown>
}

async function listTeams(config: Config): Promise<AdoTeam[]> {
  const data = await request<{ value: AdoTeam[] }>(config, `_apis/projects/${seg(config.project)}/teams?$top=500`)
  const teams = data.value.sort((a, b) => a.name.localeCompare(b.name))
  if (config.teamFilter.length === 0) return teams.slice(0, MAX_TEAMS)
  return teams.filter((t) => config.teamFilter.includes(t.name.toLowerCase())).slice(0, MAX_TEAMS)
}

async function teamItemIds(config: Config, team: AdoTeam): Promise<{ ids: number[]; bugIds: number[] }> {
  const areas = await request<TeamFieldValues>(
    config,
    `${seg(config.project)}/${seg(team.id)}/_apis/work/teamsettings/teamfieldvalues`,
  )
  if (areas.values.length === 0) return { ids: [], bugIds: [] }
  const areaClause = areas.values
    .map((a) => `[System.AreaPath] ${a.includeChildren ? 'UNDER' : '='} ${wiqlLiteral(a.value)}`)
    .join(' OR ')
  const types = Object.keys(SOURCE_TYPES)
    .map((t) => wiqlLiteral(t.replace(/\b\w/g, (c) => c.toUpperCase())))
    .join(', ')
  const queryIds = async (typeClause: string) => {
    const query = `SELECT [System.Id] FROM WorkItems WHERE [System.TeamProject] = @project AND ${typeClause} AND [System.State] <> 'Removed' AND (${areaClause}) ORDER BY [System.ChangedDate] DESC`
    const result = await request<{ workItems: { id: number }[] }>(
      config,
      `${seg(config.project)}/${seg(team.id)}/_apis/wit/wiql?$top=600`,
      { method: 'POST', body: { query } },
    )
    return result.workItems.map((workItem) => workItem.id)
  }
  const [ids, bugIds] = await Promise.all([queryIds(`[System.WorkItemType] IN (${types})`), queryIds(`[System.WorkItemType] = 'Bug'`)])
  return { ids, bugIds }
}

async function currentIterationPath(config: Config, team: AdoTeam): Promise<string | undefined> {
  try {
    const data = await request<{ value: { path: string }[] }>(
      config,
      `${seg(config.project)}/${seg(team.id)}/_apis/work/teamsettings/iterations?$timeframe=current`,
    )
    return data.value[0]?.path
  } catch {
    return undefined
  }
}

async function fetchItems(config: Config, ids: number[]): Promise<AdoWorkItem[]> {
  const batches: number[][] = []
  for (let i = 0; i < ids.length; i += BATCH_SIZE) batches.push(ids.slice(i, i + BATCH_SIZE))
  const results = await Promise.all(
    batches.map((batch) =>
      request<{ value: AdoWorkItem[] }>(config, `${seg(config.project)}/_apis/wit/workitemsbatch`, {
        method: 'POST',
        body: { ids: batch, fields: FIELDS, errorPolicy: 'Omit' },
      }),
    ),
  )
  return results.flatMap((r) => r.value.filter(Boolean))
}

function str(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function num(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function toWorkItem(config: Config, raw: AdoWorkItem, teamId: string): WorkItem | null {
  const f = raw.fields
  const type = SOURCE_TYPES[str(f['System.WorkItemType']).toLowerCase()]
  const state = toCanonicalState(str(f['System.State']))
  if (!type || !state) return null
  const assigned = f['System.AssignedTo'] as { displayName?: string } | undefined
  const createdBy = f['System.CreatedBy'] as { displayName?: string } | undefined
  const changedBy = f['System.ChangedBy'] as { displayName?: string } | undefined
  const priority = Math.min(4, Math.max(1, num(f['Microsoft.VSTS.Common.Priority']) ?? 3)) as WorkItem['priority']
  const effort =
    num(f['Microsoft.VSTS.Scheduling.StoryPoints']) ??
    num(f['Microsoft.VSTS.Scheduling.Effort']) ??
    num(f['Microsoft.VSTS.Scheduling.Size']) ??
    0
  const iterationPath = str(f['System.IterationPath'])
  return {
    id: raw.id,
    title: str(f['System.Title']) || `Work item ${raw.id}`,
    type,
    state,
    teamId,
    assignee: assigned?.displayName || 'Não atribuído',
    createdBy: createdBy?.displayName,
    changedBy: changedBy?.displayName,
    iteration: iterationPath.split('\\').pop() || iterationPath || '-',
    iterationPath: iterationPath || undefined,
    priority,
    effort,
    tags: str(f['System.Tags'])
      .split(';')
      .map((t) => t.trim())
      .filter(Boolean),
    createdAt: str(f['System.CreatedDate']).slice(0, 10),
    changedAt: str(f['System.ChangedDate']),
    progress: PROGRESS_BY_STATE[state],
    url: `${config.baseUrl}/${seg(config.project)}/_workitems/edit/${raw.id}`,
  }
}

function capPerRoom(items: WorkItem[]) {
  const counts = new Map<string, number>()
  return items.filter((item) => {
    const key = `${item.teamId}:${item.state}:${item.type}`
    const n = counts.get(key) ?? 0
    counts.set(key, n + 1)
    return n < MAX_PER_ROOM
  })
}

let cache: { at: number; payload: BoardPayload } | null = null
let inflight: Promise<BoardPayload> | null = null

async function loadBoard(config: Config): Promise<BoardPayload> {
  const adoTeams = await listTeams(config)
  const perTeam = await Promise.all(
    adoTeams.map(async (team) => {
      const [workItemIds, current] = await Promise.all([teamItemIds(config, team), currentIterationPath(config, team)])
      return { team, ...workItemIds, current }
    }),
  )
  const currentByTeam = new Map(perTeam.map((t) => [t.team.id, t.current]))

  // An item can sit on several team boards; give it to the most specific one (smallest board)
  // so broad root-area teams don't swallow every item.
  const bySpecificity = [...perTeam].sort((a, b) => a.ids.length - b.ids.length)
  const owner = new Map<number, string>()
  for (const { team, ids } of bySpecificity) for (const id of ids) if (!owner.has(id)) owner.set(id, team.id)

  const bugOwner = new Map<number, string>()
  for (const { team, bugIds } of [...perTeam].sort((a, b) => a.bugIds.length - b.bugIds.length)) {
    for (const id of bugIds) if (!bugOwner.has(id)) bugOwner.set(id, team.id)
  }

  const [raw, rawBugs] = await Promise.all([
    fetchItems(config, [...owner.keys()]),
    fetchItems(config, [...bugOwner.keys()]),
  ])
  const unresolvedBugsByParent = new Map<number, number>()
  for (const bug of rawBugs) {
    const state = toCanonicalState(str(bug.fields['System.State']))
    const parentId = num(bug.fields['System.Parent'])
    if (parentId !== null && state !== null && state !== 'Resolved' && state !== 'Closed') {
      unresolvedBugsByParent.set(parentId, (unresolvedBugsByParent.get(parentId) ?? 0) + 1)
    }
  }
  const items = raw
    .map((r) => {
      const item = toWorkItem(config, r, owner.get(r.id)!)
      return item?.type === 'User Story'
        ? { ...item, unresolvedBugs: unresolvedBugsByParent.get(item.id) ?? 0 }
        : item
    })
    .filter((i): i is WorkItem => i !== null)
    .sort((a, b) => (b.changedAt ?? '').localeCompare(a.changedAt ?? ''))

  const teams: Team[] = adoTeams.map((t) => ({
    id: t.id,
    name: t.name,
    area: t.description?.trim().slice(0, 40) || config.project,
    currentIteration: currentByTeam.get(t.id),
  }))

  return {
    mode: 'azure',
    org: config.org,
    project: config.project,
    teams,
    items: capPerRoom(items),
    canWrite: config.canWrite,
    fetchedAt: new Date().toISOString(),
  }
}

export async function getBoard(config: Config, { fresh = false } = {}): Promise<BoardPayload> {
  if (!fresh && cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.payload
  inflight ??= loadBoard(config).finally(() => {
    inflight = null
  })
  const payload = await inflight
  cache = { at: Date.now(), payload }
  return payload
}

async function stateNameFor(config: Config, sourceType: string, target: WorkItemState) {
  const data = await request<{ value: { name: string }[] }>(
    config,
    `${seg(config.project)}/_apis/wit/workitemtypes/${seg(sourceType)}/states`,
  )
  const names = data.value.map((s) => s.name)
  return names.find((n) => n.toLowerCase() === target.toLowerCase()) ?? names.find((n) => toCanonicalState(n) === target) ?? null
}

export async function advanceWorkItem(config: Config, id: number, expectedState: WorkItemState) {
  if (!config.canWrite) throw new AzureDevOpsError('Escrita desabilitada no servidor.', 403)
  const current = await request<AdoWorkItem>(
    config,
    `${seg(config.project)}/_apis/wit/workitems/${id}?fields=System.WorkItemType,System.State,System.TeamProject`,
  )
  const sourceType = str(current.fields['System.WorkItemType'])
  if (!SOURCE_TYPES[sourceType.toLowerCase()]) throw new AzureDevOpsError('Tipo de work item não suportado.', 400)
  const currentState = toCanonicalState(str(current.fields['System.State']))
  if (currentState !== expectedState) throw new AzureDevOpsError('O item mudou de estado no Azure DevOps. Atualize a visão.', 409)
  const target = currentState ? NEXT_STATE[currentState] : null
  if (!target) throw new AzureDevOpsError('O item já está no último estado.', 400)
  const stateName = await stateNameFor(config, sourceType, target)
  if (!stateName) throw new AzureDevOpsError(`O processo não possui um estado equivalente a "${target}".`, 400)

  const updated = await request<AdoWorkItem>(config, `${seg(config.project)}/_apis/wit/workitems/${id}`, {
    method: 'PATCH',
    contentType: 'application/json-patch+json',
    body: [{ op: 'add', path: '/fields/System.State', value: stateName }],
  })
  const changedBy = (updated.fields['System.ChangedBy'] as { displayName?: string } | undefined)?.displayName
  cache = null
  return { id, state: target, changedBy }
}
