import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser', timeout: 45000, fullyParallel: false, workers: 1,
  reporter: 'list', use: { baseURL: 'http://localhost:4173/mimapa/', viewport: { width: 1440, height: 1000 }, trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/serve-test.mjs', url: 'http://localhost:4173/mimapa/', reuseExistingServer: false },
});
