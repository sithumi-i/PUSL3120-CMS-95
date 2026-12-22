
const { rateLimit } = require("express-rate-limit");

// General API rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

// Login, registration and invitation acceptance
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts.",
  },
});

// Protect cookie-based authentication requests
function protectOrigin(req, res, next) {
  const origin = req.get("Origin");
  const fetchSite = req.get("Sec-Fetch-Site");

  if (
    fetchSite === "cross-site" ||
    (origin && origin !== process.env.CLIENT_URL)
  ) {
    return res.status(403).json({
      success: false,
      message: "Request origin is not allowed",
    });
  }

  next();
}

module.exports = {
  apiLimiter,
  authLimiter,
  protectOrigin,
};
