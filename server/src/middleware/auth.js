const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { JWT_SECRET } = require("../config/jwt.js");
const User = require("../models/User.js");
const UserSession = require("../models/UserSession.js");
const SystemSettings = require("../models/SystemSettings.js");
const { resolvePermissions } = require("../config/rbac.config.js");

const protect = async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "No token provided" });
  }

  try {
    const token = header.split(" ")[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    req.sessionId = decoded.jti || null;
    req.userRole = decoded.role || "student";

    if (mongoose.connection.readyState >= 1) {
      // Validate session if token includes session jti (duplicate session & revocation enforcement)
      if (decoded.jti) {
        const session = await UserSession.findOne({
          sessionId: decoded.jti,
          userId: decoded.userId,
        }).lean();

        if (!session || !session.isActive) {
          return res.status(401).json({
            code: "SESSION_REVOKED",
            message:
              session?.revokedReason ||
              "Session is no longer active. Please sign in again.",
          });
        }

        UserSession.updateOne(
          { _id: session._id },
          { $set: { lastActiveAt: new Date() } }
        ).catch(() => {});
      }

      const user = await User.findById(decoded.userId)
        .select("role customPermissions accountDisabled")
        .lean();

      if (!user) {
        return res.status(401).json({ message: "Account no longer exists" });
      }

      if (user.accountDisabled) {
        return res.status(403).json({
          code: "ACCOUNT_DISABLED",
          message: "This account has been disabled by an administrator.",
        });
      }

      const settings = await SystemSettings.findOne({ key: "global" })
        .select("rolePermissions")
        .lean()
        .catch(() => null);

      req.userRole = user.role || "student";
      req.userPermissions = resolvePermissions(
        req.userRole,
        user.customPermissions || [],
        settings?.rolePermissions || null
      );
    } else {
      req.userPermissions = resolvePermissions(req.userRole, []);
    }

    next();
  } catch (err) {
    res.status(401).json({ message: "Invalid or expired token" });
  }
};

module.exports = { protect };
