
const mongoose = require("mongoose");

function requireWorkspaceAccess(req, res, next) {
  if (!req.user || !req.workspace) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  const workspaceId = req.params.workspaceId;

  if (
    typeof workspaceId !== "string" ||
    !mongoose.isValidObjectId(workspaceId)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid workspace ID",
    });
  }

  if (!req.user.workspaceId.equals(workspaceId)) {
    return res.status(403).json({
      success: false,
      message: "Workspace access denied",
    });
  }

  next();
}

module.exports = {
  requireWorkspaceAccess,
};
