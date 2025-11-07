describe('Dashboard Page', () => {
    const templatesResponse = {
        templates: [
            {
            name: 'Quote.docx',
            path: 'Quotes/Quote.docx',
            size: 102400,
            size_formatted: '100 KB',
            last_modified: '2025-01-01T10:00:00Z',
            language: 'english',
            file_type: 'quote',
            },
            {
            name: 'Service Contract.docx',
            path: 'Contracts/Service Contract.docx',
            size: 204800,
            size_formatted: '200 KB',
            last_modified: '2025-01-02T12:00:00Z',
            language: 'english',
            file_type: 'contract',
            },
        ],
        count: 2,
        message: 'Templates fetched',
    };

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
    
        cy.intercept('GET', 'http://localhost:5000/templates*', {
          statusCode: 200,
          body: templatesResponse,
        }).as('templatesList');
      });

      it('navigates via the sidebar', () => {
        cy.visit('/');
        cy.wait('@authMe');

        cy.contains('span', 'Templates').click();
        cy.wait('@templatesList');
        cy.location('pathname').should('eq', '/templates');

        cy.contains('span', 'My Documents').click();
    
        cy.wait('@templatesList');
        cy.location('pathname').should('eq', '/myDocuments');

        cy.contains('span', 'Dashboard').click();
        cy.location('pathname').should('eq', '/');
      })

      it('display the dashboard stats and recent activity', () => {
        cy.visit('/');
        cy.wait('@authMe');

        cy.contains('Documents Processed').parent().within(() => {
        cy.contains('1,234').should('be.visible');
        });
        cy.contains('Pending Review').parent().within(() => {
        cy.contains('23').should('be.visible');
        });
        cy.contains('Completed Today').parent().within(() => {
        cy.contains('156').should('be.visible');
        });
        cy.contains('Active Users').parent().within(() => {
        cy.contains('48').should('be.visible');
        });

        cy.contains('h2', 'Recent Activity').should('be.visible');
        cy.contains('Contract-2024-001.pdf').should('be.visible');
        cy.contains('Invoice-INV-2024-789.pdf').should('be.visible');
        cy.contains('Report-Q4-2024.docx').should('be.visible');

        cy.contains('span', 'Completed').should('exist');
        cy.contains('span', 'Processing').should('exist');
      })




})