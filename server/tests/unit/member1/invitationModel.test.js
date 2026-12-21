
const mongoose = require("mongoose");
const Invitation = require("../../../src/models/Invitation");

describe("Member 1 - Invitation Model", () => {
    function createInvitation(overrides = {}) {
        return new Invitation({
            email: "employee@example.com",
            workspaceId: new mongoose.Types.ObjectId(),
            role: "editor",
            tokenHash: "a".repeat(64),
            invitedBy: new mongoose.Types.ObjectId(),
            expiresAt: new Date(Date.now() + 3600000),
            ...overrides,
        });
    }

    test("should validate a valid invitation", async () => {
        const invitation = createInvitation();

        await expect(
            invitation.validate()
        ).resolves.toBeUndefined();
    });

    test.each([
        "editor",
        "reviewer",
        "viewer",
    ])("should accept the %s role", async (role) => {
        const invitation = createInvitation({ role });

        await expect(
            invitation.validate()
        ).resolves.toBeUndefined();
    });

    test("should reject the admin invitation role", async () => {
        const invitation = createInvitation({
            role: "admin",
        });

        await expect(invitation.validate()).rejects.toThrow();
    });

    test("should reject an invalid email", async () => {
        const invitation = createInvitation({
            email: "invalid-email",
        });

        await expect(invitation.validate()).rejects.toThrow();
    });

    test("should normalize the email address", () => {
        const invitation = createInvitation({
            email: " EMPLOYEE@EXAMPLE.COM ",
        });

        expect(invitation.email).toBe("employee@example.com");
    });

    test.each([
        "email",
        "workspaceId",
        "role",
        "tokenHash",
        "invitedBy",
        "expiresAt",
    ])("should require %s", async (field) => {
        const invitation = createInvitation({
            [field]: undefined,
        });

        await expect(invitation.validate()).rejects.toThrow();
    });

    test("should default to pending status", () => {
        const invitation = createInvitation();

        expect(invitation.status).toBe("pending");
    });

    test("should default acceptedAt to null", () => {
        const invitation = createInvitation();

        expect(invitation.acceptedAt).toBeNull();
    });

    test("should reject an invalid invitation status", async () => {
        const invitation = createInvitation({
            status: "unknown",
        });

        await expect(invitation.validate()).rejects.toThrow();
    });

    test("should hide the token hash in JSON", () => {
        const invitation = createInvitation();

        expect(invitation.toJSON()).not.toHaveProperty(
            "tokenHash"
        );
    });
});
