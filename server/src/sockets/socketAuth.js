
const mongoose = require("mongoose");

const User = require("../models/User");
const Workspace = require("../models/Workspace");

const {
  verifyAccessToken,
} = require("../services/tokenService");

async function authenticateSocket(socket, next) {
  try {
    const token = socket.handshake.auth?.token;

    if (typeof token !== "string" || !token) {
      return next(new Error("Access token required"));
    }

    const decoded = verifyAccessToken(token);

    if (
      typeof decoded.sub !== "string" ||
      !mongoose.isValidObjectId(decoded.sub)
    ) {
      return next(new Error("Invalid token subject"));
    }

    const user = await User.findById(decoded.sub);

    if (!user || user.status !== "active") {
      return next(new Error("Account unavailable"));
    }

    const workspace = await Workspace.findById(
      user.workspaceId
    );

    if (!workspace || workspace.status !== "active") {
      return next(new Error("Workspace unavailable"));
    }

    socket.data = socket.data || {};

    socket.data.user = {
      id: user.id,
      name: user.name,
      role: user.role,
      workspaceId: user.workspaceId.toString(),
    };

    socket.data.workspaceId = workspace.id;
    socket.data.tokenExpiresAt = decoded.exp * 1000;

    return next();
  } catch {
    return next(new Error("Socket authentication failed"));
  }
}

module.exports = {
  authenticateSocket,
};
