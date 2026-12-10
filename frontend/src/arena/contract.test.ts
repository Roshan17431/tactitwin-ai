import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { verifyCommitment } from './contract'
import type { Receipt } from './contract'

const receipt = JSON.parse(readFileSync(new URL('../../public/arena-previous.json', import.meta.url), 'utf8')) as Receipt

it('recomputes the Python record commitment from the same canonical browser values', async () => {
  expect(await verifyCommitment(receipt, receipt.commitment)).toBe(true)
  expect(await verifyCommitment(receipt, '0'.repeat(64))).toBe(false)
})

it('detects a changed revealed seed or salt', async () => {
  const changed = structuredClone(receipt)
  changed.reveal.evaluation[0].seed += 1
  expect(await verifyCommitment(changed, receipt.commitment)).toBe(false)
  changed.reveal.evaluation[0].seed -= 1
  changed.reveal.salt = 'f'.repeat(64)
  expect(await verifyCommitment(changed, receipt.commitment)).toBe(false)
})
