
const mongoose = require("mongoose");
const User = require("../../../src/models/User");

describe("Member 1 - User Model", () => {
    function createUser(overrides = {}) {
        return new User({
            name: "Test User",
            email: "test@example.com",
            passwordHash: "test-password-hash",
            workspaceId: new mongoose.Types.ObjectId(),
            ...overrides,
        });
    }

    test("should validate a valid user", async () => {
        const user = createUser();

        await expect(user.validate()).resolves.toBeUndefined();
    });

    test("should require a name", async () => {
        const user = createUser({ name: undefined });

        await expect(user.validate()).rejects.toThrow();
    });

    test("should require an email", async () => {
        const user = createUser({ email: undefined });

        await expect(user.validate()).rejects.toThrow();
    });

    test("should require a password hash", async () => {
        const user = createUser({ passwordHash: undefined });

        await expect(user.validate()).rejects.toThrow();
    });

    test("should require a workspace ID", async () => {
        const user = createUser({ workspaceId: undefined });

        await expect(user.validate()).rejects.toThrow();
    });

    test.each([
        "admin",
        "editor",
        "reviewer",
        "viewer",
    ])("should accept the %s role", async (role) => {
        const user = createUser({ role });

        await expect(user.validate()).resolves.toBeUndefined();
    });

    test("should reject an invalid role", async () => {
        const user = createUser({ role: "superadmin" });

        await expect(user.validate()).rejects.toThrow();
    });

    test("should default to viewer role", () => {
        const user = createUser();

        expect(user.role).toBe("viewer");
    });

    test("should default to active status", () => {
        const user = createUser();

        expect(user.status).toBe("active");
    });

    test("should reject an invalid account status", async () => {
        const user = createUser({ status: "unknown" });

        await expect(user.validate()).rejects.toThrow();
    });

    test("should normalize the email address", () => {
        const user = createUser({
            email: " TEST@EXAMPLE.COM ",
        });

        expect(user.email).toBe("test@example.com");
    });

    test("should hide the password hash in JSON", () => {
        const user = createUser();

        expect(user.toJSON()).not.toHaveProperty("passwordHash");
    });
});
