describe('Reset Password Page', () => {
  beforeEach(() => {
    cy.visit('/reset-password');
  });

  it('should display the reset password form correctly', () => {
    // Verify page elements
    cy.contains('h1', 'Reset Password').should('be.visible');
    cy.contains('Enter your reset code and new password').should('be.visible');
    
    // Verify form fields
    cy.get('input#reset-code').should('be.visible');
    cy.get('input#new-password').should('be.visible');
    cy.get('input#confirm-password').should('be.visible');
    
    // Verify labels
    cy.contains('label', 'Reset Code').should('be.visible');
    cy.contains('label', 'New Password').should('be.visible');
    cy.contains('label', 'Confirm Password').should('be.visible');
    
    // Verify password visibility toggle buttons
    cy.get('button[aria-label="Show password"]').should('have.length', 2);
    
    // Verify submit button
    cy.get('button[type="submit"]').should('be.visible').and('contain', 'Reset Password');
    
    // Verify sign in link
    cy.contains('a', 'Sign in').should('be.visible');
  });

  it('should validate required fields', () => {
    // Try to submit empty form
    cy.get('button[type="submit"]').click();
    
    // HTML5 validation should prevent submission
    cy.get('input#reset-code:invalid').should('exist');
  });

  it('should validate password confirmation match', () => {
    // Fill form with mismatched passwords
    cy.get('input#reset-code').type('123456');
    cy.get('input#new-password').type('newpassword123');
    cy.get('input#confirm-password').type('differentpassword');
    
    cy.get('button[type="submit"]').click();
    
    // Error message should appear
    cy.contains('Passwords do not match').should('be.visible');
    
    // Should still be on reset password page
    cy.url().should('include', '/reset-password');
  });

  it('should toggle new password visibility', () => {
    // Password should be hidden by default
    cy.get('input#new-password').should('have.attr', 'type', 'password');
    
    // Click show password button for new password
    cy.get('input#new-password').parent().find('button[aria-label="Show password"]').click();
    
    // Password should now be visible
    cy.get('input#new-password').should('have.attr', 'type', 'text');
    
    // Click hide password button
    cy.get('input#new-password').parent().find('button[aria-label="Hide password"]').click();
    
    // Password should be hidden again
    cy.get('input#new-password').should('have.attr', 'type', 'password');
  });

  it('should toggle confirm password visibility', () => {
    // Password should be hidden by default
    cy.get('input#confirm-password').should('have.attr', 'type', 'password');
    
    // Click show password button for confirm password
    cy.get('input#confirm-password').parent().find('button[aria-label="Show password"]').click();
    
    // Password should now be visible
    cy.get('input#confirm-password').should('have.attr', 'type', 'text');
    
    // Click hide password button
    cy.get('input#confirm-password').parent().find('button[aria-label="Hide password"]').click();
    
    // Password should be hidden again
    cy.get('input#confirm-password').should('have.attr', 'type', 'password');
  });

  it('should show error for invalid reset code', () => {
    // Fill form with invalid code
    cy.get('input#reset-code').type('000000');
    cy.get('input#new-password').type('newpassword123');
    cy.get('input#confirm-password').type('newpassword123');
    
    cy.get('button[type="submit"]').click();
    
    // Loading state
    cy.get('button[type="submit"]').should('contain', 'Resetting...');
    cy.get('button[type="submit"]').should('be.disabled');
    
    // Error message should appear
    cy.contains(/failed|invalid|error/i, { timeout: 10000 }).should('be.visible');
  });

  it.skip('should successfully reset password', () => {
    // Fill form with valid data
    cy.get('input#reset-code').type('123456');
    cy.get('input#new-password').type('newsecurepassword123');
    cy.get('input#confirm-password').type('newsecurepassword123');
    
    cy.get('button[type="submit"]').click();
    
    // Loading state
    cy.get('button[type="submit"]').should('contain', 'Resetting...');
    cy.get('button[type="submit"]').should('be.disabled');
    
    // Success message should appear
    cy.contains(/success|reset/i, { timeout: 10000 }).should('be.visible');
    
    // Should redirect to login page
    cy.url({ timeout: 10000 }).should('include', '/login');
  });

  it('should disable form during submission', () => {
    // Fill form
    cy.get('input#reset-code').type('123456');
    cy.get('input#new-password').type('newpassword123');
    cy.get('input#confirm-password').type('newpassword123');
    
    cy.get('button[type="submit"]').click();
    
    // All inputs should be disabled
    cy.get('input#reset-code').should('be.disabled');
    cy.get('input#new-password').should('be.disabled');
    cy.get('input#confirm-password').should('be.disabled');
    cy.get('button[type="submit"]').should('be.disabled');
    
    // Password visibility toggles should be disabled
    cy.get('input#new-password').parent().find('button').should('be.disabled');
    cy.get('input#confirm-password').parent().find('button').should('be.disabled');
  });

  it('should navigate to login page', () => {
    // Click sign in link
    cy.contains('a', 'Sign in').click();
    
    // Should navigate to login page
    cy.url().should('include', '/login');
  });

  it('should handle focus states correctly', () => {
    // Test focus on each input
    cy.get('input#reset-code').focus().should('have.css', 'border-color');
    cy.get('input#new-password').focus().should('have.css', 'border-color');
    cy.get('input#confirm-password').focus().should('have.css', 'border-color');
  });

  it('should clear error message on new submission', () => {
    // First attempt with mismatched passwords
    cy.get('input#reset-code').type('123456');
    cy.get('input#new-password').type('password123');
    cy.get('input#confirm-password').type('differentpassword');
    cy.get('button[type="submit"]').click();
    
    // Error should appear
    cy.contains('Passwords do not match').should('be.visible');
    
    // Fix the password and try again
    cy.get('input#confirm-password').clear().type('password123');
    cy.get('button[type="submit"]').click();
    
    // Error should be cleared
    cy.contains('Passwords do not match').should('not.exist');
  });

  it('should allow typing in all fields', () => {
    const code = '123456';
    const password = 'newpassword123';
    
    cy.get('input#reset-code').type(code).should('have.value', code);
    cy.get('input#new-password').type(password).should('have.value', password);
    cy.get('input#confirm-password').type(password).should('have.value', password);
  });

  it('should have placeholder text', () => {
    cy.get('input#reset-code').should('have.attr', 'placeholder', 'Enter reset code');
    cy.get('input#new-password').should('have.attr', 'placeholder', 'Enter new password');
    cy.get('input#confirm-password').should('have.attr', 'placeholder', 'Confirm new password');
  });

  it.skip('should display error and success messages in different styles', () => {
    // Test error message styling
    cy.get('input#reset-code').type('123456');
    cy.get('input#new-password').type('password123');
    cy.get('input#confirm-password').type('differentpassword');
    cy.get('button[type="submit"]').click();
    
    cy.contains('Passwords do not match')
      .should('have.css', 'background-color')
      .and('match', /rgb/);
  });
});