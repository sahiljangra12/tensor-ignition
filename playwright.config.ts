import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';
const chrome = '/usr/bin/google-chrome', launchOptions = existsSync(chrome) && !process.env.CI ? { executablePath: chrome } : {};
export default defineConfig({ testDir: 'tests/e2e', timeout: 90_000, fullyParallel: true, retries: process.env.CI ? 1 : 0, workers: 2, reporter: [['list'], ['json', { outputFile: 'test-results/e2e.json' }]], use: { baseURL: process.env.SITE_URL || 'http://localhost:4321/tensor-ignition/', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], launchOptions } }, ...(process.env.ALL_BROWSERS ? [{ name: 'firefox', use: devices['Desktop Firefox'], grep: /@core/ }, { name: 'iphone', use: devices['iPhone 15'], grep: /@core/ }] : [])],
  webServer: process.env.SITE_URL ? undefined : { command: 'node scripts/serve.mjs', url: 'http://localhost:4321/tensor-ignition/', reuseExistingServer: true } });
