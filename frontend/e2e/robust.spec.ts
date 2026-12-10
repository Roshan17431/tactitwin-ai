import { expect, test } from '@playwright/test'

test('cancels a multi-policy search, then verifies the fresh policy matrix and replay', async ({ page }) => {
  await page.goto('/')
  // A distinct seed keeps the cancellation check independent of the warmed job cache.
  const seed = page.getByLabel('Seed', { exact: true })
  await seed.fill(String(Date.now() % 2 ** 32))
  await seed.press('Tab')
  await page.getByRole('button', { name: 'Open robust search' }).click()
  const start = page.getByRole('button', { name: 'Search against selected styles' })
  const created = page.waitForResponse(reply => reply.url().endsWith('/api/robust') && reply.request().method() === 'POST')
  await start.click()
  const { id } = await (await created).json()
  await expect(page.getByRole('progressbar', { name: 'Robust search progress' })).toBeVisible()
  const stopped = page.waitForResponse(reply => reply.url().endsWith('/api/robust/' + id) && reply.request().method() === 'DELETE')
  await page.getByRole('button', { name: 'Cancel robust search' }).click()
  expect((await stopped).status()).toBe(204)
  await expect.poll(async () => (await (await page.request.get('/api/robust/' + id)).json()).status).toBe('cancelled')
  await expect(page.getByRole('progressbar')).toHaveCount(0)

  const completed = page.waitForResponse(async reply =>
    /\/api\/robust\/[a-f0-9]+$/.test(reply.url()) && reply.request().method() === 'GET' &&
    (await reply.json()).status === 'complete')
  await start.click()
  const data = (await (await completed).json()).result
  expect(data.rows).toHaveLength(2)
  const matrix = page.getByRole('table', { name: 'Robust policy risk' })
  const row = matrix.getByRole('row').nth(1)
  await expect(row).toContainText(data.rows[0].unchangedGoals + '/256')
  await expect(row).toContainText(data.rows[0].candidateGoals + '/256')
  const replay = page.waitForResponse(reply => reply.url().endsWith('/replay/standard'))
  await row.getByRole('button').click()
  const checked = (await (await replay).json()).comparison
  expect(checked.original.model.seed).toBe(data.rows[0].validationSeed)
  expect(checked.original.metrics.outcomes.goal).toBe(data.rows[0].unchangedGoals)
  expect(checked.edited.metrics.outcomes.goal).toBe(data.rows[0].candidateGoals)
  await expect(page.getByRole('button', { name: 'Play replay' })).toBeEnabled()
  await page.getByRole('button', { name: 'Reset setup' }).click()
  await expect(matrix).toHaveCount(0)
})
