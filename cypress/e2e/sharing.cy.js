

describe('Document Sharing Functionality', () => {

    beforeEach(() => {
        // Assuming user is already logged in
        cy.intercept('GET', '/api/auth/me', {
            statusCode: 200,
            body: {
                user: { id: 5493, displayName: 'Test User', email: 'tests@cypress.com', emailVerified: true },
            }
        }).as('authMe');

        cy.intercept('GET', '/api/documents/stats', {
            statusCode: 200,
            body: {
                success: true,
                data: {
                    totalDocuments: 2,
                    completedToday: 1,
                },
            },
        }).as('documentStats');

        // Dashboard also fetches drafts; stub it so the Promise.all in fetchData resolves
        cy.intercept('GET', '/api/drafts', {
            statusCode: 200,
            body: { data: [] },
        }).as('drafts');

        cy.intercept('GET', 'api/auth/users', {
            statusCode: 200,
            body: [{
                id: 1,
                displayName: 'Alice Johnson',
                email: 'test@email.com',
                role: 'user',
            },
            {
                id: 2,
                displayName: 'Bob Smith',
                email: 'idk@test.com',
                role: 'user',
            }]
        }).as('getUsers');

        cy.intercept('GET', '**/api/documents/list*', {
            statusCode: 200,
            body: {
                success: true,
                data: [
                    {
                        id: 201,
                        userId: 5493,
                        documentName: 'Project Proposal.docx',
                        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                        fileSize: 512000,
                        createdAt: '2025-01-05T10:00:00Z',
                        permission: 'owner',
                    },
                    {
                        id: 202,
                        userId: 1,
                        documentName: 'Client Contract.docx',
                        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                        fileSize: 256000,
                        createdAt: '2025-01-07T14:30:00Z',
                        permission: 'viewer',
                    },
                ],
            },
        }).as('documentsList');

        cy.intercept('GET', '/api/documents/archived', {
            statusCode: 200,
            body: {
                success: true,
                data: [{
                    id: 430,
                    userId: 5493,
                    documentName: "Test Archive Document",
                    mimeType: "application/pdf",
                    fileSize: 102400,
                    createdAt: "2023-12-15T10:30:00Z",
                    isArchived: true,
                    isCompressed: false,
                    archivedAt: "2024-02-01T09:00:00Z",
                },
                {
                    id: 432,
                    userId: 5493,
                    documentName: "Test Archive Document",
                    mimeType: "application/pdf",
                    fileSize: 1200,
                    createdAt: "2023-12-15T10:30:00Z",
                    isArchived: true,
                    isCompressed: false,
                    archivedAt: "2024-02-01T09:00:00Z"
                }
                ]
            }
        }).as('getArchivedDocuments');

        cy.visit('/myDocuments');
        cy.wait('@authMe');
        cy.wait('@documentsList');
        cy.wait('@getArchivedDocuments');
    });


    it('should display an error message if an error occurs during the sharing process', () => {
        cy.intercept('POST', '/api/documents/share', {
            statusCode: 500,
            body: {
                success: false,
                message: 'An error occurred while sharing the document.'
            }
        }).as('shareDocumentError');


        cy.getShareableDocumentByName('Project Proposal.docx')
        cy.wait('@getUsers');

        cy.get('#users-list-container')
            .within(() => {
                cy.contains('#user-item-container', 'Alice Johnson')
                    .click()
            });

        cy.get('#selected-users-container')
            .within(() => {
                cy.contains('Alice Johnson').should('exist');
            });

        cy.contains('button', 'Send Invitation').click();



        cy.wait('@shareDocumentError');
        cy.contains('div', 'An error occurred while sharing the document \" Project Proposal.docx\", please try again.').should('exist');
        cy.contains('button', 'Close').click();

    });

    it('should show a success message when sharing is successfull', () => {
        cy.intercept('POST', '/api/documents/share', {
            statusCode: 200,
            body: {
                success: true,
                message: 'Document shared successfully.'
            }
        }).as('shareDocumentSuccess');

        cy.getShareableDocumentByName('Project Proposal.docx')
        cy.wait('@getUsers');

        cy.get('#users-list-container')
            .within(() => {
                cy.contains('#user-item-container', 'Bob Smith')
                    .click()
            });

        cy.get('#selected-users-container')
            .within(() => {
                cy.contains('Bob Smith').should('exist');
            });

        cy.contains('button', 'Send Invitation').click();

        cy.wait('@shareDocumentSuccess');
        cy.contains('div', '\"Project Proposal.docx\" has been shared successfully').should('exist');
        cy.contains('button', 'Close').click();
    });

    it('should show a badge next to shared documents in the dashboard', () => {
        cy.visit('/dashboard');
        cy.wait('@authMe');
        cy.wait('@documentStats');
        cy.wait('@documentsList').its('response.statusCode').should('be.equal', 200);
        cy.wait('@drafts');

        cy.contains('p', 'Client Contract.docx', { timeout: 10000 }).should('exist')
            .parent()
            .parent()
            .parent()
            .within(() => {
                cy.get('#shared-badge').should('exist');
            });
    });

    it('should not allow sharing shared document', () => {
        cy.contains('span', 'Client Contract.docx')
            .parent() // First parent: div with flex items-center gap-2
            .parent() // Second parent: div.flex.flex-col.min-w-0.flex-1
            .parent() // Third parent: div.flex-[2]
            .parent() // Fourth parent: the row div
            .within(() => {
                // Click the kebab menu button
                cy.get('button[title="More options"]').click();
            });
        // Check that Share option is disabled (search outside .within() scope)
        cy.get('[data-testid="kebab-menu-share-button"]').should('be.visible').and('be.disabled');
    });

    it("should open and close the share document modal", () => {
        cy.getShareableDocumentByName('Project Proposal.docx');

        cy.wait('@getUsers');
        cy.get('#exit-initial-modal-button').click();
        cy.get('#sharing-document-modal').should('not.exist');
    });

    it('should cancel sharing and close the modal', () => {
        cy.getShareableDocumentByName('Project Proposal.docx');
        cy.wait('@getUsers');
        cy.get('#cancel-sharing-button').click();
        cy.get('#sharing-document-modal').should('not.exist');
    });

    it("should display a list of users to share the document with", () => {
        cy.getShareableDocumentByName('Project Proposal.docx');
        cy.wait('@getUsers');

        cy.get('#users-list-container').should('exist');
        cy.get('#users-list-container')
            .find('[id="user-item-container"]')
            .should('have.length.gt', 0);
    });

    it("should add and remove users from the selected users list", () => {
        cy.getShareableDocumentByName('Project Proposal.docx');
        cy.wait('@getUsers');

        cy.get('#users-list-container')
            .within(() => {
                cy.contains('#user-item-container', 'Alice Johnson')
                    .click()
            });

        cy.get('#selected-users-container')
            .within(() => {
                cy.contains('Alice Johnson').should('exist');
            });

        cy.get('#selected-users-container')
            .within(() => {
                cy.contains('#selected-user-item', 'Alice Johnson')
                    .within(() => {
                        cy.get('button').click();
                    });
            });

        cy.get('#selected-users-container')
            .within(() => {
                cy.contains('Alice Johnson').should('not.exist');
            });
    });


    it("should display a message if no users were found to share the document with", () => {
        cy.intercept('GET', '/api/auth/users', {
            statusCode: 200,
            body: []
        }).as('getNoUsers');

        cy.getShareableDocumentByName('Project Proposal.docx');
        cy.wait('@getNoUsers');

        cy.get('#users-list-container')
            .find('[id="user-item-container"]')
            .should('have.length', 0);

        cy.get('#users-list-container')
            .contains('No users found.')
            .should('exist');
    });
});
