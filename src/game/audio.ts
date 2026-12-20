export class ArenaAudio {
  enabled = true
  private context: AudioContext | null = null
  private master: GainNode | null = null

  unlock() {
    if (!this.enabled) return
    try {
      if (!this.context) {
        this.context = new AudioContext()
        this.master = this.context.createGain()
        this.master.gain.value = 0.13
        this.master.connect(this.context.destination)
      }
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
    } catch { /* Audio is optional on browsers with restricted playback. */ }
  }

  tone(start: number, end: number, duration: number, type: OscillatorType = 'sine', volume = 0.5) {
    if (!this.enabled) return
    this.unlock()
    const ctx = this.context
    if (!ctx || !this.master) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const t = ctx.currentTime
    osc.type = type
    osc.frequency.setValueAtTime(start, t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(12, end), t + duration)
    gain.gain.setValueAtTime(0.001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration)
    osc.connect(gain)
    gain.connect(this.master)
    osc.start(t)
    osc.stop(t + duration + 0.02)
    osc.onended = () => { osc.disconnect(); gain.disconnect() }
  }

  cast(index: number) {
    const sounds = [[460, 58, 0.8], [900, 160, 0.22], [180, 22, 0.48], [260, 48, 1.35]]
    const [a, b, t] = sounds[index]
    this.tone(a, b, t, index === 2 ? 'sawtooth' : 'triangle', 0.55)
    this.tone(a * 1.9, b * 1.1, t * 0.8, 'sine', 0.32)
  }

  setEnabled(value: boolean) {
    this.enabled = value
    if (this.master) this.master.gain.value = value ? 0.13 : 0
    if (value) this.tone(520, 760, 0.12)
  }

  dispose() {
    if (this.context) void this.context.close().catch(() => {})
  }
}