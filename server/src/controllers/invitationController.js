
const crypto = require("crypto");
const mongoose = require("mongoose");

const Invitation = require("../models/Invitation");
const User = require("../models/User");
const Workspace = require("../models/Workspace");

const {
  hashPassword,
} = require("../services/passwordService");

const {
  hashToken,
} = require("../services/tokenService");

const INVITABLE_ROLES = [
  "editor",
  "reviewer",
  "viewer",
];

// CREATE INVITATION
async function createInvitation(req, res) {
  const { email, role } = req.body || {};

  if (req.workspace.type !== "organization") {
    return res.status(403).json({
      success: false,
      message: "Only organization workspaces can invite users",
    });
  }

  if (
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid email address",
    });
  }

  if (!INVITABLE_ROLES.includes(role)) {
    return res.status(400).json({
      success: false,
      message: "Invalid invitation role",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    const existingInvitation = await Invitation.findOne({
      email: normalizedEmail,
      workspaceId: req.user.workspaceId,
      status: "pending",
      expiresAt: { $gt: new Date() },
    });

    if (existingInvitation) {
      return res.status(409).json({
        success: false,
        message: "An active invitation already exists",
      });
    }

    const token = crypto.randomBytes(32).toString("hex");

    const invitation = await Invitation.create({
      email: normalizedEmail,
      workspaceId: req.user.workspaceId,
      role,
      tokenHash: hashToken(token),
      invitedBy: req.user._id,
      expiresAt: new Date(
        Date.now() + 48 * 60 * 60 * 1000
      ),
    });

    return res.status(201).json({
      success: true,
      message: "Invitation created successfully",
      data: {
        invitation: invitation.toJSON(),
        invitationToken: token,
      },
    });
  } catch (error) {
    console.error("Invitation creation failed:", error.name);

    return res.status(500).json({
      success: false,
      message: "Invitation creation failed",
    });
  }
}

// LIST INVITATIONS
async function listInvitations(req, res) {
  try {
    const invitations = await Invitation.find({
      workspaceId: req.user.workspaceId,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: invitations,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve invitations",
    });
  }
}

// REVOKE INVITATION
async function revokeInvitation(req, res) {
  const { invitationId } = req.params;

  if (!mongoose.isValidObjectId(invitationId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid invitation ID",
    });
  }

  try {
    const invitation = await Invitation.findOneAndUpdate(
      {
        _id: invitationId,
        workspaceId: req.user.workspaceId,
        status: "pending",
      },
      {
        $set: { status: "revoked" },
      },
      { returnDocument: "after" }
    );

    if (!invitation) {
      return res.status(404).json({
        success: false,
        message: "Pending invitation not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Invitation revoked successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to revoke invitation",
    });
  }
}

// ACCEPT INVITATION
async function acceptInvitation(req, res) {
  const { token, name, password } = req.body || {};

  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/.test(token) ||
    typeof name !== "string" ||
    !name.trim() ||
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({
      success: false,
      message: "Valid token, name and password are required",
    });
  }

  let claimedInvitation = null;
  let userCreated = false;

  try {
    const invitation = await Invitation.findOne({
      tokenHash: hashToken(token),
      status: "pending",
      expiresAt: { $gt: new Date() },
    });

    if (!invitation) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired invitation",
      });
    }

    const workspace = await Workspace.findById(
      invitation.workspaceId
    );

    if (
      !workspace ||
      workspace.status !== "active" ||
      workspace.type !== "organization"
    ) {
      return res.status(403).json({
        success: false,
        message: "Workspace unavailable",
      });
    }

    const existingUser = await User.findOne({
      email: invitation.email,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    const passwordHash = await hashPassword(password);

    // Claim invitation atomically to prevent repeated use
    claimedInvitation = await Invitation.findOneAndUpdate(
      {
        _id: invitation._id,
        status: "pending",
        expiresAt: { $gt: new Date() },
      },
      {
        $set: {
          status: "accepted",
          acceptedAt: new Date(),
        },
      },
      { returnDocument: "after" }
    );

    if (!claimedInvitation) {
      return res.status(400).json({
        success: false,
        message: "Invitation is no longer available",
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: claimedInvitation.email,
      passwordHash,
      role: claimedInvitation.role,
      workspaceId: claimedInvitation.workspaceId,
      status: "active",
    });

    userCreated = true;

    return res.status(201).json({
      success: true,
      message: "Invitation accepted successfully",
      data: {
        user: user.toJSON(),
      },
    });
  } catch (error) {
    if (claimedInvitation && !userCreated) {
      try {
        const registeredUser = await User.exists({
          email: claimedInvitation.email,
        });

        if (!registeredUser) {
          await Invitation.updateOne(
            {
              _id: claimedInvitation._id,
              status: "accepted",
            },
            {
              $set: {
                status: "pending",
                acceptedAt: null,
              },
            }
          );
        }
      } catch (cleanupError) {
        console.error(
          "Invitation recovery failed:",
          cleanupError.name
        );
      }
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to accept invitation",
    });
  }
}

module.exports = {
  createInvitation,
  listInvitations,
  revokeInvitation,
  acceptInvitation,
};
