describe('Form page test', () => {
    beforeEach(() => {
      cy.intercept('GET', '**/api/auth/me', {
        statusCode: 200,
        body: {
          user: {
            id: 1,
            email: 'kadiraltny2@gmail.com',
            username: 'Kadir',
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
  });




