import type { WeatherCondition } from '@/lib/current-weather'

type AudioContextWithWebkit = typeof window & {
  webkitAudioContext?: typeof AudioContext
}

// Public-domain field recording "Rain (1).ogg" from Wikimedia Commons, trimmed into a seamless loop.
const RAIN_RECORDING_URL = '/audio/rain.mp3'

const CHORDS = [
  [130.81, 164.81, 196, 246.94],
  [110, 130.81, 164.81, 196],
  [146.83, 174.61, 220, 261.63],
  [98, 130.81, 164.81, 196],
]

export class AmbientAudioEngine {
  private context: AudioContext | null = null
  private unlocked = false
  private musicBus: GainNode | null = null
  private effectsBus: GainNode | null = null
  private musicTimer: number | null = null
  private effectsTimer: number | null = null
  private bugAlertTimer: number | null = null
  private thunderTimer: number | null = null
  private bugCount = 0
  private bugAlertPending = false
  private weatherCondition: WeatherCondition = 'sunny'
  private rainSource: AudioBufferSourceNode | null = null
  private rainVolume: GainNode | null = null
  private rainTone: BiquadFilterNode | null = null
  private rainIntensity = 0.5
  private rainBufferPromise: Promise<AudioBuffer> | null = null
  private rainLoading = false
  private musicEnabled = false
  private effectsEnabled = false
  private night = false
  private chordIndex = 0
  private lastNightSound = -1
  private lastDaySound = -1

  setMusic(enabled: boolean) {
    this.musicEnabled = enabled
    const context = this.getContext()
    if (!context || !this.musicBus) return

    void context.resume().catch(() => {})
    this.musicBus.gain.setTargetAtTime(enabled ? 0.32 : 0, context.currentTime, 0.7)
    if (enabled) this.startMusic()
    else this.stopMusic()
  }

  setEffects(enabled: boolean, night: boolean) {
    const wasEnabled = this.effectsEnabled
    this.effectsEnabled = enabled
    this.night = night
    if (enabled && !wasEnabled && this.bugCount > 0) this.bugAlertPending = true
    const context = this.getContext()
    if (!context || !this.effectsBus) return

    void context.resume().then(() => {
      window.setTimeout(() => this.playPendingBugAlert(), 350)
    }).catch(() => {})
    this.effectsBus.gain.setTargetAtTime(enabled ? 0.25 : 0, context.currentTime, 0.35)
    this.stopEffects()
    this.stopThunder()
    if (!enabled) this.stopRain()
    this.syncWeatherAudio()
  }

  isRunning() {
    return this.context?.state === 'running'
  }

  async resume() {
    this.unlocked = true
    const hadContext = this.context !== null
    const context = this.getContext()
    if (!context) return false
    if (!hadContext) {
      this.setMusic(this.musicEnabled)
      this.setEffects(this.effectsEnabled, this.night)
    }

    try {
      await context.resume()
      return context.state === 'running'
    } catch {
      return false
    }
  }

  setBugAlertCount(count: number) {
    const hadBugs = this.bugCount > 0
    this.bugCount = Math.max(0, count)

    if (this.bugCount <= 0) {
      this.bugAlertPending = false
      this.stopBugAlerts()
      return
    }

    if (!hadBugs) this.bugAlertPending = true
    if (this.bugAlertTimer === null) {
      this.bugAlertTimer = window.setInterval(() => this.playBugAlert(), 60_000)
    }
    this.playPendingBugAlert()
  }

  setWeather(condition: WeatherCondition, rainIntensity?: number) {
    this.weatherCondition = condition
    if (typeof rainIntensity === 'number' && rainIntensity > 0) this.rainIntensity = Math.min(1, Math.max(0.1, rainIntensity))
    this.syncWeatherAudio()
    this.applyRainIntensity()
  }

  // Moderate rain lands at the 0.10 level the user tuned; light rain is quieter and more muffled, heavy rain louder and brighter.
  private rainGainFor(intensity: number) {
    return 0.04 + intensity * 0.12
  }

  private rainToneFor(intensity: number) {
    return 1800 + intensity * 10_000
  }

  private applyRainIntensity() {
    if (!this.context || !this.rainVolume || !this.rainTone) return
    const now = this.context.currentTime
    this.rainVolume.gain.cancelScheduledValues(now)
    this.rainVolume.gain.setTargetAtTime(this.rainGainFor(this.rainIntensity), now, 1.2)
    this.rainTone.frequency.setTargetAtTime(this.rainToneFor(this.rainIntensity), now, 1.2)
  }

  destroy() {
    this.stopMusic()
    this.stopEffects()
    this.stopBugAlerts()
    this.stopThunder()
    this.stopRain()
    if (this.context && this.context.state !== 'closed') void this.context.close()
    this.context = null
    this.musicBus = null
    this.effectsBus = null
  }

  // Chrome warns when an AudioContext is created before the page has received a user gesture.
  private canCreateContext() {
    if (this.unlocked) return true
    const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation
    return activation?.hasBeenActive ?? false
  }

  private getContext() {
    if (typeof window === 'undefined') return null
    if (!this.context) {
      if (!this.canCreateContext()) return null
      const AudioContextConstructor = window.AudioContext ?? (window as AudioContextWithWebkit).webkitAudioContext
      if (!AudioContextConstructor) return null

      this.context = new AudioContextConstructor()
      this.musicBus = this.context.createGain()
      this.effectsBus = this.context.createGain()
      this.musicBus.gain.value = 0
      this.effectsBus.gain.value = 0
      this.musicBus.connect(this.context.destination)
      this.effectsBus.connect(this.context.destination)
    }
    return this.context
  }

  private startMusic() {
    if (this.musicTimer !== null || !this.context || !this.musicBus) return
    this.playChord()
    this.musicTimer = window.setInterval(() => this.playChord(), 3600)
  }

  private stopMusic() {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer)
    this.musicTimer = null
  }

  private playChord() {
    if (!this.context || !this.musicBus) return
    const context = this.context
    const now = context.currentTime
    const notes = CHORDS[this.chordIndex % CHORDS.length]
    this.chordIndex += 1

    for (const [index, frequency] of notes.entries()) {
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      const filter = context.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 780
      oscillator.type = index === 0 ? 'triangle' : 'sine'
      oscillator.frequency.value = frequency
      envelope.gain.setValueAtTime(0.0001, now)
      envelope.gain.exponentialRampToValueAtTime(index === 0 ? 0.027 : 0.017, now + 0.8)
      envelope.gain.setTargetAtTime(0.0001, now + 2.2, 0.55)
      oscillator.connect(filter)
      filter.connect(envelope)
      envelope.connect(this.musicBus)
      oscillator.start(now)
      oscillator.stop(now + 4.2)
    }
  }

  private scheduleEffects(initial = false) {
    if (this.effectsTimer !== null || !this.context) return
    const delay = initial
      ? 650 + Math.random() * 700
      : this.night
        ? 5000 + Math.random() * 12000
        : 3500 + Math.random() * 6500

    this.effectsTimer = window.setTimeout(() => {
      this.effectsTimer = null
      this.playEnvironmentSound()
      if (this.effectsEnabled) this.scheduleEffects()
    }, delay)
  }

  private stopEffects() {
    if (this.effectsTimer !== null) window.clearTimeout(this.effectsTimer)
    this.effectsTimer = null
  }

  private stopBugAlerts() {
    if (this.bugAlertTimer !== null) window.clearInterval(this.bugAlertTimer)
    this.bugAlertTimer = null
  }

  private stopThunder() {
    if (this.thunderTimer !== null) window.clearTimeout(this.thunderTimer)
    this.thunderTimer = null
  }

  private syncWeatherAudio() {
    const isRainy = this.weatherCondition === 'rain' || this.weatherCondition === 'thunderstorm'
    if (!this.effectsEnabled || !this.context || !this.effectsBus) {
      this.stopRain()
      this.stopThunder()
      this.stopEffects()
      return
    }

    if (isRainy) {
      this.stopEffects()
      this.startRain()
    } else {
      this.stopRain()
      this.scheduleEffects(true)
    }

    if (this.weatherCondition === 'thunderstorm') this.scheduleThunder()
    else this.stopThunder()
  }

  private loadRainBuffer(context: AudioContext) {
    if (!this.rainBufferPromise) {
      this.rainBufferPromise = fetch(RAIN_RECORDING_URL)
        .then((response) => {
          if (!response.ok) throw new Error(`Rain recording failed to load: ${response.status}`)
          return response.arrayBuffer()
        })
        .then((data) => context.decodeAudioData(data))
        .catch((error) => {
          this.rainBufferPromise = null
          throw error
        })
    }
    return this.rainBufferPromise
  }

  private startRain() {
    if (!this.context || !this.effectsBus || this.rainSource || this.rainLoading) return
    const context = this.context
    const bus = this.effectsBus
    this.rainLoading = true

    void this.loadRainBuffer(context)
      .then((buffer) => {
        this.rainLoading = false
        const isRainy = this.weatherCondition === 'rain' || this.weatherCondition === 'thunderstorm'
        if (this.context !== context || !this.effectsEnabled || !isRainy || this.rainSource) return

        const source = context.createBufferSource()
        const volume = context.createGain()
        const tone = context.createBiquadFilter()
        tone.type = 'lowpass'
        tone.frequency.value = this.rainToneFor(this.rainIntensity)
        source.buffer = buffer
        source.loop = true
        volume.gain.setValueAtTime(0.0001, context.currentTime)
        volume.gain.exponentialRampToValueAtTime(this.rainGainFor(this.rainIntensity), context.currentTime + 2.5)
        source.connect(tone)
        tone.connect(volume)
        volume.connect(bus)
        source.start(0, Math.random() * buffer.duration)
        this.rainSource = source
        this.rainVolume = volume
        this.rainTone = tone
      })
      .catch(() => {
        this.rainLoading = false
      })
  }

  private stopRain() {
    if (!this.rainSource || !this.context) return
    const source = this.rainSource
    const volume = this.rainVolume
    const tone = this.rainTone
    const now = this.context.currentTime
    this.rainSource = null
    this.rainVolume = null
    this.rainTone = null
    volume?.gain.cancelScheduledValues(now)
    volume?.gain.setTargetAtTime(0.0001, now, 0.4)
    source.stop(now + 1.6)
    source.onended = () => {
      source.disconnect()
      tone?.disconnect()
      volume?.disconnect()
    }
  }

  private scheduleThunder() {
    if (this.thunderTimer !== null || !this.context || !this.effectsEnabled || this.weatherCondition !== 'thunderstorm') return
    const delay = 8_000 + Math.random() * 12_000
    this.thunderTimer = window.setTimeout(() => {
      this.thunderTimer = null
      if (!this.effectsEnabled || this.weatherCondition !== 'thunderstorm') return
      this.playThunder()
      this.scheduleThunder()
    }, delay)
  }

  private playPendingBugAlert() {
    if (
      !this.bugAlertPending ||
      this.bugCount <= 0 ||
      !this.effectsEnabled ||
      this.context?.state !== 'running'
    ) return
    this.bugAlertPending = false
    this.playBugAlert()
  }

  private playBugAlert() {
    if (!this.context || !this.effectsBus || !this.effectsEnabled) return
    const context = this.context
    const start = context.currentTime + 0.04

    for (const [index, offset] of [0, 0.23].entries()) {
      const noteStart = start + offset
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      const filter = context.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 2400
      oscillator.type = 'triangle'
      oscillator.frequency.value = index === 0 ? 720 : 980
      envelope.gain.setValueAtTime(0.0001, noteStart)
      envelope.gain.exponentialRampToValueAtTime(0.16, noteStart + 0.018)
      envelope.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.17)
      oscillator.connect(filter)
      filter.connect(envelope)
      envelope.connect(this.effectsBus)
      oscillator.start(noteStart)
      oscillator.stop(noteStart + 0.2)
    }
  }

  private playThunder() {
    if (!this.context || !this.effectsBus || !this.effectsEnabled || this.weatherCondition !== 'thunderstorm') return
    const context = this.context
    const length = Math.floor(context.sampleRate * 2.2)
    const buffer = context.createBuffer(1, length, context.sampleRate)
    const samples = buffer.getChannelData(0)

    for (let index = 0; index < length; index++) {
      const decay = (1 - index / length) ** 2.2
      samples[index] = (Math.random() * 2 - 1) * decay
    }

    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const envelope = context.createGain()
    const start = context.currentTime + 0.2 + Math.random() * 0.5
    filter.type = 'lowpass'
    filter.frequency.value = 420
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(0.3, start + 0.08)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + 2.1)
    source.buffer = buffer
    source.connect(filter)
    filter.connect(envelope)
    envelope.connect(this.effectsBus)
    source.start(start)
    source.stop(start + 2.2)
  }

  private playEnvironmentSound() {
    if (!this.context || !this.effectsBus || this.weatherCondition === 'rain' || this.weatherCondition === 'thunderstorm') return
    if (!this.night) {
      const daySounds = [
        () => this.playBirdsong(),
        () => this.playSongbirdTrill(),
        () => this.playDoveCoo(),
        () => this.playWoodpeckerDrum(),
      ]
      let nextSound = Math.floor(Math.random() * daySounds.length)
      if (nextSound === this.lastDaySound) nextSound = (nextSound + 1 + Math.floor(Math.random() * (daySounds.length - 1))) % daySounds.length
      this.lastDaySound = nextSound
      daySounds[nextSound]()
      return
    }

    const nightSounds = [
      () => this.playCrickets(),
      () => this.playOwlCall(),
      () => this.playFrogCall(),
      () => this.playNightBirdCall(),
      () => this.playFoxYips(),
    ]
    let nextSound = Math.floor(Math.random() * nightSounds.length)
    if (nextSound === this.lastNightSound) nextSound = (nextSound + 1 + Math.floor(Math.random() * (nightSounds.length - 1))) % nightSounds.length
    this.lastNightSound = nextSound
    nightSounds[nextSound]()
  }

  private playBirdsong() {
    if (!this.context || !this.effectsBus) return
    const context = this.context
    const start = context.currentTime + 0.04
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 3200
    oscillator.type = 'sine'
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(0.032, start + 0.035)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.24)
    oscillator.frequency.setValueAtTime(1650, start)
    oscillator.frequency.exponentialRampToValueAtTime(2650, start + 0.12)
    oscillator.frequency.exponentialRampToValueAtTime(2050, start + 0.24)

    for (const offset of [0.34, 0.72]) {
      envelope.gain.setValueAtTime(0.0001, start + offset)
      envelope.gain.exponentialRampToValueAtTime(0.027, start + offset + 0.035)
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.23)
      oscillator.frequency.setValueAtTime(1950, start + offset)
      oscillator.frequency.exponentialRampToValueAtTime(2850, start + offset + 0.11)
      oscillator.frequency.exponentialRampToValueAtTime(2200, start + offset + 0.23)
    }

    oscillator.connect(filter)
    filter.connect(envelope)
    envelope.connect(this.effectsBus)
    oscillator.start(start)
    oscillator.stop(start + 1.05)
  }

  private playSongbirdTrill() {
    if (!this.context || !this.effectsBus) return
    const context = this.context
    const start = context.currentTime + 0.04
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 2200
    filter.Q.value = 1.1
    oscillator.type = 'sine'

    for (const [index, offset] of [0, 0.18, 0.43, 0.7, 0.92].entries()) {
      const onset = start + offset
      envelope.gain.setValueAtTime(0.0001, onset)
      envelope.gain.exponentialRampToValueAtTime(0.014, onset + 0.025)
      envelope.gain.exponentialRampToValueAtTime(0.0001, onset + 0.14)
      oscillator.frequency.setValueAtTime(1550 + index * 90, onset)
      oscillator.frequency.exponentialRampToValueAtTime(2350 + (index % 2) * 280, onset + 0.12)
    }

    oscillator.connect(filter)
    filter.connect(envelope)
    envelope.connect(this.effectsBus)
    oscillator.start(start)
    oscillator.stop(start + 1.2)
  }

  private playDoveCoo() {
    if (!this.context || !this.effectsBus) return
    const context = this.context
    const start = context.currentTime + 0.04

    for (const [index, offset] of [0, 0.54, 1.08].entries()) {
      const noteStart = start + offset
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      const filter = context.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 850
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(360 - index * 22, noteStart)
      oscillator.frequency.exponentialRampToValueAtTime(255 - index * 15, noteStart + 0.34)
      envelope.gain.setValueAtTime(0.0001, noteStart)
      envelope.gain.exponentialRampToValueAtTime(0.014, noteStart + 0.1)
      envelope.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.46)
      oscillator.connect(filter)
      filter.connect(envelope)
      envelope.connect(this.effectsBus)
      oscillator.start(noteStart)
      oscillator.stop(noteStart + 0.5)
    }
  }

  private playWoodpeckerDrum() {
    if (!this.context || !this.effectsBus) return
    const context = this.context
    const start = context.currentTime + 0.04
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 1250
    filter.Q.value = 3.5
    oscillator.type = 'sine'
    oscillator.frequency.value = 1280

    for (let tap = 0; tap < 7; tap += 1) {
      const onset = start + tap * 0.075
      envelope.gain.setValueAtTime(0.0001, onset)
      envelope.gain.exponentialRampToValueAtTime(0.012, onset + 0.006)
      envelope.gain.exponentialRampToValueAtTime(0.0001, onset + 0.045)
    }

    oscillator.connect(filter)
    filter.connect(envelope)
    envelope.connect(this.effectsBus)
    oscillator.start(start)
    oscillator.stop(start + 0.62)
  }

  private playCrickets() {
    if (!this.context || !this.effectsBus) return
    const context = this.context
    const start = context.currentTime + 0.04
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 5200
    oscillator.type = 'sine'
    oscillator.frequency.value = 3900

    for (let pulse = 0; pulse < 9; pulse += 1) {
      const onset = start + pulse * 0.075
      envelope.gain.setValueAtTime(0.0001, onset)
      envelope.gain.exponentialRampToValueAtTime(0.008, onset + 0.012)
      envelope.gain.exponentialRampToValueAtTime(0.0001, onset + 0.048)
    }

    oscillator.connect(filter)
    filter.connect(envelope)
    envelope.connect(this.effectsBus)
    oscillator.start(start)
    oscillator.stop(start + 0.75)
  }

  private playOwlCall() {
    if (!this.context || !this.effectsBus) return
    const context = this.context
    const start = context.currentTime + 0.04

    for (const [index, offset] of [0, 0.48, 1.02].entries()) {
      const noteStart = start + offset
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      const filter = context.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = 520
      filter.Q.value = 2.2
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(420 - index * 28, noteStart)
      oscillator.frequency.exponentialRampToValueAtTime(340 - index * 20, noteStart + 0.3)
      envelope.gain.setValueAtTime(0.0001, noteStart)
      envelope.gain.exponentialRampToValueAtTime(0.022, noteStart + 0.08)
      envelope.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.42)
      oscillator.connect(filter)
      filter.connect(envelope)
      envelope.connect(this.effectsBus)
      oscillator.start(noteStart)
      oscillator.stop(noteStart + 0.48)
    }
  }

  private playFrogCall() {
    if (!this.context || !this.effectsBus) return
    const context = this.context
    const start = context.currentTime + 0.04
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 780
    oscillator.type = 'sawtooth'

    for (const [index, offset] of [0, 0.33, 0.78].entries()) {
      const onset = start + offset
      envelope.gain.setValueAtTime(0.0001, onset)
      envelope.gain.exponentialRampToValueAtTime(0.018, onset + 0.025)
      envelope.gain.exponentialRampToValueAtTime(0.0001, onset + 0.22)
      oscillator.frequency.setValueAtTime(340 - index * 18, onset)
      oscillator.frequency.exponentialRampToValueAtTime(205 - index * 10, onset + 0.2)
    }

    oscillator.connect(filter)
    filter.connect(envelope)
    envelope.connect(this.effectsBus)
    oscillator.start(start)
    oscillator.stop(start + 1.1)
  }

  private playNightBirdCall() {
    if (!this.context || !this.effectsBus) return
    const context = this.context
    const start = context.currentTime + 0.04
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 1500
    filter.Q.value = 1.4
    oscillator.type = 'triangle'

    for (let pulse = 0; pulse < 12; pulse += 1) {
      const onset = start + pulse * 0.055
      envelope.gain.setValueAtTime(0.0001, onset)
      envelope.gain.exponentialRampToValueAtTime(0.011, onset + 0.012)
      envelope.gain.exponentialRampToValueAtTime(0.0001, onset + 0.037)
      oscillator.frequency.setValueAtTime(pulse % 3 === 0 ? 1540 : 1370, onset)
    }

    oscillator.connect(filter)
    filter.connect(envelope)
    envelope.connect(this.effectsBus)
    oscillator.start(start)
    oscillator.stop(start + 0.75)
  }

  private playFoxYips() {
    if (!this.context || !this.effectsBus) return
    const context = this.context
    const start = context.currentTime + 0.04

    for (const [index, offset] of [0, 0.34, 0.82].entries()) {
      const noteStart = start + offset
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      const filter = context.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 1600
      oscillator.type = 'triangle'
      oscillator.frequency.setValueAtTime(560 + index * 65, noteStart)
      oscillator.frequency.exponentialRampToValueAtTime(940 + index * 55, noteStart + 0.12)
      oscillator.frequency.exponentialRampToValueAtTime(690 + index * 55, noteStart + 0.3)
      envelope.gain.setValueAtTime(0.0001, noteStart)
      envelope.gain.exponentialRampToValueAtTime(0.016, noteStart + 0.035)
      envelope.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.3)
      oscillator.connect(filter)
      filter.connect(envelope)
      envelope.connect(this.effectsBus)
      oscillator.start(noteStart)
      oscillator.stop(noteStart + 0.34)
    }
  }
}
