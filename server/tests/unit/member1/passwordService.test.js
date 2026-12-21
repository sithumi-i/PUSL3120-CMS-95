
const {
    hashPassword,
    comparePassword,
} = require("../../../src/services/passwordService");

describe("Member 1 - Password Service", () => {
    const password = "UnitTestPassword123!";

    test("should hash a plain text password", async () => {
        const hash = await hashPassword(password);

        expect(typeof hash).toBe("string");
        expect(hash).not.toBe(password);
        expect(hash).toHaveLength(60);
    });

    test("should accept the correct password", async () => {
        const hash = await hashPassword(password);

        const result = await comparePassword(password, hash);

        expect(result).toBe(true);
    });

    test("should reject an incorrect password", async () => {
        const hash = await hashPassword(password);

        const result = await comparePassword(
            "WrongPassword123!",
            hash
        );

        expect(result).toBe(false);
    });

    test("should generate different hashes for the same password", async () => {
        const firstHash = await hashPassword(password);
        const secondHash = await hashPassword(password);

        expect(firstHash).not.toBe(secondHash);
    });

    test("should use bcrypt with 12 salt rounds", async () => {
        const hash = await hashPassword(password);

        expect(hash).toMatch(/^\$2[aby]\$12\$/);
    });
});
