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
    }
  }
})