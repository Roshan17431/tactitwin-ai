import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('locks the bank, auditions a human defence, reveals actual results and exports an auditable receipt', async ({ page }) => {
  const errors: string[] = []
  const external: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', req => {
    const url = new URL(req.url())
    if (/^https?:$/.test(url.protocol) && url.hostname !== '127.0.0.1') external.push(url.href)
  })
  await page.goto('/')
  const studioToken = page.locator('main.workspace').getByTestId('token-B4')
  await studioToken.press('ArrowRight')
  const originalEdit = await studioToken.getAttribute('transform')
  await page.getByRole('link', { name: 'Challenge Arena' }).click()
  await expect(page.getByRole('heading', { name: 'Tactical Challenge Arena' })).toBeVisible()
  const locked = page.waitForResponse(response => response.url().endsWith('/api/arena/challenges') && response.status() === 201)
  await page.getByRole('button', { name: 'Lock attack bank' }).click()
  const draft = await (await locked).json()
  expect(draft.receipt).toBeNull()
  expect(draft).not.toHaveProperty('reveal')
  const fingerprint = draft.commitment as string
  await expect(page.getByTestId('arena-lock')).toHaveText(fingerprint)
  const token = page.getByRole('button', { name: /S\. Morgan/ })
  await token.press('Shift+ArrowLeft')
  await token.press('Shift+ArrowLeft')
  await expect(page.getByRole('alert')).toContainText('up to 3 m')
  await expect(page.getByRole('button', { name: 'Lock my defence' })).toBeDisabled()
  await token.press('ArrowLeft')
  await expect(page.getByText('2.50 / 3 m')).toBeVisible()
  await page.getByRole('button', { name: /Threat & pass risk/ }).click()
  await expect(page.getByTestId('threat-cells').locator('rect')).toHaveCount(570)
  await page.getByRole('button', { name: 'Lock my defence' }).click()
  const reveal = page.getByRole('button', { name: 'Evaluate and reveal' })
  await expect(reveal).toBeVisible({ timeout: 10000 })
  expect(await page.request.get(`/api/arena/challenges/${draft.manifest.id}/receipt`).then(reply => reply.status())).toBe(409)
  await expect(token).toHaveCount(0)
  const final = page.waitForResponse(async response => response.url().endsWith(`/arena/challenges/${draft.manifest.id}`) &&
    response.request().method() === 'GET' && (await response.json()).state === 'revealed')
  await reveal.click()
  const receipt = (await (await final).json()).receipt
  expect(receipt.commitment).toBe(fingerprint)
  await expect(page.getByRole('table', { name: 'Arena policy scorecard' }).getByRole('row')).toHaveCount(4)
  await expect(page.getByText('Attack-bank lock verified', { exact: true })).toBeVisible()
  expect(receipt.evaluation.submissions.human.moves).toEqual([{ id: 'B4', x: 40.5, y: 12 }])
  for (const result of Object.values(receipt.evaluation.submissions) as typeof receipt.evaluation.submissions.human[]) {
    for (const row of result.perPolicy) expect(Object.values(row.metrics.outcomes).reduce((sum: number, value) => sum + Number(value), 0)).toBe(256)
  }

  await page.getByLabel('Attack style', { exact: true }).selectOption('direct')
  const clock = page.getByRole('slider', { name: 'Arena replay time' })
  await expect(page.getByText(`Seed ${receipt.reveal.evaluation[1].seed}`, { exact: true })).toBeVisible()
  await clock.press('ArrowRight')
  const timestamp = await clock.inputValue()
  await page.getByRole('button', { name: '3D', exact: true }).click()
  await expect(page.getByTestId('three-stage').locator('canvas')).toBeVisible()
  await expect(clock).toHaveValue(timestamp)
  await page.getByRole('button', { name: '2D', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Your defence Arena replay' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Simulator Arena replay' })).toBeVisible()

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download JSON receipt' }).click()
  const file = await (await download).path()
  expect(JSON.parse(await readFile(file!, 'utf-8'))).toEqual(receipt)
  await page.getByRole('button', { name: 'Print receipt' }).click()
  await expect(page.getByRole('dialog', { name: 'Arena benchmark receipt' })).toContainText(fingerprint)
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Tactical Sandbox' }).click()
  await expect(studioToken).toHaveAttribute('transform', originalEdit!)
  await page.getByRole('link', { name: 'Challenge Arena' }).click()
  await expect(page.getByTestId('arena-lock')).toHaveText(fingerprint)
  await page.getByText('Practice your defence', { exact: true }).click()
  await expect(page.getByText(`Training Studio · setup evidence ${receipt.evaluation.submissions.human.spatialEvidence}`)).toBeVisible()
  await page.getByRole('button', { name: 'Start a new round' }).click()
  await page.getByRole('button', { name: 'Lock attack bank' }).click()
  await expect(page.getByTestId('arena-lock')).not.toHaveText(fingerprint)
  expect(errors).toEqual([])
  expect(external).toEqual([])
})

test('cancels and retries the locked bank on a tablet with the SVG replay fallback', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1060 })
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...options: unknown[]) {
      return kind === 'webgl2' ? null : Reflect.apply(original, this, [kind, ...options])
    } as typeof original
  })
  await page.goto('/#arena')
  await page.getByRole('radio', { name: /Two styles/ }).check()
  await page.getByRole('button', { name: 'Lock attack bank' }).click()
  const fingerprint = await page.getByTestId('arena-lock').innerText()
  await page.getByRole('button', { name: 'Lock my defence' }).click()
  await page.getByRole('button', { name: 'Cancel run' }).click()
  await page.getByRole('button', { name: 'Retry simulator design' }).click()
  await expect(page.getByTestId('arena-lock')).toHaveText(fingerprint)
  await page.getByRole('button', { name: 'Evaluate and reveal' }).click({ timeout: 10000 })
  await expect(page.getByRole('table', { name: 'Arena policy scorecard' }).getByRole('row')).toHaveCount(3)
  await page.getByRole('button', { name: '3D', exact: true }).click()
  await expect(page.getByText('WebGL is unavailable. 2D playback remains available.')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Your defence Arena replay' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(821)
})

test('opens the recorded receipt without running a live challenge', async ({ page }) => {
  const submissions: string[] = []
  page.on('request', req => {
    if (req.method() === 'POST' && req.url().includes('/api/arena/')) submissions.push(req.url())
  })
  await page.goto('/#arena')
  await page.getByRole('button', { name: 'Open recorded receipt' }).click()
  await expect(page.getByText('Recorded result · previous round')).toBeVisible()
  await expect(page.getByText('Attack-bank lock verified', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Attack replay' })).toHaveCount(0)
  expect(submissions).toEqual([])
  await page.getByRole('button', { name: 'Start a live round' }).click()
  await expect(page.getByRole('button', { name: 'Lock attack bank' })).toBeVisible()
})
