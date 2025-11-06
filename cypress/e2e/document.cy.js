describe('Documents page test', () => {
    const templatesResponse = {
      templates: [
        {
          name: 'Project Quote.docx',
          path: 'Quotes/Project Quote.docx',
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
            email: 'kadiraltny2@gmail.com',
            username: 'Kadir',
            emailVerified: true,
          },
        },
      }).as('authMe');
  
      cy.intercept('GET', 'http://localhost:5000/health', {
        statusCode: 200,
        body: {
          status: 'ok',
          service: 'template-api',
          version: '1.0.0',
          timestamp: '2025-01-01T00:00:00Z',
        },
      }).as('templatesHealth');
  
      cy.intercept('GET', 'http://localhost:5000/templates*', {
        statusCode: 200,
        body: templatesResponse,
      }).as('templatesList');
    });
  
    it('allows typing in the documents search bar', () => {
      cy.visit('/myDocuments');
      cy.wait('@authMe');
  
      cy.get('input[placeholder="Search through your projects"]')
        .should('be.visible')
        .type('Project Alpha')
        .should('have.value', 'Project Alpha');
    });
  
    it('lets the user pick different file types', () => {
      cy.visit('/myDocuments');
      cy.wait('@authMe');
  
      cy.get('select')
        .should('be.visible')
        .select('Quote')
        .should('have.value', 'quote');
  
      cy.get('select')
        .select('Contract')
        .should('have.value', 'contract');
    });
  
    it('shows the New button', () => {
      cy.visit('/myDocuments');
      cy.wait('@authMe');

      cy.contains('button', 'New')
        .should('be.visible')
        .and('not.be.disabled')
        .click();

      cy.contains('button', 'Create New Project').should('be.visible');
      cy.contains('button', 'Create New Document').should('be.visible');
    });

    it('allows creating a new project from the documents page', () => {
      cy.visit('/myDocuments');
      cy.wait('@authMe');
  
      cy.contains('button', 'New')
        .should('be.visible')
        .click();
  
      cy.contains('button', 'Create New Project').should('be.visible');
      cy.contains('button', 'Create New Document').should('be.visible');
  
      cy.contains('button', 'Create New Project').click();
  
      cy.contains('h2', 'Create New Project').should('be.visible');
      cy.get('input[placeholder="Enter project name"]').should('be.visible');
  
      cy.contains('button', 'Create')
        .should('be.visible')
        .and('be.disabled');
  
      cy.contains('button', 'Cancel').click();
      cy.contains('h2', 'Create New Project').should('not.exist');
  
      cy.contains('button', 'New').click();
      cy.contains('button', 'Create New Project').click();
      cy.get('input[placeholder="Enter project name"]').type('Test Project');
  
      cy.contains('button', 'Create')
      .should('be.visible')
      .and('not.be.disabled')
      .click();
      cy.contains('h2', 'Create New Project').should('not.exist');
      cy.contains('span', 'Test Project', { timeout: 3000 }).should('be.visible');
    });
  });