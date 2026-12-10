import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { Scenario } from '../src/types'

const fixture = JSON.parse(readFileSync(new URL('../../data/scenarios/full-pitch-channel.json', import.meta.url), 'utf8')) as Scenario

test('reviews a local frame and imports only a complete checked 11v11 lineup', async ({ page }) => {
  const seen: string[] = []
  page.on('request', req => seen.push(req.url()))
  await page.goto('/')
  await page.getByRole('button', { name: 'Open video desk' }).click()
  const file = page.getByLabel('Local video', { exact: true })
  await file.setInputFiles({ name: 'damaged.mp4', mimeType: 'video/mp4', buffer: Buffer.from('invalid') })
  await expect(page.getByRole('alert')).toContainText('could not decode')
  await page.getByRole('button', { name: 'Load synthetic video' }).click()
  await expect(page.getByText('Frame PTS 0.0000 s')).toBeVisible()
  const surface = page.getByLabel('Video annotation surface')
  const target = page.getByLabel('Annotation target')
  async function mark(x: number, y: number) {
    const size = await surface.boundingBox()
    if (!size) throw new Error('Missing video overlay')
    await surface.click({ position: { x: x * size.width, y: y * size.height } })
  }
  for (const [x, y] of [[.1, .1], [.9, .1], [.9, .9], [.1, .9]]) await mark(x, y)
  await mark(.55, .5)
  await expect(page.getByText(/Centre check failed/)).toBeVisible()
  await mark(.5, .5)
  await expect(page.getByText(/Centre check passed/)).toBeVisible()
  await page.getByLabel('Sample video').press('ArrowRight')
  await expect(page.getByText('Frame PTS 0.2000 s')).toBeVisible()
  await expect(page.getByText(/Centre check passed/)).toHaveCount(0)
  await mark(.5, .5)

  async function add(team: 'A' | 'B', role: string, x: number, y: number) {
    await page.getByLabel('Video track team').selectOption(team)
    await page.getByLabel('Video track role').selectOption(role)
    await page.getByRole('button', { name: 'Add track' }).click()
    await mark(x, y)
  }
  await page.getByLabel('Video attack direction').selectOption('1')
  await page.getByLabel('Confirm fixed camera and local use permission').check()
  const use = page.getByRole('button', { name: 'Use reviewed snapshot' })
  for (const [index, player] of fixture.players.entries()) {
    const team = player.team
    const drift = player.role === 'Keeper' ? 0 : team === 'A' ? .24 : .132
    await add(team, player.role, .1 + .8 * (player.x + drift) / fixture.pitch.length, .1 + .8 * player.y / fixture.pitch.width)
    if (index === 0) {
      await page.getByLabel('Video ball owner').selectOption('A1')
      await expect(use).toBeDisabled()
    }
  }
  await page.getByLabel('Video ball owner').selectOption('A6')
  await target.selectOption('B1')
  await page.getByRole('button', { name: 'Clear selected mark' }).click()
  await expect(use).toBeDisabled()
  await mark(.1 + .8 * 102 / 105, .5)
  const response = page.waitForResponse(result => result.url().endsWith('/api/tracking'))
  await use.click()
  const answer = await response
  expect(answer.ok()).toBe(true)
  const { clip } = await answer.json()
  expect(clip.metadata.video).toMatchObject({ width: 640, height: 360, duration: 6, annotated: 22 })
  expect(clip.frames[0].t).toBe(.2)
  expect(clip.frames[0].players).toHaveLength(22)
  const defender = clip.frames[0].players.find((p: { id: string }) => p.id === 'B2')
  expect(defender.x).toBeCloseTo(83.132, 0)
  expect(defender.y).toBeCloseTo(12, 0)
  expect(defender.vx).toBe(0)
  await expect(page.getByRole('combobox', { name: 'Scenario', exact: true })).toHaveValue(/^track-/)
  await page.getByRole('button', { name: 'Unload video' }).click()
  await expect(page.getByLabel('Local source video')).toHaveCount(0)
  expect(seen.filter(url => !url.startsWith('http://127.0.0.1:') && !url.startsWith('blob:http://127.0.0.1:'))).toEqual([])
})
