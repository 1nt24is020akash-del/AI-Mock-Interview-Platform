const express = require("express");
const { protect } = require("../middleware/auth.js");
const { requirePermission } = require("../middleware/rbac.js");
const {
  getArenaOverview,
  generateArenaChallenge,
  submitArenaChallenge,
} = require("../controllers/arenacontroller.js");

const router = express.Router();

router.use(protect);
router.use(requirePermission("arena:compete"));

router.get("/", getArenaOverview);
router.post("/generate", generateArenaChallenge);
router.post("/submit", submitArenaChallenge);

module.exports = router;
