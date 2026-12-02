'use client'

import { useEffect, useRef } from 'react'
import { pixelFont } from '@/app/fonts'
import type { OfficeController } from '@/game/create-game'
import type { HoverInfo } from '@/game/office-scene'
import type { Team, WorkItem } from '@/lib/devops/types'

interface GameCanvasProps {
  initialItems: WorkItem[]
  teams: Team[]
  onReady: (controller: OfficeController) => void
  onHover: (info: HoverInfo | null) => void
  onSelect: (id: number | null) => void
}

export function GameCanvas({ initialItems, teams, onReady, onHover, onSelect }: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const callbacks = useRef({ onReady, onHover, onSelect })
  const bootData = useRef({ initialItems, teams })

  useEffect(() => {
    callbacks.current = { onReady, onHover, onSelect }
  }, [onReady, onHover, onSelect])

  useEffect(() => {
    let cancelled = false
    let destroy: (() => void) | null = null

    const boot = async () => {
      const family = pixelFont.style.fontFamily
      await document.fonts.load(`16px ${family}`).catch(() => undefined)
      const { createOfficeGame } = await import('@/game/create-game')
      if (cancelled || !containerRef.current) return
      const handle = createOfficeGame(containerRef.current, {
        items: bootData.current.initialItems,
        teams: bootData.current.teams,
        fontFamily: family,
        callbacks: {
          onHover: (info) => callbacks.current.onHover(info),
          onSelect: (id) => callbacks.current.onSelect(id),
        },
      })
      destroy = handle.destroy
      const controller = await handle.ready
      if (!cancelled) callbacks.current.onReady(controller)
    }
    void boot()

    return () => {
      cancelled = true
      destroy?.()
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 touch-none [&_canvas]:block"
      role="img"
      aria-label="Escritório em pixel art com os work items do Azure DevOps distribuídos por time e estado"
    />
  )
}
