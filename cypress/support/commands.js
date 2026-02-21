// Custom commands for better video demonstrations

/**
 * Type text slowly for better video visibility
 * @param {string} selector - CSS selector
 * @param {string} text - Text to type
 * @param {number} delay - Delay between characters in ms
 */
Cypress.Commands.add('typeSlowly', (selector, text, delay = 100) => {
  cy.get(selector).type(text, { delay });
});

/**
 * Pause for video demonstration purposes
 * @param {number} ms - Milliseconds to pause
 */
Cypress.Commands.add('pauseForVideo', (ms = 1000) => {
  cy.wait(ms);
});

/**
 * Highlight an element for video (focus then blur)
 * @param {string} selector - CSS selector
 */
Cypress.Commands.add('highlightForVideo', (selector) => {
  cy.get(selector).focus().wait(500).blur().wait(300);
});

/**
 * Click with pause for video visibility
 * @param {string} selector - CSS selector
 * @param {number} pauseAfter - Pause after click in ms
 */
Cypress.Commands.add('clickForVideo', (selector, pauseAfter = 500) => {
  cy.get(selector).click();
  cy.wait(pauseAfter);
});

/**
 * Verify element exists and pause for video
 * @param {string} selector - CSS selector
 * @param {number} pauseAfter - Pause after verification in ms
 */
Cypress.Commands.add('shouldBeVisibleForVideo', (selector, pauseAfter = 500) => {
  cy.get(selector).should('be.visible');
  cy.wait(pauseAfter);
});

Cypress.Commands.add('getShareableDocumentByName', (documentName) => {
  cy.contains('span', documentName)
    .parent() // First parent: div with flex items-center gap-2 (name + badges)
    .parent() // Second parent: div.flex.flex-col.min-w-0.flex-1 (name + date container)
    .parent() // Third parent: div.flex-[2] (icon + name/date container)
    .parent() // Fourth parent: the row div
    .within(() => {
      // Click the kebab menu button (MoreVertical icon)
      cy.get('button[title="More options"]').click();
    });
  // Click the Share option in the dropdown (outside .within() scope since dropdown is absolutely positioned)
  return cy.get('[data-testid="kebab-menu-share-button"]').click();
});

Cypress.Commands.add('startDocumentCreation', (templateSection) => {

  cy.contains('button', 'New').click();
  cy.contains('button', 'Create New Document').click();

  cy.wait('@dataFetchingHealth');
  cy.wait('@templatesList');

  // On the create document page
  cy.contains('h1', 'Select Template').should('be.visible');
  cy.contains('h2', 'Available Templates').should('be.visible');

  cy.contains('td', templateSection).should('be.visible').click();


});