
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

function generateAccessToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      type: "access",
    },
    process.env.JWT_ACCESS_SECRET,
    {
      algorithm: "HS256",
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN,
      jwtid: crypto.randomUUID(),
    }
  );
}

function generateRefreshToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      type: "refresh",
    },
    process.env.JWT_REFRESH_SECRET,
    {
      algorithm: "HS256",
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN,
      jwtid: crypto.randomUUID(),
    }
  );
}

function verifyAccessToken(token) {
  const decoded = jwt.verify(
    token,
    process.env.JWT_ACCESS_SECRET,
    { algorithms: ["HS256"] }
  );

  if (decoded.type !== "access") {
    throw new Error("Invalid access token");
  }

  return decoded;
}

function verifyRefreshToken(token) {
  const decoded = jwt.verify(
    token,
    process.env.JWT_REFRESH_SECRET,
    { algorithms: ["HS256"] }
  );

  if (decoded.type !== "refresh") {
    throw new Error("Invalid refresh token");
  }

  return decoded;
}

function hashToken(token) {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashToken,
};
