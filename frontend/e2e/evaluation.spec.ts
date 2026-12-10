import { expect, test } from '@playwright/test'

test('shows an honest empty state when the local evaluation is absent', async ({ page }) => {
  await page.route('**/api/model-card', route => route.fulfill({ json: null }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Open model card' }).click()
  await expect(page.getByText(/No local evaluation artifact/)).toBeVisible()
  await expect(page.getByRole('table', { name: 'Trajectory evaluation results' })).toHaveCount(0)
})

test('renders measured held-out errors and allows inspecting the development split', async ({ page }) => {
  test.skip(process.env.TACTITWIN_VERIFY_EVAL !== '1', 'Local two-match evaluation artifact required')
  await page.goto('/')
  const result = page.waitForResponse(reply => reply.url().endsWith('/api/model-card'))
  await page.getByRole('button', { name: 'Open model card' }).click()
  const card = await (await result).json()
  expect(card.heldOut).toBe(true)
  const match = card.scores.find((row: { split: string; model: string; horizon: number }) =>
    row.split === 'holdout' && row.model === 'default-engine' && row.horizon === 1)
  const table = page.getByRole('table', { name: 'Trajectory evaluation results' })
  await expect(table.getByRole('row', { name: /^1 s Default simulator/ })).toContainText(match.adeM.toFixed(2) + ' m')
  await expect(table.getByRole('row')).toHaveCount(10)
  await page.getByLabel('Evaluation split').selectOption('development')
  await page.getByText('Source, split and exclusions').click()
  await expect(page.getByText(/Sample_Game_2 · Held-out match/)).toBeVisible()
  await expect(page.getByText(/No model fitting or event-probability calibration/)).toBeVisible()
})
