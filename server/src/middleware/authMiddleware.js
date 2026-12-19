
const mongoose = require("mongoose");
const User = require("../models/User");
const Workspace = require("../models/Workspace");

const {
  verifyAccessToken,
} = require("../services/tokenService");

async function authenticate(req, res, next) {
  const authorization = req.headers.authorization;

  const match =
    typeof authorization === "string"
      ? authorization.match(/^Bearer\s+(\S+)$/i)
      : null;

  if (!match) {
    return res.status(401).json({
      success: false,
      message: "Access token required",
    });
  }

  const token = match[1];

  let decoded;

  try {
    decoded = verifyAccessToken(token);

    if (
      typeof decoded.sub !== "string" ||
      !mongoose.isValidObjectId(decoded.sub)
    ) {
      throw new Error("Invalid token subject");
    }
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired access token",
    });
  }

  try {
    const user = await User.findById(decoded.sub);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Account is inactive",
      });
    }

    const workspace = await Workspace.findById(
      user.workspaceId
    );

    if (!workspace || workspace.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Workspace is unavailable",
      });
    }

    req.user = user;
    req.workspace = workspace;

    next();
  } catch (error) {
    console.error("Authentication failed:", error.name);

    return res.status(500).json({
      success: false,
      message: "Authentication failed",
    });
  }
}

module.exports = {
  authenticate,
};
