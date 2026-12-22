
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const express = require("express");
const jwt = require("jsonwebtoken");
const { randomUUID } = require("node:crypto");

process.env.NODE_ENV = "test";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.JWT_ACCESS_SECRET = "member1-security-access-secret";
process.env.JWT_REFRESH_SECRET = "member1-security-refresh-secret";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.JWT_REFRESH_EXPIRES_IN = "7d";

const app = require("../../../src/app");

const User = require("../../../src/models/User");
const Workspace = require("../../../src/models/Workspace");
const RefreshSession = require("../../../src/models/RefreshSession");

const {
    generateAccessToken,
    generateRefreshToken,
} = require("../../../src/services/tokenService");

const {
    authenticateSocket,
} = require("../../../src/sockets/socketAuth");

const {
    apiLimiter,
} = require("../../../src/middleware/securityMiddleware");

const {
    errorHandler,
} = require("../../../src/middleware/errorMiddleware");

const dbName = `omnipost_m1_test_${randomUUID().replace(/-/g, "")}`;

const credentials = {
    email: "security@example.com",
    password: "Integration123!",
};

let account;
let accessToken;

async function checkSocket(token) {
    const socket = {
        handshake: {
            auth: token === undefined ? {} : { token },
        },
        data: {},
    };

    let error;
    let calls = 0;

    await authenticateSocket(socket, (err) => {
        error = err;
        calls++;
    });

    assert.equal(calls, 1);

    return { socket, error };
}

before(async () => {
    await mongoose.connect("mongodb://127.0.0.1:27017", {
        dbName,
        serverSelectionTimeoutMS: 5000,
    });

    await Promise.all([
        User.init(),
        Workspace.init(),
        RefreshSession.init(),
    ]);

    const registration = await request(app)
        .post("/api/auth/register")
        .send({
            name: "Security Test Admin",
            ...credentials,
            workspaceType: "organization",
            workspaceName: "Security Test Workspace",
        });

    assert.equal(registration.status, 201);

    const login = await request(app)
        .post("/api/auth/login")
        .send(credentials);

    assert.equal(login.status, 200);

    account = login.body.data;
    accessToken = account.accessToken;

    console.log("Security test setup completed");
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

describe("Member 1 - API Security", {
    concurrency: false,
}, () => {

    test("should return a successful health response", async () => {
        const response = await request(app)
            .get("/api/health");

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
    });

    test("should include Helmet security headers", async () => {
        const response = await request(app)
            .get("/api/health");

        assert.equal(
            response.headers["x-content-type-options"],
            "nosniff"
        );

        assert.ok(
            response.headers["content-security-policy"]
        );

        assert.ok(response.headers["x-frame-options"]);
    });

    test("should hide the Express framework header", async () => {
        const response = await request(app)
            .get("/api/health");

        assert.equal(
            response.headers["x-powered-by"],
            undefined
        );
    });

    test("should allow the configured frontend origin", async () => {
        const response = await request(app)
            .get("/api/health")
            .set("Origin", process.env.CLIENT_URL);

        assert.equal(
            response.headers["access-control-allow-origin"],
            process.env.CLIENT_URL
        );

        assert.equal(
            response.headers["access-control-allow-credentials"],
            "true"
        );
    });

    test("should not authorize an untrusted CORS origin", async () => {
        const response = await request(app)
            .get("/api/health")
            .set("Origin", "https://untrusted.example.com");

        assert.notEqual(
            response.headers["access-control-allow-origin"],
            "https://untrusted.example.com"
        );
    });

    test("should reject login from an untrusted origin", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .set("Origin", "https://untrusted.example.com")
            .send(credentials);

        assert.equal(response.status, 403);
        assert.equal(response.body.success, false);
        assert.equal(
            response.body.message,
            "Request origin is not allowed"
        );
    });

    test("should reject cross-site token refresh", async () => {
        const response = await request(app)
            .post("/api/auth/refresh")
            .set("Sec-Fetch-Site", "cross-site");

        assert.equal(response.status, 403);
    });

    test("should reject logout from an untrusted origin", async () => {
        const response = await request(app)
            .post("/api/auth/logout")
            .set("Origin", "https://untrusted.example.com");

        assert.equal(response.status, 403);
    });

    test("should allow login from the trusted frontend", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .set("Origin", process.env.CLIENT_URL)
            .send(credentials);

        assert.equal(response.status, 200);
        assert.ok(response.body.data.accessToken);
    });

    test("should return a JSON response for unknown endpoints", async () => {
        const response = await request(app)
            .get("/api/member1-unknown-endpoint");

        assert.equal(response.status, 404);
        assert.equal(response.body.success, false);
        assert.equal(
            response.body.message,
            "API endpoint not found"
        );
    });

    test("should reject malformed JSON requests", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .set("Content-Type", "application/json")
            .send('{"email":');

        assert.equal(response.status, 400);
        assert.equal(
            response.body.message,
            "Invalid JSON request"
        );
    });

    test("should reject oversized request bodies", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: "a".repeat(110 * 1024),
                password: "Test123!",
            });

        assert.equal(response.status, 413);
        assert.equal(
            response.body.message,
            "Request body is too large"
        );
    });

    test("should hide internal error details", async () => {
        const testApp = express();

        testApp.get("/error", (req, res, next) => {
            next(new Error("Sensitive internal details"));
        });

        testApp.use(errorHandler);

        const response = await request(testApp)
            .get("/error");

        assert.equal(response.status, 500);
        assert.equal(response.body.success, false);
        assert.equal(
            response.body.message,
            "Internal server error"
        );

        assert.equal(
            JSON.stringify(response.body)
                .includes("Sensitive internal details"),
            false
        );
    });

    test("should enforce authentication rate limiting", async () => {
        let response;

        for (let i = 0; i < 21; i++) {
            response = await request(app)
                .post("/api/auth/login")
                .send({
                    email: "unknown@example.com",
                    password: "WrongPassword123!",
                });

            if (response.status === 429) {
                break;
            }

            assert.equal(response.status, 401);
        }

        assert.equal(response.status, 429);
        assert.equal(response.body.success, false);
        assert.equal(
            response.body.message,
            "Too many authentication attempts."
        );
    });

    test("should enforce general API rate limiting", async () => {
        const testApp = express();

        testApp.use("/api", apiLimiter);

        testApp.get("/api/check", (req, res) => {
            res.status(200).json({ success: true });
        });

        let response;

        for (let i = 0; i < 301; i++) {
            response = await request(testApp)
                .get("/api/check");

            if (response.status === 429) {
                break;
            }

            assert.equal(response.status, 200);
        }

        assert.equal(response.status, 429);
        assert.equal(
            response.body.message,
            "Too many requests. Please try again later."
        );
    });
});

describe("Member 1 - Socket Authentication", {
    concurrency: false,
}, () => {

    test("should authenticate a valid access token", async () => {
        const result = await checkSocket(accessToken);

        assert.equal(result.error, undefined);

        assert.equal(
            result.socket.data.user.id,
            account.user.id
        );

        assert.equal(
            result.socket.data.user.role,
            "admin"
        );

        assert.equal(
            result.socket.data.workspaceId,
            account.workspace.id
        );

        assert.ok(
            result.socket.data.tokenExpiresAt > Date.now()
        );
    });

    test("should reject a missing access token", async () => {
        const result = await checkSocket();

        assert.ok(result.error instanceof Error);
        assert.equal(
            result.error.message,
            "Access token required"
        );
    });

    test("should reject an invalid access token", async () => {
        const result = await checkSocket("invalid-token");

        assert.ok(result.error instanceof Error);
        assert.equal(
            result.error.message,
            "Socket authentication failed"
        );
    });

    test("should reject a refresh token used as an access token", async () => {
        const user = await User.findById(account.user.id);
        const refreshToken = generateRefreshToken(user);

        const result = await checkSocket(refreshToken);

        assert.ok(result.error instanceof Error);
    });

    test("should reject an expired access token", async () => {
        const token = jwt.sign(
            {
                sub: account.user.id,
                type: "access",
            },
            process.env.JWT_ACCESS_SECRET,
            {
                algorithm: "HS256",
                expiresIn: -10,
            }
        );

        const result = await checkSocket(token);

        assert.ok(result.error instanceof Error);
    });

    test("should reject an invalid token subject", async () => {
        const token = jwt.sign(
            {
                sub: "invalid-user-id",
                type: "access",
            },
            process.env.JWT_ACCESS_SECRET,
            {
                algorithm: "HS256",
                expiresIn: "15m",
            }
        );

        const result = await checkSocket(token);

        assert.ok(result.error instanceof Error);
        assert.equal(
            result.error.message,
            "Invalid token subject"
        );
    });

    test("should reject a token belonging to a nonexistent user", async () => {
        const token = generateAccessToken({
            _id: new mongoose.Types.ObjectId(),
        });

        const result = await checkSocket(token);

        assert.ok(result.error instanceof Error);
        assert.equal(
            result.error.message,
            "Account unavailable"
        );
    });

    test("should reject an inactive user", async () => {
        await User.updateOne(
            { _id: account.user.id },
            { $set: { status: "inactive" } }
        );

        try {
            const result = await checkSocket(accessToken);

            assert.ok(result.error instanceof Error);
            assert.equal(
                result.error.message,
                "Account unavailable"
            );
        } finally {
            await User.updateOne(
                { _id: account.user.id },
                { $set: { status: "active" } }
            );
        }
    });

    test("should reject an inactive workspace", async () => {
        await Workspace.updateOne(
            { _id: account.workspace.id },
            { $set: { status: "inactive" } }
        );

        try {
            const result = await checkSocket(accessToken);

            assert.ok(result.error instanceof Error);
            assert.equal(
                result.error.message,
                "Workspace unavailable"
            );
        } finally {
            await Workspace.updateOne(
                { _id: account.workspace.id },
                { $set: { status: "active" } }
            );
        }
    });

    test("should authenticate after account and workspace restoration", async () => {
        const result = await checkSocket(accessToken);

        assert.equal(result.error, undefined);
        assert.equal(
            result.socket.data.workspaceId,
            account.workspace.id
        );
    });
});
