const assert = require("assert");
const jwt = require("jsonwebtoken");

const { JWT_SECRET } = require("./src/config/jwt.js");
const {
  calculateNextDifficulty,
  classifyPerformance,
  isRepeatedAnswer,
  getNonDuplicateQuestion,
  validateAnswer,
} = require("./src/controllers/interviewcontroller.js");
const { analyzeReadiness, calculateReadinessPure } = require("./src/services/readiness.service.js");
const { generatePersonalizedRoadmap } = require("./src/services/roadmap.service.js");
const { COMPANY_PROFILES, getCompanyProfile } = require("./src/config/companies.config.js");
const {
  validatePasswordStrength,
  hashToken,
  encryptSensitive,
  decryptSensitive,
} = require("./src/utils/security.utils.js");
const {
  DEFAULT_ROLE_PERMISSIONS,
  resolvePermissions,
  hasPermission,
} = require("./src/config/rbac.config.js");
const { requireRole, requirePermission } = require("./src/middleware/rbac.js");
const { protect } = require("./src/middleware/auth.js");
const { optionalProtect } = require("./src/middleware/optionalAuth.js");

async function runVerification() {
  console.log("=== Verifying All 6 Platform Modules ===");

  // Task 1: Adaptive Interview Engine
  assert.strictEqual(classifyPerformance(85), "STRONG");
  assert.strictEqual(classifyPerformance(65), "AVERAGE");
  assert.strictEqual(classifyPerformance(30), "WEAK");
  assert.strictEqual(calculateNextDifficulty("MEDIUM", "STRONG"), "HARD");
  assert.strictEqual(calculateNextDifficulty("MEDIUM", "WEAK"), "EASY");
  assert.strictEqual(calculateNextDifficulty("MEDIUM", "AVERAGE"), "MEDIUM");
  assert.strictEqual(
    isRepeatedAnswer("React hooks manage state and lifecycle in functional components", [
      "React hooks manage state and lifecycle in functional components",
    ]),
    true
  );
  assert.strictEqual(validateAnswer("asdfghjkl").isValid, false);
  const q1 = getNonDuplicateQuestion("React", "MEDIUM", [], 0);
  const q2 = getNonDuplicateQuestion("React", "MEDIUM", [q1], 0);
  assert.notStrictEqual(q1, q2);
  console.log("PASS: Task 1 (Adaptive Interview Engine)");

  // Task 2: AI Placement Readiness Engine
  const readiness = analyzeReadiness({
    resumeScore: 80,
    interviewScore: 85,
    skillScore: 78,
    communicationScore: 82,
    candidateType: "fresher",
  });
  assert.strictEqual(readiness.success, true);
  assert(readiness.data.overallScore >= 80);
  assert.strictEqual(readiness.data.category, "Placement Ready");
  const pure = calculateReadinessPure({ resumeScore: 60, interviewScore: 55, skillScore: 50 });
  assert(pure.readinessScore < 65);
  const roadmap = await generatePersonalizedRoadmap({
    candidateType: "experienced",
    readinessScore: 70,
    weakAreas: ["System Design"],
  });
  assert(roadmap.weeklyPlan && roadmap.weeklyPlan.length === 4);
  console.log("PASS: Task 2 (AI Placement Readiness Engine)");

  // Task 3: AI Recruiter Simulator
  assert(COMPANY_PROFILES.length >= 6);
  const google = getCompanyProfile("google");
  const tcs = getCompanyProfile("tcs");
  const custom = getCompanyProfile(null, {
    name: "Stripe",
    category: "Fintech",
    focus: "Idempotency, APIs",
    difficulty: "HARD",
  });
  assert.strictEqual(google.name, "Google");
  assert.strictEqual(tcs.name, "TCS");
  assert.strictEqual(custom.name, "Stripe");
  assert.strictEqual(custom.defaultDifficulty, "HARD");
  console.log("PASS: Task 3 (AI Recruiter Simulator)");

  // Task 4: Peer Challenge Arena exports & models
  const arenaCtrl = require("./src/controllers/arenacontroller.js");
  assert.strictEqual(typeof arenaCtrl.getArenaOverview, "function");
  assert.strictEqual(typeof arenaCtrl.generateArenaChallenge, "function");
  assert.strictEqual(typeof arenaCtrl.submitArenaChallenge, "function");
  console.log("PASS: Task 4 (Peer Challenge Arena)");

  // Task 5: Enterprise Auth Security
  const weakPw = validatePasswordStrength("weak");
  assert.strictEqual(weakPw.isValid, false);
  const strongPw = validatePasswordStrength("StrongPass@2026");
  assert.strictEqual(strongPw.isValid, true);
  assert.notStrictEqual(hashToken("abc"), "abc");
  const cipher = encryptSensitive("Mozilla/5.0 Windows");
  assert.strictEqual(decryptSensitive(cipher), "Mozilla/5.0 Windows");

  const validJwt = jwt.sign({ userId: "6751a0000000000000000001", role: "student" }, JWT_SECRET);
  let mwPassed = false;
  await protect(
    { headers: { authorization: `Bearer ${validJwt}` } },
    { status: () => ({ json: () => {} }) },
    () => {
      mwPassed = true;
    }
  );
  assert.strictEqual(mwPassed, true);

  let optPassed = false;
  optionalProtect(
    { headers: { authorization: `Bearer ${validJwt}` } },
    { status: () => ({ json: () => {} }) },
    () => {
      optPassed = true;
    }
  );
  assert.strictEqual(optPassed, true);
  console.log("PASS: Task 5 (Enterprise Auth Security)");

  // Task 6: Role-Based Access Control (RBAC)
  const studentPerms = resolvePermissions("student", []);
  const mentorPerms = resolvePermissions("mentor", []);
  const adminPerms = resolvePermissions("admin", []);
  assert.strictEqual(hasPermission(studentPerms, "interview:create"), true);
  assert.strictEqual(hasPermission(studentPerms, "mentor:review_students"), false);
  assert.strictEqual(hasPermission(mentorPerms, "mentor:review_students"), true);
  assert.strictEqual(hasPermission(mentorPerms, "admin:manage_users"), false);
  assert.strictEqual(hasPermission(adminPerms, "admin:manage_users"), true);

  let forbiddenStatus = 0;
  requireRole("admin")(
    { userRole: "student", headers: {}, originalUrl: "/api/rbac/admin/users" },
    {
      status(c) {
        forbiddenStatus = c;
        return { json() {} };
      },
    },
    () => {}
  );
  assert.strictEqual(forbiddenStatus, 403);

  let permAllowed = false;
  requirePermission("mentor:provide_feedback")(
    { userPermissions: DEFAULT_ROLE_PERMISSIONS.mentor, headers: {}, originalUrl: "/api/rbac/mentor/feedback" },
    { status: () => ({ json: () => {} }) },
    () => {
      permAllowed = true;
    }
  );
  assert.strictEqual(permAllowed, true);
  console.log("PASS: Task 6 (RBAC System)");

  console.log("=== ALL 6 TASKS VERIFIED SUCCESSFULLY ===");
}

runVerification().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
