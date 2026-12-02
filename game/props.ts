import type Phaser from 'phaser'
import { TYPE_ICON_PATTERN } from '@/lib/devops/pixel-icons'
import { TYPE_THEME, WORK_ITEM_TYPES, type WorkItemType } from '@/lib/devops/types'
import { createCanvas, outline, pattern, rect, seeded, shade, type Ctx } from './pixel'

const OUTLINE = '#1d1830'

function addTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void, withOutline = false) {
  if (scene.textures.exists(key)) return key
  const { canvas, ctx } = createCanvas(w, h)
  draw(ctx)
  if (withOutline) outline(ctx, 0, 0, w, h, OUTLINE)
  scene.textures.addCanvas(key, canvas)
  return key
}

function addSheet(scene: Phaser.Scene, key: string, fw: number, fh: number, count: number, draw: (ctx: Ctx, ox: number, i: number) => void) {
  if (scene.textures.exists(key)) return key
  const { canvas, ctx } = createCanvas(fw * count, fh)
  for (let i = 0; i < count; i++) draw(ctx, i * fw, i)
  const tex = scene.textures.addCanvas(key, canvas)
  if (tex) for (let i = 0; i < count; i++) tex.add(String(i), 0, i * fw, 0, fw, fh)
  return key
}

export function typeBadgeKey(type: WorkItemType) {
  return `badge-${type.replace(' ', '-')}`
}

export function createProps(scene: Phaser.Scene) {
  // Work item type badges (13x13)
  for (const type of WORK_ITEM_TYPES) {
    const color = TYPE_THEME[type].color
    addTexture(scene, typeBadgeKey(type), 13, 13, (ctx) => {
      rect(ctx, 1, 0, 11, 13, OUTLINE)
      rect(ctx, 0, 1, 13, 11, OUTLINE)
      rect(ctx, 1, 1, 11, 11, color)
      rect(ctx, 2, 1, 9, 1, shade(color, 0.35))
      rect(ctx, 1, 11, 11, 1, shade(color, -0.3))
      pattern(ctx, 3, 3, TYPE_ICON_PATTERN[type], { w: '#ffffff' })
    })
  }

  addTexture(scene, 'desk', 36, 11, (ctx) => {
    rect(ctx, 0, 0, 36, 4, '#d9a066')
    rect(ctx, 0, 0, 36, 1, '#ecbf88')
    rect(ctx, 0, 4, 36, 1, '#8a5530')
    rect(ctx, 1, 5, 34, 5, '#b8794a')
    rect(ctx, 1, 5, 2, 6, '#7c4a2a')
    rect(ctx, 33, 5, 2, 6, '#7c4a2a')
    rect(ctx, 22, 6, 9, 3, '#a56a3e')
    rect(ctx, 25, 7, 3, 1, '#e0b07a')
  }, true)

  addTexture(scene, 'keyboard', 10, 2, (ctx) => {
    rect(ctx, 0, 0, 10, 2, '#3b4256')
    for (let i = 1; i < 10; i += 2) rect(ctx, i, 0, 1, 1, '#6a7392')
  })

  addTexture(scene, 'lounge-table', 26, 9, (ctx) => {
    rect(ctx, 2, 0, 22, 4, '#f2f2f2')
    rect(ctx, 0, 1, 26, 2, '#f2f2f2')
    rect(ctx, 2, 0, 22, 1, '#ffffff')
    rect(ctx, 2, 4, 22, 1, '#c9ccd6')
    rect(ctx, 11, 5, 4, 4, '#8a8fa3')
    rect(ctx, 8, 8, 10, 1, '#6c7186')
  }, true)

  addTexture(scene, 'chair', 14, 10, (ctx) => {
    rect(ctx, 1, 0, 12, 7, '#34405e')
    rect(ctx, 2, 1, 10, 1, '#4d5c84')
    rect(ctx, 6, 7, 2, 3, '#20263a')
  }, true)

  addTexture(scene, 'armchair', 22, 14, (ctx) => {
    rect(ctx, 2, 0, 18, 11, '#5f86b8')
    rect(ctx, 3, 1, 16, 1, '#86a8d4')
    rect(ctx, 0, 5, 4, 9, '#4d70a0')
    rect(ctx, 18, 5, 4, 9, '#4d70a0')
    rect(ctx, 0, 5, 4, 1, '#6f95c6')
    rect(ctx, 18, 5, 4, 1, '#6f95c6')
  }, true)

  // Monitor: frames 0-3 animated code, 4 = off
  addSheet(scene, 'monitor', 14, 13, 5, (ctx, ox, i) => {
    rect(ctx, ox, 0, 14, 10, OUTLINE)
    rect(ctx, ox + 1, 1, 12, 8, i === 4 ? '#1c2233' : '#143a6e')
    if (i < 4) {
      const r = seeded(i * 31 + 7)
      const colors = ['#5fd3ff', '#ffd65c', '#8ef08e', '#ffffff', '#ff8fb1']
      for (let line = 0; line < 4; line++) {
        const indent = 1 + Math.floor(r() * 3)
        const len = 2 + Math.floor(r() * 7)
        rect(ctx, ox + 1 + indent, 2 + line * 2, Math.min(len, 11 - indent), 1, colors[Math.floor(r() * colors.length)])
      }
      rect(ctx, ox + 2, 1, 10, 1, '#1f4f8f')
    }
    rect(ctx, ox + 6, 10, 2, 2, '#3a4460')
    rect(ctx, ox + 4, 12, 6, 1, '#3a4460')
  })

  addSheet(scene, 'laptop', 12, 9, 2, (ctx, ox, i) => {
    rect(ctx, ox, 0, 12, 7, OUTLINE)
    rect(ctx, ox + 1, 1, 10, 5, '#c8d0dc')
    rect(ctx, ox + 1, 1, 10, 1, '#e4e9f0')
    rect(ctx, ox + 5, 3, 2, 2, i === 0 ? '#ffffff' : '#8fd0ff')
    rect(ctx, ox, 7, 12, 2, '#8d96a8')
    rect(ctx, ox, 8, 12, 1, OUTLINE)
  })

  addTexture(scene, 'papers', 10, 5, (ctx) => {
    rect(ctx, 0, 1, 9, 4, '#ffffff')
    rect(ctx, 1, 0, 9, 4, '#f5f1e6')
    rect(ctx, 2, 1, 6, 1, '#9aa4b5')
    rect(ctx, 2, 3, 4, 1, '#9aa4b5')
  }, true)

  addTexture(scene, 'mug', 4, 4, (ctx) => {
    rect(ctx, 0, 0, 3, 4, '#ffffff')
    rect(ctx, 0, 0, 3, 1, '#8a5a3a')
    rect(ctx, 3, 1, 1, 2, '#ffffff')
  }, true)

  addTexture(scene, 'plant', 12, 18, (ctx) => {
    const g1 = '#3faa4f', g2 = '#2c8a3e', g3 = '#6fd36a'
    rect(ctx, 4, 0, 4, 3, g1)
    rect(ctx, 1, 3, 10, 4, g1)
    rect(ctx, 0, 6, 12, 4, g2)
    rect(ctx, 2, 2, 2, 2, g3)
    rect(ctx, 7, 4, 2, 2, g3)
    rect(ctx, 3, 8, 2, 1, g3)
    rect(ctx, 2, 10, 8, 8, '#d9774a')
    rect(ctx, 2, 10, 8, 2, '#ef9a6c')
    rect(ctx, 3, 17, 6, 1, '#a3532f')
  }, true)

  addTexture(scene, 'plant-tall', 14, 26, (ctx) => {
    const g1 = '#3faa4f', g2 = '#2c8a3e', g3 = '#6fd36a'
    rect(ctx, 5, 0, 3, 4, g1)
    rect(ctx, 2, 3, 6, 5, g2)
    rect(ctx, 7, 5, 7, 5, g1)
    rect(ctx, 0, 9, 8, 5, g1)
    rect(ctx, 6, 12, 7, 5, g2)
    rect(ctx, 3, 5, 2, 2, g3)
    rect(ctx, 10, 6, 2, 2, g3)
    rect(ctx, 2, 10, 2, 2, g3)
    rect(ctx, 6, 14, 1, 4, '#5a3a22')
    rect(ctx, 3, 18, 8, 8, '#f2f2f2')
    rect(ctx, 3, 18, 8, 2, '#ffffff')
    rect(ctx, 3, 24, 8, 2, '#c9ccd6')
  }, true)

  addTexture(scene, 'cooler', 9, 22, (ctx) => {
    rect(ctx, 1, 0, 7, 7, '#8fd4ff')
    rect(ctx, 2, 1, 2, 4, '#c8ecff')
    rect(ctx, 0, 7, 9, 15, '#e9edf3')
    rect(ctx, 0, 7, 9, 1, '#ffffff')
    rect(ctx, 3, 10, 3, 2, '#3f7be8')
    rect(ctx, 0, 20, 9, 2, '#b8bfcc')
  }, true)

  addTexture(scene, 'cabinet', 12, 20, (ctx) => {
    rect(ctx, 0, 0, 12, 20, '#9aa6bb')
    rect(ctx, 0, 0, 12, 1, '#c3ccdb')
    for (let i = 0; i < 3; i++) {
      rect(ctx, 1, 2 + i * 6, 10, 5, '#b4bfd1')
      rect(ctx, 4, 4 + i * 6, 4, 1, '#5d667a')
    }
  }, true)

  addTexture(scene, 'coffee-machine', 10, 14, (ctx) => {
    rect(ctx, 0, 0, 10, 14, '#3b3f52')
    rect(ctx, 1, 1, 8, 3, '#5a6078')
    rect(ctx, 2, 2, 2, 1, '#ff5f5f')
    rect(ctx, 3, 7, 4, 4, '#1d1f2b')
    rect(ctx, 4, 9, 2, 2, '#ffffff')
    rect(ctx, 0, 12, 10, 2, '#2a2d3b')
  }, true)

  // Environment
  addTexture(scene, 'tree', 34, 46, (ctx) => {
    const g1 = '#3f9e46', g2 = '#2f7f3a', g3 = '#66c25a', g4 = '#8fdc6f'
    rect(ctx, 14, 30, 6, 16, '#7a4a2a')
    rect(ctx, 14, 30, 2, 16, '#9a623a')
    rect(ctx, 8, 2, 18, 6, g1)
    rect(ctx, 4, 6, 26, 10, g1)
    rect(ctx, 1, 12, 32, 12, g1)
    rect(ctx, 3, 22, 28, 8, g2)
    rect(ctx, 8, 28, 18, 4, g2)
    rect(ctx, 10, 4, 6, 3, g3)
    rect(ctx, 6, 9, 8, 4, g3)
    rect(ctx, 20, 12, 7, 4, g3)
    rect(ctx, 4, 16, 6, 3, g3)
    rect(ctx, 11, 5, 3, 1, g4)
    rect(ctx, 8, 10, 3, 1, g4)
    rect(ctx, 22, 13, 3, 1, g4)
    rect(ctx, 14, 18, 8, 4, g2)
  }, true)

  addTexture(scene, 'bush', 22, 12, (ctx) => {
    rect(ctx, 3, 0, 16, 4, '#4fae4a')
    rect(ctx, 0, 3, 22, 9, '#3f9e46')
    rect(ctx, 4, 2, 4, 2, '#7dd06a')
    rect(ctx, 13, 4, 4, 2, '#7dd06a')
    rect(ctx, 6, 6, 2, 2, '#ff6f91')
    rect(ctx, 15, 8, 2, 2, '#ffd65c')
    rect(ctx, 10, 3, 2, 2, '#ffffff')
  }, true)

  addTexture(scene, 'lamp', 8, 34, (ctx) => {
    rect(ctx, 1, 0, 6, 2, '#2a2e3f')
    rect(ctx, 0, 2, 8, 4, '#ffe38a')
    rect(ctx, 1, 2, 6, 1, '#fff5c8')
    rect(ctx, 1, 6, 6, 1, '#2a2e3f')
    rect(ctx, 3, 7, 2, 25, '#3a3f55')
    rect(ctx, 2, 31, 4, 3, '#2a2e3f')
  }, true)

  addTexture(scene, 'bench', 26, 10, (ctx) => {
    rect(ctx, 0, 0, 26, 2, '#a86d3e')
    rect(ctx, 0, 3, 26, 2, '#a86d3e')
    rect(ctx, 0, 0, 26, 1, '#cf9460')
    rect(ctx, 0, 6, 26, 2, '#c9885a')
    rect(ctx, 2, 8, 2, 2, '#3a3f55')
    rect(ctx, 22, 8, 2, 2, '#3a3f55')
  }, true)

  addTexture(scene, 'fountain', 48, 20, (ctx) => {
    rect(ctx, 2, 4, 44, 12, '#cfd6e0')
    rect(ctx, 0, 6, 48, 8, '#cfd6e0')
    rect(ctx, 4, 6, 40, 6, '#4fb4ff')
    rect(ctx, 6, 7, 10, 1, '#a9e0ff')
    rect(ctx, 28, 9, 8, 1, '#a9e0ff')
    rect(ctx, 0, 14, 48, 2, '#aab3c2')
    rect(ctx, 2, 16, 44, 4, '#9aa3b4')
    rect(ctx, 21, 0, 6, 8, '#dfe5ee')
    rect(ctx, 22, 0, 4, 1, '#ffffff')
  }, true)

  addTexture(scene, 'flower-bed', 30, 10, (ctx) => {
    rect(ctx, 0, 4, 30, 6, '#a3532f')
    rect(ctx, 0, 4, 30, 1, '#c86b40')
    rect(ctx, 1, 0, 28, 5, '#3f9e46')
    const colors = ['#ff6f91', '#ffd65c', '#ffffff', '#ff9a3c', '#c77dff']
    for (let i = 0; i < 9; i++) rect(ctx, 2 + i * 3, i % 2 === 0 ? 1 : 2, 2, 2, colors[i % colors.length])
  }, true)

  addTexture(scene, 'cloud', 48, 18, (ctx) => {
    rect(ctx, 12, 2, 16, 6, '#ffffff')
    rect(ctx, 24, 0, 12, 8, '#ffffff')
    rect(ctx, 4, 6, 40, 8, '#ffffff')
    rect(ctx, 0, 10, 48, 6, '#ffffff')
    rect(ctx, 2, 14, 44, 2, '#dfeeff')
    rect(ctx, 14, 3, 6, 1, '#ffffff')
  })

  addSheet(scene, 'bird', 7, 4, 2, (ctx, ox, i) => {
    const c = '#2a2e3f'
    if (i === 0) {
      rect(ctx, ox, 0, 1, 1, c)
      rect(ctx, ox + 1, 1, 2, 1, c)
      rect(ctx, ox + 3, 2, 1, 1, c)
      rect(ctx, ox + 4, 1, 2, 1, c)
      rect(ctx, ox + 6, 0, 1, 1, c)
    } else {
      rect(ctx, ox, 2, 3, 1, c)
      rect(ctx, ox + 3, 2, 1, 1, c)
      rect(ctx, ox + 4, 2, 3, 1, c)
      rect(ctx, ox + 3, 3, 1, 1, c)
    }
  })

  addTexture(scene, 'px', 2, 2, (ctx) => rect(ctx, 0, 0, 2, 2, '#ffffff'))
  addTexture(scene, 'water', 2, 2, (ctx) => rect(ctx, 0, 0, 2, 2, '#9fdcff'))
  addTexture(scene, 'star', 3, 3, (ctx) => {
    rect(ctx, 1, 0, 1, 3, '#fff6c8')
    rect(ctx, 0, 1, 3, 1, '#fff6c8')
  })

  addTexture(scene, 'glow', 48, 48, (ctx) => {
    const g = ctx.createRadialGradient(24, 24, 0, 24, 24, 24)
    g.addColorStop(0, 'rgba(255,226,140,0.85)')
    g.addColorStop(0.4, 'rgba(255,210,110,0.35)')
    g.addColorStop(1, 'rgba(255,200,100,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 48, 48)
  })

  addTexture(scene, 'sun', 28, 28, (ctx) => {
    rect(ctx, 8, 0, 12, 28, '#ffd84a')
    rect(ctx, 0, 8, 28, 12, '#ffd84a')
    rect(ctx, 3, 3, 22, 22, '#ffd84a')
    rect(ctx, 6, 4, 12, 4, '#fff1a8')
    rect(ctx, 4, 6, 4, 8, '#fff1a8')
  })

  addTexture(scene, 'moon', 22, 22, (ctx) => {
    rect(ctx, 6, 0, 10, 22, '#f3efd8')
    rect(ctx, 0, 6, 22, 10, '#f3efd8')
    rect(ctx, 2, 2, 18, 18, '#f3efd8')
    rect(ctx, 12, 0, 10, 14, 'rgba(0,0,0,0)')
    ctx.clearRect(11, 1, 9, 12)
    ctx.clearRect(14, 0, 8, 15)
    rect(ctx, 5, 8, 3, 3, '#d8d2b4')
    rect(ctx, 8, 15, 2, 2, '#d8d2b4')
  })

  addTexture(scene, 'selector', 13, 7, (ctx) => {
    pattern(ctx, 0, 0, [
      'yyyyyyyyyyyyy',
      '.yyyyyyyyyyy.',
      '..yyyyyyyyy..',
      '...yyyyyyy...',
      '....yyyyy....',
      '.....yyy.....',
      '......y......',
    ], { y: '#ffd23f' })
  }, true)

  addTexture(scene, 'shadow', 14, 4, (ctx) => {
    rect(ctx, 2, 0, 10, 4, 'rgba(20,20,40,0.28)')
    rect(ctx, 0, 1, 14, 2, 'rgba(20,20,40,0.28)')
  })
}
