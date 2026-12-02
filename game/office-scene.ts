import Phaser from 'phaser'
import { STATE_THEME, type Team, type WorkItem, type WorkItemState, type WorkItemType } from '@/lib/devops/types'
import type { WeatherCondition } from '@/lib/current-weather'
import { CHAR_H, createCharacter } from './characters'
import {
  BUILDING_H,
  BUILDING_W,
  GROUND_Y,
  LANE_MAX_X,
  LANE_MIN_X,
  LANE_Y,
  ROOM_H,
  ROOM_W,
  computeLayout,
  lobbyY,
  type BuildingLayout,
  type RoomLayout,
  type SlotLayout,
  type WorldLayout,
} from './layout'
import { hexToInt, lerpColorInt, seeded } from './pixel'
import { createProps, typeBadgeKey } from './props'
import {
  createBuildingTexture,
  createGroundTexture,
  createLobbyLights,
  createRoomTextures,
  createSkyTextures,
  createSkylineTextures,
  roomTextureKey,
} from './world-art'

export interface HoverInfo {
  item: WorkItem
  x: number
  y: number
}

export interface SceneCallbacks {
  onHover: (info: HoverInfo | null) => void
  onSelect: (id: number | null) => void
}

export interface OfficeSceneData {
  items: WorkItem[]
  teams: Team[]
  fontFamily: string
  callbacks: SceneCallbacks
  onReady: (scene: OfficeScene) => void
}

interface Slot extends SlotLayout {
  occupant: Actor | null
  gadget?: Phaser.GameObjects.Sprite
}

interface Room extends RoomLayout {
  slots: Slot[]
  count: number
  signText: Phaser.GameObjects.Text
  countText: Phaser.GameObjects.Text
  signPlate: Phaser.GameObjects.Graphics
}

interface Building extends BuildingLayout {
  rooms: Room[]
  dim: Phaser.GameObjects.Rectangle
  roofSign: Phaser.GameObjects.Container
}

interface Actor {
  item: WorkItem
  key: string
  sprite: Phaser.GameObjects.Sprite
  badge: Phaser.GameObjects.Image
  bugMarker: Phaser.GameObjects.Container | null
  shadow: Phaser.GameObjects.Image
  room: Room
  slot: Slot | null
  mode: 'seated' | 'wander' | 'moving'
  token: number
  tween?: Phaser.Tweens.Tween
  phase: number
  baseAlpha: number
}

interface Walker {
  sprite: Phaser.GameObjects.Sprite
  vx: number
}

const PHRASES: Record<WorkItemState, string[]> = {
  New: ['Refinando...', 'Qual o escopo?', 'Planning!', 'Critérios de aceite?', 'Estimando: 5 pts'],
  Active: ['git push', 'Codando...', 'PR aberto!', 'Quase lá!', 'Build verde', 'Refatorando'],
  Resolved: ['Resolvido!', 'Review ok', 'Merge feito', 'Docs atualizadas'],
  'Ready for QA': ['Pronto pro QA', 'Aguardando teste', 'Deploy em staging'],
  Testing: ['Achei um bug!', 'Rodando testes', 'Teste E2E...', 'Cobertura 92%', 'Regressão ok'],
  Closed: ['Entregue!', 'Hora do café', 'Sprint concluída', 'Valeu, time!'],
}

const WALK_SPEED = 42
// The camera background matches the sky's top color, so extra room above the world reads as more sky.
const SKY_OVERSCAN = 900
const NIGHT_TINT = 0x45508f
const MAX_RAIN_DROPS = 120

const depthAt = (y: number) => 5 + y / 10000
const outsideDepth = (y: number) => 3 + y / 10000

export class OfficeScene extends Phaser.Scene {
  private items: WorkItem[] = []
  private teams: Team[] = []
  private fontFamily = 'sans-serif'
  private callbacks!: SceneCallbacks
  private onReady!: (scene: OfficeScene) => void

  private layout!: WorldLayout
  private buildings: Building[] = []
  private rooms = new Map<string, Room>()
  private actors = new Map<number, Actor>()
  private walkers: Walker[] = []
  private clouds: { img: Phaser.GameObjects.Image; speed: number }[] = []
  private exterior: (Phaser.GameObjects.Image | Phaser.GameObjects.Sprite)[] = []
  private nightLayers: Phaser.GameObjects.GameObject[] = []
  private dayLayers: Phaser.GameObjects.GameObject[] = []
  private nightStars!: Phaser.GameObjects.Container
  private nightMoon!: Phaser.GameObjects.Image
  private nightValue = 1
  private nightTween?: Phaser.Tweens.Tween
  private weatherCondition: WeatherCondition = 'sunny'
  private weatherShade!: Phaser.GameObjects.Rectangle
  private weatherSun!: Phaser.GameObjects.Image
  private weatherSunGlow!: Phaser.GameObjects.Image
  private rainDrops: { sprite: Phaser.GameObjects.Rectangle; speed: number; drift: number }[] = []
  private rainIntensity = 0
  private rainSpeedScale = 1
  private nextLightningAt = 0
  private selector!: Phaser.GameObjects.Image
  private selectedId: number | null = null
  private hoveredId: number | null = null
  private focusTeam: string | null = null
  private insets = { top: 120, bottom: 60 }
  private dragState: { x: number; y: number; moved: boolean } | null = null
  private activeBubbles = 0
  private visibleTypes = new Set<WorkItemType>(['User Story'])
  private allowedIds: Set<number> | null = null
  private alive = true

  constructor() {
    super('office')
  }

  init(data: OfficeSceneData) {
    this.items = data.items
    this.teams = data.teams
    this.fontFamily = data.fontFamily
    this.callbacks = data.callbacks
    this.onReady = data.onReady
  }

  create() {
    const viewH = Math.max(240, this.scale.height - this.insets.top - this.insets.bottom - 12)
    this.layout = computeLayout(this.teams, Math.max(0.6, (this.scale.width - 24) / viewH))
    createProps(this)
    createRoomTextures(this)

    this.cameras.main.setBounds(0, -SKY_OVERSCAN, this.layout.width, this.layout.height + SKY_OVERSCAN)
    this.cameras.main.setBackgroundColor('#3d8ff0')

    this.createSky()
    this.createWeatherEffects()
    this.createGround()
    this.createBuildings()
    this.createPlaza()
    this.createActors()
    this.createWalkers()

    this.selector = this.add.image(0, 0, 'selector').setOrigin(0.5, 1).setDepth(9.5).setVisible(false)

    this.setupInput()
    this.setupTimers()
    this.applyNight()

    this.scale.on('resize', () => this.fitFocus(false))
    this.events.once('shutdown', () => {
      this.alive = false
    })
    this.events.once('destroy', () => {
      this.alive = false
    })

    this.applyWeather()
    this.fitFocus(false)
    this.onReady(this)
  }

  // ---------- World construction ----------

  private createSky() {
    const { width } = this.layout
    createSkyTextures(this, GROUND_Y)
    const day = this.add.image(0, 0, 'sky-day').setOrigin(0).setDisplaySize(width, GROUND_Y).setDepth(0)
    const night = this.add.image(0, 0, 'sky-night').setOrigin(0).setDisplaySize(width, GROUND_Y).setDepth(0.1).setAlpha(0)
    this.dayLayers.push(day)
    this.nightLayers.push(night)

    const stars = this.add.container(0, 0).setDepth(0.2).setAlpha(0)
    this.nightStars = stars
    const r = seeded(3)
    for (let i = 0; i < 140; i++) {
      const star = this.add.image(Math.floor(r() * width), Math.floor(r() * (GROUND_Y - 220)), 'star')
      star.setAlpha(0.4 + r() * 0.6)
      stars.add(star)
      this.tweens.add({
        targets: star,
        alpha: 0.1,
        duration: 800 + r() * 1600,
        yoyo: true,
        repeat: -1,
        delay: r() * 2000,
      })
    }
    this.nightLayers.push(stars)

    const sun = this.add.image(width * 0.68, 150, 'sun').setScale(2).setDepth(0.3)
    const sunGlow = this.add.image(width * 0.68, 150, 'glow').setScale(4).setDepth(0.25).setAlpha(0.6).setBlendMode(Phaser.BlendModes.ADD)
    this.weatherSun = sun
    this.weatherSunGlow = sunGlow
    const moon = this.add.image(width * 0.68, 150, 'moon').setScale(2).setDepth(0.3).setAlpha(0)
    this.nightMoon = moon
    this.dayLayers.push(sun, sunGlow)
    this.nightLayers.push(moon)

    for (let i = 0; i < 12; i++) {
      const img = this.add
        .image(r() * width, 70 + r() * 220, 'cloud')
        .setScale(r() > 0.5 ? 2 : 1)
        .setAlpha(0.9)
        .setDepth(1)
      this.clouds.push({ img, speed: 3 + r() * 7 })
      this.exterior.push(img)
    }

    const skylineH = createSkylineTextures(this, width)
    const skyline = this.add.image(0, GROUND_Y - skylineH + 6, 'skyline-day').setOrigin(0).setDepth(1.5)
    const skylineNight = this.add.image(0, GROUND_Y - skylineH + 6, 'skyline-night').setOrigin(0).setDepth(1.6).setAlpha(0)
    this.exterior.push(skyline)
    this.nightLayers.push(skylineNight)
  }

  private createWeatherEffects() {
    const { width, height } = this.layout
    this.weatherShade = this.add.rectangle(0, 0, width, GROUND_Y, 0x65758b, 1).setOrigin(0).setDepth(0.15)

    for (let index = 0; index < MAX_RAIN_DROPS; index++) {
      const sprite = this.add
        .rectangle(Math.random() * width, Math.random() * height, 4, 24, 0xc3e3f7, 1)
        .setDepth(10.2)
      .setAlpha(0.4)
      .setVisible(false)
      this.rainDrops.push({ sprite, speed: 280 + Math.random() * 240, drift: -35 - Math.random() * 35 })
    }
  }

  private createGround() {
    const { width, height } = this.layout
    createGroundTexture(this, width, height - GROUND_Y)
    const ground = this.add.image(0, GROUND_Y, 'ground').setOrigin(0).setDepth(2)
    this.exterior.push(ground)
  }

  private createBuildings() {
    const lobbyLights = createLobbyLights(this)
    this.layout.buildings.forEach((b, bi) => {
      const accentList = ['#2f8cff', '#9b6bff', '#ff7a2f', '#34c759']
      const accent = accentList[bi % accentList.length]
      const shellKey = createBuildingTexture(this, accent)

      const gapTree = this.add.image(b.x - 22, b.groundY + 6, 'tree').setOrigin(0.5, 1).setScale(2).setDepth(2.4)
      this.exterior.push(gapTree)
      const street = this.layout.streets[b.row]
      if (street.buildings[street.buildings.length - 1] === b) {
        const t = this.add.image(b.x + BUILDING_W + 22, b.groundY + 6, 'tree').setOrigin(0.5, 1).setScale(2).setDepth(2.4)
        this.exterior.push(t)
      }

      const shell = this.add.image(b.x, b.y, shellKey).setOrigin(0).setDepth(2.5)
      this.exterior.push(shell)
      const lights = this.add.image(b.x, lobbyY(b) - 4 + 4, lobbyLights).setOrigin(0).setDepth(2.6).setAlpha(0)
      this.nightLayers.push(lights)

      const antenna = this.add.rectangle(b.x + BUILDING_W - 30, b.y + 2, 2, 2, 0xff4a4a).setDepth(2.7)
      this.tweens.add({ targets: antenna, alpha: 0.15, duration: 600, yoyo: true, repeat: -1, delay: bi * 300 })

      const rooms: Room[] = b.rooms.map((rl) => this.createRoom(rl))
      const roofSign = this.createRoofSign(b, accent)
      const dim = this.add
        .rectangle(b.x - 4, b.y - 4, BUILDING_W + 8, BUILDING_H + 8, 0x0a1230, 1)
        .setOrigin(0)
        .setDepth(8.5)
        .setAlpha(0)
      this.buildings.push({ ...b, rooms, dim, roofSign })
    })
  }

  private createRoofSign(b: BuildingLayout, accent: string) {
    const cx = b.x + BUILDING_W / 2
    const container = this.add.container(cx, b.y + 2).setDepth(2.8)
    const title = this.makeText(0, 3, `TIME ${b.team.name.toUpperCase()}`, 15, '#ffffff').setOrigin(0.5, 0)
    const subtitle = this.makeText(0, 20, b.team.area.toUpperCase(), 7, '#a9c8ff').setOrigin(0.5, 0)
    const w = Math.max(132, Math.ceil(title.width) + 40)
    const g = this.add.graphics()
    g.fillStyle(0x1d1830, 1).fillRect(-w / 2 - 1, -1, w + 2, 33)
    g.fillStyle(0x13245a, 1).fillRect(-w / 2, 0, w, 31)
    g.fillStyle(hexToInt(accent), 1).fillRect(-w / 2, 0, w, 2)
    g.fillStyle(0x2c4a9e, 1).fillRect(-w / 2, 29, w, 2)
    g.fillStyle(0x5a6078, 1).fillRect(-w / 2 + 14, 31, 3, 6).fillRect(w / 2 - 17, 31, 3, 6)
    container.add([g, title, subtitle])
    return container
  }

  private makeText(x: number, y: number, text: string, size: number, color: string) {
    const t = this.add.text(x, y, text, {
      fontFamily: this.fontFamily,
      fontSize: `${size}px`,
      color,
      fontStyle: '600',
    })
    t.setResolution(4)
    t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR)
    return t
  }

  private createRoom(rl: RoomLayout): Room {
    const theme = STATE_THEME[rl.state]
    this.add.image(rl.x, rl.y, roomTextureKey(rl.state)).setOrigin(0).setDepth(4.9)
    this.add.image(rl.x, rl.y, 'glass-glare').setOrigin(0).setDepth(7)

    const signPlate = this.add.graphics().setDepth(7.5)
    const signText = this.makeText(0, 0, theme.label.toUpperCase(), 8, '#ffffff').setDepth(7.6)
    const countText = this.makeText(0, 0, '0', 8, '#ffffff').setDepth(7.6)

    const slots: Slot[] = rl.slots.map((s) => ({ ...s, occupant: null }))
    const room: Room = { ...rl, slots, count: 0, signPlate, signText, countText }

    for (const slot of slots) this.createFurniture(room, slot)
    this.createRoomProps(room)
    this.rooms.set(rl.key, room)
    this.updateSign(room)
    return room
  }

  private updateSign(room: Room) {
    const theme = STATE_THEME[room.state]
    room.countText.setText(String(this.visibleCount(room)))
    const labelW = Math.ceil(room.signText.width)
    const countW = Math.ceil(room.countText.width) + 8
    const w = labelW + countW + 14
    const h = 13
    const x = Math.round(room.x + ROOM_W / 2 - w / 2)
    const y = room.y + 5
    const g = room.signPlate
    g.clear()
    g.fillStyle(0x1d1830, 1).fillRect(x - 1, y - 1, w + 2, h + 2)
    g.fillStyle(hexToInt(theme.sign), 1).fillRect(x, y, w, h)
    g.fillStyle(hexToInt(theme.color), 1).fillRect(x, y, w, 2)
    g.fillStyle(0x1d1830, 0.35).fillRect(x + w - countW - 3, y + 2, countW, h - 4)
    room.signText.setPosition(x + 5, y + 1)
    room.countText.setPosition(x + w - countW - 3 + 4, y + 1)
  }

  private createFurniture(room: Room, slot: Slot) {
    const { x, y } = slot
    if (room.state === 'Closed') {
      this.add.image(x, y - 18, 'armchair').setOrigin(0.5, 0).setDepth(depthAt(y - 1))
      this.add.image(x, y - 5, 'lounge-table').setOrigin(0.5, 0).setDepth(depthAt(y + 4))
      return
    }
    this.add.image(x - 4, y - 16, 'chair').setOrigin(0.5, 0).setDepth(depthAt(y - 1))
    const deskDepth = depthAt(y + 4)
    this.add.image(x, y - 7, 'desk').setOrigin(0.5, 0).setDepth(deskDepth)
    const top = deskDepth + 0.00001
    switch (room.state) {
      case 'New':
        slot.gadget = this.add.sprite(x - 4, y - 4, 'laptop', '0').setOrigin(0.5, 1).setDepth(top)
        this.add.image(x + 11, y - 3, 'papers').setOrigin(0.5, 1).setDepth(top)
        break
      case 'Ready for QA':
        slot.gadget = this.add.sprite(x - 4, y - 4, 'laptop', '0').setOrigin(0.5, 1).setDepth(top)
        this.add.image(x + 12, y - 3, 'mug').setOrigin(0.5, 1).setDepth(top)
        break
      case 'Resolved':
        slot.gadget = this.add.sprite(x + 9, y - 5, 'monitor', '4').setOrigin(0.5, 1).setDepth(top)
        this.add.image(x - 4, y - 6, 'keyboard').setOrigin(0.5, 0).setDepth(top)
        this.add.image(x - 14, y - 3, 'mug').setOrigin(0.5, 1).setDepth(top)
        break
      default:
        slot.gadget = this.add.sprite(x + 9, y - 5, 'monitor', '4').setOrigin(0.5, 1).setDepth(top)
        this.add.image(x - 4, y - 6, 'keyboard').setOrigin(0.5, 0).setDepth(top)
        if (room.state === 'Testing') this.add.image(x - 14, y - 3, 'papers').setOrigin(0.5, 1).setDepth(top)
    }
  }

  private createRoomProps(room: Room) {
    const floorY = room.y + ROOM_H - 2
    const left = room.x + 9
    const right = room.x + ROOM_W - 9
    const place = (x: number, key: string) => this.add.image(x, floorY, key).setOrigin(0.5, 1).setDepth(depthAt(floorY))
    switch (room.state) {
      case 'New':
        place(left, 'plant')
        place(right, 'cabinet')
        break
      case 'Active':
        place(left, 'cooler')
        place(right, 'plant-tall')
        break
      case 'Resolved':
        place(left, 'plant-tall')
        place(right, 'plant')
        break
      case 'Ready for QA':
        place(left, 'plant')
        place(right, 'coffee-machine')
        break
      case 'Testing':
        place(left, 'cabinet')
        place(right, 'plant')
        break
      case 'Closed':
        place(left, 'plant-tall')
        place(right, 'coffee-machine')
        break
    }
  }

  private createPlaza() {
    const { width } = this.layout
    const r = seeded(21)
    const putOutside = (x: number, y: number, key: string, scale = 1) => {
      const img = this.add.image(Math.round(x), Math.round(y), key).setOrigin(0.5, 1).setScale(scale).setDepth(outsideDepth(y))
      this.exterior.push(img)
      return img
    }
    const lamp = (x: number, y: number) => {
      putOutside(x, y, 'lamp')
      const glow = this.add.image(x, y - 30, 'glow').setScale(1.6).setBlendMode(Phaser.BlendModes.ADD).setDepth(3.9).setAlpha(0)
      const pool = this.add.image(x, y + 2, 'glow').setScale(2.2, 0.7).setBlendMode(Phaser.BlendModes.ADD).setDepth(2.05).setAlpha(0)
      this.nightLayers.push(glow, pool)
    }

    for (const b of this.layout.buildings) {
      const cx = b.x + BUILDING_W / 2
      const plazaTop = b.groundY + 10
      putOutside(b.x + 26, plazaTop + 40, 'tree')
      putOutside(b.x + BUILDING_W - 26, plazaTop + 40, 'tree')
      putOutside(b.x + 70, plazaTop + 18, 'bush')
      putOutside(b.x + BUILDING_W - 70, plazaTop + 18, 'bush')
      putOutside(cx - 60, plazaTop + 14, 'flower-bed')
      putOutside(cx + 60, plazaTop + 14, 'flower-bed')
      lamp(b.x + 110, plazaTop + 36)
      lamp(b.x + BUILDING_W - 110, plazaTop + 36)
      putOutside(b.x + 150, plazaTop + 70, 'bench')
      putOutside(b.x + BUILDING_W - 150, plazaTop + 70, 'bench')
    }

    const fountains = this.layout.streets.flatMap((s) => s.buildings.slice(0, -1))
    for (const a of fountains) {
      const fx = a.x + BUILDING_W + 22
      const fy = a.groundY + 10 + 58
      putOutside(fx, fy, 'fountain')
      const emitter = this.add.particles(fx, fy - 20, 'water', {
        speedY: { min: -78, max: -58 },
        speedX: { min: -14, max: 14 },
        gravityY: 190,
        lifespan: 720,
        frequency: 28,
        alpha: { start: 1, end: 0.2 },
      })
      emitter.setDepth(outsideDepth(fy) + 0.0001)
    }

    const lastGround = this.layout.streets[this.layout.streets.length - 1].groundY
    for (let x = 30; x < width; x += 70 + r() * 50) {
      for (const street of this.layout.streets) {
        const first = street.buildings[0]
        const last = street.buildings[street.buildings.length - 1]
        const inStreet = first && x > first.x - 40 && x < last.x + BUILDING_W + 40
        if (!inStreet) {
          const plazaTop = street.groundY + 10
          putOutside(x, plazaTop + 50 + r() * 30, 'tree', r() > 0.6 ? 2 : 1)
          if (r() > 0.5) lamp(x + 30, plazaTop + 40)
        }
      }
      putOutside(x + r() * 30, lastGround + 160 + r() * 160, r() > 0.4 ? 'tree' : 'bush', r() > 0.75 ? 2 : 1)
    }
  }

  private createActors() {
    const byRoom = new Map<string, WorkItem[]>()
    for (const item of this.items) {
      const key = `${item.teamId}:${item.state}`
      if (!byRoom.has(key)) byRoom.set(key, [])
      byRoom.get(key)!.push(item)
    }
    for (const [key, list] of byRoom) {
      const room = this.rooms.get(key)
      if (!room) continue
      const order = Phaser.Utils.Array.Shuffle([...room.slots])
      list.forEach((item, i) => {
        const slot = order[i] && order[i].occupant === null ? order[i] : null
        const actor = this.spawnActor(item, room)
        if (slot) this.seat(actor, slot)
        else {
          actor.sprite.setPosition(room.x + Phaser.Math.Between(LANE_MIN_X, LANE_MAX_X), room.y + LANE_Y)
          this.startWander(actor)
        }
        room.count++
      })
      this.updateSign(room)
    }
  }

  private createBugMarker(count: number) {
    const circle = this.add.circle(0, 0, 6, 0xb42318).setStrokeStyle(1, 0xffffff)
    const label = this.makeText(0, 0, count > 9 ? '9+' : String(count), 7, '#ffffff').setOrigin(0.5)
    return this.add.container(0, 0, [circle, label]).setDepth(8.2)
  }

  private spawnActor(item: WorkItem, room: Room): Actor {
    const key = createCharacter(this, item.id)
    const sprite = this.add.sprite(room.x + ROOM_W / 2, room.y + LANE_Y, key, '0').setOrigin(0.5, 1)
    const badge = this.add.image(0, 0, typeBadgeKey(item.type)).setOrigin(0.5, 1).setDepth(8)
    const bugCount = item.unresolvedBugs ?? 0
    const bugMarker = item.type === 'User Story' && bugCount > 0 ? this.createBugMarker(bugCount) : null
    const shadow = this.add.image(0, 0, 'shadow').setOrigin(0.5, 0.5).setDepth(4.95)
    sprite.setInteractive({ useHandCursor: true })
    const actor: Actor = {
      item,
      key,
      sprite,
      badge,
      bugMarker,
      shadow,
      room,
      slot: null,
      mode: 'wander',
      token: 0,
      phase: Math.random() * Math.PI * 2,
      baseAlpha: 1,
    }
    this.applyTypeVisibility(actor, false)

    sprite.on('pointerover', (p: Phaser.Input.Pointer) => {
      this.hoveredId = item.id
      sprite.setTint(0x3a3a3a).setTintMode(Phaser.TintModes.ADD)
      this.callbacks.onHover({ item: actor.item, x: p.x, y: p.y })
    })
    sprite.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.callbacks.onHover({ item: actor.item, x: p.x, y: p.y })
    })
    sprite.on('pointerout', () => {
      if (this.hoveredId === item.id) this.hoveredId = null
      sprite.setTintMode(Phaser.TintModes.MULTIPLY).clearTint()
      this.callbacks.onHover(null)
    })
    sprite.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation()
      this.selectActor(item.id, true)
    })

    this.actors.set(item.id, actor)
    return actor
  }

  private seatX(room: Room, slot: Slot) {
    return room.state === 'Closed' ? slot.x : slot.x - 4
  }

  private seat(actor: Actor, slot: Slot) {
    slot.occupant = actor
    actor.slot = slot
    actor.mode = 'seated'
    actor.sprite.setPosition(this.seatX(actor.room, slot), slot.y).setFlipX(false)
    actor.sprite.setDepth(depthAt(slot.y))
    actor.shadow.setVisible(false)
    this.playSeatedAnim(actor)
    if (slot.gadget) {
      if (slot.gadget.texture.key === 'monitor') {
        if (!this.anims.exists('monitor-on')) {
          this.anims.create({
            key: 'monitor-on',
            frames: ['0', '1', '2', '3'].map((f) => ({ key: 'monitor', frame: f })),
            frameRate: 3,
            repeat: -1,
          })
        }
        slot.gadget.play({ key: 'monitor-on', startFrame: Phaser.Math.Between(0, 3), frameRate: 2 + Math.random() * 3 })
      } else {
        slot.gadget.setFrame('1')
      }
    }
  }

  private release(actor: Actor) {
    const slot = actor.slot
    if (!slot) return
    slot.occupant = null
    actor.slot = null
    if (slot.gadget) {
      slot.gadget.stop()
      slot.gadget.setFrame(slot.gadget.texture.key === 'monitor' ? '4' : '0')
    }
  }

  private playSeatedAnim(actor: Actor) {
    const anim = actor.room.state === 'Closed' ? 'sip' : actor.room.state === 'New' && Math.random() < 0.4 ? 'idle' : 'type'
    actor.sprite.play({ key: `${actor.key}-${anim}`, startFrame: Phaser.Math.Between(0, 1) })
  }

  // ---------- Movement ----------

  private wait(ms: number) {
    return new Promise<void>((resolve) => this.time.delayedCall(ms, resolve))
  }

  private walkTo(actor: Actor, x: number, y: number, token: number) {
    return new Promise<boolean>((resolve) => {
      if (actor.token !== token || !this.alive) return resolve(false)
      const s = actor.sprite
      const dist = Phaser.Math.Distance.Between(s.x, s.y, x, y)
      if (dist < 1) return resolve(true)
      if (Math.abs(x - s.x) > 0.5) s.setFlipX(x < s.x)
      s.play(`${actor.key}-walk`, true)
      actor.tween?.stop()
      actor.tween = this.tweens.add({
        targets: s,
        x,
        y,
        duration: (dist / WALK_SPEED) * 1000,
        onComplete: () => resolve(actor.token === token),
        onStop: () => resolve(false),
      })
    })
  }

  private async walkPath(actor: Actor, points: [number, number][], token: number) {
    for (const [x, y] of points) {
      const ok = await this.walkTo(actor, x, y, token)
      if (!ok) return false
    }
    return true
  }

  private startWander(actor: Actor) {
    actor.mode = 'wander'
    actor.shadow.setVisible(true)
    const token = ++actor.token
    actor.sprite.play(`${actor.key}-idle`)
    void this.wanderLoop(actor, token)
  }

  private async wanderLoop(actor: Actor, token: number) {
    await this.wait(Phaser.Math.Between(300, 2500))
    while (actor.token === token && this.alive) {
      const room = actor.room
      const tx = room.x + Phaser.Math.Between(LANE_MIN_X, LANE_MAX_X)
      const ty = room.y + LANE_Y + Phaser.Math.Between(-2, 3)
      const ok = await this.walkTo(actor, tx, ty, token)
      if (!ok || actor.token !== token) return
      actor.sprite.play(`${actor.key}-idle`, true)
      await this.wait(Phaser.Math.Between(1800, 5000))
    }
  }

  private async enterRoom(actor: Actor, token: number) {
    const room = actor.room
    const free = room.slots.filter((s) => s.occupant === null)
    if (free.length === 0) {
      this.startWander(actor)
      return
    }
    const slot = free[Math.floor(Math.random() * free.length)]
    slot.occupant = actor
    const ok = await this.walkPath(
      actor,
      [
        [slot.aisleX, room.y + LANE_Y],
        [slot.aisleX, slot.y],
        [this.seatX(room, slot), slot.y],
      ],
      token,
    )
    if (!ok) {
      if (slot.occupant === actor) slot.occupant = null
      return
    }
    this.seat(actor, slot)
  }

  private sparkle(x: number, y: number, color: string) {
    const emitter = this.add.particles(x, y, 'px', {
      speed: { min: 20, max: 60 },
      lifespan: 500,
      quantity: 14,
      tint: hexToInt(color),
      alpha: { start: 1, end: 0 },
      emitting: false,
    })
    emitter.setDepth(9)
    emitter.explode(16)
    this.time.delayedCall(700, () => emitter.destroy())
  }

  async moveItem(id: number, toState: WorkItemState) {
    const actor = this.actors.get(id)
    if (!actor) return
    const target = this.rooms.get(`${actor.item.teamId}:${toState}`)
    if (!target || target === actor.room) return
    const from = actor.room
    const token = ++actor.token
    actor.tween?.stop()
    actor.mode = 'moving'
    actor.shadow.setVisible(true)

    if (actor.slot) {
      const slot = actor.slot
      this.release(actor)
      const ok = await this.walkPath(
        actor,
        [
          [slot.aisleX, slot.y],
          [slot.aisleX, from.y + LANE_Y],
        ],
        token,
      )
      if (!ok) return
    }

    const goRight = target.row === from.row ? target.col > from.col : target.col >= from.col
    const exitX = goRight ? from.x + ROOM_W - 14 : from.x + 14
    if (!(await this.walkTo(actor, exitX, from.y + LANE_Y, token))) return

    this.sparkle(actor.sprite.x, actor.sprite.y - 12, STATE_THEME[toState].color)
    await this.fade(actor, 0, 260)
    if (actor.token !== token) return

    from.count = Math.max(0, from.count - 1)
    actor.room = target
    actor.item = { ...actor.item, state: toState }
    target.count++
    this.updateSign(from)
    this.updateSign(target)

    const entryX = goRight ? target.x + 14 : target.x + ROOM_W - 14
    actor.sprite.setPosition(entryX, target.y + LANE_Y)
    this.sparkle(entryX, target.y + LANE_Y - 12, STATE_THEME[toState].color)
    await this.fade(actor, actor.baseAlpha, 260)
    if (actor.token !== token) return
    this.showBubble(actor, `→ ${STATE_THEME[toState].label}`, STATE_THEME[toState].color)
    await this.enterRoom(actor, token)
  }

  private fade(actor: Actor, alpha: number, duration: number) {
    return new Promise<void>((resolve) => {
      const targets = [actor.sprite, actor.badge, actor.shadow, ...(actor.bugMarker ? [actor.bugMarker] : [])]
      this.tweens.add({ targets, alpha, duration, onComplete: () => resolve() })
    })
  }

  updateItem(item: WorkItem) {
    const actor = this.actors.get(item.id)
    if (!actor) return
    actor.item = item
    const count = item.type === 'User Story' ? item.unresolvedBugs ?? 0 : 0
    if (count > 0) {
      if (!actor.bugMarker) {
        actor.bugMarker = this.createBugMarker(count).setAlpha(actor.baseAlpha)
      } else {
        const label = actor.bugMarker.getAt(1) as Phaser.GameObjects.Text
        label.setText(count > 9 ? '9+' : String(count))
      }
    } else if (actor.bugMarker) {
      actor.bugMarker.destroy()
      actor.bugMarker = null
    }
  }

  async addItem(item: WorkItem) {
    const room = this.rooms.get(`${item.teamId}:${item.state}`)
    if (!room) return
    const actor = this.spawnActor(item, room)
    const x = room.x + 14
    actor.sprite.setPosition(x, room.y + LANE_Y).setAlpha(0)
    actor.badge.setAlpha(0)
    actor.bugMarker?.setAlpha(0)
    actor.shadow.setAlpha(0)
    room.count++
    this.updateSign(room)
    actor.mode = 'moving'
    const token = ++actor.token
    this.sparkle(x, room.y + LANE_Y - 12, '#ffd23f')
    await this.fade(actor, actor.baseAlpha, 300)
    this.showBubble(actor, 'Novo item!', '#ffd23f')
    await this.enterRoom(actor, token)
  }

  async removeItem(id: number) {
    const actor = this.actors.get(id)
    if (!actor) return
    const token = ++actor.token
    actor.tween?.stop()
    this.release(actor)
    actor.mode = 'moving'
    actor.sprite.play(`${actor.key}-wave`)
    this.showBubble(actor, 'Arquivado!', '#34c759')
    await this.wait(1100)
    if (actor.token !== token) return
    this.sparkle(actor.sprite.x, actor.sprite.y - 12, '#34c759')
    await this.fade(actor, 0, 320)
    actor.room.count = Math.max(0, actor.room.count - 1)
    if (this.selectedId === id) this.selectActor(null, true)
    if (this.hoveredId === id) this.callbacks.onHover(null)
    actor.sprite.destroy()
    actor.badge.destroy()
    actor.bugMarker?.destroy()
    actor.shadow.destroy()
    this.actors.delete(id)
    this.updateSign(actor.room)
  }

  // ---------- Bubbles ----------

  private showBubble(actor: Actor, text: string, accent = '#2f8cff') {
    if (!this.alive) return
    this.activeBubbles++
    const label = this.makeText(0, 0, text, 7, '#1d1830')
    const w = Math.ceil(label.width) + 8
    const h = 11
    const g = this.add.graphics()
    g.fillStyle(0x1d1830, 1).fillRect(-w / 2 - 1, -h - 1, w + 2, h + 2)
    g.fillStyle(0xffffff, 1).fillRect(-w / 2, -h, w, h)
    g.fillStyle(hexToInt(accent), 1).fillRect(-w / 2, -h, 2, h)
    g.fillStyle(0x1d1830, 1).fillRect(-2, 1, 4, 1)
    g.fillStyle(0xffffff, 1).fillRect(-1, 0, 2, 1)
    g.fillStyle(0x1d1830, 1).fillRect(-1, 2, 2, 1)
    label.setPosition(-w / 2 + 5, -h + 1)
    const container = this.add.container(actor.sprite.x, actor.sprite.y - CHAR_H - 14, [g, label]).setDepth(9)
    container.setScale(0.2)
    this.tweens.add({ targets: container, scale: 1, duration: 180, ease: 'Back.easeOut' })
    const follow = this.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => container.setPosition(Math.round(actor.sprite.x), Math.round(actor.sprite.y - CHAR_H - 14)),
    })
    this.time.delayedCall(2200, () => {
      this.tweens.add({
        targets: container,
        alpha: 0,
        duration: 300,
        onComplete: () => {
          follow.remove()
          container.destroy()
          this.activeBubbles--
        },
      })
    })
  }

  // ---------- Night / day ----------

  setNight(night: boolean) {
    this.nightTween?.stop()
    const proxy = { v: this.nightValue }
    this.nightTween = this.tweens.add({
      targets: proxy,
      v: night ? 1 : 0,
      duration: 1400,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        this.nightValue = proxy.v
        this.applyNight()
      },
    })
  }

  setWeather(condition: WeatherCondition, rainIntensity?: number) {
    const rainy = condition === 'rain' || condition === 'thunderstorm'
    const intensity = rainy ? Phaser.Math.Clamp(rainIntensity ?? (condition === 'thunderstorm' ? 0.75 : 0.5), 0.1, 1) : 0
    if (this.weatherCondition === condition && Math.abs(this.rainIntensity - intensity) < 0.01) return
    this.weatherCondition = condition
    this.rainIntensity = intensity
    this.applyWeather()
  }

  private applyWeather() {
    const shadeColors: Record<WeatherCondition, number> = {
      sunny: 0x65758b,
      cloudy: 0x768699,
      rain: 0x526982,
      thunderstorm: 0x3c506f,
    }
    this.weatherShade.setFillStyle(shadeColors[this.weatherCondition], 1)

    const intensity = this.rainIntensity
    const visibleDrops = intensity > 0 ? Math.round(10 + intensity * (MAX_RAIN_DROPS - 10)) : 0
    this.rainSpeedScale = 0.7 + intensity * 0.7
    this.rainDrops.forEach(({ sprite }, index) => {
      sprite.setVisible(index < visibleDrops)
      sprite.setAlpha(0.22 + intensity * 0.33)
      sprite.setScale(intensity > 0.75 ? 1 : 0.75, 0.55 + intensity * 0.65)
    })

    this.nextLightningAt = this.weatherCondition === 'thunderstorm'
      ? this.time.now + Phaser.Math.Between(18_000, 40_000)
      : 0
    this.applyNight()
  }

  private applyNight() {
    const t = this.nightValue
    const tint = lerpColorInt(0xffffff, NIGHT_TINT, t)
    for (const obj of this.exterior) obj.setTint(tint)
    for (const w of this.walkers) w.sprite.setTint(tint)
    for (const o of this.nightLayers) (o as unknown as Phaser.GameObjects.Components.Alpha).setAlpha(t)
    for (const o of this.dayLayers) (o as unknown as Phaser.GameObjects.Components.Alpha).setAlpha(1 - t)

    const sunny = this.weatherCondition === 'sunny'
    const overcast = this.weatherCondition === 'rain' || this.weatherCondition === 'thunderstorm'
    this.weatherSun.setAlpha(sunny ? 1 - t : 0)
    this.weatherSunGlow.setAlpha(sunny ? (1 - t) * 0.6 : 0)
    this.nightStars.setAlpha(overcast ? 0 : t)
    this.nightMoon.setAlpha(overcast ? 0 : t)

    const cloudTints = {
      cloudy: { day: 0xd9e0e6, night: 0x424b5a },
      rain: { day: 0x8794a2, night: 0x333d4c },
      thunderstorm: { day: 0x566270, night: 0x1c2230 },
    }
    for (const { img } of this.clouds) {
      const cloudPalette = cloudTints[this.weatherCondition as keyof typeof cloudTints]
      img.setAlpha(sunny ? 0.68 : 1)
      img.setTint(sunny ? tint : cloudPalette ? lerpColorInt(cloudPalette.day, cloudPalette.night, t) : lerpColorInt(0xd9e0e6, 0x424b5a, t))
    }

    const baseOvercast = this.weatherCondition === 'rain'
      ? { day: 0x9099a2, night: 0x222b39 }
      : this.weatherCondition === 'thunderstorm'
        ? { day: 0x566270, night: 0x171d2a }
        : null
    // Light rain stays brighter; heavy rain pulls the sky toward a dark storm gray.
    const darken = Phaser.Math.Clamp((this.rainIntensity - 0.5) * 2, -1, 1)
    const overcastColors = baseOvercast
      ? {
          day: darken >= 0 ? lerpColorInt(baseOvercast.day, 0x4b5562, darken * 0.6) : lerpColorInt(baseOvercast.day, 0xb4bcc4, -darken * 0.6),
          night: darken >= 0 ? lerpColorInt(baseOvercast.night, 0x121722, darken * 0.6) : lerpColorInt(baseOvercast.night, 0x2c3646, -darken * 0.6),
        }
      : null
    if (overcastColors) {
      this.weatherShade.setFillStyle(lerpColorInt(overcastColors.day, overcastColors.night, t), 1)
      this.weatherShade.setAlpha(1)
    } else {
      const shadeAlpha = this.weatherCondition === 'cloudy' ? 0.08 : 0
      this.weatherShade.setAlpha(shadeAlpha * (1 - t * 0.4))
    }

    this.cameras.main.setBackgroundColor(overcastColors
      ? `#${(t > 0.5 ? overcastColors.night : overcastColors.day).toString(16).padStart(6, '0')}`
      : t > 0.5 ? '#070d26' : '#3d8ff0')
  }

  // ---------- Walkers / ambient ----------

  private createWalkers() {
    const r = seeded(99)
    for (let i = 0; i < 16; i++) {
      const key = createCharacter(this, 5000 + i)
      const street = this.layout.streets[i % this.layout.streets.length]
      const y = street.groundY + 22 + Math.floor(r() * 70)
      const sprite = this.add.sprite(r() * this.layout.width, y, key, '7').setOrigin(0.5, 1).setDepth(outsideDepth(y))
      const vx = (r() > 0.5 ? 1 : -1) * (16 + r() * 14)
      sprite.setFlipX(vx < 0)
      sprite.play({ key: `${key}-walk`, startFrame: Math.floor(r() * 4) })
      this.walkers.push({ sprite, vx })
    }
  }

  private spawnBirds() {
    if (this.nightValue > 0.5 || !this.alive) return
    if (!this.anims.exists('bird-fly')) {
      this.anims.create({ key: 'bird-fly', frames: [{ key: 'bird', frame: '0' }, { key: 'bird', frame: '1' }], frameRate: 6, repeat: -1 })
    }
    const fromLeft = Math.random() > 0.5
    const y = 90 + Math.random() * 160
    const startX = fromLeft ? -20 : this.layout.width + 20
    const endX = fromLeft ? this.layout.width + 40 : -40
    for (let i = 0; i < 3; i++) {
      const bird = this.add.sprite(startX - (fromLeft ? i * 12 : -i * 12), y + (i % 2) * 6, 'bird', '0').setDepth(1.2).setScale(2)
      bird.play({ key: 'bird-fly', startFrame: i % 2 })
      this.tweens.add({
        targets: bird,
        x: endX,
        y: y - 30 + Math.random() * 60,
        duration: 22000,
        onComplete: () => bird.destroy(),
      })
    }
  }

  private setupTimers() {
    this.time.addEvent({
      delay: 1300,
      loop: true,
      callback: () => {
        if (this.activeBubbles > 5) return
        const view = this.cameras.main.worldView
        const candidates = [...this.actors.values()].filter(
          (a) => a.mode !== 'moving' && a.baseAlpha === 1 && view.contains(a.sprite.x, a.sprite.y),
        )
        if (candidates.length === 0) return
        const actor = Phaser.Utils.Array.GetRandom(candidates)
        const list = PHRASES[actor.room.state]
        this.showBubble(actor, Phaser.Utils.Array.GetRandom(list), STATE_THEME[actor.room.state].color)
      },
    })
    this.time.addEvent({
      delay: 2500,
      loop: true,
      callback: () => {
        const seated = [...this.actors.values()].filter((a) => a.mode === 'seated')
        for (let i = 0; i < 3 && seated.length; i++) {
          const a = Phaser.Utils.Array.GetRandom(seated)
          if (a.room.state !== 'Closed' && Math.random() < 0.5) {
            a.sprite.play(`${a.key}-idle`)
            this.time.delayedCall(2000 + Math.random() * 2000, () => {
              if (a.mode === 'seated') this.playSeatedAnim(a)
            })
          }
        }
      },
    })
    this.time.addEvent({ delay: 9000, loop: true, callback: () => this.spawnBirds() })
    this.spawnBirds()
  }

  update(_time: number, delta: number) {
    const dt = delta / 1000
    const now = this.time.now
    for (const actor of this.actors.values()) {
      const s = actor.sprite
      if (actor.mode !== 'seated') s.setDepth(depthAt(s.y))
      const bob = Math.round(Math.sin(now / 320 + actor.phase) * 1.2)
      actor.badge.setPosition(Math.round(s.x), Math.round(s.y - CHAR_H - 1 + bob))
      actor.bugMarker?.setPosition(Math.round(s.x + 7), Math.round(s.y - CHAR_H - 7 + bob))
      if (actor.shadow.visible) actor.shadow.setPosition(Math.round(s.x), Math.round(s.y)).setDepth(depthAt(s.y) - 0.0001)
    }
    if (this.selectedId !== null) {
      const sel = this.actors.get(this.selectedId)
      if (sel) {
        const bob = Math.round(Math.abs(Math.sin(now / 200)) * 3)
        this.selector.setPosition(Math.round(sel.sprite.x), Math.round(sel.sprite.y - CHAR_H - 14 - bob))
      }
    }
    const { width } = this.layout
    for (const w of this.walkers) {
      w.sprite.x += w.vx * dt
      if (w.vx > 0 && w.sprite.x > width + 20) w.sprite.x = -20
      if (w.vx < 0 && w.sprite.x < -20) w.sprite.x = width + 20
    }
    for (const c of this.clouds) {
      c.img.x += c.speed * dt
      if (c.img.x > width + 100) c.img.x = -100
    }

    const view = this.cameras.main.worldView
    for (const { sprite, speed, drift } of this.rainDrops) {
      if (!sprite.visible) continue
      sprite.x += drift * this.rainSpeedScale * dt
      sprite.y += speed * this.rainSpeedScale * dt
      if (sprite.y > view.bottom + 12 || sprite.x < view.left - 12 || sprite.x > view.right + 12) {
        sprite.setPosition(view.x + Math.random() * view.width, view.top - Math.random() * 80)
      }
    }

    if (this.weatherCondition === 'thunderstorm' && now >= this.nextLightningAt) {
      this.cameras.main.flash(110, 210, 225, 255, true)
      this.nextLightningAt = now + Phaser.Math.Between(24_000, 55_000)
    }
  }

  // ---------- Camera / input ----------

  private setupInput() {
    const cam = this.cameras.main
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length === 0) this.dragState = { x: p.x, y: p.y, moved: false }
    })
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragState || !p.isDown) return
      const dx = p.x - p.prevPosition.x
      const dy = p.y - p.prevPosition.y
      if (Math.abs(p.x - this.dragState.x) + Math.abs(p.y - this.dragState.y) > 4) this.dragState.moved = true
      cam.scrollX -= dx / cam.zoom
      cam.scrollY -= dy / cam.zoom
    })
    this.input.on('pointerup', () => {
      if (this.dragState && !this.dragState.moved) this.selectActor(null, true)
      this.dragState = null
    })
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      this.zoomAt(dy > 0 ? 0.88 : 1.14, p.x, p.y)
    })
  }

  private minZoom() {
    const cam = this.cameras.main
    return Math.min(cam.width / this.layout.width, cam.height / this.layout.height, 0.35)
  }

  private zoomAt(factor: number, px: number, py: number) {
    const cam = this.cameras.main
    const old = cam.zoom
    const next = Phaser.Math.Clamp(old * factor, this.minZoom(), 5)
    const wx = cam.scrollX + cam.width / 2 + (px - cam.width / 2) / old
    const wy = cam.scrollY + cam.height / 2 + (py - cam.height / 2) / old
    cam.setZoom(next)
    cam.scrollX = wx - cam.width / 2 - (px - cam.width / 2) / next
    cam.scrollY = wy - cam.height / 2 - (py - cam.height / 2) / next
  }

  zoomBy(factor: number) {
    const cam = this.cameras.main
    this.zoomAt(factor, cam.width / 2, (cam.height + this.insets.top - this.insets.bottom) / 2)
  }

  setInsets(top: number, bottom: number) {
    this.insets = { top, bottom }
    this.fitFocus(false)
  }

  fitFocus(animate: boolean) {
    const cam = this.cameras.main
    let rect = this.layout.campus
    if (this.focusTeam) {
      const b = this.buildings.find((x) => x.team.id === this.focusTeam)
      if (b) rect = { x: b.x - 16, y: b.y - 12, w: BUILDING_W + 32, h: BUILDING_H + 60 }
    }
    const availW = cam.width - 24
    const availH = cam.height - this.insets.top - this.insets.bottom - 12
    const zoom = Phaser.Math.Clamp(Math.min(availW / rect.w, availH / rect.h), this.minZoom(), 5)
    const cx = rect.x + rect.w / 2
    const cy = rect.y + rect.h / 2 - (this.insets.top - this.insets.bottom) / 2 / zoom
    if (animate) {
      cam.pan(cx, cy, 1100, 'Cubic.easeInOut', true)
      cam.zoomTo(zoom, 1100, 'Cubic.easeInOut', true)
    } else {
      cam.setZoom(zoom)
      cam.centerOn(cx, cy)
    }
  }

  setTeam(teamId: string | null) {
    const changed = this.focusTeam !== teamId
    this.focusTeam = teamId
    for (const b of this.buildings) {
      const dimmed = teamId !== null && b.team.id !== teamId
      this.tweens.add({ targets: b.dim, alpha: dimmed ? 0.62 : 0, duration: 600 })
      this.tweens.add({ targets: b.roofSign, scale: !dimmed && teamId ? 1.08 : 1, duration: 400, ease: 'Back.easeOut' })
    }
    if (changed) this.fitFocus(true)
  }

  setVisibleTypes(types: WorkItemType[]) {
    this.visibleTypes = new Set(types)
    for (const a of this.actors.values()) {
      this.applyTypeVisibility(a, true)
    }
    for (const room of this.rooms.values()) this.updateSign(room)
  }

  setAllowedIds(ids: number[] | null) {
    this.allowedIds = ids ? new Set(ids) : null
    for (const a of this.actors.values()) {
      this.applyTypeVisibility(a, true)
    }
    for (const room of this.rooms.values()) this.updateSign(room)
  }

  private isShown(actor: Actor) {
    return this.visibleTypes.has(actor.item.type) && (!this.allowedIds || this.allowedIds.has(actor.item.id))
  }

  private applyTypeVisibility(actor: Actor, animate: boolean) {
    const visible = this.isShown(actor)
    actor.baseAlpha = visible ? 1 : 0
    if (actor.sprite.input) actor.sprite.input.enabled = visible
    if (!visible && this.hoveredId === actor.item.id) {
      this.hoveredId = null
      actor.sprite.clearTint()
      this.callbacks.onHover(null)
    }
    const targets = [actor.sprite, actor.badge, actor.shadow, ...(actor.bugMarker ? [actor.bugMarker] : [])]
    if (animate && actor.mode !== 'moving') this.tweens.add({ targets, alpha: actor.baseAlpha, duration: 250 })
    else if (!animate) for (const t of targets) t.setAlpha(actor.baseAlpha)
  }

  private visibleCount(room: Room) {
    let n = 0
    for (const a of this.actors.values()) if (a.room === room && this.isShown(a)) n++
    return n
  }

  selectActor(id: number | null, fromScene = false) {
    this.selectedId = id
    this.selector.setVisible(id !== null && this.actors.has(id))
    if (fromScene) this.callbacks.onSelect(id)
  }

  focusOnItem(id: number) {
    const actor = this.actors.get(id)
    if (!actor) return
    this.cameras.main.pan(actor.sprite.x, actor.sprite.y - 10, 600, 'Cubic.easeInOut', true)
  }
}
