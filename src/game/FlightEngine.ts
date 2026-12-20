import * as THREE from 'three'
import { ArenaAudio } from './audio'
import { loadGoku, type Character } from './character'
import { BEACON_POSITION, createAirfield, disposeObject, makeDrone, makeGlowTexture, VIEW_PITCH } from './world'
import { INITIAL_STATE, TECHNIQUES, type GameEvents, type GameState } from './types'

type Drone = { mesh: THREE.Group; home: THREE.Vector3; hp: number; id: number; nextShot: number }
type Effect = { object: THREE.Object3D; age: number; duration: number; tick: (progress: number) => void; finish?: () => void }
const UP = new THREE.Vector3(0, 1, 0)
const clamp = THREE.MathUtils.clamp

export class FlightEngine {
  readonly audio = new ArenaAudio()
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.035, 24000)
  readonly player = new THREE.Vector3(0, 75, 0)
  readonly avatar = new THREE.Group()
  readonly keys = new Set<string>()
  state: GameState = structuredClone(INITIAL_STATE)
  paused = false
  sensitivity = 1
  private renderer: THREE.WebGLRenderer | null = null
  private character: Character | null = null
  private velocity = new THREE.Vector3()
  private yaw = 0
  private pitch = VIEW_PITCH
  private facing = 3.42
  private elapsed = 0
  private previousTime = 0
  private lastPublish = -1
  private lastCast = -10
  private castPose = 0
  private shake = 0
  private dead = false
  private raf = 0
  private glow = makeGlowTexture()
  private aura: THREE.Sprite
  private sparks: THREE.Points
  private fx: Effect[] = []
  private drones: Drone[] = []
  private target = 0
  private refocusTime = 0
  private autoCharge = false
  private completed = false
  private observer: ResizeObserver
  private pointer: { x: number; y: number; lastX: number; lastY: number; moved: boolean; id: number } | null = null
  private fallback: HTMLCanvasElement | null = null
  private fallbackImage = new Image()
  private goldenImage = new Image()
  private scenery = new Image()
  private fallbackContext: CanvasRenderingContext2D | null = null
  private host: HTMLElement
  private events: GameEvents
  private assets: THREE.Texture[] = []

  constructor(host: HTMLElement, events: GameEvents) {
    this.host = host
    this.events = events
    this.camera.rotation.order = 'YXZ'
    try {
      this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
      this.renderer.outputColorSpace = THREE.SRGBColorSpace
      this.renderer.setClearColor(0x78b4d4, 0)
      this.renderer.domElement.setAttribute('aria-label', '3D flight arena. Drag to look around, click to fire.')
      host.appendChild(this.renderer.domElement)
    } catch {
      this.fallback = document.createElement('canvas')
      this.fallbackContext = this.fallback.getContext('2d')
      this.fallbackImage.src = '/assets/goku-flight.png'
      this.scenery.src = '/assets/coastal-airfield.jpg'
      this.fallback.setAttribute('aria-label', 'Flight arena in compatibility mode')
      host.appendChild(this.fallback)
    }
    this.scene.add(new THREE.HemisphereLight(0xfff8e9, 0xb3b3bd, 1.9))
    const light = new THREE.DirectionalLight(0xffefd5, 2.15)
    light.position.set(5.5, 7, 6)
    this.scene.add(light)
    this.scene.add(this.avatar)
    this.aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0x82d9ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }))
    this.aura.scale.set(2.1, 3.8, 1)
    this.scene.add(this.aura)
    const sparkGeo = new THREE.BufferGeometry()
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(48 * 3), 3))
    this.sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ map: this.glow, color: 0xbdeeff, size: 0.055, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
    this.sparks.frustumCulled = false
    this.scene.add(this.sparks)
    this.observer = new ResizeObserver(this.resize)
    this.observer.observe(host)
    this.resize()
    host.addEventListener('pointerdown', this.pointerDown)
    host.addEventListener('pointermove', this.pointerMove)
    host.addEventListener('pointerup', this.pointerUp)
    host.addEventListener('pointercancel', this.pointerCancel)
    host.addEventListener('contextmenu', this.contextMenu)
    window.addEventListener('blur', this.releaseKeys)
    this.updateCamera(1)
    void this.load()
    this.raf = requestAnimationFrame(this.frame)
  }

  private async load() {
    if (!this.renderer) { this.state.ready = true; this.publish(); return }
    try {
      const [texture, character] = await Promise.all([
        new THREE.TextureLoader().loadAsync('/assets/coastal-airfield.jpg'), loadGoku(),
      ])
      if (this.dead) { texture.dispose(); disposeObject(character.model); return }
      this.assets.push(texture)
      createAirfield(this.scene, texture)
      this.character = character
      this.avatar.add(character.model)
      this.state.ready = true
      this.publish()
    } catch {
      if (this.dead) return
      this.events.onNotice('Compatibility renderer active')
      this.renderer?.dispose()
      this.renderer?.domElement.remove()
      this.renderer = null
      this.fallback = document.createElement('canvas')
      this.fallbackContext = this.fallback.getContext('2d')
      this.fallbackImage.src = '/assets/goku-flight.png'
      this.scenery.src = '/assets/coastal-airfield.jpg'
      this.host.appendChild(this.fallback)
      this.resize()
      this.state.ready = true
      this.publish()
    }
  }

  private resize = () => {
    const w = this.host.clientWidth, h = this.host.clientHeight
    this.camera.aspect = w / Math.max(h, 1)
    this.camera.updateProjectionMatrix()
    this.renderer?.setSize(w, h)
    if (this.fallback) { this.fallback.width = w; this.fallback.height = h }
    if (this.paused) this.draw()
  }

  private contextMenu = (event: Event) => event.preventDefault()
  private pointerDown = (e: PointerEvent) => {
    if (this.paused || this.pointer || ![0, 2].includes(e.button)) return
    this.audio.unlock()
    this.host.setPointerCapture(e.pointerId)
    this.pointer = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false, id: e.pointerId }
  }
  private pointerMove = (e: PointerEvent) => {
    const p = this.pointer
    if (!p || p.id !== e.pointerId || this.paused) return
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 4) p.moved = true
    if (p.moved) {
      this.refocusTime = 0
      this.yaw -= (e.clientX - p.lastX) * 0.0032 * this.sensitivity
      this.pitch = clamp(this.pitch + (e.clientY - p.lastY) * 0.0018 * this.sensitivity, -0.13, 0.48)
    }
    p.lastX = e.clientX; p.lastY = e.clientY
  }
  private pointerUp = (e: PointerEvent) => {
    if (!this.pointer || this.pointer.id !== e.pointerId) return
    const fire = !this.pointer.moved && e.button === 0
    this.pointer = null
    if (this.host.hasPointerCapture(e.pointerId)) this.host.releasePointerCapture(e.pointerId)
    if (fire) this.cast(this.state.selected)
  }
  private pointerCancel = () => { this.pointer = null }
  releaseKeys = () => { this.keys.clear(); this.pointer = null }

  setPaused(value: boolean) { this.paused = value; this.releaseKeys(); this.autoCharge = false }
  setQuality(high: boolean) { this.renderer?.setPixelRatio(high ? Math.min(devicePixelRatio, 1.6) : 0.8); this.resize() }

  keyDown(code: string, repeat = false) {
    if (this.paused) return
    this.keys.add(code)
    if (repeat) return
    this.audio.unlock()
    if (/^Digit[1-4]$/.test(code)) this.cast(Number(code.slice(-1)) - 1)
    if (code === 'KeyF') this.cast(this.state.selected)
    if (code === 'Tab') this.cycleTarget()
    if (code === 'KeyT') this.transform()
    if (code === 'Enter' && this.state.mode === 'roam') this.events.onPanel('training')
    if (code === 'KeyR') this.audio.tone(140, 340, 0.5, 'sine', 0.18)
  }

  toggleCharge() {
    if (this.paused) return
    if (this.state.ki >= 99.9) { this.events.onNotice('Ki is fully charged'); return }
    this.autoCharge = !this.autoCharge
    if (this.autoCharge) this.audio.tone(140, 380, 0.6, 'sine', 0.22)
  }

  transform() {
    if (this.paused) return
    if (!this.state.transformed && this.state.ki < 75) { this.events.onNotice('Transformation requires 75 ki. Hold R to charge.'); return }
    this.state.transformed = !this.state.transformed
    if (!this.renderer && this.state.transformed && !this.goldenImage.src) this.goldenImage.src = '/assets/goku-super.png'
    if (this.state.transformed) this.state.ki -= 35
    this.setHair()
    this.shake = 0.03
    this.burst(this.player.clone().add(new THREE.Vector3(0, 1, 0)), 0xffcd55, 1.5)
    this.audio.tone(100, 850, 0.7, 'triangle', 0.6)
    this.events.onNotice(this.state.transformed ? 'Super Saiyan! Attack power increased.' : 'Base form restored')
    this.publish()
  }

  private setHair() {
    this.character?.hair.forEach(m => {
      if (!m.userData.originalMap) m.userData.originalMap = m.map
      m.map = this.state.transformed ? null : m.userData.originalMap
      m.color.set(this.state.transformed ? 0xffcc35 : 0xffffff)
      m.emissive.set(this.state.transformed ? 0x6b3b00 : 0x000000)
      m.needsUpdate = true
    })
  }

  cast(index: number) {
    if (this.paused || !this.state.ready || this.completed) return
    const technique = TECHNIQUES[index]
    if (!technique) return
    if (this.elapsed - this.lastCast < TECHNIQUES[this.state.selected].cooldown) return
    this.state.selected = index
    if (this.state.ki < technique.cost) { this.events.onNotice(`Need ${technique.cost} ki. Hold R to recharge.`); this.publish(); return }
    this.autoCharge = false
    this.lastCast = this.elapsed
    this.castPose = 1
    this.state.ki -= technique.cost
    this.state.shots++
    this.shake = index === 3 ? 0.045 : 0.018
    this.audio.cast(index)
    this.events.onCast(index)
    const hand = this.character?.bones.RightHand.getWorldPosition(new THREE.Vector3()) ?? this.player.clone().add(new THREE.Vector3(0.36, 1.1, -0.08).applyAxisAngle(UP, this.yaw))
    const drone = this.drones[this.target]
    const dir = new THREE.Vector3()
    this.camera.getWorldDirection(dir)
    const end = drone ? drone.mesh.position.clone() : hand.clone().addScaledVector(dir, 170)
    const color = new THREE.Color(technique.color)
    const damage = technique.damage * (this.state.transformed ? 1.65 : 1)
    const hit = () => {
      if (drone && this.drones.includes(drone)) {
        this.state.hits++
        this.damageDrone(drone, damage)
        if (index === 3) [...this.drones].forEach(d => { if (d !== drone && d.mesh.position.distanceTo(end) < 33) this.damageDrone(d, damage * 0.42) })
      }
    }
    if (index === 0) {
      this.beam(hand, end, color, 0.65, 0.16)
      this.burst(hand, color, 0.75)
      hit()
    } else if (index === 2) {
      this.beam(hand, end, color, 0.36, 0.08)
      this.burst(end, color, 4.2)
      const destination = drone ? end.clone().add(new THREE.Vector3(0, -1, 4.8).applyAxisAngle(UP, this.yaw)) : this.player.clone().addScaledVector(dir, 8)
      this.player.lerp(destination, drone ? 1 : 0.7)
      hit()
    } else {
      if (index === 3) hand.copy(this.player).y += 3.2
      this.orb(hand, end, color, index === 3 ? 2.4 : 0.2, index === 3 ? 1.35 : 0.36, hit)
    }
    this.publish()
  }

  private beam(start: THREE.Vector3, end: THREE.Vector3, color: THREE.Color, duration: number, radius: number) {
    const direction = end.clone().sub(start)
    const group = new THREE.Group()
    const materials: THREE.MeshBasicMaterial[] = []
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: i === 0 ? 0xf5ffff : color, transparent: true, opacity: [1, 0.6, 0.14][i], depthWrite: false, blending: THREE.AdditiveBlending })
      const r = radius * [0.6, 1.15, 2.5][i]
      group.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 1.3, r, direction.length(), 12), mat))
      materials.push(mat)
    }
    group.position.copy(start).lerp(end, 0.5)
    group.quaternion.setFromUnitVectors(UP, direction.normalize())
    group.userData.fxColor = color.getStyle()
    group.userData.beam = [start.clone(), end.clone()]
    this.addEffect(group, duration, p => { materials.forEach((m, i) => { m.opacity = (1 - p * p) * [1, 0.62, 0.16][i] }); group.scale.x = group.scale.z = 1 + Math.sin(p * 45) * 0.12 })
  }

  private orb(start: THREE.Vector3, end: THREE.Vector3, color: THREE.Color, size: number, duration: number, finish: () => void) {
    const group = new THREE.Group()
    const core = new THREE.Mesh(new THREE.SphereGeometry(size, 18, 14), new THREE.MeshBasicMaterial({ color: 0xf2ffff }))
    group.add(core)
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
    glow.scale.setScalar(size * 8)
    group.add(glow)
    group.position.copy(start)
    group.userData.fxColor = color.getStyle()
    this.addEffect(group, duration, p => { group.position.lerpVectors(start, end, p * p); core.scale.setScalar(1 + Math.sin(p * 30) * 0.09) }, () => { this.burst(end, color, size * 3 + 1); finish() })
  }

  private burst(position: THREE.Vector3, color: THREE.ColorRepresentation, size: number) {
    const mat = new THREE.SpriteMaterial({ map: this.glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const glow = new THREE.Sprite(mat)
    glow.position.copy(position)
    glow.userData.fxColor = new THREE.Color(color).getStyle()
    glow.scale.setScalar(size)
    this.addEffect(glow, 0.5, p => { glow.scale.setScalar(size * (1 + p * 4)); mat.opacity = 1 - p })
  }

  private addEffect(object: THREE.Object3D, duration: number, tick: Effect['tick'], finish?: () => void) {
    this.scene.add(object)
    this.fx.push({ object, duration, tick, finish, age: 0 })
  }

  private damageDrone(drone: Drone, damage: number) {
    drone.hp = Math.max(0, drone.hp - damage)
    this.burst(drone.mesh.position, drone.hp ? 0x9deaff : 0xffbc6c, drone.hp ? 2 : 6)
    if (drone.hp > 0) return
    this.scene.remove(drone.mesh)
    disposeObject(drone.mesh)
    this.drones = this.drones.filter(d => d !== drone)
    this.state.kills++
    this.target = 0
    this.refocusTime = 0.8
    this.audio.tone(180, 24, 0.4, 'triangle', 0.7)
    if (this.drones.length) this.events.onNotice(`Drone cleared. ${this.drones.length} ${this.drones.length === 1 ? 'target' : 'targets'} remaining.`)
    else if (!this.completed) {
      this.completed = true
      this.publish()
      this.events.onComplete(true)
    }
  }

  cycleTarget() {
    if (!this.drones.length) { this.events.onNotice('No hostiles nearby. Visit the training zone.'); return }
    this.target = (this.target + 1) % this.drones.length
    const d = this.drones[this.target].mesh.position.clone().sub(this.player)
    this.yaw = Math.atan2(-d.x, -d.z)
    this.refocusTime = 0.45
    this.updateCamera(1)
    this.audio.tone(680, 920, 0.09)
    this.publish()
  }

  startTraining() {
    this.reset()
    this.state.mode = 'training'
    const positions = [new THREE.Vector3(-9, 76, -37), new THREE.Vector3(13, 80, -48), new THREE.Vector3(3, 83, -68)]
    positions.forEach((home, i) => {
      const mesh = makeDrone()
      mesh.position.copy(home)
      this.scene.add(mesh)
      this.drones.push({ mesh, hp: 100, home, id: i + 1, nextShot: 7 + i * 3 })
    })
    this.audio.tone(340, 760, 0.25)
    this.events.onNotice('Training started. Use 1-4 to attack the locked target.')
    this.publish()
  }

  reset() {
    this.fx.forEach(f => { this.scene.remove(f.object); disposeObject(f.object) }); this.fx = []
    this.drones.forEach(d => { this.scene.remove(d.mesh); disposeObject(d.mesh) }); this.drones = []
    this.state = { ...structuredClone(INITIAL_STATE), ready: true }
    this.player.set(0, 75, 0); this.velocity.set(0, 0, 0)
    this.yaw = 0; this.pitch = VIEW_PITCH; this.facing = 3.42; this.target = 0
    this.lastCast = -10; this.castPose = 0; this.completed = false; this.autoCharge = false; this.refocusTime = 0
    this.setHair(); this.setPaused(false); this.updateCamera(1); this.publish()
  }

  private updateFlight(dt: number) {
    const k = this.keys
    if (this.refocusTime > 0 && this.drones[this.target]) {
      const d = this.drones[this.target].mesh.position.clone().sub(this.player)
      const desired = Math.atan2(-d.x, -d.z)
      this.yaw += Math.atan2(Math.sin(desired - this.yaw), Math.cos(desired - this.yaw)) * (1 - Math.exp(-dt * 11))
      const wantedPitch = clamp(Math.atan2(2.16 - d.y, Math.hypot(d.x, d.z) + 3.55), -0.13, 0.48)
      this.pitch += (wantedPitch - this.pitch) * (1 - Math.exp(-dt * 7))
      this.refocusTime -= dt
    }
    if (k.has('ArrowLeft')) this.yaw += dt * 1.25
    if (k.has('ArrowRight')) this.yaw -= dt * 1.25
    if (k.has('ArrowUp')) this.pitch = Math.max(-0.13, this.pitch - dt * 0.35)
    if (k.has('ArrowDown')) this.pitch = Math.min(0.48, this.pitch + dt * 0.35)
    const boost = (k.has('ShiftLeft') || k.has('ShiftRight')) && this.state.ki > 0.5
    const charge = k.has('KeyR') || this.autoCharge
    const side = Number(k.has('KeyD')) - Number(k.has('KeyA'))
    const forward = Number(k.has('KeyW') || boost) - Number(k.has('KeyS'))
    const lift = Number(k.has('Space') || k.has('KeyE')) - Number(k.has('KeyC') || k.has('KeyQ'))
    const input = new THREE.Vector3(side, lift, -forward)
    if (input.lengthSq() > 1) input.normalize()
    input.applyAxisAngle(UP, this.yaw).multiplyScalar(charge ? 0 : boost ? 53 : 17)
    this.velocity.lerp(input, 1 - Math.exp(-dt * 4.7))
    this.player.addScaledVector(this.velocity, dt)
    this.player.x = clamp(this.player.x, -440, 440)
    this.player.z = clamp(this.player.z, -650, 220)
    this.player.y = clamp(this.player.y, 24, 250)
    if (charge) { this.state.ki = Math.min(100, this.state.ki + dt * 27); if (this.state.ki >= 100) this.autoCharge = false }
    else if (boost) this.state.ki = Math.max(0, this.state.ki - dt * 3.5)
    else this.state.ki = Math.min(100, this.state.ki + dt * (this.state.mode === 'training' ? 1.5 : 2.6))
    this.state.state = charge ? 'Charging' : boost ? 'Boosting' : lift > 0 ? 'Ascending' : lift < 0 ? 'Descending' : this.velocity.length() > 1 ? 'Flying' : 'Hovering'
    this.state.speed = Math.round(this.velocity.length() * 3.6)
    this.state.altitude = Math.round(this.player.y)
    this.state.heading = (360 - THREE.MathUtils.radToDeg(this.yaw) % 360) % 360
    this.state.x = this.player.x; this.state.z = this.player.z
    if (input.lengthSq() > 0.1 || this.castPose > 0.1) {
      const desired = this.yaw + 3.42 - side * 0.4
      this.facing += Math.atan2(Math.sin(desired - this.facing), Math.cos(desired - this.facing)) * (1 - Math.exp(-dt * 5))
    }
    this.avatar.position.copy(this.player)
    this.avatar.position.y += Math.sin(this.elapsed * 1.8) * 0.035
    this.avatar.rotation.set(-forward * (boost ? 0.85 : 0.27), this.facing, -side * 0.13, 'YXZ')
    this.aura.position.copy(this.player).y += 1
    this.aura.position.z -= 0.55
    const energy = charge || boost || this.state.transformed
    this.aura.material.opacity = energy ? 0.22 + Math.sin(this.elapsed * 14) * 0.06 : 0
    this.aura.material.color.set(this.state.transformed ? 0xffdb55 : 0x53beff)
    this.sparks.visible = energy
    this.sparks.position.copy(this.player)
    if (energy) {
      const positions = this.sparks.geometry.getAttribute('position')
      for (let i = 0; i < positions.count; i++) {
        const phase = ((i * 0.618 + this.elapsed * 0.67) % 1)
        const a = i * 2.4 + this.elapsed * 0.4
        const rad = 0.42 + Math.sin(phase * Math.PI) * 0.27
        positions.setXYZ(i, Math.cos(a) * rad, phase * 2.8 - 0.3, Math.sin(a) * rad)
      }
      positions.needsUpdate = true
      ;(this.sparks.material as THREE.PointsMaterial).color.set(this.state.transformed ? 0xffdf61 : 0xc0efff)
    }
    this.character?.updatePose(dt, this.castPose, this.state.selected, boost)
    this.castPose = Math.max(0, this.castPose - dt * 1.6)
    this.shake *= Math.exp(-dt * 9)
    this.updateCamera(dt)
  }

  private updateCamera(dt: number) {
    const offset = new THREE.Vector3(this.camera.aspect < 0.8 ? -0.25 : 0.18, 2.16, 3.55).applyAxisAngle(UP, this.yaw)
    this.camera.position.copy(this.player).add(offset)
    this.camera.position.x += Math.sin(this.elapsed * 63) * this.shake
    this.camera.position.y += Math.cos(this.elapsed * 53) * this.shake
    this.camera.rotation.set(-this.pitch, this.yaw, 0, 'YXZ')
    const fov = (this.camera.aspect < 0.95 ? 62 : 55) + (this.state.state === 'Boosting' ? 9 : 0)
    this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 4)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
  }

  private updateCombat(dt: number) {
    if (this.state.mode === 'training' && !this.completed) {
      this.state.elapsed += dt
      for (const drone of this.drones) {
        drone.mesh.position.copy(drone.home)
        drone.mesh.position.x += Math.sin(this.elapsed * 0.64 + drone.id * 1.8) * 2.8
        drone.mesh.position.y += Math.cos(this.elapsed * 1.3 + drone.id) * 0.7
        drone.mesh.lookAt(this.player.x, drone.mesh.position.y, this.player.z)
        if (this.state.elapsed > drone.nextShot) {
          drone.nextShot = this.state.elapsed + 7.6
          const aim = this.player.clone().add(new THREE.Vector3(0, 0.95, 0))
          this.orb(drone.mesh.position.clone(), aim, new THREE.Color(0xff6748), 0.13, 1.6, () => {
            if (this.completed || this.player.distanceTo(aim) > 2.3) return
            this.state.hp = Math.max(0, this.state.hp - 65)
            this.shake = 0.04
            if (this.state.hp === 0) { this.completed = true; this.publish(); this.events.onComplete(false) }
          })
        }
      }
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const effect = this.fx[i]
      effect.age += dt
      const p = Math.min(1, effect.age / effect.duration)
      effect.tick(p)
      if (p >= 1) {
        this.scene.remove(effect.object); disposeObject(effect.object); this.fx.splice(i, 1); effect.finish?.()
      }
    }
  }

  private publish() {
    const drone = this.drones[this.target]
    const world = drone ? drone.mesh.position.clone().add(new THREE.Vector3(0, 2.4, 0)) : BEACON_POSITION
    const point = world.clone().project(this.camera)
    this.state.marker = {
      x: (point.x + 1) * 50, y: (1 - point.y) * 50,
      visible: this.state.ready && point.z < 1 && point.z > -1 && Math.abs(point.x) < 0.92 && Math.abs(point.y) < 0.85,
      distance: Math.round(this.player.distanceTo(world)), health: drone?.hp ?? 100,
      name: drone ? `Training drone 0${drone.id}` : 'Training zone',
    }
    this.state.enemies = this.drones.map(d => ({ x: d.mesh.position.x, z: d.mesh.position.z }))
    this.events.onUpdate({ ...this.state, marker: { ...this.state.marker } })
  }

  private draw() {
    if (this.renderer) { this.renderer.render(this.scene, this.camera); return }
    const ctx = this.fallbackContext, canvas = this.fallback
    if (!ctx || !canvas) return
    const w = canvas.width, h = canvas.height
    ctx.clearRect(0, 0, w, h)
    if (this.scenery.complete && this.scenery.naturalWidth) {
      const scale = Math.max(w / this.scenery.width, h / this.scenery.height) * (1.1 - this.player.z / 7000)
      const sw = this.scenery.width * scale, sh = this.scenery.height * scale
      ctx.drawImage(this.scenery, (w - sw) / 2 + Math.sin(this.yaw) * w * 0.045 - this.player.x * 0.07, (h - sh) / 2 + (this.player.y - 75) * 0.12, sw, sh)
    }
    const fighter = this.state.transformed && this.goldenImage.naturalWidth ? this.goldenImage : this.fallbackImage
    if (fighter.complete && fighter.naturalWidth) {
      const height = h * (this.camera.aspect < 0.8 ? 0.5 : 0.56), width = height * fighter.width / fighter.height
      ctx.save(); ctx.translate(w * (this.camera.aspect < 0.8 ? 0.66 : 0.48), h * 0.65 + Math.sin(this.elapsed * 1.8) * 3)
      ctx.rotate(this.avatar.rotation.z); if (this.state.transformed || this.state.state === 'Charging') { ctx.shadowBlur = 24; ctx.shadowColor = this.state.transformed ? '#ffcf42' : '#62d7ff' }
      ctx.drawImage(fighter, -width / 2, -height / 2, width, height); ctx.restore()
    }
    const project = (v: THREE.Vector3) => { const p = v.clone().project(this.camera); return [(p.x + 1) * w / 2, (1 - p.y) * h / 2] }
    for (const d of this.drones) {
      const [x, y] = project(d.mesh.position); const r = h * 1.6 / Math.max(2, d.mesh.position.distanceTo(this.player))
      ctx.fillStyle = '#eae6cf'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.76, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#374453'; ctx.fillRect(x - r, y - r / 6, r * 2, r / 3)
      ctx.fillStyle = '#ff8251'; ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, Math.PI * 2); ctx.fill()
    }
    for (const e of this.fx) {
      const [x, y] = project(e.object.position)
      ctx.save(); ctx.strokeStyle = ctx.fillStyle = e.object.userData.fxColor || '#8ddfff'; ctx.shadowColor = String(ctx.fillStyle); ctx.shadowBlur = 22; ctx.globalAlpha = 1 - e.age / e.duration
      if (e.object.userData.beam) {
        const a = project(e.object.userData.beam[0]), b = project(e.object.userData.beam[1]); ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke()
      } else { ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill() }
      ctx.restore()
    }
  }

  private frame = (now: number) => {
    if (this.dead) return
    this.raf = requestAnimationFrame(this.frame)
    const dt = Math.min(0.2, (now - (this.previousTime || now)) / 1000)
    this.previousTime = now
    if (this.paused || document.hidden) return
    this.elapsed += dt
    this.updateFlight(dt)
    this.updateCombat(dt)
    this.draw()
    if (this.elapsed - this.lastPublish > 0.09) { this.lastPublish = this.elapsed; this.publish() }
  }

  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf); this.observer.disconnect(); this.audio.dispose()
    this.host.removeEventListener('pointerdown', this.pointerDown); this.host.removeEventListener('pointermove', this.pointerMove)
    this.host.removeEventListener('pointerup', this.pointerUp); this.host.removeEventListener('pointercancel', this.pointerCancel)
    this.host.removeEventListener('contextmenu', this.contextMenu); window.removeEventListener('blur', this.releaseKeys)
    this.character?.mixer.stopAllAction(); this.glow.dispose(); this.assets.forEach(t => t.dispose()); disposeObject(this.scene)
    this.renderer?.dispose(); this.renderer?.domElement.remove(); this.fallback?.remove()
  }
}