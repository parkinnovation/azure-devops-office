import type Phaser from 'phaser'
import { STATE_THEME, WORK_ITEM_STATES, type WorkItemState } from '@/lib/devops/types'
import { createCanvas, outline, pattern, rect, seeded, shade, type Ctx } from './pixel'
import { BUILDING_H, BUILDING_W, LOBBY_H, ROOF_H, ROOM_H, ROOM_W, WALL_H } from './layout'

const OUTLINE = '#1d1830'

function register(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement) {
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas)
  return key
}

export function roomTextureKey(state: WorkItemState) {
  return `room-${state.replace(/\s/g, '-')}`
}

function whiteboard(ctx: Ctx, x: number, y: number) {
  rect(ctx, x, y, 32, 20, '#8a93a6')
  rect(ctx, x + 1, y + 1, 30, 17, '#ffffff')
  rect(ctx, x + 4, y + 4, 6, 4, '#3f7be8')
  rect(ctx, x + 14, y + 4, 6, 4, '#ff7a2f')
  rect(ctx, x + 22, y + 10, 6, 4, '#2fb57a')
  rect(ctx, x + 10, y + 6, 4, 1, '#3b3f52')
  rect(ctx, x + 20, y + 7, 1, 3, '#3b3f52')
  rect(ctx, x + 6, y + 11, 10, 1, '#9aa4b5')
  rect(ctx, x + 6, y + 13, 7, 1, '#9aa4b5')
  rect(ctx, x + 2, y + 18, 28, 2, '#6c7488')
}

function stickyBoard(ctx: Ctx, x: number, y: number) {
  rect(ctx, x, y, 30, 22, '#9a6a3e')
  rect(ctx, x + 1, y + 1, 28, 20, '#d9b07a')
  const colors = ['#ffe066', '#ff9fb2', '#8fd4ff', '#a8f0a0']
  const r = seeded(9)
  for (let i = 0; i < 8; i++) {
    const cx = x + 3 + (i % 4) * 6
    const cy = y + 3 + Math.floor(i / 4) * 9
    rect(ctx, cx, cy, 5, 5, colors[Math.floor(r() * colors.length)])
    rect(ctx, cx + 1, cy + 1, 3, 1, 'rgba(0,0,0,0.25)')
  }
}

function wallScreen(ctx: Ctx, x: number, y: number, kind: 'chart' | 'check' | 'burndown') {
  rect(ctx, x, y, 30, 20, OUTLINE)
  rect(ctx, x + 1, y + 1, 28, 17, '#163a6b')
  if (kind === 'check') {
    rect(ctx, x + 1, y + 1, 28, 17, '#ffffff')
    pattern(ctx, x + 9, y + 4, [
      '..........gg',
      '.........gg.',
      'gg......gg..',
      '.gg....gg...',
      '..gg..gg....',
      '...gggg.....',
      '....gg......',
    ], { g: '#2b9a45' })
    pattern(ctx, x + 9, y + 5, [
      '..........gg',
      '.........gg.',
      'gg......gg..',
      '.gg....gg...',
      '..gg..gg....',
      '...gggg.....',
      '....gg......',
    ], { g: '#34c759' })
  } else if (kind === 'chart') {
    const bars = [5, 8, 6, 11, 9, 13]
    bars.forEach((h, i) => rect(ctx, x + 4 + i * 4, y + 16 - h, 3, h, i % 2 ? '#5fd3ff' : '#ffd65c'))
  } else {
    for (let i = 0; i < 24; i++) {
      const yy = Math.round(3 + (i / 24) * 12)
      rect(ctx, x + 3 + i, y + yy, 1, 1, '#ff8fb1')
      rect(ctx, x + 3 + i, y + 3 + Math.round((i / 24) * 12 + Math.sin(i / 2) * 1.5), 1, 1, '#8ef08e')
    }
  }
  rect(ctx, x + 13, y + 20, 4, 2, '#3a4460')
}

function bookshelf(ctx: Ctx, x: number, y: number) {
  rect(ctx, x, y, 26, 30, '#8a5530')
  rect(ctx, x + 1, y + 1, 24, 28, '#5a3a22')
  const colors = ['#e85d5d', '#3f7be8', '#2fb57a', '#f2a93b', '#8c5ad6', '#f4f4f4']
  const r = seeded(4)
  for (let shelf = 0; shelf < 3; shelf++) {
    let bx = x + 2
    while (bx < x + 23) {
      const w = 2 + Math.floor(r() * 2)
      const h = 6 + Math.floor(r() * 3)
      rect(ctx, bx, y + 1 + shelf * 9 + (9 - h), w, h, colors[Math.floor(r() * colors.length)])
      bx += w + 1
    }
    rect(ctx, x + 1, y + 9 + shelf * 9, 24, 1, '#8a5530')
  }
}

function iconSign(ctx: Ctx, x: number, y: number, color: string, kind: 'qa' | 'magnifier' | 'flask' | 'gear' | 'trophy') {
  rect(ctx, x, y, 20, 18, OUTLINE)
  rect(ctx, x + 1, y + 1, 18, 16, '#ffffff')
  rect(ctx, x + 1, y + 15, 18, 2, shade(color, 0.6))
  const map = { c: color, d: shade(color, -0.35), w: '#ffffff', b: '#8fd4ff' }
  const icons: Record<typeof kind, string[]> = {
    qa: [
      '.ccc...ccc.',
      'c...c.c...c',
      'c...c.ccccc',
      'c..cc.c...c',
      '.cccc.c...c',
      '.....c.....',
    ],
    magnifier: [
      '..cccc....',
      '.cbbbbc...',
      'cbbwbbbc..',
      'cbbbbbbc..',
      '.cbbbbc...',
      '..ccccdd..',
      '.......dd.',
      '........dd',
    ],
    flask: [
      '...cccc...',
      '....cc....',
      '....cc....',
      '...cccc...',
      '..cbbbbc..',
      '.cbbwbbbc.',
      'cbbbbbbbbc',
      'cccccccccc',
    ],
    gear: [
      '...c..c...',
      '..cccccc..',
      '.cccccccc.',
      'cccc..cccc',
      '.ccc..ccc.',
      'cccccccccc',
      '.cccccccc.',
      '..c....c..',
    ],
    trophy: [
      'cccccccccc',
      'c.cccccc.c',
      '.cccccccc.',
      '..cccccc..',
      '....cc....',
      '...cccc...',
      '..dddddd..',
    ],
  }
  const rows = icons[kind]
  pattern(ctx, x + Math.floor((20 - rows[0].length) / 2), y + 3 + (kind === 'qa' ? 2 : 0), rows, map)
}

function clock(ctx: Ctx, x: number, y: number) {
  rect(ctx, x + 1, y, 8, 10, OUTLINE)
  rect(ctx, x, y + 1, 10, 8, OUTLINE)
  rect(ctx, x + 1, y + 1, 8, 8, '#ffffff')
  rect(ctx, x + 5, y + 2, 1, 3, OUTLINE)
  rect(ctx, x + 5, y + 5, 2, 1, '#e85d5d')
}

function windowView(ctx: Ctx, x: number, y: number) {
  rect(ctx, x, y, 26, 22, '#e9edf3')
  rect(ctx, x + 2, y + 2, 22, 18, '#9fd3ff')
  rect(ctx, x + 2, y + 13, 22, 7, '#6fb2e8')
  rect(ctx, x + 5, y + 10, 4, 10, '#8ab8de')
  rect(ctx, x + 11, y + 7, 5, 13, '#7aa6cf')
  rect(ctx, x + 18, y + 11, 4, 9, '#8ab8de')
  rect(ctx, x + 12, y + 2, 2, 18, '#e9edf3')
  rect(ctx, x + 4, y + 4, 3, 1, '#ffffff')
}

function drawRoom(ctx: Ctx, state: WorkItemState) {
  const theme = STATE_THEME[state]
  const wall = theme.wall
  const floor = theme.floor

  rect(ctx, 0, 0, ROOM_W, WALL_H, wall)
  for (let x = 10; x < ROOM_W; x += 20) rect(ctx, x, 4, 1, WALL_H - 6, shade(wall, -0.06))
  rect(ctx, 0, 0, ROOM_W, 3, shade(wall, -0.2))
  rect(ctx, 0, 3, ROOM_W, 1, shade(wall, -0.1))
  for (const lx of [16, 63, 110]) {
    rect(ctx, lx, 3, 14, 2, '#fffbe6')
    rect(ctx, lx - 2, 5, 18, 2, shade(wall, 0.35))
  }
  rect(ctx, 0, WALL_H - 3, ROOM_W, 3, shade(wall, -0.32))
  rect(ctx, 0, WALL_H - 3, ROOM_W, 1, shade(wall, -0.18))

  rect(ctx, 0, WALL_H, ROOM_W, ROOM_H - WALL_H, floor)
  for (let y = WALL_H; y < ROOM_H; y += 12) {
    for (let x = 0; x < ROOM_W; x += 14) {
      const alt = ((x / 14) + Math.floor((y - WALL_H) / 12)) % 2 === 0
      if (alt) rect(ctx, x, y, 14, 12, shade(floor, 0.06))
    }
    rect(ctx, 0, y, ROOM_W, 1, shade(floor, -0.07))
  }
  rect(ctx, 0, WALL_H, ROOM_W, 2, shade(floor, -0.15))

  if (state === 'Closed') {
    rect(ctx, 14, 58, 112, 44, shade(theme.color, 0.45))
    rect(ctx, 16, 60, 108, 40, shade(theme.color, 0.6))
    for (let x = 18; x < 122; x += 6) rect(ctx, x, 60, 2, 40, shade(theme.color, 0.52))
  }

  switch (state) {
    case 'New':
      whiteboard(ctx, 6, 18)
      stickyBoard(ctx, 104, 17)
      break
    case 'Active':
      wallScreen(ctx, 6, 17, 'burndown')
      windowView(ctx, 106, 17)
      break
    case 'Resolved':
      bookshelf(ctx, 6, 13)
      wallScreen(ctx, 104, 17, 'check')
      break
    case 'Ready for QA':
      iconSign(ctx, 8, 20, theme.sign, 'qa')
      iconSign(ctx, 31, 20, theme.sign, 'magnifier')
      wallScreen(ctx, 104, 17, 'chart')
      break
    case 'Testing':
      iconSign(ctx, 8, 20, theme.sign, 'flask')
      iconSign(ctx, 112, 20, theme.sign, 'gear')
      break
    case 'Closed':
      wallScreen(ctx, 6, 17, 'check')
      iconSign(ctx, 112, 20, theme.sign, 'trophy')
      break
  }
  clock(ctx, 46, 22)

  rect(ctx, 0, 0, 2, ROOM_H, shade(wall, -0.35))
  rect(ctx, ROOM_W - 2, 0, 2, ROOM_H, shade(wall, -0.35))
}

export function createRoomTextures(scene: Phaser.Scene) {
  for (const state of WORK_ITEM_STATES) {
    const { canvas, ctx } = createCanvas(ROOM_W, ROOM_H)
    drawRoom(ctx, state)
    register(scene, roomTextureKey(state), canvas)
  }
  const { canvas, ctx } = createCanvas(ROOM_W, ROOM_H)
  for (let i = -ROOM_H; i < ROOM_W; i += 46) {
    for (let t = 0; t < 10; t++) {
      for (let y = 0; y < ROOM_H; y++) {
        const x = i + t + y * 0.6
        if (x >= 0 && x < ROOM_W) rect(ctx, x, y, 1, 1, t < 6 ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.05)')
      }
    }
  }
  register(scene, 'glass-glare', canvas)
}

export function createBuildingTexture(scene: Phaser.Scene, accent: string) {
  const key = `building-${accent}`
  if (scene.textures.exists(key)) return key
  const W = BUILDING_W
  const H = BUILDING_H
  const { canvas, ctx } = createCanvas(W, H)
  const concrete = '#d5dce7'
  const concreteDark = '#a9b3c4'
  const glass = '#5aa8e6'

  // roof
  rect(ctx, 6, 10, W - 12, ROOF_H - 10, '#bfc8d6')
  rect(ctx, 6, 10, W - 12, 2, '#e8edf4')
  for (let x = 14; x < W - 20; x += 46) {
    if (x > W / 2 - 90 && x < W / 2 + 70) continue
    rect(ctx, x, 14, 30, 12, '#2c4f8f')
    for (let gx = 0; gx < 30; gx += 6) rect(ctx, x + gx, 14, 1, 12, '#6f9be0')
    rect(ctx, x, 19, 30, 1, '#6f9be0')
    rect(ctx, x + 2, 26, 2, 3, '#5d667a')
    rect(ctx, x + 26, 26, 2, 3, '#5d667a')
  }
  rect(ctx, W - 40, 16, 18, 12, '#9aa6bb')
  rect(ctx, W - 38, 18, 14, 2, '#5d667a')
  rect(ctx, W - 38, 22, 14, 2, '#5d667a')

  // parapet
  rect(ctx, 0, ROOF_H - 6, W, 6, concrete)
  rect(ctx, 0, ROOF_H - 6, W, 1, '#f2f5fa')

  // body
  rect(ctx, 0, ROOF_H, W, H - ROOF_H - 4, concrete)
  rect(ctx, 0, ROOF_H, 10, H - ROOF_H - 4, concreteDark)
  rect(ctx, W - 10, ROOF_H, 10, H - ROOF_H - 4, concreteDark)
  for (let y = ROOF_H + 4; y < H - LOBBY_H - 8; y += 6) {
    rect(ctx, 2, y, 6, 4, glass)
    rect(ctx, W - 8, y, 6, 4, glass)
  }
  rect(ctx, 0, ROOF_H, W, 2, '#eef2f8')

  // lobby
  const ly = H - LOBBY_H - 4
  rect(ctx, 0, ly - 2, W, 3, concreteDark)
  rect(ctx, 10, ly + 4, W - 20, LOBBY_H - 6, '#2f6fae')
  for (let x = 10; x < W - 10; x += 24) {
    rect(ctx, x, ly + 4, 2, LOBBY_H - 6, '#c3ccdb')
    rect(ctx, x + 4, ly + 6, 18, LOBBY_H - 10, glass)
    rect(ctx, x + 6, ly + 8, 2, 10, '#a6d6ff')
    rect(ctx, x + 9, ly + 8, 1, 6, '#a6d6ff')
    const r = seeded(x)
    if (r() > 0.4) {
      const px = x + 8 + Math.floor(r() * 8)
      rect(ctx, px, ly + 30, 4, 4, '#2c5f94')
      rect(ctx, px - 1, ly + 34, 6, 10, '#2c5f94')
    }
  }
  rect(ctx, 10, ly + 22, W - 20, 1, '#c3ccdb')

  // entrance
  const ex = Math.floor(W / 2) - 28
  rect(ctx, ex - 6, ly - 2, 68, 8, accent)
  rect(ctx, ex - 6, ly - 2, 68, 2, shade(accent, 0.3))
  rect(ctx, ex, ly + 10, 56, LOBBY_H - 12, '#c3ccdb')
  rect(ctx, ex + 2, ly + 12, 25, LOBBY_H - 16, '#8fcaf5')
  rect(ctx, ex + 29, ly + 12, 25, LOBBY_H - 16, '#8fcaf5')
  rect(ctx, ex + 4, ly + 14, 3, 20, '#d4ecff')
  rect(ctx, ex + 31, ly + 14, 3, 20, '#d4ecff')
  rect(ctx, ex + 24, ly + 28, 2, 8, '#5d667a')
  rect(ctx, ex + 30, ly + 28, 2, 8, '#5d667a')

  // base
  rect(ctx, 0, H - 4, W, 4, '#8f99ab')
  outline(ctx, 0, 0, W, H, OUTLINE)
  register(scene, key, canvas)
  return key
}

export function createLobbyLights(scene: Phaser.Scene) {
  const key = 'lobby-lights'
  if (scene.textures.exists(key)) return key
  const W = BUILDING_W
  const { canvas, ctx } = createCanvas(W, LOBBY_H)
  for (let x = 10; x < W - 10; x += 24) rect(ctx, x + 4, 6, 18, LOBBY_H - 10, 'rgba(255,214,120,0.75)')
  register(scene, key, canvas)
  return key
}

export function createSkyTextures(scene: Phaser.Scene, height: number) {
  const bands = (key: string, top: string, bottom: string) => {
    const { canvas, ctx } = createCanvas(4, height)
    const steps = 14
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1)
      const y0 = Math.floor((i / steps) * height)
      const y1 = Math.floor(((i + 1) / steps) * height)
      ctx.fillStyle = mix(top, bottom, t)
      ctx.fillRect(0, y0, 4, y1 - y0)
    }
    register(scene, key, canvas)
  }
  bands('sky-day', '#3d8ff0', '#cdeeff')
  bands('sky-night', '#070d26', '#2a3a78')
}

function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const c = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t)
  return `rgb(${c(16)},${c(8)},${c(0)})`
}

export function createSkylineTextures(scene: Phaser.Scene, width: number) {
  const H = 190
  const day = createCanvas(width, H)
  const night = createCanvas(width, H)
  const r = seeded(77)
  const layer = (base: string, win: string, minH: number, maxH: number, seedOffset: number) => {
    let x = -10
    while (x < width) {
      const w = 26 + Math.floor(r() * 40)
      const h = minH + Math.floor(r() * (maxH - minH))
      const top = H - h
      rect(day.ctx, x, top, w, h, base)
      rect(day.ctx, x, top, w, 2, shade(base, 0.15))
      if (r() > 0.6) rect(day.ctx, x + Math.floor(w / 2), top - 10, 2, 10, base)
      for (let wy = top + 6; wy < H - 6; wy += 7) {
        for (let wx = x + 4; wx < x + w - 4; wx += 6) {
          rect(day.ctx, wx, wy, 3, 4, win)
          if (r() > 0.55 + seedOffset) rect(night.ctx, wx, wy, 3, 4, r() > 0.3 ? '#ffd86b' : '#9fe0ff')
        }
      }
      x += w + 4 + Math.floor(r() * 10)
    }
  }
  layer('#a9cdee', '#c7e2f8', 70, 170, 0.15)
  layer('#86b4e0', '#a5cbef', 40, 110, 0)

  // tree line
  for (let x = 0; x < width; x += 14) {
    const h = 14 + Math.floor(r() * 10)
    rect(day.ctx, x, H - h, 18, h, '#4f9e57')
    rect(day.ctx, x + 3, H - h - 3, 10, 4, '#4f9e57')
    rect(day.ctx, x + 4, H - h - 2, 5, 2, '#6dbb67')
  }
  register(scene, 'skyline-day', day.canvas)
  register(scene, 'skyline-night', night.canvas)
  return H
}

export function createGroundTexture(scene: Phaser.Scene, width: number, height: number) {
  const { canvas, ctx } = createCanvas(width, height)
  rect(ctx, 0, 0, width, 8, '#b9c2cf')
  rect(ctx, 0, 0, width, 2, '#dfe5ee')
  const plazaH = 92
  rect(ctx, 0, 8, width, plazaH, '#d9dee6')
  for (let y = 8; y < 8 + plazaH; y += 8) {
    const offset = ((y - 8) / 8) % 2 === 0 ? 0 : 8
    rect(ctx, 0, y, width, 1, '#c2c9d4')
    for (let x = offset; x < width; x += 16) rect(ctx, x, y, 1, 8, '#c2c9d4')
  }
  rect(ctx, 0, 8 + plazaH, width, 4, '#aab3c2')
  rect(ctx, 0, 12 + plazaH, width, height - plazaH - 12, '#62b64a')
  const r = seeded(5)
  for (let i = 0; i < width * 0.08; i++) {
    const x = Math.floor(r() * width)
    const y = 16 + plazaH + Math.floor(r() * (height - plazaH - 20))
    const roll = r()
    if (roll < 0.6) {
      rect(ctx, x, y, 1, 2, '#4f9e3c')
      rect(ctx, x + 2, y - 1, 1, 3, '#4f9e3c')
    } else {
      const colors = ['#ff6f91', '#ffd65c', '#ffffff', '#c77dff']
      rect(ctx, x, y, 2, 2, colors[Math.floor(r() * colors.length)])
    }
  }
  for (let x = 0; x < width; x += 22) {
    rect(ctx, x, 12 + plazaH, 20, 8, '#3f9e46')
    rect(ctx, x + 3, 12 + plazaH, 6, 2, '#6fcf5f')
  }
  register(scene, 'ground', canvas)
  return plazaH
}
