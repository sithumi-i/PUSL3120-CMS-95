
const mongoose = require("mongoose");
const User = require("../models/User");
const RefreshSession = require("../models/RefreshSession");

const MANAGEABLE_ROLES = [
  "editor",
  "reviewer",
  "viewer",
];

// LIST WORKSPACE USERS
async function listUsers(req, res) {
  try {
    const users = await User.find({
      workspaceId: req.user.workspaceId,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: users,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve users",
    });
  }
}

// GET WORKSPACE USER
async function getUser(req, res) {
  const { userId } = req.params;

  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid user ID",
    });
  }

  try {
    const user = await User.findOne({
      _id: userId,
      workspaceId: req.user.workspaceId,
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve user",
    });
  }
}

// UPDATE USER ROLE
async function updateUserRole(req, res) {
  const { userId } = req.params;
  const { role } = req.body || {};

  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid user ID",
    });
  }

  if (!MANAGEABLE_ROLES.includes(role)) {
    return res.status(400).json({
      success: false,
      message: "Invalid role",
    });
  }

  if (req.workspace.ownerId.equals(userId)) {
    return res.status(403).json({
      success: false,
      message: "Workspace owner role cannot be changed",
    });
  }

  try {
    const user = await User.findOneAndUpdate(
      {
        _id: userId,
        workspaceId: req.user.workspaceId,
      },
      { $set: { role } },
      { returnDocument: "after", runValidators: true }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User role updated",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update user role",
    });
  }
}

// UPDATE USER STATUS
async function updateUserStatus(req, res) {
  const { userId } = req.params;
  const { status } = req.body || {};

  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid user ID",
    });
  }

  if (!["active", "inactive"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid user status",
    });
  }

  if (req.workspace.ownerId.equals(userId)) {
    return res.status(403).json({
      success: false,
      message: "Workspace owner status cannot be changed",
    });
  }

  try {
    const user = await User.findOneAndUpdate(
      {
        _id: userId,
        workspaceId: req.user.workspaceId,
      },
      { $set: { status } },
      { returnDocument: "after", runValidators: true }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (status === "inactive") {
      await RefreshSession.updateMany(
        {
          userId: user._id,
          revokedAt: null,
        },
        {
          $set: { revokedAt: new Date() },
        }
      );
    }

    return res.status(200).json({
      success: true,
      message: "User status updated",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update user status",
    });
  }
}

// UPDATE OWN PROFILE
async function updateProfile(req, res) {
  const { name } = req.body || {};

  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({
      success: false,
      message: "Valid name is required",
    });
  }

  try {
    const user = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        workspaceId: req.user.workspaceId,
        status: "active",
      },
      {
        $set: { name: name.trim() },
      },
      { returnDocument: "after", runValidators: true }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update profile",
    });
  }
}

module.exports = {
  listUsers,
  getUser,
  updateUserRole,
  updateUserStatus,
  updateProfile,
};
