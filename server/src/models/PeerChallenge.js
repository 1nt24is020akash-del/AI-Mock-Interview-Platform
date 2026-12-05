const mongoose = require("mongoose");

const challengeQuestionSchema = new mongoose.Schema({
  id: { type: String, required: true },
  type: { type: String, enum: ["mcq", "open"], required: true },
  prompt: { type: String, required: true },
  hint: { type: String, default: "" },
  options: [{ type: String }],
  correctIndex: { type: Number },
  expectedKeywords: [{ type: String }],
  sampleKeyPoints: [{ type: String }],
  explanation: { type: String, default: "" },
  points: { type: Number, default: 30 },
});

const peerChallengeSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  subtitle: { type: String, default: "" },
  category: {
    type: String,
    enum: ["HR", "Technical", "Aptitude", "Domain-Specific"],
    required: true,
  },
  cadence: {
    type: String,
    enum: ["Daily", "Weekly", "Custom"],
    default: "Daily",
  },
  difficulty: {
    type: String,
    enum: ["Entry", "Intermediate", "Advanced"],
    default: "Intermediate",
  },
  domainTag: { type: String, default: "General" },
  timeLimitMinutes: { type: Number, default: 12 },
  xpReward: { type: Number, default: 180 },
  participantsCount: { type: Number, default: 0 },
  peerAvgScore: { type: Number, default: 72 },
  topPeerScore: { type: Number, default: 94 },
  generatedByAI: { type: Boolean, default: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  expiresAt: { type: Date, required: true },
  questions: [challengeQuestionSchema],
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("PeerChallenge", peerChallengeSchema);
