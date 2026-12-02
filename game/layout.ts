import { WORK_ITEM_STATES, type Team, type WorkItemState } from '@/lib/devops/types'

export const ROOM_W = 140
export const ROOM_H = 112
export const WALL_H = 44
const PILLAR = 6
const SLAB = 8
const SIDE = 10
export const ROOF_H = 34
export const LOBBY_H = 54
export const BUILDING_W = SIDE * 2 + ROOM_W * 3 + PILLAR * 2
export const BUILDING_H = ROOF_H + SLAB * 3 + ROOM_H * 2 + LOBBY_H + 4
const BUILDING_GAP = 44
const SIDE_MARGIN = 360

export const BUILDING_TOP = 330
export const GROUND_Y = BUILDING_TOP + BUILDING_H
export const WORLD_H = GROUND_Y + 380

export const SEAT_ROWS = [66, 92]
export const SEAT_COLS = [24, 70, 116]
export const AISLES = [47, 93]
export const LANE_Y = 106
export const LANE_MIN_X = 20
export const LANE_MAX_X = ROOM_W - 20

export interface SlotLayout {
  x: number
  y: number
  aisleX: number
}

export interface RoomLayout {
  key: string
  teamId: string
  state: WorkItemState
  x: number
  y: number
  col: number
  row: number
  slots: SlotLayout[]
}

export const STREET_GAP = 150

export interface BuildingLayout {
  team: Team
  x: number
  y: number
  groundY: number
  row: number
  rooms: RoomLayout[]
}

export interface StreetLayout {
  groundY: number
  buildings: BuildingLayout[]
}

export interface WorldLayout {
  width: number
  height: number
  buildings: BuildingLayout[]
  streets: StreetLayout[]
  campus: { x: number; y: number; w: number; h: number }
}

function rowWidth(cols: number) {
  return cols * BUILDING_W + (cols - 1) * BUILDING_GAP
}

function rowsHeight(rows: number) {
  return rows * BUILDING_H + (rows - 1) * STREET_GAP
}

function bestColumns(count: number, aspect: number) {
  let best = Math.max(1, count)
  let bestScore = Infinity
  for (let cols = 1; cols <= Math.max(1, count); cols++) {
    const rows = Math.ceil(count / cols)
    const score = Math.abs(Math.log((rowWidth(cols) + 60) / (rowsHeight(rows) + 120) / aspect))
    if (score < bestScore - 0.0001) {
      bestScore = score
      best = cols
    }
  }
  return best
}

export function computeLayout(teams: Team[], viewportAspect = 2): WorldLayout {
  const cols = bestColumns(teams.length, viewportAspect)
  const rows = Math.max(1, Math.ceil(teams.length / cols))
  const contentW = rowWidth(cols)
  const width = contentW + SIDE_MARGIN * 2
  const streets: StreetLayout[] = Array.from({ length: rows }, (_, r) => ({
    groundY: BUILDING_TOP + r * (BUILDING_H + STREET_GAP) + BUILDING_H,
    buildings: [],
  }))
  const buildings = teams.map((team, i) => {
    const streetIndex = Math.floor(i / cols)
    const inRow = Math.min(cols, teams.length - streetIndex * cols)
    const rowOffset = (contentW - rowWidth(inRow)) / 2
    const bx = SIDE_MARGIN + rowOffset + (i % cols) * (BUILDING_W + BUILDING_GAP)
    const by = BUILDING_TOP + streetIndex * (BUILDING_H + STREET_GAP)
    const rooms = WORK_ITEM_STATES.map((state, si) => {
      const col = si % 3
      const row = Math.floor(si / 3)
      const x = bx + SIDE + col * (ROOM_W + PILLAR)
      const y = by + ROOF_H + SLAB + row * (ROOM_H + SLAB)
      const slots: SlotLayout[] = []
      for (const sy of SEAT_ROWS) {
        for (const sx of SEAT_COLS) {
          const aisleX = sx < AISLES[0] ? AISLES[0] : sx > AISLES[1] ? AISLES[1] : AISLES[0]
          slots.push({ x: x + sx, y: y + sy, aisleX: x + aisleX })
        }
      }
      return { key: `${team.id}:${state}`, teamId: team.id, state, x, y, col, row, slots }
    })
    const street = streets[streetIndex]
    const building: BuildingLayout = { team, x: bx, y: by, groundY: street.groundY, row: streetIndex, rooms }
    street.buildings.push(building)
    return building
  })
  const lastGround = streets[streets.length - 1].groundY
  return {
    width,
    height: lastGround + (WORLD_H - GROUND_Y) + 700,
    buildings,
    streets,
    campus: { x: SIDE_MARGIN - 30, y: BUILDING_TOP - 40, w: contentW + 60, h: rowsHeight(rows) + 120 },
  }
}

export function lobbyY(building: BuildingLayout) {
  return building.y + ROOF_H + SLAB * 3 + ROOM_H * 2
}
