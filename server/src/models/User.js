const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, unique: true },
  password: { type: String, required: true, minlength: 6 },
  candidateType: {
    type: String,
    enum: ["fresher", "internship_seeker", "experienced"],
    default: "fresher",
  },

  // RBAC fields
  role: {
    type: String,
    enum: ["student", "mentor", "admin"],
    default: "student",
  },
  customPermissions: [{ type: String }],

  // Enterprise Auth Security fields
  isEmailVerified: { type: Boolean, default: true },
  emailVerificationTokenHash: { type: String, default: null },
  emailVerificationCodeHash: { type: String, default: null },
  emailVerificationExpires: { type: Date, default: null },

  resetPasswordTokenHash: { type: String, default: null },
  resetPasswordExpires: { type: Date, default: null },

  failedLoginAttempts: { type: Number, default: 0 },
  lockUntil: { type: Date, default: null },
  lastLoginAt: { type: Date, default: null },
  lastLoginDevice: { type: String, default: "" },
  lastLoginIp: { type: String, default: "" },

  passwordUpdatedAt: { type: Date, default: Date.now },
  passwordHistory: [{ type: String }],
  enforceSingleSession: { type: Boolean, default: true },
  accountDisabled: { type: Boolean, default: false },

  // Peer Challenge Arena Gamification fields
  arenaXp: { type: Number, default: 0 },
  arenaStreak: { type: Number, default: 0 },
  arenaLongestStreak: { type: Number, default: 0 },
  arenaLastChallengeDate: { type: String, default: "" },
  arenaCompletedCount: { type: Number, default: 0 },
  arenaAvgScore: { type: Number, default: 0 },
  arenaBestScore: { type: Number, default: 0 },
  arenaBadges: [
    {
      id: { type: String },
      name: { type: String },
      icon: { type: String },
      category: { type: String },
      unlockedAt: { type: Date, default: Date.now },
    },
  ],
  arenaCategoryStats: {
    HR: {
      completed: { type: Number, default: 0 },
      avgScore: { type: Number, default: 0 },
      bestScore: { type: Number, default: 0 },
    },
    Technical: {
      completed: { type: Number, default: 0 },
      avgScore: { type: Number, default: 0 },
      bestScore: { type: Number, default: 0 },
    },
    Aptitude: {
      completed: { type: Number, default: 0 },
      avgScore: { type: Number, default: 0 },
      bestScore: { type: Number, default: 0 },
    },
    "Domain-Specific": {
      completed: { type: Number, default: 0 },
      avgScore: { type: Number, default: 0 },
      bestScore: { type: Number, default: 0 },
    },
  },
  arenaRankingHistory: [
    {
      label: { type: String },
      rank: { type: Number },
      xp: { type: Number },
      event: { type: String },
      delta: { type: Number, default: 0 },
      date: { type: Date, default: Date.now },
    },
  ],
  arenaStreakHistory: [
    {
      date: { type: String },
      challengesDone: { type: Number, default: 1 },
    },
  ],

  createdAt: { type: Date, default: Date.now },
});

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  const hashed = await bcrypt.hash(this.password, 10);
  this.password = hashed;
  this.passwordUpdatedAt = new Date();
  if (!Array.isArray(this.passwordHistory)) this.passwordHistory = [];
  this.passwordHistory.unshift(hashed);
  this.passwordHistory = this.passwordHistory.slice(0, 5);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.isLocked = function () {
  return Boolean(this.lockUntil && this.lockUntil.getTime() > Date.now());
};

module.exports = mongoose.model("User", userSchema);
