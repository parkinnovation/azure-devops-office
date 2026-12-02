import { TYPE_ICON_PATTERN } from '@/lib/devops/pixel-icons'
import { TYPE_THEME, type WorkItemType } from '@/lib/devops/types'
import { cn } from '@/lib/utils'

export function TypeIcon({ type, className }: { type: WorkItemType; className?: string }) {
  const rows = TYPE_ICON_PATTERN[type]
  return (
    <svg
      viewBox="-1 -1 9 9"
      className={cn('size-5 shrink-0', className)}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x={-1} y={-1} width={9} height={9} fill="#1d1830" />
      <rect x={-0.5} y={-0.5} width={8} height={8} fill={TYPE_THEME[type].color} />
      {rows.flatMap((row, y) =>
        row.split('').map((c, x) => (c === 'w' ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#ffffff" /> : null)),
      )}
    </svg>
  )
}
