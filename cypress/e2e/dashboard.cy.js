describe("Dashboard Page", () => {
  const mockDocuments = [
    {
      id: 1,
      userId: 1,
      documentName: "Contract-2024-001.pdf",
      mimeType: "application/pdf",
      fileSize: 102400,
      createdAt: "2025-01-15T10:00:00Z",
    },
    {
      id: 2,
      userId: 1,
      documentName: "Invoice-INV-2024-789.pdf",
      mimeType: "application/pdf",
      fileSize: 204800,
      createdAt: "2025-01-14T14:30:00Z",
    },
    {
      id: 3,
      userId: 1,
      documentName: "Report-Q4-2024.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      fileSize: 153600,
      createdAt: "2025-01-13T09:15:00Z",
    },
  ];

  beforeEach(() => {
    cy.intercept("GET", "**/api/auth/me", {
      statusCode: 200,
      body: {
        user: {
          id: 1,
          email: "test@example.com",
          username: "testuser",
          emailVerified: true,
        },
      },
    }).as("authMe");

    cy.intercept("GET", "**/api/documents/list?limit=5", {
      statusCode: 200,
      body: {
        success: true,
        data: mockDocuments,
      },
    }).as("getDocuments");

    cy.intercept("GET", "**/api/documents/stats", {
      statusCode: 200,
      body: {
        success: true,
        data: {
          totalDocuments: 800,
          completedToday: 156
        },
      },
    }).as("getStats");

    cy.intercept("GET", "**/api/drafts*", {
      statusCode: 200,
      body: {
        success: true,
        data: [],
      },
    }).as("getDrafts");
  });

  it("display the dashboard stats and recent activity", () => {
    cy.visit("/dashboard");
    cy.wait("@authMe");
    cy.wait("@getDocuments");
    cy.wait("@getStats");
    cy.wait("@getDrafts");

    // Check dashboard stats
    cy.contains("Documents Processed")
      .parent()
      .within(() => {
        cy.contains("800").should("be.visible");
      });

    cy.contains("Completed Today")
      .parent()
      .within(() => {
        cy.contains("156").should("be.visible");
      });

    // Check Recent Activity section
    cy.contains("h2", "Recent Activity").should("be.visible");

    // Check that documents are displayed
    cy.contains("Contract-2024-001.pdf").should("be.visible");
    cy.contains("Invoice-INV-2024-789.pdf").should("be.visible");
    cy.contains("Report-Q4-2024.docx").should("be.visible");

    // Check for "Stored" status badges
    cy.contains("span", "Stored").should("exist");

    // Check View All button exists and is clickable
    cy.contains("button", "View All").should("be.visible");
  });

  it("navigates to myDocuments page when View All button is clicked", () => {
    cy.visit("/dashboard");
    cy.wait("@authMe");
    cy.wait("@getDocuments");
    cy.wait("@getDrafts");

    // Click the View All button
    cy.contains("button", "View All").click();

    // Verify navigation to myDocuments page
    cy.url().should("include", "/myDocuments");
  });
});
