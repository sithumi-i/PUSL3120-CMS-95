const jwt = require("jsonwebtoken");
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
    },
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
    },
  );
}
function verifyAccessToken(token) {
  const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
    algorithms: ["HS256"],
  });

  if (decoded.type !== "access") {
    throw new Error("Invalid access token");
  }

  return decoded;
}
function verifyRefreshToken(token) {
  const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET, {
    algorithms: ["HS256"],
  });

  if (decoded.type !== "refresh") {
    throw new Error("Invalid refresh token");
  }

  return decoded;
}
module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
