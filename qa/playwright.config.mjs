const baseURL = process.env.QA_BASE_URL || "http://127.0.0.1:4173";

export default {
  testDir: "./tests",
  timeout: 20 * 60 * 1000,
  expect: { timeout: 5000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 900 },
    ignoreHTTPSErrors: true,
    serviceWorkers: "block"
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    ...(process.env.QA_WEBKIT === "1"
      ? [{ name: "webkit", use: { browserName: "webkit" }, grep: /@webkit/ }]
      : [])
  ]
};
