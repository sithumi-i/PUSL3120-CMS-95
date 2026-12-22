
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const { randomUUID } = require("node:crypto");

process.env.NODE_ENV = "test";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.JWT_ACCESS_SECRET = "member1-test-access-secret";
process.env.JWT_REFRESH_SECRET = "member1-test-refresh-secret";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.JWT_REFRESH_EXPIRES_IN = "7d";

const app = require("../../../src/app");
const User = require("../../../src/models/User");
const Workspace = require("../../../src/models/Workspace");
const Invitation = require("../../../src/models/Invitation");
const RefreshSession = require("../../../src/models/RefreshSession");

const dbName = `omnipost_m1_test_${randomUUID().replace(/-/g, "")}`;
const password = "Integration123!";

let admin;
let otherAdmin;
let individualAdmin;
let employee;
let invitationToken;
let invitationId;

const bearer = (token) => `Bearer ${token}`;

async function login(email) {
    const response = await request(app)
        .post("/api/auth/login")
        .send({ email, password });

    assert.equal(response.status, 200);

    return {
        ...response.body.data,
        cookie: response.headers["set-cookie"]
            .find(cookie => cookie.startsWith("refreshToken="))
            .split(";")[0],
    };
}

async function createAdmin(email, workspaceType) {
    const response = await request(app)
        .post("/api/auth/register")
        .send({
            name: "Test Administrator",
            email,
            password,
            workspaceType,
            workspaceName: "Integration Test Workspace",
        });

    assert.equal(response.status, 201);

    return login(email);
}

before(async () => {
    await mongoose.connect("mongodb://127.0.0.1:27017", {
        dbName,
        serverSelectionTimeoutMS: 5000,
    });

    await Promise.all([
        User.init(),
        Workspace.init(),
        Invitation.init(),
        RefreshSession.init(),
    ]);

    admin = await createAdmin(
        "admin@example.com",
        "organization"
    );

    otherAdmin = await createAdmin(
        "other-admin@example.com",
        "organization"
    );

    individualAdmin = await createAdmin(
        "individual@example.com",
        "individual"
    );

    console.log("User access test setup completed");
}, { timeout: 30000 });

after(async () => {
    try {
        if (
            mongoose.connection.readyState === 1 &&
            mongoose.connection.name === dbName &&
            dbName.startsWith("omnipost_m1_test_")
        ) {
            await mongoose.connection.dropDatabase();
            console.log("Temporary test database removed");
        }
    } finally {
        await mongoose.disconnect();
    }
});

describe("Member 1 - Invitations and User Access", {
    concurrency: false,
}, () => {

    test("should reject unauthenticated user listing", async () => {
        const response = await request(app)
            .get("/api/users");

        assert.equal(response.status, 401);
    });

    test("should reject invalid access tokens", async () => {
        const response = await request(app)
            .get("/api/users")
            .set("Authorization", "Bearer invalid-token");

        assert.equal(response.status, 401);
    });

    test("should allow an organization admin to create an invitation", async () => {
        const response = await request(app)
            .post("/api/invitations")
            .set("Authorization", bearer(admin.accessToken))
            .send({
                email: "employee@example.com",
                role: "editor",
            });

        assert.equal(response.status, 201);

        invitationToken = response.body.data.invitationToken;
        invitationId = response.body.data.invitation._id;

        assert.ok(invitationToken);
        assert.ok(invitationId);
    });

    test("should store a hashed invitation token", async () => {
        const invitation = await Invitation.findById(
            invitationId
        ).select("+tokenHash");

        assert.ok(invitation);
        assert.ok(invitation.tokenHash);
        assert.notEqual(invitation.tokenHash, invitationToken);
        assert.equal(invitation.status, "pending");
    });

    test("should reject duplicate pending invitations", async () => {
        const response = await request(app)
            .post("/api/invitations")
            .set("Authorization", bearer(admin.accessToken))
            .send({
                email: "employee@example.com",
                role: "editor",
            });

        assert.equal(response.status, 409);
    });

    test("should reject invitations with admin role", async () => {
        const response = await request(app)
            .post("/api/invitations")
            .set("Authorization", bearer(admin.accessToken))
            .send({
                email: "invalid-role@example.com",
                role: "admin",
            });

        assert.equal(response.status, 400);
    });

    test("should prevent individual workspaces from inviting employees", async () => {
        const response = await request(app)
            .post("/api/invitations")
            .set(
                "Authorization",
                bearer(individualAdmin.accessToken)
            )
            .send({
                email: "invalid-employee@example.com",
                role: "editor",
            });

        assert.equal(response.status, 403);
    });

    test("should list invitations belonging to the organization", async () => {
        const response = await request(app)
            .get("/api/invitations")
            .set("Authorization", bearer(admin.accessToken));

        assert.equal(response.status, 200);
        assert.ok(Array.isArray(response.body.data));

        const invitation = response.body.data.find(
            item => item._id === invitationId
        );

        assert.ok(invitation);
        assert.equal(Object.hasOwn(invitation, "tokenHash"), false);
    });

    test("should isolate invitations between workspaces", async () => {
        const response = await request(app)
            .get("/api/invitations")
            .set(
                "Authorization",
                bearer(otherAdmin.accessToken)
            );

        assert.equal(response.status, 200);
        assert.equal(response.body.data.length, 0);
    });

    test("should accept a valid invitation with the assigned role", async () => {
        const response = await request(app)
            .post("/api/invitations/accept")
            .send({
                token: invitationToken,
                name: "Test Employee",
                password,
                role: "admin",
                workspaceId: otherAdmin.workspace.id,
            });

        assert.equal(response.status, 201);

        const user = response.body.data.user;

        assert.equal(user.email, "employee@example.com");
        assert.equal(user.role, "editor");
        assert.equal(
            String(user.workspaceId),
            String(admin.workspace.id)
        );
    });

    test("should prevent invitation token reuse", async () => {
        const response = await request(app)
            .post("/api/invitations/accept")
            .send({
                token: invitationToken,
                name: "Duplicate Employee",
                password,
            });

        assert.ok([400, 404, 409, 410].includes(response.status));
    });

    test("should allow the invited employee to log in", async () => {
        employee = await login("employee@example.com");

        assert.equal(employee.user.role, "editor");
        assert.equal(
            employee.workspace.id,
            admin.workspace.id
        );
    });

    test("should deny employee access to admin user management", async () => {
        const response = await request(app)
            .get("/api/users")
            .set(
                "Authorization",
                bearer(employee.accessToken)
            );

        assert.equal(response.status, 403);
    });

    test("should deny employee access to invitation management", async () => {
        const response = await request(app)
            .get("/api/invitations")
            .set(
                "Authorization",
                bearer(employee.accessToken)
            );

        assert.equal(response.status, 403);
    });

    test("should allow admin to list workspace users", async () => {
        const response = await request(app)
            .get("/api/users")
            .set("Authorization", bearer(admin.accessToken));

        assert.equal(response.status, 200);
        assert.equal(response.body.data.length, 2);

        for (const user of response.body.data) {
            assert.equal(
                String(user.workspaceId),
                String(admin.workspace.id)
            );

            assert.equal(
                Object.hasOwn(user, "passwordHash"),
                false
            );
        }
    });

    test("should retrieve a workspace employee by ID", async () => {
        const response = await request(app)
            .get(`/api/users/${employee.user.id}`)
            .set("Authorization", bearer(admin.accessToken));

        assert.equal(response.status, 200);
        assert.equal(
            response.body.data.email,
            "employee@example.com"
        );
    });

    test("should prevent cross-workspace user access", async () => {
        const response = await request(app)
            .get(`/api/users/${employee.user.id}`)
            .set(
                "Authorization",
                bearer(otherAdmin.accessToken)
            );

        assert.ok([403, 404].includes(response.status));
    });

    test("should prevent cross-workspace role updates", async () => {
        const response = await request(app)
            .patch(`/api/users/${employee.user.id}/role`)
            .set(
                "Authorization",
                bearer(otherAdmin.accessToken)
            )
            .send({ role: "viewer" });

        assert.ok([403, 404].includes(response.status));

        const user = await User.findById(employee.user.id);
        assert.equal(user.role, "editor");
    });

    test("should allow admin to update employee role", async () => {
        const response = await request(app)
            .patch(`/api/users/${employee.user.id}/role`)
            .set("Authorization", bearer(admin.accessToken))
            .send({ role: "reviewer" });

        assert.equal(response.status, 200);
        assert.equal(response.body.data.role, "reviewer");
    });

    test("should reject invalid role updates", async () => {
        const response = await request(app)
            .patch(`/api/users/${employee.user.id}/role`)
            .set("Authorization", bearer(admin.accessToken))
            .send({ role: "superadmin" });

        assert.equal(response.status, 400);
    });

    test("should protect the workspace owner's role", async () => {
        const response = await request(app)
            .patch(`/api/users/${admin.user.id}/role`)
            .set("Authorization", bearer(admin.accessToken))
            .send({ role: "viewer" });

        assert.ok([400, 403].includes(response.status));

        const owner = await User.findById(admin.user.id);
        assert.equal(owner.role, "admin");
    });

    test("should allow employees to update their own profile", async () => {
        const response = await request(app)
            .patch("/api/users/me")
            .set(
                "Authorization",
                bearer(employee.accessToken)
            )
            .send({ name: "Updated Employee" });

        assert.equal(response.status, 200);
        assert.equal(
            response.body.data.name,
            "Updated Employee"
        );
    });

    test("should prevent profile updates from escalating privileges", async () => {
        const response = await request(app)
            .patch("/api/users/me")
            .set(
                "Authorization",
                bearer(employee.accessToken)
            )
            .send({
                name: "Updated Employee",
                role: "admin",
                workspaceId: otherAdmin.workspace.id,
            });

        assert.ok([200, 400, 403].includes(response.status));

        const user = await User.findById(employee.user.id);

        assert.equal(user.role, "reviewer");
        assert.equal(
            String(user.workspaceId),
            String(admin.workspace.id)
        );
    });

    test("should allow admin to deactivate an employee", async () => {
        const response = await request(app)
            .patch(`/api/users/${employee.user.id}/status`)
            .set("Authorization", bearer(admin.accessToken))
            .send({ status: "inactive" });

        assert.equal(response.status, 200);
        assert.equal(response.body.data.status, "inactive");
    });

    test("should deny inactive employees access", async () => {
        const response = await request(app)
            .get("/api/auth/me")
            .set(
                "Authorization",
                bearer(employee.accessToken)
            );

        assert.equal(response.status, 403);
    });

    test("should revoke inactive employee refresh sessions", async () => {
        const activeSessions = await RefreshSession.countDocuments({
            userId: employee.user.id,
            revokedAt: null,
        });

        assert.equal(activeSessions, 0);

        const response = await request(app)
            .post("/api/auth/refresh")
            .set("Cookie", employee.cookie);

        assert.ok([401, 403].includes(response.status));
    });

    test("should reject login for inactive employees", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: "employee@example.com",
                password,
            });

        assert.equal(response.status, 403);
    });

    test("should allow admin to reactivate an employee", async () => {
        const response = await request(app)
            .patch(`/api/users/${employee.user.id}/status`)
            .set("Authorization", bearer(admin.accessToken))
            .send({ status: "active" });

        assert.equal(response.status, 200);
        assert.equal(response.body.data.status, "active");
    });

    test("should allow a reactivated employee to log in", async () => {
        employee = await login("employee@example.com");

        assert.equal(employee.user.status, "active");
        assert.equal(employee.user.role, "reviewer");
    });

    test("should prevent deactivation of the workspace owner", async () => {
        const response = await request(app)
            .patch(`/api/users/${admin.user.id}/status`)
            .set("Authorization", bearer(admin.accessToken))
            .send({ status: "inactive" });

        assert.ok([400, 403].includes(response.status));

        const owner = await User.findById(admin.user.id);
        assert.equal(owner.status, "active");
    });

    test("should revoke a pending invitation", async () => {
        const created = await request(app)
            .post("/api/invitations")
            .set("Authorization", bearer(admin.accessToken))
            .send({
                email: "revoked@example.com",
                role: "viewer",
            });

        assert.equal(created.status, 201);

        const id = created.body.data.invitation._id;
        const token = created.body.data.invitationToken;

        const revoked = await request(app)
            .patch(`/api/invitations/${id}/revoke`)
            .set("Authorization", bearer(admin.accessToken));

        assert.equal(revoked.status, 200);

        const invitation = await Invitation.findById(id);
        assert.equal(invitation.status, "revoked");

        const accepted = await request(app)
            .post("/api/invitations/accept")
            .send({
                token,
                name: "Revoked Employee",
                password,
            });

        assert.ok([400, 404, 409, 410].includes(accepted.status));
    });
});
