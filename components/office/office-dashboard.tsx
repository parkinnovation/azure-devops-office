'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import useSWR from 'swr'
import type { OfficeController } from '@/game/create-game'
import type { HoverInfo } from '@/game/office-scene'
import { AmbientAudioEngine } from '@/lib/ambient-audio'
import { fetchCurrentWeather, type CurrentWeather } from '@/lib/current-weather'
import { TEAMS as DEMO_TEAMS, createMockWorkItems, createNewWorkItem } from '@/lib/devops/mock-data'
import { NEXT_STATE, WORK_ITEM_STATES, type BoardPayload, type Team, type WorkItem, type WorkItemState, type WorkItemType } from '@/lib/devops/types'
import { buildIterationOptions, matchesIterations } from '@/lib/devops/iterations'
import { requestAdvance, useBoard } from '@/lib/devops/use-board'
import { ActivityFeed, type FeedEntry } from './activity-feed'
import { GameCanvas } from './game-canvas'
import { HoverCard } from './hover-card'
import { HudHeader, type DataSource } from './hud-header'
import { ItemPanel } from './item-panel'
import { BoardError, LoadingScreen, Toast } from './status-overlays'

const MAX_CLOSED_PER_TEAM = 9
const DEMO_BOOT_TEAMS: Team[] = DEMO_TEAMS.map((t) => ({ ...t, currentIteration: 'Sprint 43' }))

interface Boot {
  mode: 'demo' | 'azure'
  teams: Team[]
  items: WorkItem[]
}

export function OfficeDashboard() {
  const [live, setLive] = useState(true)
  const [forceDemo, setForceDemo] = useState(false)
  const { data, error, isLoading, mutate } = useBoard(live && !forceDemo)
  const [boot, setBoot] = useState<Boot | null>(null)

  useEffect(() => {
    if (boot || !data) return
    if (data.mode === 'azure') setBoot({ mode: 'azure', teams: data.teams, items: data.items })
    else setBoot({ mode: 'demo', teams: DEMO_BOOT_TEAMS, items: createMockWorkItems() })
  }, [boot, data])

  useEffect(() => {
    if (forceDemo && !boot) setBoot({ mode: 'demo', teams: DEMO_BOOT_TEAMS, items: createMockWorkItems() })
  }, [forceDemo, boot])

  if (!boot) {
    if (error && !isLoading) {
      return <BoardError message={error.message} onRetry={() => void mutate()} onDemo={() => setForceDemo(true)} />
    }
    return <LoadingScreen label="Conectando ao Azure DevOps..." />
  }

  const board = boot.mode === 'azure' && data?.mode === 'azure' ? data : null

  return (
    <OfficeView
      key={boot.mode}
      boot={boot}
      board={board}
      syncError={boot.mode === 'azure' && error ? error.message : null}
      live={live}
      onToggleLive={() => setLive((v) => !v)}
      onRefresh={() => void mutate()}
    />
  )
}

function OfficeView({
  boot,
  board,
  syncError,
  live,
  onToggleLive,
  onRefresh,
}: {
  boot: Boot
  board: BoardPayload | null
  syncError: string | null
  live: boolean
  onToggleLive: () => void
  onRefresh: () => void
}) {
  const isAzure = boot.mode === 'azure'
  const teams = useMemo(
    () => (board ? boot.teams.map((t) => ({ ...t, currentIteration: board.teams.find((b) => b.id === t.id)?.currentIteration ?? t.currentIteration })) : boot.teams),
    [boot.teams, board],
  )
  const [items, setItems] = useState<WorkItem[]>(boot.items)
  const [controller, setController] = useState<OfficeController | null>(null)
  const [team, setTeam] = useState('all')
  const [type, setType] = useState<WorkItemType>('User Story')
  const [iterations, setIterations] = useState<string[]>([])
  const [automaticNight, setAutomaticNight] = useState(() => {
    const hour = new Date().getHours()
    return hour < 6 || hour >= 18
  })
  const [nightOverride, setNightOverride] = useState<boolean | null>(null)
  const nightTime = nightOverride ?? automaticNight
  const night = nightTime
  const [musicEnabled, setMusicEnabled] = useState(true)
  const [effectsEnabled, setEffectsEnabled] = useState(true)
  const [audioNeedsGesture, setAudioNeedsGesture] = useState(false)
  const [weatherCoordinates, setWeatherCoordinates] = useState<{ latitude: number; longitude: number } | null>(null)
  const [, setWeatherLocationStatus] = useState<'idle' | 'loading' | 'ready' | 'denied' | 'error'>('idle')
  const weatherKey = weatherCoordinates ? [weatherCoordinates.latitude, weatherCoordinates.longitude] as const : null
  const { data: currentWeather } = useSWR<CurrentWeather, Error, readonly [number, number] | null>(
    weatherKey,
    ([latitude, longitude]) => fetchCurrentWeather(latitude, longitude),
    { refreshInterval: 5 * 60_000, revalidateOnFocus: true, refreshWhenHidden: false },
  )
  const [hover, setHover] = useState<HoverInfo | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [feed, setFeed] = useState<FeedEntry[]>([])
  const [pendingId, setPendingId] = useState<number | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const headerRef = useRef<HTMLDivElement>(null)
  const audioEngineRef = useRef<AmbientAudioEngine | null>(null)
  const itemsRef = useRef(items)
  const teamRef = useRef(team)
  const typeRef = useRef(type)
  const lastMoved = useRef(new Map<number, number>())
  const feedKey = useRef(0)
  const appliedFetch = useRef<string | null>(null)
  const audioStartedRef = useRef(false)
  const weatherRequestedRef = useRef(false)

  useEffect(() => {
    itemsRef.current = items
  }, [items])
  useEffect(() => {
    teamRef.current = team
  }, [team])
  useEffect(() => {
    typeRef.current = type
  }, [type])

  useEffect(() => controller?.setTeam(team === 'all' ? null : team), [controller, team])
  useEffect(() => controller?.setVisibleTypes([type]), [controller, type])
  useEffect(() => controller?.setNight(nightTime), [controller, nightTime])
  useEffect(() => {
    if (!currentWeather) return
    controller?.setWeather(currentWeather.condition, currentWeather.rainIntensity)
    audioEngineRef.current?.setWeather(currentWeather.condition, currentWeather.rainIntensity)
  }, [controller, currentWeather])

  useEffect(() => {
    const updateNightTime = () => {
      const hour = new Date().getHours()
      setAutomaticNight(hour < 6 || hour >= 18)
    }
    updateNightTime()
    const timer = window.setInterval(updateNightTime, 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const audioEngine = new AmbientAudioEngine()
    audioEngineRef.current = audioEngine
    return () => {
      audioEngine.destroy()
      if (audioEngineRef.current === audioEngine) audioEngineRef.current = null
    }
  }, [])

  useEffect(() => {
    audioEngineRef.current?.setMusic(musicEnabled)
  }, [musicEnabled])

  useEffect(() => {
    audioEngineRef.current?.setEffects(effectsEnabled, nightTime)
  }, [effectsEnabled, nightTime])

  useEffect(() => {
    const audioEngine = audioEngineRef.current
    if (!audioEngine) return
    const checkTimer = window.setTimeout(() => {
      if (audioStartedRef.current) return
      const isRunning = typeof audioEngine.isRunning === 'function' && audioEngine.isRunning()
      setAudioNeedsGesture(!isRunning)
    }, 1200)
    return () => window.clearTimeout(checkTimer)
  }, [])

  const teamsById = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams])
  const scopedItems = useMemo(
    () => (iterations.length === 0 ? items : items.filter((i) => matchesIterations(i, teamsById, iterations))),
    [items, teamsById, iterations],
  )
  const bugCount = useMemo(
    () => scopedItems
      .filter((item) => item.type === 'User Story' && (team === 'all' || item.teamId === team))
      .reduce((total, item) => total + (item.unresolvedBugs ?? 0), 0),
    [scopedItems, team],
  )
  useEffect(() => {
    audioEngineRef.current?.setBugAlertCount(bugCount)
  }, [bugCount])
  const iterationOptions = useMemo(() => {
    const inScope = items.filter((i) => i.type === type && (team === 'all' || i.teamId === team))
    return buildIterationOptions(inScope, items, teamsById, team)
  }, [items, type, team, teamsById])
  const allowedKey = iterations.length === 0 ? null : scopedItems.map((i) => i.id).join(',')
  useEffect(() => {
    controller?.setAllowedIds(allowedKey === null ? null : allowedKey ? allowedKey.split(',').map(Number) : [])
  }, [controller, allowedKey])
  useEffect(() => controller?.select(selectedId), [controller, selectedId])

  useEffect(() => {
    const el = headerRef.current
    if (!controller || !el) return
    const observer = new ResizeObserver(() => controller.setInsets(el.offsetHeight + 4, 24))
    observer.observe(el)
    return () => observer.disconnect()
  }, [controller])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 5000)
    return () => window.clearTimeout(t)
  }, [toast])

  const pushFeed = useCallback(
    (item: WorkItem, action: FeedEntry['action'], state: WorkItemState) => {
      const actorName = (action === 'created' ? item.createdBy : item.changedBy) || item.assignee
      const key = feedKey.current++
      setFeed((prev) => [{ key, id: item.id, title: item.title, type: item.type, actorName, action, state }, ...prev].slice(0, 5))
      return key
    },
    [],
  )

  const applyMove = useCallback(
    (item: WorkItem, to: WorkItemState, action: FeedEntry['action'], progress?: number) => {
      if (!controller) return
      lastMoved.current.set(item.id, Date.now())
      const nextProgress =
        progress ?? (to === 'Closed' ? 100 : Math.max(item.progress, WORK_ITEM_STATES.indexOf(to) * 20 + 5))
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, state: to, progress: nextProgress } : i)))
      controller.moveItem(item.id, to)
      return pushFeed(item, action, to)
    },
    [controller, pushFeed],
  )

  // Sync real Azure DevOps snapshots into the scene as animated moves.
  useEffect(() => {
    if (!isAzure || !controller || !board || appliedFetch.current === board.fetchedAt) return
    appliedFetch.current = board.fetchedAt
    const current = new Map(itemsRef.current.map((i) => [i.id, i]))
    const incoming = new Map(board.items.filter((i) => teams.some((t) => t.id === i.teamId)).map((i) => [i.id, i]))

    for (const [id, prev] of current) {
      if (!incoming.has(id)) {
        controller.removeItem(id)
        pushFeed(prev, 'archived', prev.state)
      }
    }
    for (const [id, next] of incoming) {
      const prev = current.get(id)
      if (!prev) {
        controller.addItem(next)
        pushFeed(next, 'created', next.state)
      } else {
        controller.updateItem(next)
        if (prev.state !== next.state) {
          controller.moveItem(id, next.state)
          const back = WORK_ITEM_STATES.indexOf(next.state) < WORK_ITEM_STATES.indexOf(prev.state)
          pushFeed(next, back ? 'reopened' : 'moved', next.state)
        }
      }
    }
    setItems([...incoming.values()])
  }, [isAzure, controller, board, teams, pushFeed])

  const advance = useCallback(
    async (id: number) => {
      const item = itemsRef.current.find((i) => i.id === id)
      const next = item ? NEXT_STATE[item.state] : null
      if (!item || !next) return
      if (!isAzure) {
        applyMove(item, next, 'moved')
        return
      }
      setPendingId(id)
      const activityKey = applyMove(item, next, 'moved')
      try {
        const result = await requestAdvance(id, item.state)
        const actorName = result.changedBy
        if (actorName) {
          setFeed((prev) => prev.map((entry) => (entry.key === activityKey ? { ...entry, actorName } : entry)))
        }
        onRefresh()
      } catch (err) {
        applyMove({ ...item, state: next }, item.state, 'reopened', item.progress)
        setToast(err instanceof Error ? err.message : 'Falha ao atualizar o item')
      } finally {
        setPendingId(null)
      }
    },
    [isAzure, applyMove, onRefresh],
  )

  // Demo mode only: simulate a team working when no real board is connected.
  useEffect(() => {
    if (isAzure || !controller || !live) return
    const tick = () => {
      const all = itemsRef.current
      const now = Date.now()

      for (const t of teams) {
        const closed = all.filter((i) => i.teamId === t.id && i.state === 'Closed')
        if (closed.length > MAX_CLOSED_PER_TEAM) {
          const victim = closed[0]
          controller.removeItem(victim.id)
          setItems((prev) => prev.filter((i) => i.id !== victim.id))
          pushFeed(victim, 'archived', 'Closed')
          return
        }
      }

      const scopeTeam = teamRef.current
      const teamIds = scopeTeam === 'all' ? teams.map((t) => t.id) : [scopeTeam]

      if (Math.random() < 0.14) {
        const teamId = teamIds[Math.floor(Math.random() * teamIds.length)]
        const id = Math.max(...all.map((i) => i.id)) + 1
        const item = { ...createNewWorkItem(id, teamId), type: typeRef.current }
        setItems((prev) => [...prev, item])
        lastMoved.current.set(id, now)
        controller.addItem(item)
        pushFeed(item, 'created', 'New')
        return
      }

      const candidates = all.filter(
        (i) =>
          teamIds.includes(i.teamId) &&
          i.type === typeRef.current &&
          i.state !== 'Closed' &&
          now - (lastMoved.current.get(i.id) ?? 0) > 8000,
      )
      if (candidates.length === 0) return
      const item = candidates[Math.floor(Math.random() * candidates.length)]
      if (item.state === 'Testing' && Math.random() < 0.18) applyMove(item, 'Active', 'reopened')
      else void advance(item.id)
    }
    const interval = window.setInterval(tick, 2600)
    return () => window.clearInterval(interval)
  }, [isAzure, controller, live, teams, advance, applyMove, pushFeed])

  const pick = (id: number) => {
    setSelectedId(id)
    controller?.focusItem(id)
  }

  const handleLogout = () => {
    void fetch('/api/auth/logout', { method: 'POST' })
      .catch(() => undefined)
      .then(() => window.location.assign('/login'))
  }

  const handleToggleMusic = () => {
    const next = !musicEnabled
    const audioEngine = audioEngineRef.current ??= new AmbientAudioEngine()
    audioEngine.setMusic(next)
    if (currentWeather) audioEngine.setWeather(currentWeather.condition, currentWeather.rainIntensity)
    setMusicEnabled(next)
  }

  const handleToggleEffects = () => {
    const next = !effectsEnabled
    const audioEngine = audioEngineRef.current ??= new AmbientAudioEngine()
    audioEngine.setEffects(next, nightTime)
    if (currentWeather) audioEngine.setWeather(currentWeather.condition, currentWeather.rainIntensity)
    setEffectsEnabled(next)
  }

  const startAudioOnUserGesture = () => {
    if (audioStartedRef.current) return
    audioStartedRef.current = true
    const audioEngine = audioEngineRef.current ??= new AmbientAudioEngine()
    audioEngine.setMusic(musicEnabled)
    audioEngine.setEffects(effectsEnabled, nightTime)
    if (currentWeather) audioEngine.setWeather(currentWeather.condition, currentWeather.rainIntensity)
    audioEngine.setBugAlertCount(bugCount)
    const resumeAudio = audioEngine.resume
    if (typeof resumeAudio === 'function') {
      void resumeAudio.call(audioEngine).then((isRunning) => setAudioNeedsGesture(!isRunning))
    } else {
      setAudioNeedsGesture(false)
    }
  }

  const requestLocalWeather = useCallback(() => {
    weatherRequestedRef.current = true
    if (!navigator.geolocation) {
      setWeatherLocationStatus('error')
      return
    }

    setWeatherLocationStatus('loading')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setWeatherCoordinates({
          latitude: Number(coords.latitude.toFixed(2)),
          longitude: Number(coords.longitude.toFixed(2)),
        })
        setWeatherLocationStatus('ready')
      },
      (error) => setWeatherLocationStatus(error.code === 1 ? 'denied' : 'error'),
      { enableHighAccuracy: false, maximumAge: 300_000, timeout: 12_000 },
    )
  }, [])

  useEffect(() => {
    if (weatherRequestedRef.current) return
    requestLocalWeather()
  }, [requestLocalWeather])

  const selected = selectedId !== null ? items.find((i) => i.id === selectedId) : undefined
  const source: DataSource = isAzure
    ? {
        kind: 'azure',
        label: board ? `${board.org} / ${board.project}` : 'Azure DevOps',
        updatedAt: board?.fetchedAt ?? null,
        error: syncError,
      }
    : { kind: 'demo', label: 'Dados de demonstração', updatedAt: null, error: null }
  const canWrite = !isAzure || Boolean(board?.canWrite)

  return (
    <main
      className="relative h-dvh w-full overflow-hidden bg-background"
      onPointerDownCapture={startAudioOnUserGesture}
      onKeyDownCapture={startAudioOnUserGesture}
    >
      <GameCanvas initialItems={boot.items} teams={teams} onReady={setController} onHover={setHover} onSelect={setSelectedId} />

      {audioNeedsGesture ? (
        <div role="status" className="pointer-events-none absolute bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-md border border-border bg-card/95 px-4 py-2 text-center text-sm text-card-foreground shadow-lg">
          O navegador bloqueou o início automático do áudio. Clique em qualquer área para ativar.
        </div>
      ) : null}

      {!controller ? <LoadingScreen label="Abrindo o escritório..." /> : null}

      <HudHeader
        ref={headerRef}
        teams={teams}
        items={scopedItems}
        bugCount={bugCount}
        team={team}
        onTeamChange={(t) => {
          setTeam(t)
          setSelectedId(null)
        }}
        iterationOptions={iterationOptions}
        iterations={iterations}
        onIterationsChange={(next) => {
          setIterations(next)
          setSelectedId(null)
          setHover(null)
        }}
        type={type}
        onTypeChange={(t) => {
          setType(t)
          setSelectedId(null)
          setHover(null)
        }}
        source={source}
        live={live}
        onToggleLive={onToggleLive}
        musicEnabled={musicEnabled}
        effectsEnabled={effectsEnabled}
        nightTime={nightTime}
        nightModeManual={nightOverride !== null}
        onToggleMusic={handleToggleMusic}
        onToggleEffects={handleToggleEffects}
        night={night}
        onToggleNight={() => setNightOverride((current) => !(current ?? nightTime))}
        onZoomIn={() => controller?.zoomBy(1.25)}
        onZoomOut={() => controller?.zoomBy(0.8)}
        onReset={() => controller?.resetView()}
        onLogout={handleLogout}
      />

      <ActivityFeed entries={feed} onPick={pick} />

      {hover && hover.item.id !== selectedId ? <HoverCard info={hover} /> : null}

      {selected ? (
        <ItemPanel
          item={selected}
          team={teams.find((t) => t.id === selected.teamId)}
          canAdvance={canWrite && pendingId === null}
          advanceHint={canWrite ? undefined : 'Escrita desabilitada (AZURE_DEVOPS_ALLOW_WRITES)'}
          onClose={() => setSelectedId(null)}
          onAdvance={() => void advance(selected.id)}
          onFocus={() => controller?.focusItem(selected.id)}
        />
      ) : null}

      {toast ? <Toast message={toast} onClose={() => setToast(null)} /> : null}

      <footer className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-col items-center gap-2">
        <p className="font-pixel hidden self-end bg-ink/70 px-2 py-1 text-xs text-muted-foreground lg:block">
          Arraste para mover · Role para zoom · Clique em alguém para ver o item
        </p>
        <a
          href="https://kyronex.com.br"
          target="_blank"
          rel="noopener noreferrer"
          className="font-pixel pointer-events-auto bg-ink/70 px-2 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Powered by <span className="text-primary underline-offset-2 hover:underline">Kyronex</span>
        </a>
      </footer>
    </main>
  )
}
