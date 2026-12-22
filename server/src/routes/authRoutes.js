
const express = require("express");

const {
  register,
  login,
  refresh,
  logout,
} = require("../controllers/authController");

const {
  authenticate,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/refresh", refresh);
router.post("/logout", logout);

router.get("/me", authenticate, (req, res) => {
  const user = req.user;
  const workspace = req.workspace;

  return res.status(200).json({
    success: true,
    message: "User profile retrieved",
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        workspaceId: user.workspaceId,
        status: user.status,
        lastLoginAt: user.lastLoginAt,
      },
      workspace: {
        id: workspace._id,
        name: workspace.name,
        type: workspace.type,
        status: workspace.status,
      },
    },
  });
});

module.exports = router;
