// describe('Help Page', () => {
//   beforeEach(() => {
//     // Clear any previous intercepts to avoid conflicts
//     cy.intercept('GET', '**/api/auth/me').as('authMe');
    
//     // Mock the authentication endpoint
//     cy.intercept('GET', '**/api/auth/me', {
//       statusCode: 200,
//       body: {
//         user: {
//           id: 1,
//           email: 'test@example.com',
//           username: 'testuser',
//           emailVerified: true,
//         },
//       },
//     }).as('authMeHelp');

//     // Visit the dashboard first (since help button is in header)
//     cy.visit('/dashboard');
//     cy.wait('@authMeHelp');
//   });

//   describe('Help Button Navigation', () => {
//     it('should display the help button in the header', () => {
//       cy.get('button[title="Help & Walkthrough"]')
//         .should('be.visible')
//         .find('svg')
//         .should('exist');
//     });

//     it('should navigate to help page when help button is clicked', () => {
//       cy.get('button[title="Help & Walkthrough"]').click();
//       cy.url().should('include', '/help');
//     });
//   });

//   describe('Help Page Content', () => {
//     beforeEach(() => {
//       // Navigate to help page
//       cy.visit('/help');
//       cy.wait('@authMeHelp');
//     });

//     it('should display the help page header with title', () => {
//       cy.contains('h1', 'Help & User Guide').should('be.visible');
//       cy.contains('Learn how to use Shellex Document Automation').should('be.visible');
//     });

//     it('should display the help icon in the header', () => {
//       cy.get('h1')
//         .parent()
//         .parent()
//         .find('svg')
//         .should('exist');
//     });

//     describe('Getting Started Section', () => {
//       it('should display getting started section with title', () => {
//         cy.contains('h2', 'Getting Started').should('be.visible');
//       });

//       it('should display all three getting started steps', () => {
//         cy.contains('h3', 'Upload Your Template').should('be.visible');
//         cy.contains('h3', 'Create a Document').should('be.visible');
//         cy.contains('h3', 'Download & Share').should('be.visible');
//       });

//       it('should display step numbers for getting started', () => {
//         cy.contains('span', '1').should('be.visible');
//         cy.contains('span', '2').should('be.visible');
//         cy.contains('span', '3').should('be.visible');
//       });

//       it('should display code example with proper styling', () => {
//         cy.contains('Example: "Dear ${client_name}, your project ${project_id} is ready."')
//           .should('exist')
//           .should('have.class', 'font-mono')
//           .should('have.class', 'rounded');
//       });

//       it('should have readable contrast for code snippet', () => {
//         cy.contains('Example: "Dear ${client_name}, your project ${project_id} is ready."')
//           .parent()
//           .should('have.css', 'padding')
//           .and('not.equal', '0px');
//       });
//     });

//     describe('Key Features Section', () => {
//       it('should display key features section', () => {
//         cy.contains('h2', 'Key Features').scrollIntoView().should('exist');
//       });

//       it('should display all six feature cards', () => {
//         cy.contains('h3', 'Template Management').should('exist');
//         cy.contains('h3', 'Project Organization').should('exist');
//         cy.contains('h3', 'Auto-Save Drafts').should('exist');
//         cy.contains('h3', 'Document Sharing').should('exist');
//         cy.contains('h3', 'File Management').should('exist');
//         // The 6th feature card
//         cy.get('h3').should('have.length.at.least', 6);
//       });

//       it('should display feature descriptions', () => {
//         cy.contains('Upload, manage, and organize your document templates').should('exist');
//         cy.contains('Create projects to group related documents together').should('exist');
//         cy.contains('Never lose your work!').should('exist');
//       });
//     });

//     describe('Tips & Best Practices Section', () => {
//       it('should display tips section', () => {
//         cy.contains('h2', 'Tips & Best Practices').scrollIntoView().should('exist');
//       });

//       it('should display all four tips with checkmarks', () => {
//         cy.contains('h4', 'Use Consistent Placeholder Names').should('exist');
//         cy.contains('h4', 'Organize with Projects').should('exist');
//         cy.contains('h4', 'Favorite Your Most-Used Templates').should('exist');
//         cy.contains('h4', 'Regular Backups').should('exist');
//       });

//       it('should display checkmark icons for tips', () => {
//         cy.get('section').contains('h2', 'Tips & Best Practices')
//           .parent()
//           .within(() => {
//             cy.contains('✓').should('exist');
//           });
//       });
//     });

//     describe('Troubleshooting Section', () => {
//       it('should display troubleshooting section', () => {
//         cy.contains('h2', 'Troubleshooting').scrollIntoView().should('exist');
//       });

//       it('should display collapsible troubleshooting questions', () => {
//         cy.contains('Why are my placeholders not being replaced?').should('exist');
//         cy.contains('How do I recover a lost draft?').should('exist');
//         cy.contains('The document generation is taking too long').should('exist');
//         cy.contains('How do I delete a document or template?').should('exist');
//         cy.contains('Can I use images in my templates?').should('exist');
//       });

//       it('should expand and collapse troubleshooting details', () => {
//         // Get the details element
//         cy.get('details').first().as('firstQuestion');
        
//         // Click to expand
//         cy.get('@firstQuestion').find('summary').click();
        
//         // Answer should exist after expanding
//         cy.get('@firstQuestion')
//           .should('have.attr', 'open');

//         // Click again to collapse
//         cy.get('@firstQuestion').find('summary').click();
        
//         // Should not have open attribute
//         cy.get('@firstQuestion')
//           .should('not.have.attr', 'open');
//       });
//     });

//     describe('Contact Form Section', () => {
//       it('should display "Need More Help?" section', () => {
//         cy.contains('h3', 'Need More Help?').scrollIntoView().should('exist');
//         cy.contains('our support team is here to help').should('exist');
//       });

//       it('should display contact form with all fields', () => {
//         cy.get('input[name="name"]').scrollIntoView().should('exist');
//         cy.get('input[name="email"]').should('exist');
//         cy.get('textarea[name="message"]').should('exist');
//         cy.contains('button', 'Send Message').should('exist');
//       });

//       it('should have proper labels for form fields', () => {
//         cy.contains('label', 'Your Name').should('exist');
//         cy.contains('label', 'Email Address').should('exist');
//         cy.contains('label', 'Message').should('exist');
//       });

//       it('should have placeholders in form fields', () => {
//         cy.get('input[name="name"]').should('have.attr', 'placeholder');
//         cy.get('input[name="email"]').should('have.attr', 'placeholder');
//         cy.get('textarea[name="message"]').should('have.attr', 'placeholder');
//       });
//     });

//     describe('Page Readability', () => {
//       it('should have proper spacing between sections', () => {
//         cy.get('section').first()
//           .should('have.class', 'mb-12');
//       });

//       it('should have readable text sizes', () => {
//         cy.contains('h1', 'Help & User Guide')
//           .should('have.css', 'font-size');
        
//         cy.contains('h2', 'Getting Started')
//           .should('have.css', 'font-size');
//       });

//       it('should have proper card styling with borders', () => {
//         cy.contains('h3', 'Upload Your Template')
//           .parent()
//           .should('have.class', 'border')
//           .should('have.class', 'rounded-lg');
//       });

//       it('should be scrollable when content overflows', () => {
//         cy.get('main').should('have.css', 'overflow-y', 'auto');
//       });
//     });

//     describe('Dark Mode Support', () => {
//       it('should have dark mode classes on code snippet', () => {
//         cy.contains('Example: "Dear ${client_name}, your project ${project_id} is ready."')
//           .should('have.class', 'dark:bg-slate-800');
//       });
//     });
//   });

//   describe('Accessibility', () => {
//     beforeEach(() => {
//       cy.visit('/help');
//       cy.wait('@authMeHelp');
//     });
//     it('should have form inputs with proper types', () => {
//       cy.get('input[name="email"]').should('have.attr', 'type', 'email');
//       cy.get('input[name="name"]').should('have.attr', 'type', 'text');
//     });
//     it('should have required attributes on form fields', () => {
//       cy.get('input[name="name"]').should('have.attr', 'required');
//       cy.get('input[name="email"]').should('have.attr', 'required');
//       cy.get('textarea[name="message"]').should('have.attr', 'required');
//     });
//   });
// });
