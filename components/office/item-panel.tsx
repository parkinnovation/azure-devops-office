'use client'

import { AlertTriangle, ArrowRight, Crosshair, ExternalLink, X } from 'lucide-react'
import { NEXT_STATE, STATE_THEME, TYPE_THEME, type Team, type WorkItem } from '@/lib/devops/types'
import { TypeIcon } from './type-icon'

const PRIORITY_LABEL = { 1: 'Crítica', 2: 'Alta', 3: 'Média', 4: 'Baixa' } as const

function initials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
}

export function ItemPanel({
  item,
  team,
  canAdvance = true,
  advanceHint,
  onClose,
  onAdvance,
  onFocus,
}: {
  item: WorkItem
  team?: Team
  canAdvance?: boolean
  advanceHint?: string
  onClose: () => void
  onAdvance: () => void
  onFocus: () => void
}) {
  const state = STATE_THEME[item.state]
  const next = NEXT_STATE[item.state]
  const fields = [
    { label: 'Time', value: team ? `${team.name} · ${team.area}` : '-' },
    { label: 'Iteração', value: item.iteration },
    { label: 'Prioridade', value: `${item.priority} · ${PRIORITY_LABEL[item.priority]}` },
    { label: item.type === 'User Story' ? 'Story points' : 'Esforço', value: String(item.effort) },
    { label: 'Criado em', value: new Date(`${item.createdAt}T12:00:00`).toLocaleDateString('pt-BR') },
  ]

  return (
    <aside
      aria-label={`Detalhes do work item ${item.id}`}
      className="pixel-panel pointer-events-auto absolute inset-x-3 bottom-3 z-20 flex flex-col sm:inset-x-auto sm:top-40 sm:right-3 sm:bottom-auto sm:w-80"
    >
      <div className="flex items-center gap-2 px-3 py-2" style={{ backgroundColor: TYPE_THEME[item.type].color }}>
        <TypeIcon type={item.type} />
        <span className="font-pixel text-sm font-bold text-ink uppercase">
          {item.type} #{item.id}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes"
          className="ml-auto flex size-6 items-center justify-center bg-ink/20 text-ink hover:bg-ink/35 focus-visible:outline-2 focus-visible:outline-ink"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-col gap-3 p-3">
        <h2 className="text-base leading-snug font-semibold text-pretty">{item.title}</h2>

        {(item.unresolvedBugs ?? 0) > 0 ? (
          <p role="status" className="flex items-center gap-2 bg-destructive/15 px-2.5 py-2 text-sm font-semibold text-destructive">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            {item.unresolvedBugs} {item.unresolvedBugs === 1 ? 'bug não resolvido' : 'bugs não resolvidos'}
          </p>
        ) : null}

        <div className="flex items-center gap-2">
          <span
            className="font-pixel px-2 py-0.5 text-xs font-bold text-ink uppercase shadow-[0_0_0_2px_#1d1830]"
            style={{ backgroundColor: state.color }}
          >
            {state.label}
          </span>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="font-pixel flex size-6 items-center justify-center bg-primary text-[10px] font-bold text-primary-foreground">
              {initials(item.assignee)}
            </span>
            {item.assignee}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
          {fields.map((f) => (
            <div key={f.label} className="flex flex-col">
              <dt className="font-pixel text-[11px] text-muted-foreground uppercase">{f.label}</dt>
              <dd className="leading-relaxed">{f.value}</dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-col gap-1">
          <div className="font-pixel flex justify-between text-[11px] text-muted-foreground uppercase">
            <span>Progresso</span>
            <span className="tabular-nums">{item.progress}%</span>
          </div>
          <div className="flex h-3 gap-0.5 bg-ink p-0.5" role="progressbar" aria-valuenow={item.progress} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso">
            {Array.from({ length: 20 }, (_, i) => (
              <span key={i} className="flex-1" style={{ backgroundColor: i < Math.round(item.progress / 5) ? state.color : '#1b3170' }} />
            ))}
          </div>
        </div>

        <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
          {item.tags.map((tag) => (
            <li key={tag} className="bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
              {tag}
            </li>
          ))}
        </ul>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onFocus}
            className="pixel-button font-pixel flex flex-1 items-center justify-center gap-2 bg-secondary px-3 py-2 text-sm font-semibold uppercase focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Crosshair className="size-4" aria-hidden="true" />
            Localizar
          </button>
          <button
            type="button"
            onClick={onAdvance}
            disabled={!next || !canAdvance}
            title={advanceHint}
            className="pixel-button font-pixel flex flex-1 items-center justify-center gap-2 bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground uppercase disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ring"
          >
            {next ? STATE_THEME[next].label : 'Concluído'}
            {next ? <ArrowRight className="size-4" aria-hidden="true" /> : null}
          </button>
        </div>

        {advanceHint ? <p className="text-xs leading-relaxed text-muted-foreground">{advanceHint}</p> : null}

        {item.url ? (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-pixel flex items-center justify-center gap-2 text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            Abrir no Azure DevOps
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        ) : null}
      </div>
    </aside>
  )
}
