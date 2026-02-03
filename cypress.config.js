const { defineConfig } = require('cypress')

module.exports = defineConfig({
  e2e: {
    baseUrl: 'http://sda-front-end:7000',
    viewportWidth: 1280,
    viewportHeight: 720,
    defaultCommandTimeout: 8000,
    requestTimeout: 10000,
    responseTimeout: 10000,
    pageLoadTimeout: 30000,
    specPattern: 'cypress/e2e/**/*.cy.{js,jsx,ts,tsx}',
    supportFile: 'cypress/support/e2e.js',
    video: false,
    screenshotOnRunFailure: true,
    retries: {
      runMode: 1, // Retry once in CI
      openMode: 0
    },
    experimentalMemoryManagement: true,
    numTestsKeptInMemory: 10, // Increased for more test files
    setupNodeEvents(on, config) {
      // Optimize Chrome for faster CI execution
      on('before:browser:launch', (browser, launchOptions = {}) => {
        if (browser.name === 'chrome' || browser.name === 'chromium') {
          launchOptions.args.push(
            '--disable-dev-shm-usage',
            '--no-sandbox',
            '--disable-gpu',
            '--disable-background-timer-throttling',
            '--disable-backgrounding-occluded-windows',
            '--disable-renderer-backgrounding',
            '--disable-features=TranslateUI',
            '--disable-software-rasterizer',
            '--disable-extensions',
            '--disable-setuid-sandbox'
          )
        }
        return launchOptions
      })
      return config
    }
  }
})