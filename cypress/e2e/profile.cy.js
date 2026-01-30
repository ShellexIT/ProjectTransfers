describe("Profile Page", () => {
  const user = {
    id: 1,
    email: "test@example.com",
    username: "testuser",
    emailVerified: true,
  };

  const profile = {
    jobTitle: "QA Engineer",
    department: "Quality",
  };

  const visitProfile = () => {
    cy.visit("/profile");
    cy.wait("@authMe");
    cy.wait("@getProfile");
    cy.wait("@getAvatar");
  };

  const getJobTitleInput = () =>
    cy.contains("span", "Job Title").parent().find("input");

  const getDepartmentInput = () =>
    cy.contains("span", "Department").parent().find("input");

  beforeEach(() => {
    cy.intercept("GET", "**/api/auth/me", {
      statusCode: 200,
      body: { user },
    }).as("authMe");

    cy.intercept("GET", "**/api/profile/", {
      statusCode: 200,
      body: { profile },
    }).as("getProfile");

    cy.intercept("GET", "**/api/profile/avatar", {
      statusCode: 404,
      body: {},
    }).as("getAvatar");
  });

  it("loads user info and profile details", () => {
    visitProfile();

    cy.contains("h1", "Profile").should("be.visible");
    cy.contains("View your account details").should("be.visible");

    cy.contains("span", "Name").parent().should("contain.text", user.username);
    cy.contains("span", "Email").parent().should("contain.text", user.email);
    cy.contains("span", "Email Verified")
      .parent()
      .should("contain.text", "Yes");

    getJobTitleInput().should("have.value", profile.jobTitle).and("be.disabled");
    getDepartmentInput()
      .should("have.value", profile.department)
      .and("be.disabled");
  });

  it("edits and saves profile changes", () => {
    cy.intercept("PUT", "**/api/profile/", req => {
      req.reply({
        statusCode: 200,
        body: { profile: { jobTitle: "QA", department: "Engineer" } },
      });
    }).as("updateProfile");

    visitProfile();

    cy.contains("button", "Edit Profile").click();
    getJobTitleInput().should("not.be.disabled").clear().type("Senior QA");
    getDepartmentInput().should("not.be.disabled").clear().type("Platform");

    cy.contains("button", "Save").click();
    cy.wait("@updateProfile");

    getJobTitleInput().should("have.value", "Senior QA").and("be.disabled");
    getDepartmentInput().should("have.value", "Platform").and("be.disabled");
    cy.contains("button", "Edit Profile").should("be.visible");
  });

  it("cancels edits and resets the form", () => {
    visitProfile();

    cy.contains("button", "Edit Profile").click();
    getJobTitleInput().clear().type("Temp Title");
    getDepartmentInput().clear().type("Temp Dept");

    cy.contains("button", "Cancel").click();

    getJobTitleInput().should("have.value", profile.jobTitle).and("be.disabled");
    getDepartmentInput()
      .should("have.value", profile.department)
      .and("be.disabled");
  });

  it("uploads a profile image and saves", () => {
    cy.intercept("PUT", "**/api/profile/", req => {
      expect(req.headers["content-type"]).to.include("multipart/form-data");
      req.reply({
        statusCode: 200,
        body: { profile },
      });
    }).as("updateProfile");

    visitProfile();

    cy.contains("button", "Edit Profile").click();
    cy.get('input[type="file"]').selectFile({
      contents: Cypress.Buffer.from("fake-image"),
      fileName: "avatar.png",
      mimeType: "image/png",
    },
    { force: true }
);

    cy.contains("No image").should("not.exist");
    cy.get('img[alt="profile preview"]').should("be.visible");

    cy.contains("button", "Save").click();
    cy.wait("@updateProfile");
  });

  it("logs out from the profile page", () => {
    cy.intercept("POST", "**/api/auth/logout", {
      statusCode: 200,
      body: { success: true },
    }).as("logout");

    visitProfile();

    cy.intercept("GET", "**/api/auth/me", {
      statusCode: 401,
      body: { error: "Unauthorized" },
    }).as("authMeAfterLogout");

    cy.contains("button", "Logout").click();
    cy.wait("@logout");

    cy.url().should("include", "/login");
  });
});
