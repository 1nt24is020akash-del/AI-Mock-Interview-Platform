const mongoose = require("mongoose");

const peerChallengeAttemptSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  challengeId: { type: mongoose.Schema.Types.ObjectId, ref: "PeerChallenge", required: true },
  challengeSlug: { type: String, default: "" },
  challengeTitle: { type: String, required: true },
  category: {
    type: String,
    enum: ["HR", "Technical", "Aptitude", "Domain-Specific"],
    required: true,
  },
  cadence: { type: String, enum: ["Daily", "Weekly", "Custom"], default: "Daily" },
  score: { type: Number, required: true },
  xpEarned: { type: Number, required: true },
  timeSpentSeconds: { type: Number, default: 0 },
  percentile: { type: Number, default: 50 },
  peerAvgScore: { type: Number, default: 72 },
  rankAfter: { type: Number, default: 1 },
  questionResults: [
    {
      questionId: { type: String },
      prompt: { type: String },
      type: { type: String },
      userAnswer: { type: String },
      score: { type: Number },
      maxPoints: { type: Number },
      isStrong: { type: Boolean },
      feedback: { type: String },
      idealPoints: [{ type: String }],
    },
  ],
  completedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("PeerChallengeAttempt", peerChallengeAttemptSchema);
