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
    cy.contains("h1", "Profile", { timeout: 10000 }).should("be.visible");
    cy.get("h1", { timeout: 10000 }).siblings("p").should("be.visible");
    cy.contains("span", "Name", { timeout: 10000 }).parent().should("contain.text", user.username);
    cy.contains("span", "Email", { timeout: 10000 }).parent().should("contain.text", user.email);
    cy.contains("span", "Email Verified", { timeout: 10000 })
      .parent()
      .should("contain.text", "Yes");

    // Profile details form — inputs present but disabled in view mode
    getJobTitleInput().should("be.disabled").and("have.value", profile.jobTitle);
    getDepartmentInput().should("be.disabled").and("have.value", profile.department);
  });

  it("edits and saves profile changes", () => {
    cy.intercept("PUT", "**/api/profile/", req => {
      req.reply({
        statusCode: 200,
        body: { profile: { jobTitle: "Senior QA", department: "Platform" } },
      });
    }).as("updateProfile");

    visitProfile();

    // Enter edit mode
    cy.contains("button", "Edit Profile", { timeout: 10000 }).click();

    // Inputs should now be enabled
    getJobTitleInput().should("not.be.disabled").clear().type("Senior QA");
    getDepartmentInput().should("not.be.disabled").clear().type("Platform");

    cy.contains("button", "Save").click();
    cy.wait("@updateProfile");

    // After saving, inputs should be disabled again with updated values
    getJobTitleInput().should("be.disabled").and("have.value", "Senior QA");
    getDepartmentInput().should("be.disabled").and("have.value", "Platform");
    cy.contains("button", "Edit Profile", { timeout: 10000 }).should("be.visible");
  });

  it("cancels edits and resets the form", () => {
    visitProfile();

    // Enter edit mode
    cy.contains("button", "Edit Profile", { timeout: 10000 }).click();

    getJobTitleInput().clear().type("Temp Title");
    getDepartmentInput().clear().type("Temp Dept");

    cy.contains("button", "Cancel").click();

    // Should return to view mode with original values
    getJobTitleInput().should("be.disabled").and("have.value", profile.jobTitle);
    getDepartmentInput().should("be.disabled").and("have.value", profile.department);
  });

  it("uploads a profile image immediately without edit mode", () => {
    cy.intercept("PUT", "**/api/profile/", req => {
      expect(req.headers["content-type"]).to.include("multipart/form-data");
      req.reply({
        statusCode: 200,
        body: { profile },
      });
    }).as("uploadAvatar");

    // Intercept the cache-busted avatar refresh after upload
    cy.intercept("GET", "**/api/profile/avatar?t=*", {
      statusCode: 200,
      headers: { "content-type": "image/png" },
      body: Cypress.Buffer.from("fake-image"),
    }).as("refreshAvatar");

    visitProfile();

    // Upload without entering edit mode — should work directly
    cy.get('input[type="file"]').selectFile(
      {
        contents: Cypress.Buffer.from("fake-image"),
        fileName: "avatar.png",
        mimeType: "image/png",
      },
      { force: true }
    );

    // Should show uploading state
    cy.contains("Uploading...").should("be.visible");

    // Wait for upload and avatar refresh
    cy.wait("@uploadAvatar");
    cy.wait("@refreshAvatar");

    // Avatar image should be visible
    cy.get('img[alt="profile preview"]', { timeout: 10000 }).should("be.visible");
    cy.contains("No image").should("not.exist");

    // Upload button should be re-enabled
    cy.contains("Upload image").should("be.visible");
  });

  it("reverts avatar preview on upload failure", () => {
    cy.intercept("PUT", "**/api/profile/", {
      statusCode: 500,
      body: { error: "Server error" },
    }).as("uploadAvatarFail");

    visitProfile();

    // No avatar initially
    cy.contains("No image").should("be.visible");

    cy.get('input[type="file"]').selectFile(
      {
        contents: Cypress.Buffer.from("fake-image"),
        fileName: "avatar.png",
        mimeType: "image/png",
      },
      { force: true }
    );

    cy.wait("@uploadAvatarFail");

    // Should revert to no-image state after failure
    cy.contains("No image", { timeout: 10000 }).should("be.visible");
  });

  it("uploads avatar during edit mode without affecting form state", () => {
    cy.intercept("PUT", "**/api/profile/", req => {
      req.reply({
        statusCode: 200,
        body: { profile },
      });
    }).as("uploadAvatar");

    cy.intercept("GET", "**/api/profile/avatar?t=*", {
      statusCode: 200,
      headers: { "content-type": "image/png" },
      body: Cypress.Buffer.from("fake-image"),
    }).as("refreshAvatar");

    visitProfile();

    // Enter edit mode and modify fields
    cy.contains("button", "Edit Profile", { timeout: 10000 }).click();
    getJobTitleInput().clear().type("New Title");

    // Upload avatar while in edit mode
    cy.get('input[type="file"]').selectFile(
      {
        contents: Cypress.Buffer.from("fake-image"),
        fileName: "avatar.png",
        mimeType: "image/png",
      },
      { force: true }
    );

    cy.wait("@uploadAvatar");
    cy.wait("@refreshAvatar");

    // Form should still be in edit mode with the typed value
    getJobTitleInput().should("not.be.disabled").and("have.value", "New Title");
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

    cy.contains("button", "Logout", { timeout: 10000 }).click();
    cy.wait("@logout");
    cy.url().should("include", "/login");
  });
});