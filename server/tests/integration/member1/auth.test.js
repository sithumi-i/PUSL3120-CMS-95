
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const { randomUUID } = require("node:crypto");

process.env.NODE_ENV = "test";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.JWT_ACCESS_SECRET = "member1-integration-access-secret";
process.env.JWT_REFRESH_SECRET = "member1-integration-refresh-secret";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.JWT_REFRESH_EXPIRES_IN = "7d";

const app = require("../../../src/app");
const User = require("../../../src/models/User");
const Workspace = require("../../../src/models/Workspace");
const RefreshSession = require("../../../src/models/RefreshSession");

const dbName = `omnipost_m1_test_${randomUUID().replace(/-/g, "")}`;

before(async () => {
    console.log("Connecting to test database...");

    await mongoose.connect(
        "mongodb://127.0.0.1:27017",
        {
            dbName,
            serverSelectionTimeoutMS: 5000,
        }
    );

    console.log("Test database connected");

    await Promise.all([
        User.init(),
        Workspace.init(),
        RefreshSession.init(),
    ]);

    console.log("Integration test setup completed");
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

describe("Member 1 - Authentication API", { concurrency: false }, () => {
    const individual = {
        name: "Integration Test User",
        email: "integration@example.com",
        password: "Integration123!",
        workspaceType: "individual",
    };

    const credentials = {
        email: individual.email,
        password: individual.password,
    };

    test("should register an individual account", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send(individual);

        assert.equal(response.status, 201);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data.user.role, "admin");
        assert.equal(response.body.data.workspace.type, "individual");

        assert.equal(
            Object.hasOwn(response.body.data.user, "passwordHash"),
            false
        );
    });

    test("should register an organization account", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                name: "Organization Admin",
                email: "integration-org@example.com",
                password: "Integration123!",
                workspaceType: "organization",
                workspaceName: "Integration Test Company",
            });

        assert.equal(response.status, 201);
        assert.equal(response.body.data.workspace.type, "organization");
        assert.equal(
            response.body.data.workspace.name,
            "Integration Test Company"
        );
    });

    test("should reject duplicate registration", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send(individual);

        assert.equal(response.status, 409);
    });

    test("should reject an invalid email", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                ...individual,
                email: "invalid-email",
            });

        assert.equal(response.status, 400);
    });

    test("should reject a short password", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                ...individual,
                email: "short-password@example.com",
                password: "123",
            });

        assert.equal(response.status, 400);
    });

    test("should reject registration with missing fields", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({});

        assert.equal(response.status, 400);
    });

    test("should store a hashed password", async () => {
        const user = await User.findOne({
            email: individual.email,
        }).select("+passwordHash");

        assert.ok(user);
        assert.notEqual(user.passwordHash, individual.password);
        assert.match(user.passwordHash, /^\$2[aby]\$/);
    });

    test("should log in with valid credentials", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .send(credentials);

        assert.equal(response.status, 200);
        assert.ok(response.body.data.accessToken);
        assert.equal(response.body.data.user.email, individual.email);

        assert.equal(
            Object.hasOwn(response.body.data.user, "passwordHash"),
            false
        );

        const cookies = response.headers["set-cookie"];

        assert.ok(cookies);
        assert.ok(cookies.join(";").includes("refreshToken="));
        assert.ok(cookies.join(";").includes("HttpOnly"));
    });

    test("should reject an incorrect password", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: individual.email,
                password: "WrongPassword123!",
            });

        assert.equal(response.status, 401);
    });

    test("should reject an unknown account", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: "unknown@example.com",
                password: individual.password,
            });

        assert.equal(response.status, 401);
    });

    test("should reject an unauthenticated profile request", async () => {
        const response = await request(app)
            .get("/api/auth/me");

        assert.equal(response.status, 401);
    });

    test("should retrieve the authenticated user profile", async () => {
        const login = await request(app)
            .post("/api/auth/login")
            .send(credentials);

        assert.equal(login.status, 200);

        const response = await request(app)
            .get("/api/auth/me")
            .set(
                "Authorization",
                `Bearer ${login.body.data.accessToken}`
            );

        assert.equal(response.status, 200);
        assert.equal(response.body.data.user.email, individual.email);
        assert.equal(response.body.data.workspace.type, "individual");
    });

    test("should refresh an access token", async () => {
        const agent = request.agent(app);

        const login = await agent
            .post("/api/auth/login")
            .send(credentials);

        assert.equal(login.status, 200);

        const response = await agent
            .post("/api/auth/refresh");

        assert.equal(response.status, 200);
        assert.ok(response.body.data.accessToken);
        assert.ok(response.headers["set-cookie"]);
    });

    test("should reject refresh without a refresh token", async () => {
        const response = await request(app)
            .post("/api/auth/refresh");

        assert.equal(response.status, 401);
    });

    test("should reject a reused refresh token", async () => {
        const login = await request(app)
            .post("/api/auth/login")
            .send(credentials);

        assert.equal(login.status, 200);

        const oldCookie = login.headers["set-cookie"]
            .find(cookie => cookie.startsWith("refreshToken="))
            .split(";")[0];

        const refresh = await request(app)
            .post("/api/auth/refresh")
            .set("Cookie", oldCookie);

        assert.equal(refresh.status, 200);

        const reused = await request(app)
            .post("/api/auth/refresh")
            .set("Cookie", oldCookie);

        assert.equal(reused.status, 401);
    });

    test("should log out and revoke the refresh session", async () => {
        const login = await request(app)
            .post("/api/auth/login")
            .send(credentials);

        assert.equal(login.status, 200);

        const cookie = login.headers["set-cookie"]
            .find(item => item.startsWith("refreshToken="))
            .split(";")[0];

        const logout = await request(app)
            .post("/api/auth/logout")
            .set("Cookie", cookie);

        assert.equal(logout.status, 200);

        const refresh = await request(app)
            .post("/api/auth/refresh")
            .set("Cookie", cookie);

        assert.equal(refresh.status, 401);
    });
});
