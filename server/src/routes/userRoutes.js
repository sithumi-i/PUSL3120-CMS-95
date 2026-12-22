
const express = require("express");

const {
  listUsers,
  getUser,
  updateUserRole,
  updateUserStatus,
  updateProfile,
} = require("../controllers/userController");

const {
  authenticate,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router = express.Router();

router.use(authenticate);

router.patch("/me", updateProfile);

router.use(authorizeRoles("admin"));

router.get("/", listUsers);
router.get("/:userId", getUser);
router.patch("/:userId/role", updateUserRole);
router.patch("/:userId/status", updateUserStatus);

module.exports = router;
