const { count } = require("console");

describe("Documents page test", () => {
  const templatesResponse = {
    templates: [
      {
        name: "Project Template 01.docx",
        path: "Projects/Project Template 01.docx",
        size: 102400,
        size_formatted: "100 KB",
        last_modified: "2025-01-01T10:00:00Z",
        language: "english",
        file_type: "quote",
      },
      {
        name: "Project Template 02.docx",
        path: "Projects/Project Template 02.docx",
        size: 112640,
        size_formatted: "110 KB",
        last_modified: "2025-01-02T10:00:00Z",
        language: "english",
        file_type: "quote",
      },
      {
        name: "Client Agreement 03.docx",
        path: "Agreements/Client Agreement 03.docx",
        size: 122880,
        size_formatted: "120 KB",
        last_modified: "2025-01-03T10:00:00Z",
        language: "english",
        file_type: "contract",
      },
      {
        name: "Project Template 04.docx",
        path: "Projects/Project Template 04.docx",
        size: 133120,
        size_formatted: "130 KB",
        last_modified: "2025-01-04T10:00:00Z",
        language: "english",
        file_type: "quote",
      },
      {
        name: "Operations Manual 05.docx",
        path: "Manuals/Operations Manual 05.docx",
        size: 143360,
        size_formatted: "140 KB",
        last_modified: "2025-01-05T10:00:00Z",
        language: "english",
        file_type: "report",
      },
      {
        name: "Project Template 06.docx",
        path: "Projects/Project Template 06.docx",
        size: 153600,
        size_formatted: "150 KB",
        last_modified: "2025-01-06T10:00:00Z",
        language: "english",
        file_type: "quote",
      },
      {
        name: "Vendor Contract 07.docx",
        path: "Contracts/Vendor Contract 07.docx",
        size: 163840,
        size_formatted: "160 KB",
        last_modified: "2025-01-07T10:00:00Z",
        language: "english",
        file_type: "contract",
      },
      {
        name: "Project Template 08.docx",
        path: "Projects/Project Template 08.docx",
        size: 174080,
        size_formatted: "170 KB",
        last_modified: "2025-01-08T10:00:00Z",
        language: "english",
        file_type: "quote",
      },
      {
        name: "Monthly Report 09.docx",
        path: "Reports/Monthly Report 09.docx",
        size: 184320,
        size_formatted: "180 KB",
        last_modified: "2025-01-09T10:00:00Z",
        language: "english",
        file_type: "report",
      },
      {
        name: "Project Template 10.docx",
        path: "Projects/Project Template 10.docx",
        size: 194560,
        size_formatted: "190 KB",
        last_modified: "2025-01-10T10:00:00Z",
        language: "english",
        file_type: "quote",
      },
      {
        name: "Service Proposal 11.docx",
        path: "Proposals/Service Proposal 11.docx",
        size: 204800,
        size_formatted: "200 KB",
        last_modified: "2025-01-11T10:00:00Z",
        language: "english",
        file_type: "proposal",
      },
      {
        name: "Project Template 12.docx",
        path: "Projects/Project Template 12.docx",
        size: 215040,
        size_formatted: "210 KB",
        last_modified: "2025-01-12T10:00:00Z",
        language: "english",
        file_type: "quote",
      },
    ],
    count: 12,
    message: "Templates fetched",
  };

  //response used as 'response.data.data' for archived documents API call

  const templateSize = "x".repeat(2048);

  beforeEach(() => {
    cy.intercept("GET", "**/api/auth/me", {
      statusCode: 200,
      body: {
        user: {
          id: 1,
          email: "", // add email here
          username: "", // add username here
          emailVerified: true,
        },
      },
    }).as("authMe");

    // cy.intercept('GET', '**/data-fetching-api/health', {
    //   statusCode: 200,
    //   body: {
    //     status: 'ok',
    //     service: 'template-api',
    //     version: '1.0.0',
    //     timestamp: '2025-01-01T00:00:00Z',
    //   },
    // }).as('templatesHealth');

    cy.intercept("GET", "**/data-fetching/templates*", {
      statusCode: 200,
      body: templatesResponse,
    }).as("templatesList");

    cy.intercept("GET", "**/data-fetching-api/templates/*", (req) => {
      req.reply({
        statusCode: 200,
        body: templateSize,
        headers: {
          "content-type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "content-length": `${templateSize.length}`,
        },
      });
    }).as("downloadTemplate");

    cy.intercept("POST", "**/document-creation/document/create", (req) => {
      req.reply({
        statusCode: 200,
        body: templateSize,
        headers: {
          "content-type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "content-length": `${templateSize.length}`,
        },
      });
    }).as("createDocument");

    cy.intercept("GET", "**/api/documents/archived*", {
      statusCode: 200,
      body: {
        success: true,
        data: [
          {
            id: 101,
            userId: 1,
            documentName: "Archived Document 1.docx",
            mimeType:
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            fileSize: 204800,
            createdAt: "2024-12-01T12:00:00Z",
            archived: true,
            archivedAt: "2025-01-10T12:00:00Z",
            isCompressed: true,
          },
          {
            id: 102,
            userId: 1,
            documentName: "Archived Document 2.docx",
            mimeType:
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            fileSize: 307200,
            createdAt: "2024-12-05T15:30:00Z",
            archived: true,
            archivedAt: "2025-01-12T09:45:00Z",
            isCompressed: false,
          },
        ],
      },
    }).as("archivedDocuments");

    cy.intercept("GET", "**/api/documents/list*", {
      statusCode: 200,
      body: {
        success: true,
        data: [
          {
            id: 201,
            userId: 1,
            documentName: "Project Proposal.docx",
            mimeType:
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            fileSize: 512000,
            createdAt: "2025-01-05T10:00:00Z",
            permission: "owner",
          },
          {
            id: 202,
            userId: 3,
            documentName: "Client Contract.docx",
            mimeType:
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            fileSize: 256000,
            createdAt: "2025-01-07T14:30:00Z",
            permission: "viewer",
          },
        ],
      },
    }).as("documentsList");

    cy.intercept("GET", "**/api/documents/shared*", {
      statusCode: 200,
      body: {
        success: true,
        data: [
          {
            id: 202,
            userId: 3,
            documentName: "Client Contract.docx",
            mimeType:
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            fileSize: 256000,
            createdAt: "2025-01-07T14:30:00Z",
            permission: "viewer",
          },
        ],
      },
    }).as("sharedDocuments");

    cy.intercept("GET", "**/api/project-folders", {
      statusCode: 200,
      body: {
        success: true,
        data: [
          {
            id: 1,
            name: "General",
            description: "Default project for documents",
            isDefault: true,
            createdAt: "2025-01-01T00:00:00Z",
            updatedAt: "2025-01-01T00:00:00Z",
            documentCount: 0,
          },
        ],
      },
    }).as("projectFolders");

    cy.intercept("POST", "**/api/project-folders", (req) => {
      req.reply({
        statusCode: 201,
        body: {
          success: true,
          data: {
            id: 2,
            name: req.body?.name || "Test Project",
            description: req.body?.description ?? null,
            isDefault: false,
            createdAt: "2025-01-02T00:00:00Z",
            updatedAt: "2025-01-02T00:00:00Z",
            documentCount: 0,
          },
        },
      });
    }).as("createProject");

    cy.intercept("GET", "**/api/data-fetching/health", {
      statusCode: 200,
      body: {
        status: "ok",
        service: "data-fetching-api",
        version: "1.0.0",
        timestamp: "2025-01-01T00:00:00Z",
      },
    }).as("dataFetchingHealth");

    cy.intercept("GET", "**/api/data-fetching/templates/*", (req) => {
      // If the request is specifically for Project Template 06, return placeholder metadata
      if (req.url && req.url.includes("Project%20Template%2006.docx")) {
        req.reply({
          statusCode: 200,
          body: {
            placeholder_data: {
              placeholders: [
                "ClientName",
                "ProjectDate",
                "Project Number",
                "Creator Name",
              ],
            },
            message: "Placeholder data fetched",
          },
        });
      } else {
        // For other templates return binary-like response handled elsewhere
        req.reply({ statusCode: 200, body: templateSize });
      }
    }).as("placeholderDataFetch");

    cy.intercept("POST", "/api/data-fetching/extract-placeholders", (req) => {
      req.reply({
        statusCode: 200,
        body: {
          placeholders: [
            "ClientName",
            "Month_Full",
            "Year",
            "Project Number",
            "Creator Name",
          ],
          message: "Placeholders extracted successfully",
          count: 4,
        },
      });
    }).as("extractPlaceholders");

    cy.intercept("POST", "api/drafts", (req) => {
      req.reply({
        statusCode: 201,
        body: {
          success: true,
          data: {
            id: 301,
            documentId: 201,
            userId: 1,
            content: "",
            createdAt: "2025-01-15T10:00:00Z",
            updatedAt: new Date().toISOString(),
          },
        },
      });
    }).as("createDraft");

    cy.intercept(
      "GET",
      "**/api/data-fetching/templates/Project%20Template%2006.docx",
      {
        statusCode: 200,
        body: templateSize,
        headers: {
          "content-type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "content-length": `${templateSize.length}`,
        },
      },
    ).as("downloadTemplateFinal");
  });

  it("allows typing in the documents search bar", () => {
    cy.visit("/myDocuments");
    cy.wait("@authMe");

    cy.get('input[placeholder="Search through your projects..."]')
      .should("be.visible")
      .type("Project Test")
      .should("have.value", "Project Test");
  });

  it("lets the user pick different file types", () => {
    cy.visit("/myDocuments");
    cy.wait("@authMe");

    cy.get("select")
      .should("be.visible")
      .select("docx")
      .should("have.value", "docx");

    cy.get("select").select("folder").should("have.value", "folder");
  });

  it("shows the New button", () => {
    cy.visit("/myDocuments");
    cy.wait("@authMe");

    cy.contains("button", "New")
      .should("be.visible")
      .and("not.be.disabled")
      .click();

    cy.contains("button", "Create New Project").should("be.visible");
    cy.contains("button", "Create New Document").should("be.visible");
  });

  it("allows creating a new project from the documents page", () => {
    cy.visit("/myDocuments");
    cy.wait("@authMe");

    cy.contains("button", "New").should("be.visible").click();

    cy.contains("button", "Create New Project").should("be.visible");
    cy.contains("button", "Create New Document").should("be.visible");

    cy.contains("button", "Create New Project").click();

    cy.contains("h2", "Create New Project").should("be.visible");
    cy.get('input[placeholder="Enter project name"]').should("be.visible");

    cy.contains("button", "Create").should("be.visible").and("be.disabled");

    cy.contains("button", "Cancel").click();
    cy.contains("h2", "Create New Project").should("not.exist");

    cy.contains("button", "New").click();
    cy.contains("button", "Create New Project").click();
    cy.get('input[placeholder="Enter project name"]').type("Test Project");

    cy.contains("button", "Create")
      .should("be.visible")
      .and("not.be.disabled")
      .click();
    cy.wait("@createProject");
    cy.contains("h2", "Create New Project").should("not.exist");
    cy.contains("span", "Test Project", { timeout: 3000 }).should("be.visible");
  });

  it("completes the document creation process", () => {
    cy.visit("/myDocuments");
    cy.wait("@authMe");

    cy.contains("button", "New").click();
    cy.contains("button", "Create New Project").click();
    cy.get('input[placeholder="Enter project name"]').type("Test Project");
    cy.contains("button", "Create").click();
    cy.contains("span", "Test Project", { timeout: 3000 }).should("be.visible");

    cy.startDocumentCreation("Projects");
    cy.contains("span", "Project Template 06.docx")
      .should("be.visible")
      .click();
    cy.contains("label", "Destination Folder *")
      .parent()
      .find("select")
      .select("Test Project");

    cy.contains("label", "Output File Name *")
      .parent()
      .find("input")
      .clear()
      .type("Test Document");

    cy.contains("button", "Generate Forms (1)").click();
    cy.wait("@placeholderDataFetch");
    cy.wait("@extractPlaceholders");

    cy.wait("@createDraft");

    // Fill in placeholder data
    cy.get('input[id="field-ClientName"]').type("Acme Corporation");
    cy.get('input[id="field-Project Number"]').type("PRJ-12345");
    cy.get('input[id="field-Creator Name"]').type("Jane Smith");

    cy.contains("button", "Generate Document").click();
    cy.wait("@downloadTemplateFinal");
    cy.wait("@createDocument");

    cy.intercept("GET", "**/api/documents/list*", {
      statusCode: 200,
      body: {
        success: true,
        data: [
          {
            id: 201,
            userId: 1,
            documentName: "Project Proposal.docx",
            mimeType:
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            fileSize: 512000,
            createdAt: "2025-01-05T10:00:00Z",
            permission: "owner",
          },
          {
            id: 202,
            userId: 3,
            documentName: "Client Contract.docx",
            mimeType:
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            fileSize: 256000,
            createdAt: "2025-01-07T14:30:00Z",
            permission: "viewer",
          },
          {
            id: 301,
            userId: 1,
            documentName: "Test Document.docx",
            mimeType:
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            fileSize: 204800,
            createdAt: new Date().toISOString(),
            permission: "owner",
            projectName: "Test Project",
            projectId: 2,
          },
        ],
      },
    }).as("documentsListRefresh");
    cy.wait("@archivedDocuments");
    cy.wait("@documentsListRefresh");

    cy.contains("h1", "Select Template").should("not.exist");
    cy.contains("span", "Test Project", { timeout: 5000 }).should("be.visible");
    cy.contains("span", "Test Project").click();
    cy.contains("span", "Test Document.docx", { timeout: 5000 }).should(
      "be.visible",
    );
  });

  it("allows canceling document creation", () => {
    cy.visit("/myDocuments");
    cy.wait("@authMe");

    cy.startDocumentCreation("Agreements");
    cy.contains("span", "Client Agreement 03.docx")
      .should("be.visible")
      .click();

    cy.contains("button", "Cancel").click();
    cy.contains("h1", "Select Template").should("not.exist");

    cy.contains("button", "New").should("be.visible");
  });

  it("handles documents with no placeholders", () => {
    cy.visit("/myDocuments");
    cy.wait("@authMe");

    cy.startDocumentCreation("Projects");
    cy.contains("span", "Project Template 01.docx")
      .should("be.visible")
      .click();
    // cy.contains('button', 'Generate Forms (1)').click();

    // Stub a no-placeholder response for template 01
    cy.intercept("GET", "**/api/data-fetching/templates/*Project%20Template%2001.docx*", (req) => {
      req.reply({
        statusCode: 200,
        body: {
          placeholders: [],
          message: "No placeholders found",
          count: 0,
        },
      });
    }).as("placeholderDataFetchNone");

    // Ensure POST extract-placeholders is stubbed as well (robust alias)
    cy.intercept("POST", "**/api/data-fetching/extract-placeholders", (req) => {
      // If we need to differentiate, tests below override with specific replies via .as()
      req.reply({ statusCode: 200, body: { placeholders: ["ClientName"], message: "ok", count: 1 } });
    }).as("extractPlaceholdersGeneric");

    cy.intercept("POST", "/api/data-fetching/extract-placeholders", (req) => {
      req.reply({
        statusCode: 200,
        body: {
          placeholders: [],
          message: "Placeholders extracted successfully",
          count: 0,
        },
      });
    }).as("extractPlaceholdersNone");

    cy.contains("button", "Generate Forms (1)").click();
    cy.wait("@placeholderDataFetchNone");
    cy.wait("@extractPlaceholdersNone");

    cy.contains("No fillable fields were detected in this template.").should(
      "be.visible",
    );
    cy.contains("button", "Generate Document").should("be.visible");
  });

  it("allows viewing of documents shared with the user", () => {
    cy.visit("/myDocuments");
    cy.wait("@authMe");
    cy.wait("@documentsList");
    cy.wait("@archivedDocuments");

    cy.contains("button", "Shared").should("be.visible").click();
    cy.contains("span", "Shared with Me").should("be.visible");
  });

  it("does not allow users to share documents they do not own", () => {
    cy.visit("/myDocuments");
    cy.wait("@authMe");
    cy.wait("@documentsList");

    cy.contains("span", "Client Contract.docx")
      .parent() // First parent: div with flex items-center gap-2
      .parent() // Second parent: div.flex.flex-col.min-w-0.flex-1
      .parent() // Third parent: div.flex-[2]
      .parent() // Fourth parent: the row div
      .within(() => {
        // Click the kebab menu button
        cy.get('button[title="More options"]').click();
      });
    // Check that Share option is disabled (search outside .within() scope)
    cy.get('[data-testid="kebab-menu-share-button"]')
      .should("be.visible")
      .and("be.disabled");
  });
});
