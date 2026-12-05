const User = require("../models/User.js");
const Interview = require("../models/Interview.js");
const UserSession = require("../models/UserSession.js");
const SecurityEvent = require("../models/SecurityEvent.js");
const SystemSettings = require("../models/SystemSettings.js");
const MentorFeedback = require("../models/MentorFeedback.js");
const { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } = require("../config/rbac.config.js");
const { parseDeviceInfo } = require("../utils/security.utils.js");

// ── MENTOR ENDPOINTS ──────────────────────────────────────────────────────────

const getMentorStudents = async (req, res) => {
  try {
    const students = await User.find({ role: "student" })
      .select("name email candidateType arenaXp arenaStreak arenaCompletedCount createdAt lastLoginAt")
      .sort({ createdAt: -1 })
      .lean();

    const interviews = await Interview.find({ isComplete: true })
      .select("userId domain score simulationMode companyProfile createdAt")
      .sort({ createdAt: -1 })
      .lean();

    const feedbacks = await MentorFeedback.find()
      .sort({ createdAt: -1 })
      .lean();

    const enriched = students.map((st) => {
      const stInterviews = interviews.filter((i) => String(i.userId) === String(st._id));
      const avgScore = stInterviews.length
        ? Math.round(stInterviews.reduce((s, i) => s + (i.score || 0), 0) / stInterviews.length)
        : 0;
      const stFeedbacks = feedbacks.filter((f) => String(f.studentId) === String(st._id));

      return {
        id: st._id,
        name: st.name,
        email: st.email,
        candidateType: st.candidateType || "fresher",
        interviewsCount: stInterviews.length,
        avgInterviewScore: avgScore,
        arenaXp: st.arenaXp || 0,
        arenaStreak: st.arenaStreak || 0,
        feedbackCount: stFeedbacks.length,
        recentInterviews: stInterviews.slice(0, 4).map((i) => ({
          id: i._id,
          domain: i.domain,
          score: i.score,
          simulationMode: i.simulationMode || "standard",
          companyName: i.companyProfile?.name || "",
          date: i.createdAt,
        })),
        lastLoginAt: st.lastLoginAt,
      };
    });

    res.json({ success: true, students: enriched });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to load students" });
  }
};

const getMentorStudentDetails = async (req, res) => {
  try {
    const student = await User.findById(req.params.id)
      .select("name email role candidateType arenaXp arenaStreak arenaCompletedCount createdAt")
      .lean();
    if (!student) return res.status(404).json({ message: "Student not found" });

    const [interviews, feedbacks] = await Promise.all([
      Interview.find({ userId: student._id, isComplete: true })
        .select("domain score duration simulationMode companyProfile companyEvaluation difficultyHistory feedback createdAt")
        .sort({ createdAt: -1 })
        .lean(),
      MentorFeedback.find({ studentId: student._id })
        .populate("mentorId", "name email")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    res.json({ success: true, student, interviews, feedbacks });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to load student details" });
  }
};

const submitMentorFeedback = async (req, res) => {
  try {
    const { studentId, interviewId = null, rating, strengths = [], improvements = [], comment } = req.body;
    if (!studentId || !rating || !comment?.trim()) {
      return res.status(400).json({ message: "studentId, rating (1-5), and comment are required." });
    }

    const student = await User.findById(studentId).select("_id name").lean();
    if (!student) return res.status(404).json({ message: "Student not found." });

    const doc = await MentorFeedback.create({
      mentorId: req.userId,
      studentId,
      interviewId: interviewId || null,
      rating: Math.min(5, Math.max(1, Number(rating))),
      strengths: Array.isArray(strengths) ? strengths.filter(Boolean) : [],
      improvements: Array.isArray(improvements) ? improvements.filter(Boolean) : [],
      comment: comment.trim(),
    });

    const populated = await MentorFeedback.findById(doc._id)
      .populate("mentorId", "name email")
      .lean();

    res.status(201).json({ success: true, feedback: populated });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to save mentor feedback" });
  }
};

const getStudentMentorFeedback = async (req, res) => {
  try {
    const feedbacks = await MentorFeedback.find({ studentId: req.userId })
      .populate("mentorId", "name email")
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, feedbacks });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to fetch mentor feedback" });
  }
};

// ── ADMINISTRATOR ENDPOINTS ───────────────────────────────────────────────────

const getAdminUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select(
        "name email role customPermissions candidateType isEmailVerified failedLoginAttempts lockUntil accountDisabled lastLoginAt lastLoginDevice arenaXp createdAt"
      )
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      users: users.map((u) => ({
        ...u,
        isLocked: Boolean(u.lockUntil && new Date(u.lockUntil).getTime() > Date.now()),
      })),
      availablePermissions: ALL_PERMISSIONS,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to list users" });
  }
};

const updateUserRole = async (req, res) => {
  try {
    const { role, customPermissions } = req.body;
    const validRoles = ["student", "mentor", "admin"];
    if (role && !validRoles.includes(role)) {
      return res.status(400).json({ message: "Invalid role. Choose student, mentor, or admin." });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (role) user.role = role;
    if (Array.isArray(customPermissions)) {
      user.customPermissions = customPermissions.filter((p) => ALL_PERMISSIONS.includes(p));
    }
    await user.save();

    const dev = parseDeviceInfo(req);
    await SecurityEvent.create({
      userId: user._id,
      email: user.email,
      type: "ROLE_UPDATED",
      severity: "WARNING",
      message: `Role updated to '${user.role}' by administrator.`,
      deviceName: dev.deviceName,
      ipAddress: dev.ipAddress,
    }).catch(() => {});

    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        customPermissions: user.customPermissions,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to update role" });
  }
};

const updateUserStatus = async (req, res) => {
  try {
    const { accountDisabled, unlock } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (typeof accountDisabled === "boolean") {
      user.accountDisabled = accountDisabled;
      if (accountDisabled) {
        await UserSession.updateMany(
          { userId: user._id, isActive: true },
          { $set: { isActive: false, revokedReason: "Account disabled by administrator." } }
        );
      }
    }

    if (unlock) {
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      await SecurityEvent.create({
        userId: user._id,
        email: user.email,
        type: "ACCOUNT_UNLOCKED",
        severity: "INFO",
        message: "Account lockout cleared by administrator.",
      }).catch(() => {});
    }

    await user.save();
    res.json({
      success: true,
      user: {
        id: user._id,
        accountDisabled: user.accountDisabled,
        failedLoginAttempts: user.failedLoginAttempts,
        isLocked: false,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to update account status" });
  }
};

const getAdminActivity = async (req, res) => {
  try {
    const [
      totalUsers,
      activeSessionsCount,
      completedInterviewsCount,
      securityEvents,
      recentInterviews,
    ] = await Promise.all([
      User.countDocuments(),
      UserSession.countDocuments({ isActive: true }),
      Interview.countDocuments({ isComplete: true }),
      SecurityEvent.find().sort({ createdAt: -1 }).limit(40).lean(),
      Interview.find({ isComplete: true })
        .populate("userId", "name email role")
        .select("domain score simulationMode companyProfile duration createdAt")
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
    ]);

    const roleCounts = await User.aggregate([
      { $group: { _id: "$role", count: { $sum: 1 } } },
    ]);

    const unauthorizedCount = securityEvents.filter(
      (e) => e.type === "UNAUTHORIZED_ACCESS"
    ).length;

    res.json({
      success: true,
      summary: {
        totalUsers,
        activeSessionsCount,
        completedInterviewsCount,
        unauthorizedCount,
        roleBreakdown: roleCounts.reduce((acc, r) => {
          acc[r._id || "student"] = r.count;
          return acc;
        }, {}),
      },
      securityEvents,
      recentInterviews,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to fetch platform activity" });
  }
};

const getAdminSettings = async (req, res) => {
  try {
    let settings = await SystemSettings.findOne({ key: "global" }).lean();
    if (!settings) {
      settings = await SystemSettings.create({ key: "global" });
    }
    res.json({
      success: true,
      settings,
      allPermissions: ALL_PERMISSIONS,
      defaultRolePermissions: DEFAULT_ROLE_PERMISSIONS,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to load system settings" });
  }
};

const updateAdminSettings = async (req, res) => {
  try {
    const {
      enforceSingleSession,
      requireEmailVerification,
      maxFailedLoginAttempts,
      lockoutDurationMinutes,
      passwordExpiryDays,
      allowSelfRegistration,
      defaultDifficulty,
      rolePermissions,
      customRoles,
    } = req.body;

    let settings = await SystemSettings.findOne({ key: "global" });
    if (!settings) {
      settings = new SystemSettings({ key: "global" });
    }

    if (typeof enforceSingleSession === "boolean")
      settings.enforceSingleSession = enforceSingleSession;
    if (typeof requireEmailVerification === "boolean")
      settings.requireEmailVerification = requireEmailVerification;
    if (typeof allowSelfRegistration === "boolean")
      settings.allowSelfRegistration = allowSelfRegistration;
    if (typeof maxFailedLoginAttempts === "number")
      settings.maxFailedLoginAttempts = Math.min(20, Math.max(2, maxFailedLoginAttempts));
    if (typeof lockoutDurationMinutes === "number")
      settings.lockoutDurationMinutes = Math.min(1440, Math.max(1, lockoutDurationMinutes));
    if (typeof passwordExpiryDays === "number")
      settings.passwordExpiryDays = Math.min(365, Math.max(7, passwordExpiryDays));
    if (["EASY", "MEDIUM", "HARD"].includes(defaultDifficulty))
      settings.defaultDifficulty = defaultDifficulty;
    if (rolePermissions && typeof rolePermissions === "object")
      settings.rolePermissions = rolePermissions;
    if (Array.isArray(customRoles))
      settings.customRoles = customRoles;

    settings.updatedAt = new Date();
    await settings.save();

    res.json({ success: true, settings, message: "System settings saved." });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to update settings" });
  }
};

module.exports = {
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
};
