
const mongoose = require("mongoose");
const User = require("../models/User");
const Workspace = require("../models/Workspace");
const { hashPassword } = require("../services/passwordService");

async function register(req, res) {
  const {
    name,
    email,
    password,
    workspaceType = "individual",
    workspaceName,
  } = req.body || {};

  // Validate required fields
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string" ||
    !name.trim() ||
    !email.trim() ||
    !password
  ) {
    return res.status(400).json({
      success: false,
      message: "Name, email and password are required",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // Validate email
  if (!emailRegex.test(normalizedEmail)) {
    return res.status(400).json({
      success: false,
      message: "Invalid email address",
    });
  }

  // Validate password
  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      message: "Password must be at least 8 characters",
    });
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({
      success: false,
      message: "Password must not exceed 72 bytes",
    });
  }

  // Validate workspace type
  if (!["individual", "organization"].includes(workspaceType)) {
    return res.status(400).json({
      success: false,
      message: "Invalid workspace type",
    });
  }

  // Organization workspace requires a name
  if (
    workspaceType === "organization" &&
    (typeof workspaceName !== "string" ||
      !workspaceName.trim())
  ) {
    return res.status(400).json({
      success: false,
      message: "Organization name is required",
    });
  }

  const finalWorkspaceName =
    workspaceType === "individual"
      ? `${name.trim()}'s Workspace`
      : workspaceName.trim();

  let createdWorkspace = null;
  let userCreated = false;

  try {
    // Check duplicate email
    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Generate IDs before creating records
    const userId = new mongoose.Types.ObjectId();
    const workspaceId = new mongoose.Types.ObjectId();

    // Create workspace
    createdWorkspace = await Workspace.create({
      _id: workspaceId,
      name: finalWorkspaceName,
      type: workspaceType,
      ownerId: userId,
      status: "active",
    });

    // Create workspace owner
    const user = await User.create({
      _id: userId,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "admin",
      workspaceId,
      status: "active",
    });

    userCreated = true;

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          workspaceId: user.workspaceId,
          status: user.status,
        },
        workspace: {
          id: createdWorkspace._id,
          name: createdWorkspace.name,
          type: createdWorkspace.type,
          ownerId: createdWorkspace.ownerId,
          status: createdWorkspace.status,
        },
      },
    });
  } catch (error) {
    // Remove workspace if user creation fails
    if (createdWorkspace && !userCreated) {
      try {
        await Workspace.deleteOne({
          _id: createdWorkspace._id,
        });
      } catch (cleanupError) {
        console.error(
          "Workspace cleanup failed:",
          cleanupError.message
        );
      }
    }

    // Handle duplicate email database errors
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    console.error("Registration failed:", error.name);

    return res.status(500).json({
      success: false,
      message: "Registration failed",
    });
  }
}

module.exports = {
  register,
};
