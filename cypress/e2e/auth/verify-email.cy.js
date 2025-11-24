describe.skip('Verify Email Page - DISABLED (Azure AD only)', () => {
    beforeEach(() => {
      // Note: This page typically requires user context from registration
      // In a real scenario, we might need to register first or set up context
      cy.visit('/verify-email');
    });
  
    it('should display the verify email form correctly', () => {
      // Verify page elements
      cy.contains('h1', 'Verify Email').should('be.visible');
      cy.contains('Enter the verification code sent to your email').should('be.visible');
      
      // Verify form field
      cy.get('input#verification-code').should('be.visible');
      cy.contains('label', 'Verification Code').should('be.visible');
      
      // Verify buttons
      cy.get('button[type="submit"]').should('be.visible').and('contain', 'Verify');
      cy.contains('button', 'Resend Verification').should('be.visible');
    });
  
    it('should validate required verification code field', () => {
      // Try to submit empty form
      cy.get('button[type="submit"]').click();
      
      // HTML5 validation should prevent submission
      cy.get('input#verification-code:invalid').should('exist');
    });
  
    it.skip('should show error for invalid verification code', () => {
      // Enter invalid code
      cy.get('input#verification-code').type('000000');
      cy.get('button[type="submit"]').click();
      
      // Loading state
      cy.get('button[type="submit"]').should('contain', 'Verifying...');
      cy.get('button[type="submit"]').should('be.disabled');
      
      // Error message should appear
      cy.contains(/verification failed|invalid|error/i, { timeout: 10000 }).should('be.visible');
    });
  
    it('should show error when no user context exists', () => {
      // If no user in context, should show error
      cy.get('input#verification-code').type('123456');
      cy.get('button[type="submit"]').click();
      
      // Should show error about missing user
      cy.contains(/no user found/i, { timeout: 10000 }).should('be.visible');
    });
  
    it.skip('should successfully verify email with valid code', () => {
      // This test assumes user context exists
      // In real scenario, you'd set up the context or chain from registration
      
      // Enter valid code
      cy.get('input#verification-code').type('123456');
      cy.get('button[type="submit"]').click();
      
      // Loading state
      cy.get('button[type="submit"]').should('contain', 'Verifying...');
      cy.get('button[type="submit"]').should('be.disabled');
      
      // Success message should appear (if user context exists)
      cy.contains(/verified successfully|success/i, { timeout: 10000 }).then(($el) => {
        if ($el.length) {
          // Should redirect to login page
          cy.url({ timeout: 10000 }).should('include', '/login');
        }
      });
    });
  
    it.skip('should handle resend verification', () => {
      // Click resend button
      cy.contains('button', 'Resend Verification').click();
      
      // Loading state
      cy.contains('button', 'Sending...').should('be.visible');
      cy.contains('button', 'Sending...').should('be.disabled');
      
      // Message should appear
      cy.contains(/resent|sent|error/i, { timeout: 10000 }).should('be.visible');
    });
  
    it.skip('should disable form during verification submission', () => {
      // Enter code
      cy.get('input#verification-code').type('123456');
      cy.get('button[type="submit"]').click();
      
      // Input and buttons should be disabled
      cy.get('input#verification-code').should('be.disabled');
      cy.get('button[type="submit"]').should('be.disabled');
      cy.contains('button', 'Resend Verification').should('be.disabled');
    });
  
    it.skip('should disable form during resend request', () => {
      // Click resend
      cy.contains('button', 'Resend Verification').click();
      
      // All form elements should be disabled
      cy.get('input#verification-code').should('be.disabled');
      cy.get('button[type="submit"]').should('be.disabled');
      cy.contains('button', 'Sending...').should('be.disabled');
    });
  
    it('should handle focus state correctly', () => {
      // Focus verification code input
      cy.get('input#verification-code').focus();
      cy.get('input#verification-code').should('have.css', 'border-color');
    });
  
    it.skip('should clear error message on new submission', () => {
      // First attempt with invalid code
      cy.get('input#verification-code').type('000000');
      cy.get('button[type="submit"]').click();
      
      // Wait for error (could be invalid code or no user context)
      cy.contains(/verification failed|no user|invalid|error/i, { timeout: 10000 }).should('be.visible');
      
      // Change code and try again
      cy.get('input#verification-code').clear().type('111111');
      cy.get('button[type="submit"]').click();
      
      // Loading state should appear (error cleared)
      cy.get('button[type="submit"]').should('contain', 'Verifying...');
    });
  
    it.skip('should clear messages when switching between verify and resend', () => {
      // Try to verify
      cy.get('input#verification-code').type('000000');
      cy.get('button[type="submit"]').click();
      
      // Wait for error
      cy.contains(/verification failed|no user|invalid|error/i, { timeout: 10000 }).should('be.visible');
      
      // Click resend
      cy.contains('button', 'Resend Verification').click();
      
      // Loading state should appear (previous error cleared)
      cy.contains('button', 'Sending...').should('be.visible');
    });
  
    it('should allow typing in verification code field', () => {
      const code = '123456';
      
      cy.get('input#verification-code').type(code).should('have.value', code);
    });
  
    it('should have placeholder text', () => {
      cy.get('input#verification-code').should('have.attr', 'placeholder', 'Enter verification code');
    });
  
    it('should handle hover effects on buttons', () => {
      // Hover over verify button
      cy.get('button[type="submit"]').trigger('mouseenter');
      cy.get('button[type="submit"]').should('have.css', 'opacity');
      
      // Hover over resend button
      cy.contains('button', 'Resend Verification').trigger('mouseenter');
      cy.contains('button', 'Resend Verification').should('have.css', 'opacity');
    });
  
    it('should display both buttons with different styles', () => {
      // Verify both buttons exist and are styled differently
      cy.get('button[type="submit"]').should('have.css', 'background-color');
      cy.contains('button', 'Resend Verification').should('have.css', 'background-color');
      
      // They should have different background colors
      let primaryBg, secondaryBg;
      
      cy.get('button[type="submit"]').then(($btn) => {
        primaryBg = $btn.css('background-color');
      });
      
      cy.contains('button', 'Resend Verification').then(($btn) => {
        secondaryBg = $btn.css('background-color');
        expect(primaryBg).to.not.equal(secondaryBg);
      });
    });
  });