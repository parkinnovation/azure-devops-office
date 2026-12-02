import type Phaser from 'phaser'
import { createCanvas, outline, rect, seeded, shade, type Ctx } from './pixel'

export const CHAR_W = 16
export const CHAR_H = 24
const FRAME_COUNT = 12

const SKINS = ['#f7d3b5', '#eebf98', '#d9a06e', '#b87a4b', '#8a5634']
const HAIRS = ['#2b1d14', '#5a3a22', '#a8642c', '#e3b85b', '#1d1d29', '#c74b3c', '#8a8f9c', '#4b6fd6']
const SHIRTS = ['#e85d5d', '#3f7be8', '#2fb57a', '#f2a93b', '#8c5ad6', '#e86fb0', '#2fb8c6', '#f4f4f4', '#3b3f52', '#d9d35c']
const PANTS = ['#2d3557', '#3a3a46', '#5a4636', '#2f4f7a', '#6b6f7e']
const SHOES = ['#2a2230', '#5b3a29', '#f2f2f2', '#c43d3d']
const HATS = ['#d94545', '#2f6fe0', '#2e9e5b', '#f0b323']

interface Look {
  skin: string
  hair: string
  hairStyle: 'short' | 'long' | 'spiky' | 'bun' | 'cap'
  shirt: string
  pants: string
  shoes: string
  hat: string
  glasses: boolean
}

function lookFromSeed(seed: number): Look {
  const r = seeded(seed * 7919 + 13)
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)]
  const styles: Look['hairStyle'][] = ['short', 'long', 'spiky', 'bun', 'cap', 'short', 'long']
  return {
    skin: pick(SKINS),
    hair: pick(HAIRS),
    hairStyle: pick(styles),
    shirt: pick(SHIRTS),
    pants: pick(PANTS),
    shoes: pick(SHOES),
    hat: pick(HATS),
    glasses: r() < 0.25,
  }
}

type ArmPose = 'down' | 'typeA' | 'typeB' | 'cupLow' | 'cupHigh' | 'wave'

function drawFront(ctx: Ctx, ox: number, look: Look, opts: { bob?: number; blink?: boolean; arms: ArmPose }) {
  const b = opts.bob ?? 0
  const skinShade = shade(look.skin, -0.18)
  const shirtShade = shade(look.shirt, -0.22)
  const p = (x: number, y: number, w: number, h: number, c: string) => rect(ctx, ox + x, y, w, h, c)

  if (look.hairStyle === 'long') p(3, 4 + b, 10, 9, look.hair)

  // legs + shoes
  p(5, 18, 3, 4, look.pants)
  p(8, 18, 3, 4, look.pants)
  p(7, 19, 2, 3, shade(look.pants, -0.25))
  p(4, 22, 4, 2, look.shoes)
  p(8, 22, 4, 2, look.shoes)

  // torso
  p(4, 11 + b, 8, 7, look.shirt)
  p(11, 11 + b, 1, 7, shirtShade)
  p(4, 17 + b, 8, 1, shirtShade)
  p(7, 11 + b, 2, 1, skinShade)

  // arms
  switch (opts.arms) {
    case 'down':
      p(3, 12 + b, 1, 5, look.shirt)
      p(12, 12 + b, 1, 5, shirtShade)
      p(3, 17 + b, 1, 1, look.skin)
      p(12, 17 + b, 1, 1, look.skin)
      break
    case 'typeA':
    case 'typeB': {
      const leftUp = opts.arms === 'typeB'
      p(3, 12 + b, 1, 3, look.shirt)
      p(12, 12 + b, 1, 3, shirtShade)
      p(4, 14 + b, 2, 1, shirtShade)
      p(10, 14 + b, 2, 1, shirtShade)
      p(5, (leftUp ? 14 : 15) + b, 1, 1, look.skin)
      p(10, (leftUp ? 15 : 14) + b, 1, 1, look.skin)
      break
    }
    case 'cupLow':
      p(3, 12 + b, 1, 5, look.shirt)
      p(3, 17 + b, 1, 1, look.skin)
      p(12, 12 + b, 1, 3, shirtShade)
      p(10, 14 + b, 2, 1, shirtShade)
      p(9, 14 + b, 1, 1, look.skin)
      p(9, 12 + b, 3, 2, '#f4f4f4')
      p(9, 12 + b, 3, 1, '#8a5a3a')
      break
    case 'cupHigh':
      p(3, 12 + b, 1, 5, look.shirt)
      p(3, 17 + b, 1, 1, look.skin)
      p(12, 10 + b, 1, 4, shirtShade)
      p(11, 10 + b, 1, 1, look.skin)
      p(9, 8 + b, 3, 2, '#f4f4f4')
      p(9, 8 + b, 3, 1, '#8a5a3a')
      break
    case 'wave':
      p(3, 12 + b, 1, 5, look.shirt)
      p(3, 17 + b, 1, 1, look.skin)
      p(12, 8 + b, 1, 4, shirtShade)
      p(12, 7 + b, 1, 1, look.skin)
      break
  }

  // head
  p(5, 3 + b, 6, 8, look.skin)
  p(4, 4 + b, 8, 6, look.skin)
  p(11, 4 + b, 1, 6, skinShade)
  p(5, 10 + b, 6, 1, skinShade)

  // face
  const eye = '#1b1830'
  if (opts.blink) {
    p(6, 8 + b, 1, 1, eye)
    p(9, 8 + b, 1, 1, eye)
  } else {
    p(6, 7 + b, 1, 2, eye)
    p(9, 7 + b, 1, 2, eye)
  }
  p(5, 9 + b, 1, 1, '#f29a9a')
  p(10, 9 + b, 1, 1, '#f29a9a')
  p(7, 9 + b, 2, 1, skinShade)
  if (look.glasses) {
    p(5, 7 + b, 3, 1, '#2a2a3a')
    p(8, 7 + b, 3, 1, '#2a2a3a')
  }

  // hair
  const h = look.hair
  switch (look.hairStyle) {
    case 'short':
    case 'long':
      p(5, 2 + b, 6, 1, h)
      p(4, 3 + b, 8, 2, h)
      p(4, 5 + b, 1, 2, h)
      p(11, 5 + b, 1, 2, h)
      p(5, 5 + b, 2, 1, h)
      break
    case 'spiky':
      p(4, 2 + b, 8, 3, h)
      p(4, 1 + b, 1, 1, h)
      p(6, 1 + b, 1, 1, h)
      p(8, 1 + b, 1, 1, h)
      p(10, 1 + b, 1, 1, h)
      p(4, 5 + b, 1, 1, h)
      p(11, 5 + b, 1, 1, h)
      break
    case 'bun':
      p(6, 0 + b, 4, 2, h)
      p(5, 2 + b, 6, 1, h)
      p(4, 3 + b, 8, 2, h)
      p(4, 5 + b, 1, 3, h)
      p(11, 5 + b, 1, 3, h)
      break
    case 'cap':
      p(5, 1 + b, 6, 1, look.hat)
      p(4, 2 + b, 8, 3, look.hat)
      p(3, 5 + b, 9, 1, shade(look.hat, -0.3))
      p(4, 6 + b, 1, 1, h)
      p(11, 6 + b, 1, 1, h)
      break
  }
}

function drawSide(ctx: Ctx, ox: number, look: Look, step: 0 | 1 | 2 | 3) {
  const lift = step === 1 || step === 3 ? -1 : 0
  const skinShade = shade(look.skin, -0.18)
  const shirtShade = shade(look.shirt, -0.22)
  const pantsDark = shade(look.pants, -0.3)
  const p = (x: number, y: number, w: number, h: number, c: string) => rect(ctx, ox + x, y, w, h, c)

  if (look.hairStyle === 'long') p(4, 4 + lift, 4, 9, look.hair)

  // legs
  if (step === 0 || step === 2) {
    const front = step === 0 ? look.pants : pantsDark
    const back = step === 0 ? pantsDark : look.pants
    p(5, 18, 2, 4, back)
    p(4, 22, 3, 2, shade(look.shoes, -0.2))
    p(9, 18, 2, 4, front)
    p(9, 22, 4, 2, look.shoes)
  } else {
    p(6, 18, 3, 4, look.pants)
    p(6, 22, 4, 2, look.shoes)
  }

  // torso
  p(5, 11 + lift, 6, 7, look.shirt)
  p(5, 11 + lift, 1, 7, shirtShade)

  // arm
  if (step === 0) {
    p(9, 12 + lift, 1, 3, shirtShade)
    p(10, 15 + lift, 1, 1, look.skin)
  } else if (step === 2) {
    p(6, 12 + lift, 1, 3, shirtShade)
    p(5, 15 + lift, 1, 1, look.skin)
  } else {
    p(7, 12 + lift, 2, 4, shirtShade)
    p(7, 16 + lift, 2, 1, look.skin)
  }

  // head
  p(5, 3 + lift, 6, 8, look.skin)
  p(4, 4 + lift, 8, 6, look.skin)
  p(5, 10 + lift, 6, 1, skinShade)
  p(9, 7 + lift, 1, 2, '#1b1830')
  p(10, 9 + lift, 1, 1, '#f29a9a')
  if (look.glasses) p(8, 7 + lift, 4, 1, '#2a2a3a')

  const h = look.hair
  if (look.hairStyle === 'cap') {
    p(5, 1 + lift, 6, 1, look.hat)
    p(4, 2 + lift, 8, 3, look.hat)
    p(9, 5 + lift, 4, 1, shade(look.hat, -0.3))
    p(4, 5 + lift, 2, 2, h)
  } else {
    if (look.hairStyle === 'bun') p(3, 1 + lift, 3, 3, h)
    if (look.hairStyle === 'spiky') {
      p(4, 1 + lift, 1, 1, h)
      p(6, 1 + lift, 1, 1, h)
      p(8, 1 + lift, 1, 1, h)
    }
    p(5, 2 + lift, 6, 1, h)
    p(4, 3 + lift, 8, 2, h)
    p(4, 5 + lift, 3, 3, h)
    p(10, 5 + lift, 1, 1, h)
  }
}

/** Builds a 12-frame spritesheet for a unique character and its animations. Returns the texture key. */
export function createCharacter(scene: Phaser.Scene, seed: number): string {
  const key = `char-${seed}`
  if (scene.textures.exists(key)) return key
  const look = lookFromSeed(seed)
  const { canvas, ctx } = createCanvas(CHAR_W * FRAME_COUNT, CHAR_H)

  drawFront(ctx, 0, look, { arms: 'down' })
  drawFront(ctx, 16, look, { arms: 'down', bob: 1 })
  drawFront(ctx, 32, look, { arms: 'down', blink: true })
  drawFront(ctx, 48, look, { arms: 'typeA' })
  drawFront(ctx, 64, look, { arms: 'typeB', bob: 1 })
  drawFront(ctx, 80, look, { arms: 'cupLow' })
  drawFront(ctx, 96, look, { arms: 'cupHigh', blink: true })
  drawSide(ctx, 112, look, 0)
  drawSide(ctx, 128, look, 1)
  drawSide(ctx, 144, look, 2)
  drawSide(ctx, 160, look, 3)
  drawFront(ctx, 176, look, { arms: 'wave' })

  for (let i = 0; i < FRAME_COUNT; i++) outline(ctx, i * CHAR_W, 0, CHAR_W, CHAR_H)

  const tex = scene.textures.addCanvas(key, canvas)
  if (!tex) return key
  for (let i = 0; i < FRAME_COUNT; i++) tex.add(String(i), 0, i * CHAR_W, 0, CHAR_W, CHAR_H)

  const frames = (list: number[]) => list.map((f) => ({ key, frame: String(f) }))
  const rnd = seeded(seed)
  scene.anims.create({ key: `${key}-idle`, frames: frames([0, 1, 0, 1, 2, 1]), frameRate: 3, repeat: -1 })
  scene.anims.create({ key: `${key}-type`, frames: frames([3, 4]), frameRate: 5 + Math.floor(rnd() * 4), repeat: -1 })
  scene.anims.create({ key: `${key}-sip`, frames: frames([5, 5, 5, 6, 6, 5]), frameRate: 2, repeat: -1 })
  scene.anims.create({ key: `${key}-walk`, frames: frames([7, 8, 9, 10]), frameRate: 8, repeat: -1 })
  scene.anims.create({ key: `${key}-wave`, frames: frames([0, 11, 0, 11, 0, 11]), frameRate: 6, repeat: 0 })
  return key
}
