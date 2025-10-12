const { defineConfig } = require('cypress')

module.exports = defineConfig({
  e2e: {
    baseUrl: 'http://sda-front-end:7000',
    viewportWidth: 1280,
    viewportHeight: 720,
    defaultCommandTimeout: 10000,
    requestTimeout: 10000,
    responseTimeout: 10000,
    specPattern: 'cypress/e2e/**/*.cy.{js,jsx,ts,tsx}',
    supportFile: 'cypress/support/e2e.js',
    video: false, // Disable video in CI/Docker to save space
    screenshotOnRunFailure: true,
    retries: {
      runMode: 1, // Retry once in CI
      openMode: 0 
    },
    setupNodeEvents(on, config) {
      // Suppress DBus/system-level warnings in Docker
      on('before:browser:launch', (browser = {}, launchOptions) => {
        if (browser.name === 'electron') {
          launchOptions.args.push('--disable-dev-shm-usage')
          launchOptions.args.push('--no-sandbox')
          launchOptions.args.push('--disable-gpu')
          launchOptions.args.push('--disable-background-timer-throttling')
          launchOptions.args.push('--disable-backgrounding-occluded-windows')
          launchOptions.args.push('--disable-renderer-backgrounding')
          launchOptions.args.push('--disable-features=TranslateUI')
        }
        return launchOptions
      })
      return config
    }
  }
})