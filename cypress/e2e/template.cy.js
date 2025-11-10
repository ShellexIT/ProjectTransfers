describe('Template page test', () => {
    const stubbedTemplates = [
        {
          name: '01-XXXXX 00 00 00 RévX - Page couverture.docx',
          path: 'DEV-001_Devis_bâtiment/1-Généralités/01-XXXXX 00 00 00 RévX - Page couverture.docx',
          size: 540337,
          size_formatted: '527.67 KB',
          last_modified: '2025-11-01T15:54:16.828871Z',
          language: 'french',
          file_type: 'docx',
        },
        {
          name: '01-XXXXX 00 01 07 RévX - Page des sceaux et des signatures.docx',
          path: 'DEV-001_Devis_bâtiment/1-Généralités/01-XXXXX 00 01 07 RévX - Page des sceaux et des signatures.docx',
          size: 28886,
          size_formatted: '28.21 KB',
          last_modified: '2025-11-01T15:54:16.829292Z',
          language: 'french',
          file_type: 'docx',
        },
        {
          name: '01-XXXXX 00 01 10 RévX - Table des matières.docx',
          path: 'DEV-001_Devis_bâtiment/1-Généralités/01-XXXXX 00 01 10 RévX - Table des matières.docx',
          size: 44439,
          size_formatted: '43.40 KB',
          last_modified: '2025-11-01T15:54:16.829705Z',
          language: 'french',
          file_type: 'docx',
        },
        {
          name: '01-XXXXX 01 00 00 RevX Séparateur Division 01.docx',
          path: 'DEV-001_Devis_bâtiment/1-Généralités/01-XXXXX 01 00 00 RevX Séparateur Division 01.docx',
          size: 22818,
          size_formatted: '22.28 KB',
          last_modified: '2025-11-01T15:54:16.830009Z',
          language: 'french',
          file_type: 'docx',
        },
        {
          name: '01-XXXXX 01 11 00 RévX - Sommaire des travaux.docx',
          path: 'DEV-001_Devis_bâtiment/1-Généralités/01-XXXXX 01 11 00 RévX - Sommaire des travaux.docx',
          size: 42706,
          size_formatted: '41.71 KB',
          last_modified: '2025-11-01T15:54:16.830415Z',
          language: 'french',
          file_type: 'docx',
        },
        {
          name: '01-XXXXX 01 14 00 RévX - Restrictions visant les travaux.docx',
          path: 'DEV-001_Devis_bâtiment/1-Généralités/01-XXXXX 01 14 00 RévX - Restrictions visant les travaux.docx',
          size: 33266,
          size_formatted: '32.49 KB',
          last_modified: '2025-11-01T15:54:16.830769Z',
          language: 'french',
          file_type: 'docx',
        },
        {
          name: '01-XXXXX 01 33 00 RévX - Documents_échantillons à soumettre.docx',
          path: 'DEV-001_Devis_bâtiment/1-Généralités/01-XXXXX 01 33 00 RévX - Documents_échantillons à soumettre.docx',
          size: 36062,
          size_formatted: '35.22 KB',
          last_modified: '2025-11-01T15:54:16.831154Z',
          language: 'french',
          file_type: 'docx',
        },
        {
          name: '01-XXXXX 01 35 29.06 RévX - Santé et sécurité.docx',
          path: 'DEV-001_Devis_bâtiment/1-Généralités/01-XXXXX 01 35 29.06 RévX - Santé et sécurité.docx',
          size: 32931,
          size_formatted: '32.16 KB',
          last_modified: '2025-11-01T15:54:16.831508Z',
          language: 'french',
          file_type: 'docx',
        },
        {
          name: '01-XXXXX 01 61 00 RévX - Exigences générales concernant les produits.docx',
          path: 'DEV-001_Devis_bâtiment/1-Généralités/01-XXXXX 01 61 00 RévX - Exigences générales concernant les produits.docx',
          size: 37815,
          size_formatted: '36.93 KB',
          last_modified: '2025-11-01T15:54:16.831889Z',
          language: 'french',
          file_type: 'docx',
        },
        {
          name: '01-XXXXX 01 74 00 RévX - Nettoyage.docx',
          path: 'DEV-001_Devis_bâtiment/1-Généralités/01-XXXXX 01 74 00 RévX - Nettoyage.docx',
          size: 32316,
          size_formatted: '31.56 KB',
          last_modified: '2025-11-01T15:54:16.832215Z',
          language: 'french',
          file_type: 'docx',
        },
        {
          name: '01-XXXXX 01 77 00 RévX - Achèvement des travaux.docx',
          path: 'DEV-001_Devis_bâtiment/1-Généralités/01-XXXXX 01 77 00 RévX - Achèvement des travaux.docx',
          size: 32997,
          size_formatted: '32.22 KB',
          last_modified: '2025-11-01T15:54:16.832560Z',
          language: 'french',
          file_type: 'docx',
        },

        {
            name: 'XXX-XX 02 Rev0 Table of contents.docx',
            path: 'DEV-002A_Tender_general_English/1-General/XXX-XX 02 Rev0 Table of contents.docx',
            size: 32041,
            size_formatted: '31.29 KB',
            last_modified: '2025-11-01T15:54:16.935637Z',
            language: 'english',
            file_type: 'docx',
          },
          {
            name: 'XXX-XX 03 Rev0 Section 1 separator.docx',
            path: 'DEV-002A_Tender_general_English/1-General/XXX-XX 03 Rev0 Section 1 separator.docx',
            size: 31471,
            size_formatted: '30.73 KB',
            last_modified: '2025-11-01T15:54:16.936033Z',
            language: 'english',
            file_type: 'docx',
          },
      ];
      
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
    
        cy.intercept('GET', '**/data-fetching-api/templates*', {
          statusCode: 200,
          body: {
            templates: stubbedTemplates,
            count: stubbedTemplates.length,
            message: 'Templates fetched',
          },
        }).as('templates');
    
        cy.visit('/templates');
        cy.wait('@authMe');
        cy.wait('@templates');
      });

      it('switch between All and Saved tabs', () => {
        cy.contains('button', 'Saved').click();
        cy.contains('button', 'Saved').should('have.class', 'text-(--tab-highlight)');
        cy.contains('button', 'All').should('not.have.class', 'text-(--tab-highlight)');
        cy.contains('button', 'All').click();
        cy.contains('button', 'All').should('have.class', 'text-(--tab-highlight)');
        cy.contains('button', 'Saved').should('not.have.class', 'text-(--tab-highlight)');
      });

      it('switch between template types', () => {
        cy.get('select').select('Quotes').should('have.value', 'quotes');
        cy.get('select').select('Invoice').should('have.value', 'invoices');
      });

      it('display the total number of templates', () => {
        cy.contains('p', '13 template files available').should('be.visible');
      });
      /*
      it('renders the templates on the table', () => {
        cy.get('tbody tr').should('have.length', 10);
        cy.contains('td', '01-XXXXX 00 00 00 RévX - Page couverture.docx').should('be.visible');
        cy.contains('td', '01-XXXXX 01 74 00 RévX - Nettoyage.docx').should('be.visible');
      });


      it('should browse through the templates with next and previous buttons', () => {
        cy.contains('button', 'Next').should('not.be.disabled').click();

        cy.get('tbody tr').should('have.length', stubbedTemplates.length % 10 || 10);
        cy.contains('td', '01-XXXXX 01 77 00 RévX - Achèvement des travaux.docx').should('be.visible');
        cy.contains('td', '01-XXXXX 00 00 00 RévX - Page couverture.docx').should('not.exist');

        cy.contains('button', 'Previous').should('not.be.disabled').click();
        cy.contains('td', '01-XXXXX 00 00 00 RévX - Page couverture.docx').should('be.visible');
      });
      */
});