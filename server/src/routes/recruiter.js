const express = require("express");
const { protect } = require("../middleware/auth.js");
const { requirePermission } = require("../middleware/rbac.js");
const {
  getCompanyProfiles,
  startCompanySimulation,
  submitCompanyAnswer,
} = require("../controllers/recruitercontroller.js");

const router = express.Router();

router.use(protect);
router.use(requirePermission("recruiter:simulate"));

router.get("/companies", getCompanyProfiles);
router.post("/start", startCompanySimulation);
router.post("/submit-answer", submitCompanyAnswer);

module.exports = router;
