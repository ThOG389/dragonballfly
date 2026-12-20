import fs from 'node:fs/promises'
import { chromium } from 'playwright'

// Render a transparent fallback directly from the production character rig.
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  await page.goto(`${process.env.DEV_URL || 'http://localhost:5173'}/assets/CREDITS.txt`)
  const images = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { loadGoku } = await import('/src/game/character.ts')
    const fighter = await loadGoku()
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(55, 1024 / 1440, 0.03, 100)
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(1024, 1440); renderer.setClearColor(0, 0)
    scene.add(fighter.model); fighter.model.rotation.y = 3.42; fighter.updatePose(0.2)
    scene.add(new T.HemisphereLight(0xfff8e9, 0xb3b3bd, 1.9))
    const light = new T.DirectionalLight(0xffefd5, 2.15); light.position.set(5.5, 7, 6); scene.add(light)
    camera.position.set(0.18, 2.16, 3.55); camera.rotation.x = -0.147
    const bake = () => {
      renderer.render(scene, camera)
      const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 1440
      const ctx = canvas.getContext('2d'); ctx.drawImage(renderer.domElement, 0, 0)
      const { data } = ctx.getImageData(0, 0, 1024, 1440)
      let left = 1024, top = 1440, right = 0, bottom = 0
      for (let y = 0; y < 1440; y++) for (let x = 0; x < 1024; x++) if (data[(y * 1024 + x) * 4 + 3] > 4) {
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
      }
      const cropped = document.createElement('canvas'); cropped.width = right - left + 3; cropped.height = bottom - top + 3
      cropped.getContext('2d').drawImage(canvas, 1 - left, 1 - top)
      return cropped.toDataURL('image/png').split(',')[1]
    }
    const normal = bake()
    fighter.hair.forEach(m => { m.map = null; m.color.set(0xffcc35); m.emissive.set(0x6b3b00); m.needsUpdate = true })
    const golden = bake(); renderer.dispose()
    return { normal, golden, hairMeshes: fighter.hair.length }
  })
  await fs.writeFile('public/assets/goku-flight.png', Buffer.from(images.normal, 'base64'))
  await fs.writeFile('public/assets/goku-super.png', Buffer.from(images.golden, 'base64'))
  console.log(`Baked both flight forms; ${images.hairMeshes} transformable hair mesh.`)
} finally { await browser.close() }