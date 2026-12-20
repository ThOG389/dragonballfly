import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { chromium } from 'playwright'

const url = process.env.BASE_URL || 'http://localhost:4173'
const output = process.env.ARTIFACTS || '/tmp/flight-arena-checks'
await fs.mkdir(output, { recursive: true })
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errors = []
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(18000)
page.on('pageerror', error => errors.push(error.message))
const button = (name, exact = true) => page.getByRole('button', { name, exact })
const energy = async () => Number(await page.getByRole('progressbar', { name: 'Ki energy' }).getAttribute('aria-valuenow'))
const charge = async () => {
  await page.keyboard.down('r')
  await page.waitForFunction(() => Number(document.querySelector('[aria-label="Ki energy"]').getAttribute('aria-valuenow')) >= 99)
  await page.keyboard.up('r')
}
const waitReady = () => page.waitForSelector('.scene-host[data-ready="true"]')
const capture = async name => { await page.waitForTimeout(300); await page.screenshot({ path: `${output}/${name}.png` }) }

try {
  await page.goto(url, { waitUntil: 'networkidle' }); await waitReady()
  await page.locator('.world-marker').waitFor(); await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.locator('.scene-host canvas').count(), 1)
  assert.equal(await page.locator('.technique').count(), 4)
  await capture('desktop')
  console.log('PASS: local assets, 3D canvas, and initial HUD')

  await page.keyboard.down('Space')
  await page.waitForFunction(() => Number(document.querySelector('.telemetry-values strong').textContent) > 78)
  await page.keyboard.up('Space'); await page.keyboard.down('w'); await page.keyboard.down('Shift')
  await page.waitForFunction(() => document.querySelector('.telemetry-status').textContent.includes('Boosting'))
  await page.keyboard.up('Shift'); await page.keyboard.up('w')
  await page.mouse.move(890, 300); await page.mouse.down(); await page.mouse.move(951, 306, { steps: 6 }); await page.mouse.up()
  await page.waitForFunction(() => !document.querySelector('.compass').getAttribute('aria-label').startsWith('Heading 0 '))
  console.log('PASS: ascent, movement, boost, and camera orbit')

  const initialKi = await energy()
  await button('Cast Kamehameha, 25 ki').click()
  await page.waitForFunction(ki => Number(document.querySelector('[aria-label="Ki energy"]').getAttribute('aria-valuenow')) < ki - 15, initialKi)
  await charge(); await page.keyboard.press('t'); await page.waitForFunction(() => document.querySelector('.form-button').textContent.includes('Super Saiyan'))
  await capture('super-saiyan'); await page.keyboard.press('t')
  await page.getByRole('button', { name: 'Charge ki R', exact: true }).click()
  await page.waitForFunction(() => Number(document.querySelector('[aria-label="Ki energy"]').getAttribute('aria-valuenow')) === 100)
  console.log('PASS: technique casting, energy consumption, charging, and transformation')

  await button('Mute audio').click(); await button('Enable audio').waitFor(); await button('Enable audio').click()
  await button('Enter fullscreen').click(); await page.waitForFunction(() => !!document.fullscreenElement); await button('Exit fullscreen').click()
  await page.waitForFunction(() => !document.fullscreenElement)
  await button('Pause game').click(); await page.getByRole('heading', { name: 'Game paused' }).waitFor()
  const pausedHeight = await page.locator('.telemetry-values strong').first().textContent()
  await page.keyboard.down('Space'); await page.waitForTimeout(450); await page.keyboard.up('Space')
  assert.equal(await page.locator('.telemetry-values strong').first().textContent(), pausedHeight)
  await capture('pause')
  await button('Flight settings').click(); const quality = page.getByRole('switch', { name: 'High-resolution rendering' }); await quality.click(); assert.equal(await quality.getAttribute('aria-checked'), 'false'); await quality.click()
  await page.getByRole('slider', { name: 'Camera sensitivity' }).fill('1.2')
  await button('Back to pause menu').click(); await button('Flight manual H').click()
  await page.getByRole('tab', { name: 'Combat', exact: true }).click(); await page.getByText('Transform / power down', { exact: true }).waitFor()
  await button('Return to flight').click(); await page.keyboard.press('m'); await page.getByRole('heading', { name: 'Sector map' }).waitFor()
  await capture('map'); await button('Training zone', true).click(); await page.getByRole('heading', { name: 'Flight session' }).waitFor()
  console.log('PASS: fullscreen, sound, pause, settings, manual, and sector map')

  await button('Start training').click(); await page.waitForSelector('.training-progress'); await page.keyboard.press('Tab')
  await page.waitForFunction(() => document.querySelector('.marker-text strong')?.textContent.includes('02'))
  await capture('training')
  await page.keyboard.press('4')
  await page.waitForFunction(() => Number(document.querySelector('.training-progress strong')?.textContent.split('/')[0]) > 0 || document.querySelector('#dialog-title')?.textContent === 'Training complete')
  let attacks = 0
  while (!(await page.getByRole('heading', { name: 'Training complete', exact: true }).count()) && attacks++ < 50) {
    if (await energy() < 16) await charge()
    await page.keyboard.press(attacks % 2 ? '3' : '2'); await page.waitForTimeout(450)
  }
  await page.getByRole('heading', { name: 'Training complete', exact: true }).waitFor()
  await capture('debrief'); assert(Number(await page.evaluate(() => localStorage.getItem('flight-arena.best'))) > 0)
  await button('Train again').click(); await page.waitForFunction(() => document.querySelector('.training-progress strong')?.textContent === '0 / 3')
  await page.keyboard.press('Escape'); await button('Restart flight').click()
  await page.waitForFunction(() => document.querySelector('.mode-indicator').textContent.includes('Free roam'))
  console.log('PASS: target switching, drone combat, victory, saved best, replay, and reset')

  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(700); await capture('mobile')
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await button('Flight pad', true).click(); const up = button('Ascend', true); const bounds = await up.boundingBox()
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2); await page.mouse.down()
  await page.waitForFunction(() => Number(document.querySelector('.telemetry-values strong').textContent) > 77)
  await page.mouse.up(); await button('Close flight pad').click(); await button('Open sector map').click(); await page.getByRole('heading', { name: 'Sector map' }).waitFor(); await button('Return to flight').click()
  console.log('PASS: mobile layout, flight pad, and touch-friendly menus')
  assert.deepEqual(errors, [])
  console.log(`All gameplay checks passed. Screenshots: ${output}`)
} finally { await browser.close() }