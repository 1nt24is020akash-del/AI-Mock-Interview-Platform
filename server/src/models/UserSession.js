const mongoose = require("mongoose");

const userSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  sessionId: { type: String, required: true, unique: true, index: true },
  deviceName: { type: String, default: "Unknown Device" },
  browser: { type: String, default: "Browser" },
  os: { type: String, default: "Unknown OS" },
  ipAddress: { type: String, default: "127.0.0.1" },
  userAgentEncrypted: { type: String, default: "" },
  isActive: { type: Boolean, default: true },
  revokedReason: { type: String, default: "" },
  lastActiveAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("UserSession", userSessionSchema);
