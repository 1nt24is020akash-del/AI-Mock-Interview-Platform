const express = require("express");
const {
  startInterview,
  submitAnswer,
  skipQuestion,
  terminateInterview,
  getInterviews,
  getInterview,
} = require("../controllers/interviewcontroller.js");
const { protect } = require("../middleware/auth.js");
const { requirePermission } = require("../middleware/rbac.js");

const router = express.Router();

router.use(protect); // all routes require auth

router.post("/start", requirePermission("interview:create"), startInterview);
router.post("/submit-answer", requirePermission("interview:create"), submitAnswer);
router.post("/skip-question", requirePermission("interview:create"), skipQuestion);
router.post("/terminate", requirePermission("interview:create"), terminateInterview);
router.get("/", requirePermission("interview:read"), getInterviews);
router.get("/:id", requirePermission("interview:read"), getInterview);

module.exports = router;
