const SecurityEvent = require("../models/SecurityEvent.js");
const { parseDeviceInfo } = require("../utils/security.utils.js");

/**
 * Middleware: Restricts access to one of the specified roles.
 */
function requireRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map((r) => String(r).toLowerCase());
  return (req, res, next) => {
    const userRole = String(req.userRole || "student").toLowerCase();
    if (!normalizedAllowed.includes(userRole)) {
      const dev = parseDeviceInfo(req);
      SecurityEvent.create({
        userId: req.userId || null,
        type: "UNAUTHORIZED_ACCESS",
        severity: "WARNING",
        message: `Role '${userRole}' attempted unauthorized access to ${req.originalUrl} (requires: ${normalizedAllowed.join(", ")})`,
        deviceName: dev.deviceName,
        ipAddress: dev.ipAddress,
      }).catch(() => {});

      return res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN_ROLE",
          message: `Access denied. Required role: ${allowedRoles.join(" or ")}.`,
        },
      });
    }
    next();
  };
}

/**
 * Middleware: Restricts access to callers having all specified permissions.
 */
function requirePermission(...requiredPermissions) {
  return (req, res, next) => {
    const userPerms = req.userPermissions || [];
    const missing = requiredPermissions.filter((p) => !userPerms.includes(p));
    if (missing.length > 0) {
      const dev = parseDeviceInfo(req);
      SecurityEvent.create({
        userId: req.userId || null,
        type: "UNAUTHORIZED_ACCESS",
        severity: "WARNING",
        message: `Missing permission(s) [${missing.join(", ")}] for ${req.originalUrl}`,
        deviceName: dev.deviceName,
        ipAddress: dev.ipAddress,
      }).catch(() => {});

      return res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN_PERMISSION",
          message: `Insufficient permissions. Missing: ${missing.join(", ")}.`,
        },
      });
    }
    next();
  };
}

module.exports = { requireRole, requirePermission };
