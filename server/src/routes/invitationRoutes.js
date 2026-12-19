
const express = require("express");

const {
  createInvitation,
  listInvitations,
  revokeInvitation,
  acceptInvitation,
} = require("../controllers/invitationController");

const {
  authenticate,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router = express.Router();

router.post("/accept", acceptInvitation);

router.use(authenticate);
router.use(authorizeRoles("admin"));

router.post("/", createInvitation);
router.get("/", listInvitations);
router.patch("/:invitationId/revoke", revokeInvitation);

module.exports = router;
