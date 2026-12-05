const mongoose = require("mongoose");
const { DEFAULT_ROLE_PERMISSIONS } = require("../config/rbac.config.js");

const systemSettingsSchema = new mongoose.Schema({
  key: { type: String, default: "global", unique: true },
  enforceSingleSession: { type: Boolean, default: true },
  requireEmailVerification: { type: Boolean, default: true },
  maxFailedLoginAttempts: { type: Number, default: 5 },
  lockoutDurationMinutes: { type: Number, default: 15 },
  passwordExpiryDays: { type: Number, default: 90 },
  allowSelfRegistration: { type: Boolean, default: true },
  defaultDifficulty: {
    type: String,
    enum: ["EASY", "MEDIUM", "HARD"],
    default: "MEDIUM",
  },
  rolePermissions: {
    type: mongoose.Schema.Types.Mixed,
    default: () => ({ ...DEFAULT_ROLE_PERMISSIONS }),
  },
  customRoles: [
    {
      name: { type: String },
      description: { type: String },
      permissions: [{ type: String }],
    },
  ],
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("SystemSettings", systemSettingsSchema);
