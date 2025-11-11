  describe('Request Password Reset Page', () => {
  beforeEach(() => {
    cy.visit('/forgot-password');
    cy.pauseForVideo(500);
  });

  it('should display the password reset request form correctly', () => {
    // Verify page header
    cy.contains('h1', 'Reset Password').should('be.visible');
    cy.contains('Enter your email to receive reset instructions').should('be.visible');
    
    // Verify form field
    cy.get('input#email').should('be.visible');
    cy.contains('label', 'Email').should('be.visible');
    
    // Verify submit button and sign in link
    cy.get('button[type="submit"]').should('be.visible').and('contain', 'Send Reset Instructions');
    cy.contains('a', 'Sign in').should('be.visible');
  });

  it('should validate required email field', () => {
    cy.get('button[type="submit"]').click();
    cy.get('input#email:invalid').should('exist');
  });

  it('should validate email format', () => {
    cy.typeSlowly('input#email', 'invalid-email', 60);
    cy.pauseForVideo();
    cy.get('button[type="submit"]').click();
    cy.get('input#email:invalid').should('exist');
  });

  it('should show error for non-existent email', () => {
    cy.typeSlowly('input#email', 'nonexistent@example.com', 60);
    cy.pauseForVideo();
    
    cy.clickForVideo('button[type="submit"]');
    
    // Verify loading state
    cy.get('button[type="submit"]').should('contain', 'Sending...');
    cy.get('button[type="submit"]').should('be.disabled');
    
    // Error message should appear
    cy.contains('Failed to request password reset', { timeout: 10000 }).should('be.visible');
    cy.pauseForVideo(1000);
  });

  // TODO: Enable this test once test database is properly configured
  it.skip('should successfully send reset instructions', () => {
    cy.typeSlowly('input#email', 'testuser@example.com', 60);
    cy.pauseForVideo();
    
    cy.clickForVideo('button[type="submit"]');
    
    // Verify loading state
    cy.get('button[type="submit"]').should('contain', 'Sending...');
    cy.get('button[type="submit"]').should('be.disabled');
    
    // Success message should appear
    cy.contains('Password reset instructions sent', { timeout: 10000 }).should('be.visible');
    cy.pauseForVideo(1000);
    
    // Should redirect to reset password page
    cy.url({ timeout: 10000 }).should('include', '/reset-password');
  });

  it('should disable form during submission', () => {
    cy.typeSlowly('input#email', 'testuser@example.com', 60);
    cy.pauseForVideo();
    
    cy.get('button[type="submit"]').click();
    
    // Input and button should be disabled
    cy.get('input#email').should('be.disabled');
    cy.get('button[type="submit"]').should('be.disabled');
  });

  it('should navigate to login page', () => {
    cy.clickForVideo('a:contains("Sign in")');
    cy.url().should('include', '/login');
  });

  it('should clear error message on new submission', () => {
    // First attempt with non-existent email
    cy.typeSlowly('input#email', 'nonexistent@example.com', 60);
    cy.clickForVideo('button[type="submit"]');
    
    // Wait for error
    cy.contains('Failed to request password reset', { timeout: 10000 }).should('be.visible');
    cy.pauseForVideo();
    
    // Change email and try again
    cy.get('input#email').clear();
    cy.typeSlowly('input#email', 'another@example.com', 60);
    cy.pauseForVideo();
    cy.get('button[type="submit"]').click();
    
    // Loading state should appear (error cleared)
    cy.get('button[type="submit"]').should('contain', 'Sending...');
  });

  it('should allow typing in email field', () => {
    const email = 'test@example.com';
    cy.typeSlowly('input#email', email, 60);
    cy.get('input#email').should('have.value', email);
  });
});

