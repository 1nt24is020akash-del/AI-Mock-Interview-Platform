const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../models/User.js");
const UserSession = require("../models/UserSession.js");
const SecurityEvent = require("../models/SecurityEvent.js");
const SystemSettings = require("../models/SystemSettings.js");
const { JWT_SECRET } = require("../config/jwt.js");
const { resolvePermissions } = require("../config/rbac.config.js");
const {
  validatePasswordStrength,
  hashToken,
  generateSecureToken,
  generateVerificationCode,
  encryptSensitive,
  parseDeviceInfo,
} = require("../utils/security.utils.js");

const signToken = (userId, role = "student", sessionId = null) => {
  const payload = { userId, role };
  if (sessionId) payload.jti = sessionId;
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
};

async function getGlobalSettings() {
  let settings = await SystemSettings.findOne({ key: "global" }).lean().catch(() => null);
  if (!settings) {
    settings = await SystemSettings.create({ key: "global" }).catch(() => ({
      enforceSingleSession: true,
      requireEmailVerification: true,
      maxFailedLoginAttempts: 5,
      lockoutDurationMinutes: 15,
      passwordExpiryDays: 90,
      allowSelfRegistration: true,
      rolePermissions: null,
    }));
  }
  return settings;
}

async function createSessionAndToken(user, req, settings) {
  const dev = parseDeviceInfo(req);
  const sessionId = crypto.randomUUID ? crypto.randomUUID() : generateSecureToken(16);
  const enforceSingle =
    user.enforceSingleSession !== undefined
      ? user.enforceSingleSession
      : settings?.enforceSingleSession ?? true;

  let replacedCount = 0;
  if (enforceSingle) {
    const activeOthers = await UserSession.find({
      userId: user._id,
      isActive: true,
    }).lean();
    if (activeOthers.length > 0) {
      replacedCount = activeOthers.length;
      await UserSession.updateMany(
        { userId: user._id, isActive: true },
        {
          $set: {
            isActive: false,
            revokedReason: "Signed in from another device (single-session policy).",
          },
        }
      );
      await SecurityEvent.create({
        userId: user._id,
        email: user.email,
        type: "DUPLICATE_SESSION_REPLACED",
        severity: "WARNING",
        message: `Ended ${replacedCount} previous active session(s) on new login from ${dev.deviceName}.`,
        deviceName: dev.deviceName,
        ipAddress: dev.ipAddress,
      }).catch(() => {});
    }
  }

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await UserSession.create({
    userId: user._id,
    sessionId,
    deviceName: dev.deviceName,
    browser: dev.browser,
    os: dev.os,
    ipAddress: dev.ipAddress,
    userAgentEncrypted: encryptSensitive(dev.userAgent),
    isActive: true,
    lastActiveAt: new Date(),
    expiresAt,
  });

  const permissions = resolvePermissions(
    user.role || "student",
    user.customPermissions || [],
    settings?.rolePermissions || null
  );
  const token = signToken(user._id.toString(), user.role || "student", sessionId);

  return { token, sessionId, permissions, dev, replacedCount };
}

function formatUserResponse(user, permissions, passwordExpiryDays = 90) {
  const updatedAt = user.passwordUpdatedAt ? new Date(user.passwordUpdatedAt) : new Date(user.createdAt || Date.now());
  const daysSinceUpdate = Math.floor((Date.now() - updatedAt.getTime()) / 86400000);
  const passwordUpdateRequired = daysSinceUpdate >= passwordExpiryDays;

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role || "student",
    permissions,
    candidateType: user.candidateType || "fresher",
    isEmailVerified: user.isEmailVerified !== false,
    enforceSingleSession: user.enforceSingleSession !== false,
    passwordUpdatedAt: updatedAt,
    daysSincePasswordUpdate: daysSinceUpdate,
    passwordUpdateRequired,
  };
}

const register = async (req, res) => {
  try {
    const { name, email, password, role = "student" } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const strength = validatePasswordStrength(password);
    if (!strength.isValid) {
      return res.status(400).json({
        message: strength.errors[0],
        errors: strength.errors,
        passwordStrength: strength,
      });
    }

    const settings = await getGlobalSettings();
    if (settings?.allowSelfRegistration === false) {
      return res.status(403).json({ message: "Self-registration is currently disabled by administrator." });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(409).json({ message: "Email already in use. Please sign in instead." });
    }

    const validRoles = ["student", "mentor", "admin"];
    const chosenRole = validRoles.includes(String(role).toLowerCase())
      ? String(role).toLowerCase()
      : "student";

    const verificationCode = generateVerificationCode();
    const verificationToken = generateSecureToken(24);
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const requireVerif = settings?.requireEmailVerification !== false;

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: chosenRole,
      isEmailVerified: !requireVerif,
      emailVerificationCodeHash: hashToken(verificationCode),
      emailVerificationTokenHash: hashToken(verificationToken),
      emailVerificationExpires: verificationExpires,
    });

    const dev = parseDeviceInfo(req);
    await SecurityEvent.create({
      userId: user._id,
      email: user.email,
      type: requireVerif ? "LOGIN_SUCCESS" : "EMAIL_VERIFIED",
      severity: "INFO",
      message: requireVerif
        ? `Account registered as ${chosenRole}. Awaiting email verification.`
        : `Account registered as ${chosenRole}.`,
      deviceName: dev.deviceName,
      ipAddress: dev.ipAddress,
    }).catch(() => {});

    if (requireVerif) {
      return res.status(201).json({
        requiresVerification: true,
        message: "Registration successful! Please verify your email using the 6-digit code.",
        email: user.email,
        devVerificationCode: verificationCode,
        devVerificationToken: verificationToken,
      });
    }

    const { token, permissions } = await createSessionAndToken(user, req, settings);
    return res.status(201).json({
      token,
      user: formatUserResponse(user, permissions, settings?.passwordExpiryDays || 90),
    });
  } catch (err) {
    console.error("Register error:", err);
    if (err.name === "ValidationError") {
      const messages = Object.values(err.errors || {}).map((e) => e.message);
      return res.status(400).json({ message: messages[0] || "Validation failed" });
    }
    if (err.code === 11000) {
      return res.status(409).json({ message: "Email already in use. Please sign in instead." });
    }
    res.status(500).json({ message: err.message || "Registration failed" });
  }
};

const verifyEmail = async (req, res) => {
  try {
    const { email, code, token: rawToken } = req.body;
    let user = null;

    if (rawToken) {
      user = await User.findOne({
        emailVerificationTokenHash: hashToken(rawToken),
        emailVerificationExpires: { $gt: new Date() },
      });
    } else if (email && code) {
      user = await User.findOne({
        email: String(email).trim().toLowerCase(),
        emailVerificationCodeHash: hashToken(String(code).trim()),
        emailVerificationExpires: { $gt: new Date() },
      });
    } else {
      return res.status(400).json({ message: "Verification code or token is required." });
    }

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired verification code." });
    }

    user.isEmailVerified = true;
    user.emailVerificationCodeHash = null;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpires = null;
    await user.save();

    const settings = await getGlobalSettings();
    const { token, permissions, dev } = await createSessionAndToken(user, req, settings);

    user.lastLoginAt = new Date();
    user.lastLoginDevice = dev.deviceName;
    user.lastLoginIp = dev.ipAddress;
    await user.save();

    await SecurityEvent.create({
      userId: user._id,
      email: user.email,
      type: "EMAIL_VERIFIED",
      severity: "INFO",
      message: `Email verified and first authenticated session started from ${dev.deviceName}.`,
      deviceName: dev.deviceName,
      ipAddress: dev.ipAddress,
    }).catch(() => {});

    return res.json({
      message: "Email verified successfully!",
      token,
      user: formatUserResponse(user, permissions, settings?.passwordExpiryDays || 90),
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Verification failed" });
  }
};

const resendVerification = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: "Email is required." });

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: "Account not found." });
    }
    if (user.isEmailVerified !== false) {
      return res.status(400).json({ message: "Email is already verified. Please sign in." });
    }

    const verificationCode = generateVerificationCode();
    const verificationToken = generateSecureToken(24);
    user.emailVerificationCodeHash = hashToken(verificationCode);
    user.emailVerificationTokenHash = hashToken(verificationToken);
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    return res.json({
      message: "A new verification code has been generated.",
      devVerificationCode: verificationCode,
      devVerificationToken: verificationToken,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Could not resend verification code" });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    const dev = parseDeviceInfo(req);
    const settings = await getGlobalSettings();
    const maxAttempts = settings?.maxFailedLoginAttempts || 5;
    const lockMinutes = settings?.lockoutDurationMinutes || 15;

    if (!user) {
      await SecurityEvent.create({
        email: normalizedEmail,
        type: "LOGIN_FAILED",
        severity: "WARNING",
        message: `Failed login attempt for unknown email '${normalizedEmail}'.`,
        deviceName: dev.deviceName,
        ipAddress: dev.ipAddress,
      }).catch(() => {});
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (user.accountDisabled) {
      return res.status(403).json({
        code: "ACCOUNT_DISABLED",
        message: "Your account has been disabled by an administrator.",
      });
    }

    // Check active account lockout
    if (user.isLocked()) {
      const remainingMins = Math.max(
        1,
        Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000)
      );
      return res.status(423).json({
        code: "ACCOUNT_LOCKED",
        message: `Account is temporarily locked due to multiple failed login attempts. Try again in ${remainingMins} minute(s) or reset your password.`,
        lockUntil: user.lockUntil,
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= maxAttempts) {
        user.lockUntil = new Date(Date.now() + lockMinutes * 60 * 1000);
        await user.save();

        await SecurityEvent.create({
          userId: user._id,
          email: user.email,
          type: "ACCOUNT_LOCKED",
          severity: "CRITICAL",
          message: `Account locked for ${lockMinutes} minutes after ${user.failedLoginAttempts} consecutive failed attempts from ${dev.deviceName}.`,
          deviceName: dev.deviceName,
          ipAddress: dev.ipAddress,
        }).catch(() => {});

        return res.status(423).json({
          code: "ACCOUNT_LOCKED",
          message: `Too many failed login attempts. Account locked for ${lockMinutes} minutes.`,
          lockUntil: user.lockUntil,
        });
      }

      await user.save();
      const remaining = maxAttempts - user.failedLoginAttempts;

      await SecurityEvent.create({
        userId: user._id,
        email: user.email,
        type: user.failedLoginAttempts >= 3 ? "SUSPICIOUS_ACTIVITY" : "LOGIN_FAILED",
        severity: user.failedLoginAttempts >= 3 ? "CRITICAL" : "WARNING",
        message: `Failed login attempt #${user.failedLoginAttempts} from ${dev.deviceName} (${dev.ipAddress}).`,
        deviceName: dev.deviceName,
        ipAddress: dev.ipAddress,
      }).catch(() => {});

      return res.status(401).json({
        message: `Invalid email or password. ${remaining} attempt(s) remaining before temporary lockout.`,
      });
    }

    // Enforce email verification for accounts marked unverified
    if (user.isEmailVerified === false) {
      return res.status(403).json({
        code: "EMAIL_NOT_VERIFIED",
        requiresVerification: true,
        email: user.email,
        message: "Please verify your email address before signing in.",
      });
    }

    // Detect unusual device/IP change
    if (
      user.lastLoginDevice &&
      (user.lastLoginDevice !== dev.deviceName || (user.lastLoginIp && user.lastLoginIp !== dev.ipAddress))
    ) {
      await SecurityEvent.create({
        userId: user._id,
        email: user.email,
        type: "SUSPICIOUS_ACTIVITY",
        severity: "WARNING",
        message: `New device/location sign-in detected: ${dev.deviceName} (${dev.ipAddress}), previously ${user.lastLoginDevice}.`,
        deviceName: dev.deviceName,
        ipAddress: dev.ipAddress,
      }).catch(() => {});
    }

    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.lastLoginAt = new Date();
    user.lastLoginDevice = dev.deviceName;
    user.lastLoginIp = dev.ipAddress;
    await user.save();

    const { token, sessionId, permissions, replacedCount } = await createSessionAndToken(
      user,
      req,
      settings
    );

    await SecurityEvent.create({
      userId: user._id,
      email: user.email,
      type: "LOGIN_SUCCESS",
      severity: "INFO",
      message: `Signed in successfully from ${dev.deviceName} (${dev.ipAddress}).`,
      deviceName: dev.deviceName,
      ipAddress: dev.ipAddress,
    }).catch(() => {});

    res.json({
      token,
      sessionId,
      replacedSessionsCount: replacedCount,
      user: formatUserResponse(user, permissions, settings?.passwordExpiryDays || 90),
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: err.message || "Login failed" });
  }
};

const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password -passwordHistory");
    if (!user) return res.status(404).json({ message: "User not found" });
    const settings = await getGlobalSettings();
    const permissions = resolvePermissions(
      user.role || "student",
      user.customPermissions || [],
      settings?.rolePermissions || null
    );
    res.json({
      user: formatUserResponse(user, permissions, settings?.passwordExpiryDays || 90),
    });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: "Email is required." });

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    const dev = parseDeviceInfo(req);

    if (!user) {
      return res.json({
        message: "If an account exists for that email, a time-limited reset token has been generated.",
      });
    }

    const resetToken = generateSecureToken(24);
    user.resetPasswordTokenHash = hashToken(resetToken);
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    await user.save();

    await SecurityEvent.create({
      userId: user._id,
      email: user.email,
      type: "PASSWORD_RESET_REQUESTED",
      severity: "WARNING",
      message: `Time-limited password reset token issued (15m TTL) from ${dev.deviceName}.`,
      deviceName: dev.deviceName,
      ipAddress: dev.ipAddress,
    }).catch(() => {});

    return res.json({
      message: "Time-limited password reset token generated (expires in 15 minutes).",
      devResetToken: resetToken,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to initiate password reset" });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({ message: "Reset token and new password are required." });
    }

    const strength = validatePasswordStrength(newPassword);
    if (!strength.isValid) {
      return res.status(400).json({
        message: strength.errors[0],
        errors: strength.errors,
      });
    }

    const user = await User.findOne({
      resetPasswordTokenHash: hashToken(token),
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: "Password reset token is invalid or has expired." });
    }

    // Enforce password history reuse prevention
    for (const oldHash of user.passwordHistory || []) {
      if (await bcrypt.compare(newPassword, oldHash)) {
        return res.status(400).json({
          message: "Cannot reuse a recent password. Please choose a new password.",
        });
      }
    }

    user.password = newPassword;
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpires = null;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    // Revoke all existing sessions after password reset
    await UserSession.updateMany(
      { userId: user._id, isActive: true },
      { $set: { isActive: false, revokedReason: "Revoked due to password reset." } }
    );

    const dev = parseDeviceInfo(req);
    await SecurityEvent.create({
      userId: user._id,
      email: user.email,
      type: "PASSWORD_RESET_COMPLETED",
      severity: "INFO",
      message: `Password reset completed and all previous sessions revoked from ${dev.deviceName}.`,
      deviceName: dev.deviceName,
      ipAddress: dev.ipAddress,
    }).catch(() => {});

    return res.json({ message: "Password has been reset successfully. Please sign in." });
  } catch (err) {
    res.status(500).json({ message: err.message || "Password reset failed" });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Current and new password are required." });
    }

    const strength = validatePasswordStrength(newPassword);
    if (!strength.isValid) {
      return res.status(400).json({
        message: strength.errors[0],
        errors: strength.errors,
      });
    }

    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found." });

    const validCurrent = await user.comparePassword(currentPassword);
    if (!validCurrent) {
      return res.status(401).json({ message: "Current password is incorrect." });
    }

    for (const oldHash of user.passwordHistory || []) {
      if (await bcrypt.compare(newPassword, oldHash)) {
        return res.status(400).json({
          message: "Cannot reuse your recent passwords. Choose a distinct password.",
        });
      }
    }

    user.password = newPassword;
    await user.save();

    const dev = parseDeviceInfo(req);
    await SecurityEvent.create({
      userId: user._id,
      email: user.email,
      type: "PASSWORD_CHANGED",
      severity: "INFO",
      message: `Password updated per security policy from ${dev.deviceName}.`,
      deviceName: dev.deviceName,
      ipAddress: dev.ipAddress,
    }).catch(() => {});

    return res.json({
      message: "Password updated successfully.",
      passwordUpdatedAt: user.passwordUpdatedAt,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Password update failed" });
  }
};

const getSecurityOverview = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password -passwordHistory");
    if (!user) return res.status(404).json({ message: "User not found" });

    const settings = await getGlobalSettings();
    const [sessions, events] = await Promise.all([
      UserSession.find({ userId: req.userId }).sort({ lastActiveAt: -1 }).limit(20).lean(),
      SecurityEvent.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(30).lean(),
    ]);

    const permissions = resolvePermissions(
      user.role || "student",
      user.customPermissions || [],
      settings?.rolePermissions || null
    );

    const activeSessions = sessions
      .filter((s) => s.isActive)
      .map((s) => ({
        ...s,
        isCurrentSession: Boolean(req.sessionId && s.sessionId === req.sessionId),
      }));

    const loginHistory = events.filter((e) =>
      ["LOGIN_SUCCESS", "LOGIN_FAILED", "EMAIL_VERIFIED", "DUPLICATE_SESSION_REPLACED"].includes(
        e.type
      )
    );

    const securityAlerts = events.filter((e) =>
      [
        "ACCOUNT_LOCKED",
        "SUSPICIOUS_ACTIVITY",
        "PASSWORD_RESET_REQUESTED",
        "UNAUTHORIZED_ACCESS",
        "DUPLICATE_SESSION_REPLACED",
      ].includes(e.type)
    );

    return res.json({
      user: formatUserResponse(user, permissions, settings?.passwordExpiryDays || 90),
      passwordPolicy: {
        minLength: 8,
        requireUppercase: true,
        requireLowercase: true,
        requireNumber: true,
        requireSpecialChar: true,
        expiryDays: settings?.passwordExpiryDays || 90,
        preventReuseCount: 5,
      },
      activeSessions,
      sessionHistory: sessions,
      loginHistory,
      securityAlerts,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to load security overview" });
  }
};

const updateSecurityPreferences = async (req, res) => {
  try {
    const { enforceSingleSession } = req.body;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (typeof enforceSingleSession === "boolean") {
      user.enforceSingleSession = enforceSingleSession;
      await user.save();
    }

    return res.json({
      enforceSingleSession: user.enforceSingleSession,
      message: "Security preferences updated.",
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to update security preferences" });
  }
};

const revokeSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await UserSession.findOneAndUpdate(
      { sessionId, userId: req.userId },
      { $set: { isActive: false, revokedReason: "Revoked manually by user." } },
      { new: true }
    );
    if (!session) {
      return res.status(404).json({ message: "Session not found." });
    }

    const dev = parseDeviceInfo(req);
    await SecurityEvent.create({
      userId: req.userId,
      type: "SESSION_REVOKED",
      severity: "INFO",
      message: `Session on ${session.deviceName} was revoked manually.`,
      deviceName: dev.deviceName,
      ipAddress: dev.ipAddress,
    }).catch(() => {});

    return res.json({ message: "Session revoked.", session });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to revoke session" });
  }
};

const revokeOtherSessions = async (req, res) => {
  try {
    const query = { userId: req.userId, isActive: true };
    if (req.sessionId) {
      query.sessionId = { $ne: req.sessionId };
    }
    const result = await UserSession.updateMany(query, {
      $set: { isActive: false, revokedReason: "Revoked all other sessions by user." },
    });

    const dev = parseDeviceInfo(req);
    await SecurityEvent.create({
      userId: req.userId,
      type: "SESSION_REVOKED",
      severity: "INFO",
      message: `Revoked ${result.modifiedCount || 0} other active session(s).`,
      deviceName: dev.deviceName,
      ipAddress: dev.ipAddress,
    }).catch(() => {});

    return res.json({
      message: `Revoked ${result.modifiedCount || 0} other session(s).`,
      revokedCount: result.modifiedCount || 0,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to revoke sessions" });
  }
};

const acknowledgeAlerts = async (req, res) => {
  try {
    await SecurityEvent.updateMany(
      { userId: req.userId, acknowledged: false },
      { $set: { acknowledged: true } }
    );
    return res.json({ message: "Security alerts acknowledged." });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to acknowledge alerts" });
  }
};

const logoutSession = async (req, res) => {
  try {
    if (req.sessionId) {
      await UserSession.updateOne(
        { sessionId: req.sessionId, userId: req.userId },
        { $set: { isActive: false, revokedReason: "User logged out." } }
      );
    }
    return res.json({ message: "Logged out successfully." });
  } catch {
    return res.json({ message: "Logged out." });
  }
};

module.exports = {
  register,
  verifyEmail,
  resendVerification,
  login,
  getMe,
  forgotPassword,
  resetPassword,
  changePassword,
  getSecurityOverview,
  updateSecurityPreferences,
  revokeSession,
  revokeOtherSessions,
  acknowledgeAlerts,
  logoutSession,
};
