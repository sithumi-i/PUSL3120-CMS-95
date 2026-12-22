
const mongoose = require("mongoose");
const Workspace = require("../../../src/models/Workspace");

describe("Member 1 - Workspace Model", () => {
    function createWorkspace(overrides = {}) {
        return new Workspace({
            name: "Test Workspace",
            type: "individual",
            ownerId: new mongoose.Types.ObjectId(),
            ...overrides,
        });
    }

    test("should accept an individual workspace", async () => {
        const workspace = createWorkspace();

        await expect(
            workspace.validate()
        ).resolves.toBeUndefined();
    });

    test("should accept an organization workspace", async () => {
        const workspace = createWorkspace({
            type: "organization",
        });

        await expect(
            workspace.validate()
        ).resolves.toBeUndefined();
    });

    test("should require a workspace name", async () => {
        const workspace = createWorkspace({
            name: undefined,
        });

        await expect(workspace.validate()).rejects.toThrow();
    });

    test("should require a workspace type", async () => {
        const workspace = createWorkspace({
            type: undefined,
        });

        await expect(workspace.validate()).rejects.toThrow();
    });

    test("should require an owner ID", async () => {
        const workspace = createWorkspace({
            ownerId: undefined,
        });

        await expect(workspace.validate()).rejects.toThrow();
    });

    test("should reject an invalid workspace type", async () => {
        const workspace = createWorkspace({
            type: "unknown",
        });

        await expect(workspace.validate()).rejects.toThrow();
    });

    test("should default to active status", () => {
        const workspace = createWorkspace();

        expect(workspace.status).toBe("active");
    });

    test("should reject an invalid workspace status", async () => {
        const workspace = createWorkspace({
            status: "unknown",
        });

        await expect(workspace.validate()).rejects.toThrow();
    });
});
