describe('Form page test', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/auth/me', {
      statusCode: 200,
      body: {
        user: {
          id: 1,
          email: '', // add email here
          username: '', // add username here
          emailVerified: true,
        },
      },
    }).as('authMe');
  });

  it('loads the form when auth is stubbed', () => {
    cy.visit('/form');
    cy.wait('@authMe');
    cy.contains('h2', 'File Name').should('be.visible');
  });

  it('allows filling out the form fields', () => {
    const testData = {
      field1: 'Shellex',
      field2: '123 Main St',
      field3: 'Info Field 3',
      field4: 'Info Field 4',
    };
    cy.visit('/form');
    cy.wait('@authMe');
    cy.get('#field1')
      .should('be.visible')
      .clear()
      .type(testData.field1)
      .should('have.value', testData.field1);
    cy.get('#field2')
      .should('be.visible')
      .clear()
      .type(testData.field2)
      .should('have.value', testData.field2);
    cy.get('#field3')
      .should('be.visible')
      .clear()
      .type(testData.field3)
      .should('have.value', testData.field3);
    cy.get('#field4')
      .should('be.visible')
      .clear()
      .type(testData.field4)
      .should('have.value', testData.field4);
  });
  it('shows save actions for the document', () => {
    cy.visit('/form');
    cy.wait('@authMe');
    cy.contains('button', 'Save as draft').should('be.visible');
    cy.contains('button', 'Generate document').should('be.visible');

  });
});




