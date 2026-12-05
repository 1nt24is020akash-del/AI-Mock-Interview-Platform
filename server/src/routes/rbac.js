const express = require("express");
const { protect } = require("../middleware/auth.js");
const { requireRole, requirePermission } = require("../middleware/rbac.js");
const {
  getMentorStudents,
  getMentorStudentDetails,
  submitMentorFeedback,
  getStudentMentorFeedback,
  getAdminUsers,
  updateUserRole,
  updateUserStatus,
  getAdminActivity,
  getAdminSettings,
  updateAdminSettings,
} = require("../controllers/rbaccontroller.js");

const router = express.Router();

router.use(protect);

// Student feedback view
router.get("/student/feedback", requirePermission("feedback:read"), getStudentMentorFeedback);

// Mentor routes (accessible to mentors & admins)
router.get(
  "/mentor/students",
  requireRole("mentor", "admin"),
  requirePermission("mentor:review_students"),
  getMentorStudents
);
router.get(
  "/mentor/students/:id",
  requireRole("mentor", "admin"),
  requirePermission("mentor:review_students"),
  getMentorStudentDetails
);
router.post(
  "/mentor/feedback",
  requireRole("mentor", "admin"),
  requirePermission("mentor:provide_feedback"),
  submitMentorFeedback
);

// Administrator routes
router.get(
  "/admin/users",
  requireRole("admin"),
  requirePermission("admin:manage_users"),
  getAdminUsers
);
router.patch(
  "/admin/users/:id/role",
  requireRole("admin"),
  requirePermission("admin:manage_users"),
  updateUserRole
);
router.patch(
  "/admin/users/:id/status",
  requireRole("admin"),
  requirePermission("admin:manage_users"),
  updateUserStatus
);
router.get(
  "/admin/activity",
  requireRole("admin"),
  requirePermission("admin:monitor_activity"),
  getAdminActivity
);
router.get(
  "/admin/settings",
  requireRole("admin"),
  requirePermission("admin:manage_settings"),
  getAdminSettings
);
router.put(
  "/admin/settings",
  requireRole("admin"),
  requirePermission("admin:manage_settings"),
  updateAdminSettings
);

module.exports = router;
