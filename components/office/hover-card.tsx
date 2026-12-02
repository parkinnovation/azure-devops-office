import { AlertTriangle } from 'lucide-react'
import type { HoverInfo } from '@/game/office-scene'
import { STATE_THEME } from '@/lib/devops/types'
import { TypeIcon } from './type-icon'

export function HoverCard({ info }: { info: HoverInfo }) {
  const { item } = info
  return (
    <div
      className="pixel-panel pointer-events-none absolute z-30 flex w-60 flex-col gap-1.5 p-2.5"
      style={{ left: info.x + 18, top: info.y + 18 }}
    >
      <div className="flex items-center gap-2">
        <TypeIcon type={item.type} className="size-4" />
        <span className="font-pixel text-xs text-muted-foreground uppercase">
          {item.type} #{item.id}
        </span>
      </div>
      <p className="text-sm leading-snug font-semibold text-pretty">{item.title}</p>
      {(item.unresolvedBugs ?? 0) > 0 ? (
        <p className="flex items-center gap-1.5 bg-destructive/15 px-2 py-1 text-xs font-semibold text-destructive">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          {item.unresolvedBugs} {item.unresolvedBugs === 1 ? 'bug não resolvido' : 'bugs não resolvidos'}
        </p>
      ) : null}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{item.assignee}</span>
        <span className="font-pixel font-bold uppercase" style={{ color: STATE_THEME[item.state].color }}>
          {STATE_THEME[item.state].label}
        </span>
      </div>
    </div>
  )
}
