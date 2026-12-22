
const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests/member1",

  fullyParallel: false,
  workers: 1,
  retries: 0,

  timeout: 30000,

  reporter: [
    ["list"],
    ["html", {
      outputFolder: "playwright-report/member1",
      open: "never",
    }],
  ],

  use: {
    baseURL: "http://localhost:5173",
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },

  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],

  outputDir: "test-results/member1",
});
