import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 2,
  use: { ...devices["Desktop Chrome"] },
  webServer: [
    {
      command: process.env.COMMONGROUND_MAILPIT
        ? "python3 scripts/local_capture.py --port 4400 --mailpit-http-port 4402"
        : "npm run preview -- --port 4400 --strictPort",
      url: "http://127.0.0.1:4400/",
    },
    {
      command: "vite --host 127.0.0.1 --port 4401 --strictPort",
      url: "http://127.0.0.1:4401/tests/fixtures/browser.html",
    },
  ],
});
