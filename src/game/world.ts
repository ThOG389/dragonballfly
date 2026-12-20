import * as THREE from 'three'

export const VIEW_PITCH = 0.147
export const BEACON_POSITION = new THREE.Vector3(155, 39, -385)

// Project the airfield onto a continuous ground-to-sky mesh. Nearby terrain
// has real parallax, while the coastline and sky stay on the distant horizon.
export function createAirfield(scene: THREE.Scene, texture: THREE.Texture) {
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, fog: false })
  const origin = new THREE.Vector3(0.18, 77.16, 3.55)
  const group = new THREE.Group()
  const columns = 52, rows = 84
  for (let side = 0; side < 4; side++) {
    const positions: number[] = [], uvs: number[] = [], indices: number[] = []
    const angle = side * Math.PI / 2
    for (let iy = 0; iy <= rows; iy++) {
      const v = iy / rows * 1.37
      for (let ix = 0; ix <= columns; ix++) {
        const u = ix / columns
        const x = 2 * u - 1
        const viewY = (2 * v - 1) / (16 / 9)
        const y = (viewY * Math.cos(VIEW_PITCH) - Math.sin(VIEW_PITCH)) / (Math.cos(VIEW_PITCH) + viewY * Math.sin(VIEW_PITCH))
        const groundDistance = y < 0 ? origin.y / -y : 18000
        const distance = Math.min(groundDistance, 6500)
        const dx = (x * Math.cos(angle) - Math.sin(angle)) * distance
        const dz = (-x * Math.sin(angle) - Math.cos(angle)) * distance
        positions.push(origin.x + dx, origin.y + y * distance, origin.z + dz)
        uvs.push(side % 2 ? 1 - u : u, Math.max(0.001, Math.min(0.999, v)))
        if (ix < columns && iy < rows) {
          const a = iy * (columns + 1) + ix
          indices.push(a, a + 1, a + columns + 1, a + 1, a + columns + 2, a + columns + 1)
        }
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setIndex(indices)
    const sector = new THREE.Mesh(geometry, material)
    sector.name = `Coastal sector ${side + 1}`
    sector.frustumCulled = false
    group.add(sector)
  }
  const groundCanvas = document.createElement('canvas')
  groundCanvas.width = groundCanvas.height = 512
  const ctx = groundCanvas.getContext('2d')!
  ctx.fillStyle = '#8c8b55'; ctx.fillRect(0, 0, 512, 512)
  let seed = 431
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  for (let i = 0; i < 13000; i++) {
    ctx.fillStyle = ['#747d4a', '#a19662', '#9b9a64', '#737b47', '#b2a372'][i % 5]
    ctx.globalAlpha = random() * 0.4
    ctx.fillRect(random() * 512, random() * 512, 2 + random() * 9, 1 + random() * 5)
  }
  const groundMap = new THREE.CanvasTexture(groundCanvas)
  groundMap.colorSpace = THREE.SRGBColorSpace
  groundMap.wrapS = groundMap.wrapT = THREE.RepeatWrapping
  groundMap.repeat.set(4, 4)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(265, 265), new THREE.MeshBasicMaterial({ map: groundMap }))
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.35
  group.add(ground)
  scene.add(group)
  return group
}

export function makeGlowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.17, 'rgba(255,255,255,.98)')
  g.addColorStop(0.31, 'rgba(255,255,255,.55)')
  g.addColorStop(0.6, 'rgba(255,255,255,.13)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(canvas)
}

export function makeDrone() {
  const group = new THREE.Group()
  const shell = new THREE.MeshStandardMaterial({ color: 0xe8e4d7, metalness: 0.45, roughness: 0.35 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x232e39, metalness: 0.7, roughness: 0.35 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xff9944, metalness: 0.3, roughness: 0.4 })
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1.7, 24, 16), shell)
  ball.scale.set(1, 0.8, 1)
  group.add(ball)
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.72, 0.46, 24), dark)
  group.add(belt)
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.49, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff7956 }))
  eye.position.set(0, 0.04, 1.56)
  eye.scale.z = 0.4
  group.add(eye)
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 0.88), gold)
    fin.position.set(s * 1.85, 0.03, 0)
    fin.rotation.z = s * -0.2
    group.add(fin)
  }
  return group
}

export function disposeObject(root: THREE.Object3D) {
  const materials = new Set<THREE.Material>()
  const geometries = new Set<THREE.BufferGeometry>()
  root.traverse(object => {
    const m = object as THREE.Mesh
    if (m.geometry) geometries.add(m.geometry)
    if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(mat => materials.add(mat))
  })
  geometries.forEach(g => g.dispose())
  materials.forEach(m => m.dispose())
}