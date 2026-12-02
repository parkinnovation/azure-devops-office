import Phaser from 'phaser'
import type { Team, WorkItem, WorkItemState, WorkItemType } from '@/lib/devops/types'
import type { WeatherCondition } from '@/lib/current-weather'
import { OfficeScene, type SceneCallbacks } from './office-scene'

export interface OfficeController {
  setTeam: (teamId: string | null) => void
  setVisibleTypes: (types: WorkItemType[]) => void
  setAllowedIds: (ids: number[] | null) => void
  setNight: (night: boolean) => void
  setWeather: (condition: WeatherCondition, rainIntensity?: number) => void
  setInsets: (top: number, bottom: number) => void
  moveItem: (id: number, state: WorkItemState) => void
  addItem: (item: WorkItem) => void
  removeItem: (id: number) => void
  updateItem: (item: WorkItem) => void
  select: (id: number | null) => void
  focusItem: (id: number) => void
  zoomBy: (factor: number) => void
  resetView: () => void
  destroy: () => void
}

export function createOfficeGame(
  parent: HTMLElement,
  options: { items: WorkItem[]; teams: Team[]; fontFamily: string; callbacks: SceneCallbacks },
): { ready: Promise<OfficeController>; destroy: () => void } {
  let game: Phaser.Game | null = null
  const ready = new Promise<OfficeController>((resolve) => {
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      backgroundColor: '#3d8ff0',
      audio: { noAudio: true },
      pixelArt: true,
      scale: {
        mode: Phaser.Scale.RESIZE,
        width: parent.clientWidth,
        height: parent.clientHeight,
      },
      banner: false,
      scene: [],
    })

    game.scene.add('office', OfficeScene, true, {
      ...options,
      onReady: (scene: OfficeScene) => {
        resolve({
          setTeam: (id) => scene.setTeam(id),
            setVisibleTypes: (types) => scene.setVisibleTypes(types),
            setAllowedIds: (ids) => scene.setAllowedIds(ids),
          setNight: (night) => scene.setNight(night),
          setWeather: (condition, rainIntensity) => scene.setWeather(condition, rainIntensity),
          setInsets: (top, bottom) => scene.setInsets(top, bottom),
          moveItem: (id, state) => void scene.moveItem(id, state),
          addItem: (item) => void scene.addItem(item),
          removeItem: (id) => void scene.removeItem(id),
          updateItem: (item) => scene.updateItem(item),
          select: (id) => scene.selectActor(id),
          focusItem: (id) => scene.focusOnItem(id),
          zoomBy: (factor) => scene.zoomBy(factor),
          resetView: () => scene.fitFocus(true),
          destroy: () => game?.destroy(true),
        })
      },
    })
  })
  return {
    ready,
    destroy: () => {
      game?.destroy(true)
      game = null
    },
  }
}
