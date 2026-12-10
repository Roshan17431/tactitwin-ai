import { defineConfig } from '@playwright/test'

const preview = process.env.TACTITWIN_TEST_PREVIEW === '1'
const appUrl = preview ? 'http://127.0.0.1:4173' : 'http://127.0.0.1:5173'

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: appUrl,
    channel: 'chrome',
    viewport: { width: 1366, height: 820 },
  },
  webServer: [
    {
      command: 'cd ../backend && ../.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000',
      url: 'http://127.0.0.1:8000/api/health',
      reuseExistingServer: true,
    },
    {
      command: preview ? 'npm run preview' : 'npm run dev',
      url: appUrl,
      reuseExistingServer: true,
    },
  ],
})
