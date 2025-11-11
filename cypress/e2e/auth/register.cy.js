describe('Register Page', () => {
  beforeEach(() => {
    cy.visit('/register');
    cy.pauseForVideo(500);
  });

  it('should display the registration form correctly', () => {
    // Verify page header
    cy.contains('h1', 'Create Account').should('be.visible');
    cy.contains('Sign up to get started').should('be.visible');
    
    // Verify form fields exist
    cy.get('input#username').should('be.visible');
    cy.get('input#email').should('be.visible');
    cy.get('input#password').should('be.visible');
    cy.get('input#confirmPassword').should('be.visible');
    
    // Verify labels
    cy.contains('label', 'Username').should('be.visible');
    cy.contains('label', 'Email').should('be.visible');
    cy.contains('label', 'Password').should('be.visible');
    cy.contains('label', 'Confirm Password').should('be.visible');
    
    // Verify submit button and login link
    cy.get('button[type="submit"]').should('be.visible').and('contain', 'Create Account');
    cy.contains('a', 'Sign in').should('be.visible');
  });

  it('should validate required username field', () => {
    cy.get('button[type="submit"]').click();
    cy.get('input#username:invalid').should('exist');
  });

  it('should validate email format', () => {
    cy.typeSlowly('input#username', 'testuser', 60);
    cy.typeSlowly('input#email', 'invalid-email', 60);
    cy.typeSlowly('input#password', 'password123', 60);
    cy.typeSlowly('input#confirmPassword', 'password123', 60);
    cy.pauseForVideo();
    
    cy.get('button[type="submit"]').click();
    cy.get('input#email:invalid').should('exist');
  });

  it('should validate password confirmation match', () => {
    cy.typeSlowly('input#username', 'testuser', 60);
    cy.typeSlowly('input#email', 'test@example.com', 60);
    cy.typeSlowly('input#password', 'password123', 60);
    cy.typeSlowly('input#confirmPassword', 'differentpassword', 60);
    cy.pauseForVideo();
    
    cy.clickForVideo('button[type="submit"]');
    
    // Error message should appear
    cy.contains('Passwords do not match').should('be.visible');
    cy.url().should('include', '/register');
  });

  it('should show error for existing user', () => {
    cy.typeSlowly('input#username', 'existinguser', 60);
    cy.typeSlowly('input#email', 'existing@example.com', 60);
    cy.typeSlowly('input#password', 'password123', 60);
    cy.typeSlowly('input#confirmPassword', 'password123', 60);
    cy.pauseForVideo();
    
    cy.clickForVideo('button[type="submit"]');
    
    // Verify loading state
    cy.get('button[type="submit"]').should('contain', 'Creating Account...');
    
    // Error message should appear
    cy.contains('Registration failed', { timeout: 10000 }).should('be.visible');
    cy.pauseForVideo(1000);
  });

  // TODO: Enable this test once test database is properly configured
  it.skip('should successfully register a new user', () => {
    // Generate unique credentials
    const timestamp = Date.now();
    const username = `testuser${timestamp}`;
    const email = `test${timestamp}@example.com`;
    
    cy.typeSlowly('input#username', username, 60);
    cy.typeSlowly('input#email', email, 60);
    cy.typeSlowly('input#password', 'securepassword123', 60);
    cy.typeSlowly('input#confirmPassword', 'securepassword123', 60);
    cy.pauseForVideo();
    
    cy.clickForVideo('button[type="submit"]');
    
    // Verify loading state
    cy.get('button[type="submit"]').should('contain', 'Creating Account...');
    cy.get('button[type="submit"]').should('be.disabled');
    
    // Should redirect to verify email page
    cy.url({ timeout: 10000 }).should('include', '/verify-email');
  });

  it('should disable form during submission', () => {
    cy.typeSlowly('input#username', 'testuser', 60);
    cy.typeSlowly('input#email', 'test@example.com', 60);
    cy.typeSlowly('input#password', 'password123', 60);
    cy.typeSlowly('input#confirmPassword', 'password123', 60);
    cy.pauseForVideo();
    
    cy.get('button[type="submit"]').click();
    
    // Verify all inputs are disabled
    cy.get('input#username').should('be.disabled');
    cy.get('input#email').should('be.disabled');
    cy.get('input#password').should('be.disabled');
    cy.get('input#confirmPassword').should('be.disabled');
    cy.get('button[type="submit"]').should('be.disabled');
  });

  it('should navigate to login page', () => {
    cy.clickForVideo('a:contains("Sign in")');
    cy.url().should('include', '/login');
  });

  it('should clear error message on new submission', () => {
    // First attempt with mismatched passwords
    cy.typeSlowly('input#username', 'testuser', 60);
    cy.typeSlowly('input#email', 'test@example.com', 60);
    cy.typeSlowly('input#password', 'password123', 60);
    cy.typeSlowly('input#confirmPassword', 'differentpassword', 60);
    cy.clickForVideo('button[type="submit"]');
    
    // Error should appear
    cy.contains('Passwords do not match').should('be.visible');
    cy.pauseForVideo();
    
    // Fix the password and try again
    cy.get('input#confirmPassword').clear();
    cy.typeSlowly('input#confirmPassword', 'password123', 60);
    cy.pauseForVideo();
    cy.get('button[type="submit"]').click();
    
    // Error should be cleared
    cy.contains('Passwords do not match').should('not.exist');
  });

  it('should allow typing in all fields', () => {
    const username = 'testuser';
    const email = 'test@example.com';
    const password = 'password123';
    
    cy.typeSlowly('input#username', username, 60);
    cy.get('input#username').should('have.value', username);
    
    cy.typeSlowly('input#email', email, 60);
    cy.get('input#email').should('have.value', email);
    
    cy.typeSlowly('input#password', password, 60);
    cy.get('input#password').should('have.value', password);
    
    cy.typeSlowly('input#confirmPassword', password, 60);
    cy.get('input#confirmPassword').should('have.value', password);
  });
});