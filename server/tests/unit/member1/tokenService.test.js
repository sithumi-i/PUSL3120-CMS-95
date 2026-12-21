
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

process.env.JWT_ACCESS_SECRET = "member1-unit-test-access-secret";
process.env.JWT_REFRESH_SECRET = "member1-unit-test-refresh-secret";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.JWT_REFRESH_EXPIRES_IN = "7d";

const {
    generateAccessToken,
    generateRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
} = require("../../../src/services/tokenService");

describe("Member 1 - JWT Token Service", () => {
    const user = {
        _id: new mongoose.Types.ObjectId(),
    };

    test("should generate an access token", () => {
        const token = generateAccessToken(user);

        expect(typeof token).toBe("string");
        expect(token.split(".")).toHaveLength(3);
    });

    test("should generate a refresh token", () => {
        const token = generateRefreshToken(user);

        expect(typeof token).toBe("string");
        expect(token.split(".")).toHaveLength(3);
    });

    test("should verify a valid access token", () => {
        const token = generateAccessToken(user);
        const decoded = verifyAccessToken(token);

        expect(decoded.sub).toBe(user._id.toString());
        expect(decoded.type).toBe("access");
    });

    test("should verify a valid refresh token", () => {
        const token = generateRefreshToken(user);
        const decoded = verifyRefreshToken(token);

        expect(decoded.sub).toBe(user._id.toString());
        expect(decoded.type).toBe("refresh");
    });

    test("should expire access tokens after 15 minutes", () => {
        const decoded = verifyAccessToken(
            generateAccessToken(user)
        );

        expect(decoded.exp - decoded.iat).toBe(900);
    });

    test("should expire refresh tokens after 7 days", () => {
        const decoded = verifyRefreshToken(
            generateRefreshToken(user)
        );

        expect(decoded.exp - decoded.iat).toBe(604800);
    });

    test("should reject an invalid access token", () => {
        expect(() => {
            verifyAccessToken("invalid-token");
        }).toThrow();
    });

    test("should reject an invalid refresh token", () => {
        expect(() => {
            verifyRefreshToken("invalid-token");
        }).toThrow();
    });

    test("should reject a refresh token as an access token", () => {
        const token = generateRefreshToken(user);

        expect(() => {
            verifyAccessToken(token);
        }).toThrow();
    });

    test("should reject an access token as a refresh token", () => {
        const token = generateAccessToken(user);

        expect(() => {
            verifyRefreshToken(token);
        }).toThrow();
    });

    test("should reject an expired access token", () => {
        const token = jwt.sign(
            {
                sub: user._id.toString(),
                type: "access",
            },
            process.env.JWT_ACCESS_SECRET,
            {
                algorithm: "HS256",
                expiresIn: -1,
            }
        );

        expect(() => {
            verifyAccessToken(token);
        }).toThrow();
    });

    test("should generate unique refresh tokens", () => {
        const first = generateRefreshToken(user);
        const second = generateRefreshToken(user);

        expect(first).not.toBe(second);
    });
});
