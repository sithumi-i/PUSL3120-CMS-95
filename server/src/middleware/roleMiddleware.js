
const VALID_ROLES = [
  "admin",
  "editor",
  "reviewer",
  "viewer",
];

function authorizeRoles(...allowedRoles) {
  if (
    allowedRoles.length === 0 ||
    allowedRoles.some(
      (role) => !VALID_ROLES.includes(role)
    )
  ) {
    throw new Error("Invalid authorization roles");
  }

  return function (req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions",
      });
    }

    next();
  };
}

module.exports = {
  authorizeRoles,
};
