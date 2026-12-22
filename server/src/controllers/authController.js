
const mongoose = require("mongoose");
const User = require("../models/User");
const Workspace = require("../models/Workspace");

const {
  hashPassword,
  comparePassword,
} = require("../services/passwordService");

const {
  generateAccessToken,
  verifyRefreshToken,
} = require("../services/tokenService");

const {
  createRefreshSession,
  rotateRefreshSession,
  revokeRefreshSession,
} = require("../services/refreshSessionService");

// ==========================================
// REGISTER
// ==========================================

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
    (typeof workspaceName !== "string" || !workspaceName.trim())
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

// ==========================================
// LOGIN
// ==========================================

async function login(req, res) {
  const { email, password } = req.body || {};

  // Validate login inputs
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({
      success: false,
      message: "Valid email and password are required",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    // Find user and retrieve password hash
    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+passwordHash");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Verify password
    const isPasswordValid = await comparePassword(
      password,
      user.passwordHash
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Check user account status
    if (user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive",
      });
    }

    // Check workspace status
    const workspace = await Workspace.findById(
      user.workspaceId
    );

    if (!workspace || workspace.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Workspace is unavailable",
      });
    }

    // Generate access token
    const accessToken = generateAccessToken(user);

    // Update last login timestamp
    user.lastLoginAt = new Date();
    await user.save();

    // Generate refresh token and save hashed session
    const refreshToken = await createRefreshSession(user);

    // Store refresh token in an HTTP-only cookie
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/api/auth",
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        accessToken,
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
  } catch (error) {
    console.error("Login failed:", error.name);

    return res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
}

// ==========================================
// REFRESH TOKEN
// ==========================================

async function refresh(req, res) {
  const oldToken = req.cookies?.refreshToken;

  // Check refresh token cookie
  if (!oldToken) {
    return res.status(401).json({
      success: false,
      message: "Refresh token required",
    });
  }

  let decoded;

  // Verify refresh token
  try {
    decoded = verifyRefreshToken(oldToken);
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired refresh token",
    });
  }

  try {
    // Check user account
    const user = await User.findById(decoded.sub);

    if (!user || user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Account unavailable",
      });
    }

    // Check workspace
    const workspace = await Workspace.findById(
      user.workspaceId
    );

    if (!workspace || workspace.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Workspace unavailable",
      });
    }

    // Generate new access token
    const accessToken = generateAccessToken(user);

    // Rotate refresh token
    const newRefreshToken = await rotateRefreshSession(
      oldToken,
      user
    );

    // Reject invalid, expired or previously used sessions
    if (!newRefreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh session is invalid or expired",
      });
    }

    // Replace old refresh token cookie
    res.cookie("refreshToken", newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/api/auth",
    });

    return res.status(200).json({
      success: true,
      message: "Token refreshed successfully",
      data: {
        accessToken,
      },
    });
  } catch (error) {
    console.error("Refresh failed:", error.name);

    return res.status(500).json({
      success: false,
      message: "Token refresh failed",
    });
  }
}

// ==========================================
// LOGOUT
// ==========================================

async function logout(req, res) {
  const token = req.cookies?.refreshToken;

  try {
    // Revoke refresh session in database
    if (token) {
      await revokeRefreshSession(token);
    }

    // Remove refresh token cookie
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/api/auth",
    });

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    console.error("Logout failed:", error.name);

    return res.status(500).json({
      success: false,
      message: "Logout failed",
    });
  }
}

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  register,
  login,
  refresh,
  logout,
};
