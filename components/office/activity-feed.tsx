import { forwardRef } from 'react'
import { STATE_THEME, type WorkItemState, type WorkItemType } from '@/lib/devops/types'
import { TypeIcon } from './type-icon'

export interface FeedEntry {
  key: number
  id: number
  title: string
  type: WorkItemType
  actorName: string
  action: 'moved' | 'created' | 'archived' | 'reopened'
  state: WorkItemState
}

const ACTION_LABEL: Record<FeedEntry['action'], string> = {
  moved: 'moveu para',
  created: 'criado em',
  archived: 'arquivado de',
  reopened: 'bug! voltou para',
}

export const ActivityFeed = forwardRef<HTMLDivElement, { entries: FeedEntry[]; onPick: (id: number) => void }>(function ActivityFeed(
  { entries, onPick },
  ref,
) {
  return (
    <section
      ref={ref}
      aria-label="Atividade recente"
      className="pixel-panel pointer-events-auto absolute bottom-3 left-3 z-10 hidden w-80 flex-col md:flex"
    >
      <h2 className="font-pixel flex items-center gap-2 border-b-2 border-ink px-3 py-1.5 text-xs font-bold tracking-wide uppercase">
        <span className="size-2 animate-pulse bg-accent" aria-hidden="true" />
        Atividade recente
      </h2>
      <ol className="flex flex-col" aria-live="polite">
        {entries.length === 0 ? (
          <li className="px-3 py-2 text-xs leading-relaxed text-muted-foreground">Aguardando movimentações no board...</li>
        ) : (
          entries.map((e) => (
            <li key={e.key}>
              <button
                type="button"
                onClick={() => onPick(e.id)}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
              >
                <TypeIcon type={e.type} className="size-4" />
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-semibold">#{e.id}</span> <span className="text-muted-foreground">{e.actorName}</span> {ACTION_LABEL[e.action]}
                </span>
                <span className="font-pixel shrink-0 font-bold uppercase" style={{ color: STATE_THEME[e.state].color }}>
                  {STATE_THEME[e.state].label}
                </span>
              </button>
            </li>
          ))
        )}
      </ol>
    </section>
  )
})
