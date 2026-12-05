const mongoose = require("mongoose");

const securityEventSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  email: { type: String, default: "" },
  type: {
    type: String,
    enum: [
      "LOGIN_SUCCESS",
      "LOGIN_FAILED",
      "ACCOUNT_LOCKED",
      "ACCOUNT_UNLOCKED",
      "EMAIL_VERIFIED",
      "PASSWORD_CHANGED",
      "PASSWORD_RESET_REQUESTED",
      "PASSWORD_RESET_COMPLETED",
      "SESSION_REVOKED",
      "DUPLICATE_SESSION_REPLACED",
      "SUSPICIOUS_ACTIVITY",
      "UNAUTHORIZED_ACCESS",
      "ROLE_UPDATED",
    ],
    required: true,
  },
  severity: {
    type: String,
    enum: ["INFO", "WARNING", "CRITICAL"],
    default: "INFO",
  },
  message: { type: String, required: true },
  deviceName: { type: String, default: "" },
  ipAddress: { type: String, default: "" },
  acknowledged: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("SecurityEvent", securityEventSchema);
