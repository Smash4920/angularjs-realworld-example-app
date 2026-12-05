const { defineConfig } = require('@playwright/test');

const baseURL = 'http://127.0.0.1:4000';

module.exports = defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  use: {
    baseURL,
    browserName: 'chromium',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4000 --strictPort',
    url: baseURL,
    env: { VITE_API_URL: `${baseURL}/api` },
    reuseExistingServer: false,
  },
});
