const express = require("express");
const {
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
} = require("../controllers/authcontroller.js");
const { protect } = require("../middleware/auth.js");

const router = express.Router();

router.post("/register", register);
router.post("/verify-email", verifyEmail);
router.post("/resend-verification", resendVerification);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

router.get("/me", protect, getMe);
router.post("/logout", protect, logoutSession);
router.post("/change-password", protect, changePassword);
router.get("/security-overview", protect, getSecurityOverview);
router.patch("/security-preferences", protect, updateSecurityPreferences);
router.delete("/sessions/:sessionId", protect, revokeSession);
router.post("/sessions/revoke-others", protect, revokeOtherSessions);
router.post("/alerts/acknowledge", protect, acknowledgeAlerts);

module.exports = router;
