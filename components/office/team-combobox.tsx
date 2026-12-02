'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search, Users } from 'lucide-react'
import type { Team } from '@/lib/devops/types'
import { cn } from '@/lib/utils'

interface TeamOption {
  id: string
  name: string
  count: number
}

interface TeamComboboxProps {
  teams: Team[]
  counts: Record<string, number>
  totalCount: number
  value: string
  onChange: (team: string) => void
}

function normalize(text: string) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export function TeamCombobox({ teams, counts, totalCount, value, onChange }: TeamComboboxProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listId = useId()

  const options = useMemo<TeamOption[]>(() => {
    const all: TeamOption[] = [
      { id: 'all', name: 'Todos os times', count: totalCount },
      ...teams.map((t) => ({ id: t.id, name: t.name, count: counts[t.id] ?? 0 })),
    ]
    const q = normalize(query.trim())
    return q ? all.filter((o) => normalize(o.name).includes(q)) : all
  }, [teams, counts, totalCount, query])

  const selected = value === 'all' ? null : teams.find((t) => t.id === value)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  const openList = () => {
    setQuery('')
    const index = [{ id: 'all' }, ...teams].findIndex((t) => t.id === value)
    setActiveIndex(Math.max(0, index))
    setOpen(true)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const choose = (id: string) => {
    onChange(id)
    setOpen(false)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((i) => Math.min(options.length - 1, i + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((i) => Math.max(0, i - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = options[activeIndex]
      if (option) choose(option.id)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
    }
  }

  return (
    <div ref={rootRef} className="pixel-panel pointer-events-auto relative flex items-center p-1.5">
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openList())}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Filtro de time: ${selected ? selected.name : 'Todos os times'}`}
        className="pixel-button font-pixel flex h-9 min-w-56 items-center gap-2 bg-accent px-3 text-sm font-semibold text-accent-foreground uppercase focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Users className="size-4 shrink-0" aria-hidden="true" />
        <span className="max-w-56 truncate">{selected ? selected.name : 'Todos os times'}</span>
        <span className="ml-auto bg-accent-foreground/15 px-1.5 tabular-nums">{selected ? (counts[selected.id] ?? 0) : totalCount}</span>
        <ChevronDown className={cn('size-4 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>

      {open ? (
        <div className="pixel-panel absolute top-full left-0 z-30 mt-2 flex w-80 flex-col gap-1.5 p-1.5">
          <label className="flex items-center gap-2 bg-secondary px-2.5 py-2">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Buscar time</span>
            <input
              ref={inputRef}
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-activedescendant={options[activeIndex] ? `${listId}-${activeIndex}` : undefined}
              aria-autocomplete="list"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={onKeyDown}
              placeholder="Buscar time..."
              className="font-pixel w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </label>

          <ul ref={listRef} id={listId} role="listbox" aria-label="Times" className="flex max-h-72 flex-col overflow-y-auto">
            {options.length === 0 ? (
              <li className="font-pixel px-2.5 py-3 text-sm text-muted-foreground">Nenhum time encontrado</li>
            ) : (
              options.map((option, index) => {
                const isSelected = option.id === value
                const isActive = index === activeIndex
                return (
                  <li
                    key={option.id}
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={isSelected}
                    onPointerEnter={() => setActiveIndex(index)}
                    onClick={() => choose(option.id)}
                    className={cn(
                      'font-pixel flex cursor-pointer items-center gap-2 px-2.5 py-2 text-sm',
                      isActive ? 'bg-secondary text-foreground' : 'text-muted-foreground',
                      option.id === 'all' && 'border-b-2 border-secondary',
                      option.count === 0 && !isActive && 'opacity-60',
                    )}
                  >
                    <Check className={cn('size-4 shrink-0 text-accent', !isSelected && 'invisible')} aria-hidden="true" />
                    <span className="truncate font-semibold">{option.name}</span>
                    <span className="ml-auto tabular-nums">{option.count}</span>
                  </li>
                )
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
