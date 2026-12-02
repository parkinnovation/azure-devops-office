'use client'

import { forwardRef, useState } from 'react'
import { Bird, Bug, LogOut, Minus, Moon, Music2, Pause, Play, Plus, Scan, Settings2, Sun, Users, Volume2 } from 'lucide-react'
import { STATE_THEME, TYPE_THEME, WORK_ITEM_STATES, WORK_ITEM_TYPES, type Team, type WorkItem, type WorkItemType } from '@/lib/devops/types'
import { cn } from '@/lib/utils'

const TYPE_PLURAL: Record<WorkItemType, string> = {
  Epic: 'Epics',
  Feature: 'Features',
  'User Story': 'Stories',
}

import type { IterationOption } from '@/lib/devops/iterations'
import { IterationCombobox } from './iteration-combobox'
import { TeamCombobox } from './team-combobox'
import { TypeIcon } from './type-icon'

export interface DataSource {
  kind: 'azure' | 'demo'
  label: string
  updatedAt: string | null
  error: string | null
}

interface HudHeaderProps {
  source: DataSource
  teams: Team[]
  items: WorkItem[]
  bugCount: number
  team: string
  onTeamChange: (team: string) => void
  iterationOptions: IterationOption[]
  iterations: string[]
  onIterationsChange: (iterations: string[]) => void
  type: WorkItemType
  onTypeChange: (type: WorkItemType) => void
  live: boolean
  onToggleLive: () => void
  musicEnabled: boolean
  effectsEnabled: boolean
  nightTime: boolean
  nightModeManual: boolean
  onToggleMusic: () => void
  onToggleEffects: () => void
  night: boolean
  onToggleNight: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  onReset: () => void
  onLogout: () => void
}

function IconButton({
  label,
  onClick,
  pressed,
  expanded,
  controls,
  children,
}: {
  label: string
  onClick: () => void
  pressed?: boolean
  expanded?: boolean
  controls?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-controls={controls}
      title={label}
      className={cn(
        'pixel-button flex size-8 items-center justify-center bg-secondary text-secondary-foreground transition-transform hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-ring',
        pressed && 'bg-accent text-accent-foreground',
      )}
    >
      {children}
    </button>
  )
}

export const HudHeader = forwardRef<HTMLDivElement, HudHeaderProps>(function HudHeader(
  { source, teams, items, bugCount, team, onTeamChange, iterationOptions, iterations, onIterationsChange, type, onTypeChange, live, onToggleLive, musicEnabled, effectsEnabled, nightTime, nightModeManual, onToggleMusic, onToggleEffects, night, onToggleNight, onZoomIn, onZoomOut, onReset, onLogout },
  ref,
) {
  const [audioSettingsOpen, setAudioSettingsOpen] = useState(false)
  const scoped = items.filter((i) => i.type === type && (team === 'all' || i.teamId === team))
  const counts = WORK_ITEM_STATES.map((s) => ({ state: s, count: scoped.filter((i) => i.state === s).length }))
  const currentTeam = teams.find((t) => t.id === team)
  const typeItems = items.filter((i) => i.type === type)
  const teamCounts: Record<string, number> = {}
  for (const item of typeItems) teamCounts[item.teamId] = (teamCounts[item.teamId] ?? 0) + 1

  return (
    <header ref={ref} className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-2 p-3">
      <div className="flex flex-wrap items-stretch gap-2">
        <div className="pixel-panel pointer-events-auto flex items-center gap-3 px-3 py-2">
          <div className="pixel-button flex size-9 items-center justify-center bg-primary text-primary-foreground">
            <Users className="size-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <h1 className="font-pixel text-xl leading-none font-bold tracking-wide text-balance uppercase">
              {currentTeam ? `Time ${currentTeam.name}` : 'Todos os times'}
            </h1>
            <p className="font-pixel text-xs leading-relaxed text-muted-foreground">
              {currentTeam ? `${currentTeam.area} · ` : ''}
              {source.label} · {scoped.length} {scoped.length === 1 ? TYPE_THEME[type].short : TYPE_PLURAL[type]}
            </p>
            <p className="font-pixel flex items-center gap-1.5 text-[11px] leading-relaxed uppercase">
              <span
                aria-hidden="true"
                className={cn('size-2', source.error ? 'bg-destructive' : source.kind === 'azure' ? 'bg-[#34c759]' : 'bg-accent')}
              />
              <span className={source.error ? 'text-destructive' : 'text-muted-foreground'}>
                {source.error
                  ? `Erro de sincronização: ${source.error}`
                  : source.kind === 'demo'
                    ? 'Modo demo · configure o Azure DevOps'
                    : source.updatedAt
                      ? `Sincronizado às ${new Date(source.updatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
                      : 'Sincronizando...'}
              </span>
            </p>
          </div>
        </div>

        <TeamCombobox teams={teams} counts={teamCounts} totalCount={typeItems.length} value={team} onChange={onTeamChange} />

        <IterationCombobox options={iterationOptions} value={iterations} onChange={onIterationsChange} />

        <div className="pixel-panel pointer-events-auto relative ml-auto flex items-center gap-1.5 p-1.5">
          <button
            type="button"
            onClick={onToggleLive}
            aria-pressed={live}
            className={cn(
              'pixel-button font-pixel flex h-8 items-center gap-2 px-3 text-sm font-semibold uppercase focus-visible:outline-2 focus-visible:outline-ring',
              live ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground',
            )}
          >
            {live ? (
              <span className="relative flex size-2" aria-hidden="true">
                <span className="absolute inline-flex size-full animate-ping bg-accent opacity-75" />
                <span className="relative inline-flex size-2 bg-accent" />
              </span>
            ) : null}
            {live ? <Pause className="size-3.5" aria-hidden="true" /> : <Play className="size-3.5" aria-hidden="true" />}
            {live ? 'Ao vivo' : 'Pausado'}
          </button>
          <IconButton label={night ? 'Modo dia' : 'Modo noite'} onClick={onToggleNight} pressed={night}>
            {night ? <Moon className="size-4" aria-hidden="true" /> : <Sun className="size-4" aria-hidden="true" />}
          </IconButton>
          <IconButton
            label="Configurações de áudio"
            onClick={() => setAudioSettingsOpen((open) => !open)}
            pressed={audioSettingsOpen}
            expanded={audioSettingsOpen}
            controls="audio-settings-panel"
          >
            <Settings2 className="size-4" aria-hidden="true" />
          </IconButton>
          {audioSettingsOpen ? (
            <section
              id="audio-settings-panel"
              aria-label="Configurações de áudio"
              className="pixel-panel absolute top-full right-0 z-20 mt-2 flex w-72 flex-col gap-3 p-3"
            >
              <div>
                <h2 className="font-pixel text-sm font-bold uppercase">Áudio ambiente</h2>
                <p className="font-pixel mt-1 text-xs leading-relaxed text-muted-foreground">
                  {nightTime ? 'Sons noturnos' : 'Sons diurnos'} · {nightModeManual ? 'modo manual' : 'automático pelo horário'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={musicEnabled}
                aria-label="Música ambiente"
                onClick={onToggleMusic}
                className="flex items-center justify-between gap-3 bg-secondary/70 px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex items-center gap-2">
                  <Music2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="font-pixel text-xs uppercase">Música lo-fi</span>
                </span>
                <span className={cn('font-pixel text-[11px] uppercase', musicEnabled ? 'text-primary' : 'text-muted-foreground')}>
                  {musicEnabled ? 'Ligada' : 'Desligada'}
                </span>
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={effectsEnabled}
                aria-label="Efeitos sonoros de ambiente"
                onClick={onToggleEffects}
                className="flex items-center justify-between gap-3 bg-secondary/70 px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex items-center gap-2">
                  {nightTime ? <Moon className="size-4 shrink-0 text-primary" aria-hidden="true" /> : <Bird className="size-4 shrink-0 text-primary" aria-hidden="true" />}
                  <span className="flex flex-col">
                    <span className="font-pixel text-xs uppercase">Efeitos sonoros</span>
                    <span className="font-pixel text-[11px] leading-relaxed text-muted-foreground">
                      {nightTime ? '5 sons noturnos aleatórios' : '4 sons diurnos aleatórios'}
                    </span>
                  </span>
                </span>
                <span className={cn('font-pixel flex items-center gap-1 text-[11px] uppercase', effectsEnabled ? 'text-primary' : 'text-muted-foreground')}>
                  <Volume2 className="size-3.5" aria-hidden="true" />
                  {effectsEnabled ? 'Ligados' : 'Desligados'}
                </span>
              </button>
            </section>
          ) : null}
          <IconButton label="Diminuir zoom" onClick={onZoomOut}>
            <Minus className="size-4" aria-hidden="true" />
          </IconButton>
          <IconButton label="Aumentar zoom" onClick={onZoomIn}>
            <Plus className="size-4" aria-hidden="true" />
          </IconButton>
          <IconButton label="Enquadrar visão" onClick={onReset}>
            <Scan className="size-4" aria-hidden="true" />
          </IconButton>
          <IconButton label="Sair" onClick={onLogout}>
            <LogOut className="size-4" aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      <div className="flex flex-wrap items-stretch gap-2">
        <ul aria-label="Itens por estado" className="pixel-panel pointer-events-auto flex flex-wrap items-center gap-x-1 gap-y-1 p-1.5">
          {counts.map(({ state, count }) => (
            <li key={state} className="flex items-center gap-2 bg-secondary/60 px-2.5 py-1">
              <span className="size-2.5 shrink-0 shadow-[0_0_0_1px_#1d1830]" style={{ backgroundColor: STATE_THEME[state].color }} aria-hidden="true" />
              <span className="flex flex-col">
                <span className="font-pixel text-[11px] leading-none text-muted-foreground uppercase">{STATE_THEME[state].label}</span>
                <span className="font-pixel text-lg leading-tight font-bold tabular-nums">{count}</span>
              </span>
            </li>
          ))}
          <li
            className={`relative isolate flex items-center gap-2 px-2.5 py-1 text-destructive ${bugCount > 0 ? 'bg-destructive/25' : 'bg-destructive/15'}`}
            aria-label={`${bugCount} bugs não resolvidos`}
          >
            {bugCount > 0 ? (
              <>
                <span className="bug-radar-ring pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
                <span className="bug-radar-ring pointer-events-none absolute inset-0 -z-10 [animation-delay:0.9s]" aria-hidden="true" />
              </>
            ) : null}
            <Bug className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex flex-col">
              <span className="font-pixel text-[11px] leading-none uppercase">BUGS</span>
              <span className="font-pixel text-lg leading-tight font-bold tabular-nums">{bugCount}</span>
            </span>
          </li>
        </ul>

        <div role="radiogroup" aria-label="Tipo de work item" className="pixel-panel pointer-events-auto flex items-center gap-1 p-1.5">
          {WORK_ITEM_TYPES.map((t) => {
            const on = t === type
            return (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onTypeChange(t)}
                className={cn(
                  'font-pixel flex items-center gap-2 px-2.5 py-1.5 text-sm font-semibold uppercase transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                  on ? 'pixel-button bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
              >
                <TypeIcon type={t} className="size-4" />
                {TYPE_THEME[t].short}
              </button>
            )
          })}
        </div>
      </div>
    </header>
  )
})
