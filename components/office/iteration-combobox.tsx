'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { CalendarRange, Check, ChevronDown, Search, X } from 'lucide-react'
import type { IterationOption } from '@/lib/devops/iterations'
import { cn } from '@/lib/utils'

interface IterationComboboxProps {
  options: IterationOption[]
  value: string[]
  onChange: (value: string[]) => void
}

function normalize(text: string) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export function IterationCombobox({ options, value, onChange }: IterationComboboxProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listId = useId()

  const filtered = useMemo(() => {
    const q = normalize(query.trim())
    return q ? options.filter((o) => normalize(`${o.label} ${o.value}`).includes(q)) : options
  }, [options, query])

  const labelFor = (v: string) => options.find((o) => o.value === v)?.label ?? v
  const summary =
    value.length === 0 ? 'Todas as iterações' : value.length === 1 ? labelFor(value[0]) : `${value.length} iterações`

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
    setActiveIndex(0)
    setOpen(true)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const toggle = (v: string) => {
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((i) => Math.min(filtered.length - 1, i + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((i) => Math.max(0, i - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = filtered[activeIndex]
      if (option) toggle(option.value)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
    }
  }

  const active = value.length > 0

  return (
    <div ref={rootRef} className="pixel-panel pointer-events-auto relative flex items-center p-1.5">
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openList())}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Filtro de iteração: ${summary}`}
        className={cn(
          'pixel-button font-pixel flex h-9 min-w-48 items-center gap-2 px-3 text-sm font-semibold uppercase focus-visible:outline-2 focus-visible:outline-ring',
          active ? 'bg-accent text-accent-foreground' : 'bg-secondary text-secondary-foreground',
        )}
      >
        <CalendarRange className="size-4 shrink-0" aria-hidden="true" />
        <span className="max-w-44 truncate">{summary}</span>
        <ChevronDown className={cn('ml-auto size-4 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>

      {open ? (
        <div className="pixel-panel absolute top-full left-0 z-30 mt-2 flex w-80 flex-col gap-1.5 p-1.5">
          <label className="flex items-center gap-2 bg-secondary px-2.5 py-2">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Buscar iteração</span>
            <input
              ref={inputRef}
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-activedescendant={filtered[activeIndex] ? `${listId}-${activeIndex}` : undefined}
              aria-autocomplete="list"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={onKeyDown}
              placeholder="Buscar iteração..."
              className="font-pixel w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </label>

          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-multiselectable="true"
            aria-label="Iterações"
            className="flex max-h-72 flex-col overflow-y-auto"
          >
            {filtered.length === 0 ? (
              <li className="font-pixel px-2.5 py-3 text-sm text-muted-foreground">Nenhuma iteração encontrada</li>
            ) : (
              filtered.map((option, index) => {
                const checked = value.includes(option.value)
                const isActive = index === activeIndex
                return (
                  <li
                    key={option.value}
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={checked}
                    onPointerEnter={() => setActiveIndex(index)}
                    onClick={() => toggle(option.value)}
                    className={cn(
                      'font-pixel flex cursor-pointer items-center gap-2.5 px-2.5 py-2 text-sm',
                      isActive ? 'bg-secondary text-foreground' : 'text-muted-foreground',
                      option.hint && 'border-b-2 border-secondary',
                      option.count === 0 && !isActive && !checked && 'opacity-60',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-4 shrink-0 items-center justify-center border-2',
                        checked ? 'border-accent bg-accent text-accent-foreground' : 'border-muted-foreground',
                      )}
                    >
                      {checked ? <Check className="size-3" strokeWidth={4} /> : null}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold">{option.label}</span>
                      {option.hint ? <span className="truncate text-xs text-muted-foreground">{option.hint}</span> : null}
                    </span>
                    <span className="ml-auto tabular-nums">{option.count}</span>
                  </li>
                )
              })
            )}
          </ul>

          <div className="flex items-center justify-between border-t-2 border-secondary px-1 pt-1.5">
            <span className="font-pixel text-xs text-muted-foreground">
              {active ? `${value.length} selecionada${value.length > 1 ? 's' : ''}` : 'Mostrando todas'}
            </span>
            <button
              type="button"
              onClick={() => onChange([])}
              disabled={!active}
              className="font-pixel flex items-center gap-1.5 px-2 py-1 text-sm font-semibold text-foreground uppercase hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
            >
              <X className="size-4" aria-hidden="true" />
              Limpar
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
