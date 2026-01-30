describe('Login Page', () => {
  // Valid credentials for testing
  const VALID_EMAIL = 'admin@admin.com';
  const VALID_PASSWORD = 'adminsoen490';
  const INVALID_EMAIL = 'wrong@example.com';
  const INVALID_PASSWORD = 'wrongpassword';

  beforeEach(() => {
    cy.intercept('GET', '**/api/auth/me', {
      statusCode: 401,
      body: { error: 'Unauthorized' },
    }).as('authMe');
    cy.visit('/login');
    cy.wait('@authMe');
    cy.pauseForVideo(500);
  });

  it('should display the login form correctly', () => {
    // Verify page header
    cy.contains('h1', 'Welcome Back').should('be.visible');
    cy.contains('Sign in to your account').should('be.visible');
    
    // Verify Microsoft sign-in button
    cy.contains('button', 'Sign in with Microsoft').should('be.visible');
    
    // Verify form fields exist
    cy.get('input[type="email"]').should('be.visible');
    cy.get('input[type="password"]').should('be.visible');
    
    // Verify navigation links
    cy.contains('a', 'Forgot password?').should('be.visible');
    
    // Verify submit button
    cy.get('button[type="submit"]').should('be.visible').and('contain', 'Sign in');
  });

  it('should validate required email field', () => {
    cy.get('button[type="submit"]').click();
    cy.get('input[type="email"]:invalid').should('exist');
  });

  it('should validate email format', () => {
    cy.typeSlowly('input[type="email"]', 'invalid-email', 60);
    cy.typeSlowly('input[type="password"]', 'password123', 60);
    cy.pauseForVideo();
    cy.get('button[type="submit"]').click();
    cy.get('input[type="email"]:invalid').should('exist');
  });

  it('should handle invalid credentials', () => {
    // Enter invalid credentials
    cy.typeSlowly('input[type="email"]', INVALID_EMAIL, 60);
    cy.typeSlowly('input[type="password"]', INVALID_PASSWORD, 60);
    cy.pauseForVideo();
    
    // Submit form
    cy.clickForVideo('button[type="submit"]');
    
    // Verify loading state
    cy.get('button[type="submit"]').should('contain', 'Signing in...').and('be.disabled');
    
    // Verify error message appears
    cy.contains('Login failed', { timeout: 10000 }).should('be.visible');
    cy.pauseForVideo(1000);
  });

  // TODO: Enable this test once test database is properly seeded with admin user
  it.skip('should successfully login with valid credentials', () => {
    // Intercept the login API call to see what's happening
    cy.intercept('POST', '**/api/auth/login').as('loginRequest');
    
    // Enter valid credentials
    cy.typeSlowly('input[type="email"]', VALID_EMAIL, 60);
    cy.typeSlowly('input[type="password"]', VALID_PASSWORD, 60);
    cy.pauseForVideo();
    
    // Submit form
    cy.clickForVideo('button[type="submit"]');
    
    // Wait for the API call and log the response
    cy.wait('@loginRequest').then((interception) => {
      cy.log('Login Response Status:', interception.response.statusCode);
      cy.log('Login Response Body:', JSON.stringify(interception.response.body));
      
      // If login fails, capture what the error is
      if (interception.response.statusCode !== 200) {
        cy.screenshot('login-failed');
      }
    });
    
    // Take a screenshot to see what's on the page
    cy.screenshot('after-login-attempt');
    
    // Wait a bit and check what's actually displayed
    cy.wait(2000);
    
    // Log what's visible on the page
    cy.get('body').then($body => {
      const bodyText = $body.text();
      cy.log('Page content:', bodyText);
      
      if (bodyText.includes('successfully logged in')) {
        cy.contains('You have successfully logged in!').should('be.visible');
        cy.pauseForVideo(1000);
        cy.url({ timeout: 10000 }).should('eq', Cypress.config().baseUrl + '/');
      } else if (bodyText.includes('Login failed') || bodyText.includes('Invalid')) {
        cy.log('ERROR: Login failed - credentials may be incorrect or user does not exist');
        cy.screenshot('login-error-message');
        // Fail with helpful message
        throw new Error('Login failed: Check if admin@admin.com exists in test database with password: adminsoen490');
      } else {
        cy.log('ERROR: Unexpected state - no success or error message found');
        cy.screenshot('unexpected-state');
        throw new Error('Unexpected state after login attempt. Check screenshots.');
      }
    });
  });

  it('should navigate to forgot password page', () => {
    cy.clickForVideo('a:contains("Forgot password?")');
    cy.url().should('include', '/forgot-password');
  });

  it.skip('should navigate to register page - DISABLED (Azure AD only)', () => {
    // Registration is disabled in favor of Azure AD authentication
    cy.clickForVideo('a:contains("Sign up")');
    cy.url().should('include', '/register');
  });

  it('should disable form inputs during submission', () => {
    cy.typeSlowly('input[type="email"]', VALID_EMAIL, 60);
    cy.typeSlowly('input[type="password"]', VALID_PASSWORD, 60);
    cy.pauseForVideo();
    
    cy.get('button[type="submit"]').click();
    
    // Verify all inputs are disabled during submission
    cy.get('input[type="email"]').should('be.disabled');
    cy.get('input[type="password"]').should('be.disabled');
    cy.get('button[type="submit"]').should('be.disabled');
  });

  it('should clear previous errors on new submission', () => {
    // First attempt with invalid credentials
    cy.typeSlowly('input[type="email"]', INVALID_EMAIL, 60);
    cy.typeSlowly('input[type="password"]', INVALID_PASSWORD, 60);
    cy.clickForVideo('button[type="submit"]');
    
    // Wait for error message
    cy.contains('Login failed', { timeout: 10000 }).should('be.visible');
    cy.pauseForVideo();
    
    // Clear and enter new credentials
    cy.get('input[type="email"]').clear();
    cy.typeSlowly('input[type="email"]', 'another@example.com', 60);
    cy.get('input[type="password"]').clear();
    cy.typeSlowly('input[type="password"]', 'anotherpassword', 60);
    cy.pauseForVideo();
    
    // Submit again
    cy.get('button[type="submit"]').click();
    
    // Verify error is cleared and loading state is shown
    cy.get('button[type="submit"]').should('contain', 'Signing in...');
  });
});