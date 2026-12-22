
const RefreshSession = require("../models/RefreshSession");

const {
  generateRefreshToken,
  verifyRefreshToken,
  hashToken,
} = require("./tokenService");

async function createRefreshSession(user) {
  const token = generateRefreshToken(user);
  const decoded = verifyRefreshToken(token);

  await RefreshSession.create({
    userId: user._id,
    tokenHash: hashToken(token),
    expiresAt: new Date(decoded.exp * 1000),
  });

  return token;
}

async function rotateRefreshSession(oldToken, user) {
  const newToken = generateRefreshToken(user);
  const decoded = verifyRefreshToken(newToken);

  const session = await RefreshSession.findOneAndUpdate(
    {
      userId: user._id,
      tokenHash: hashToken(oldToken),
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        tokenHash: hashToken(newToken),
        expiresAt: new Date(decoded.exp * 1000),
      },
    },
    { returnDocument: "after" }
  );

  if (!session) {
    return null;
  }

  return newToken;
}

async function revokeRefreshSession(token) {
  return RefreshSession.findOneAndUpdate(
    {
      tokenHash: hashToken(token),
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    }
  );
}

module.exports = {
  createRefreshSession,
  rotateRefreshSession,
  revokeRefreshSession,
};
