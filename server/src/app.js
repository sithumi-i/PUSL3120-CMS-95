
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");

const authRoutes = require("./routes/authRoutes");
const invitationRoutes = require("./routes/invitationRoutes");
const userRoutes = require("./routes/userRoutes");

const {
  apiLimiter,
  authLimiter,
  protectOrigin,
} = require("./middleware/securityMiddleware");

const {
  notFound,
  errorHandler,
} = require("./middleware/errorMiddleware");

const app = express();

app.disable("x-powered-by");

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);

app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

// General API protection
app.use("/api", apiLimiter);

// Authentication rate limiting
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/invitations/accept", authLimiter);

// Browser origin protection
app.use("/api/auth/login", protectOrigin);
app.use("/api/auth/refresh", protectOrigin);
app.use("/api/auth/logout", protectOrigin);

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "OmniPost CMS API is running",
  });
});

// Application routes
app.use("/api/auth", authRoutes);
app.use("/api/invitations", invitationRoutes);
app.use("/api/users", userRoutes);

// Error handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;
