const mongoose = require("mongoose");

const MessageSchema = new mongoose.Schema({
  role: { type: String, enum: ["ai", "user"], required: true },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  isQuestion: { type: Boolean, default: false },
  isFollowUp: { type: Boolean, default: false },
  skipped: { type: Boolean, default: false },
  repeatedAnswer: { type: Boolean, default: false },
  assessment: {
    score: { type: Number },
    strengths: [{ type: String }],
    weaknesses: [{ type: String }],
    reasoning: { type: String },
    action: { type: String },
  },
});

const InterviewSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  domain: { type: String, required: true },
  simulationMode: {
    type: String,
    enum: ["standard", "company"],
    default: "standard",
  },
  companyProfile: {
    id: { type: String, default: "" },
    name: { type: String, default: "" },
    category: { type: String, default: "" },
    style: { type: String, default: "" },
    hiringBar: { type: Number, default: 75 },
    criteria: [{ name: String, weight: Number }],
  },
  companyEvaluation: {
    overallFitScore: { type: Number, default: null },
    hiringVerdict: { type: String, default: "" },
    meetsExpectations: { type: Boolean, default: false },
    criteriaBreakdown: [
      {
        criterion: { type: String },
        weight: { type: Number },
        score: { type: Number },
        observation: { type: String },
      },
    ],
    companyFeedback: { type: String, default: "" },
  },
  currentQuestion: { type: String, default: "" },
  score: { type: Number, default: 0 },
  duration: { type: Number, default: 0 }, // minutes
  questionsAnswered: { type: Number, default: 0 },
  questionsSkipped: { type: Number, default: 0 },
  totalQuestionsAsked: { type: Number, default: 1 },
  repeatedAnswersCount: { type: Number, default: 0 },
  askedQuestions: [{ type: String }],
  consecutiveFollowUps: { type: Number, default: 0 },
  messages: [MessageSchema],
  currentDifficulty: {
    type: String,
    enum: ["EASY", "MEDIUM", "HARD"],
    default: "MEDIUM",
  },
  difficultyHistory: [
    {
      questionIndex: { type: Number },
      questionText: { type: String, default: "" },
      difficulty: { type: String, enum: ["EASY", "MEDIUM", "HARD"] },
      score: { type: Number },
      performance: { type: String, enum: ["STRONG", "AVERAGE", "WEAK"] },
      action: { type: String, enum: ["FOLLOW_UP", "NEW_QUESTION", "SKIP"] },
      actionReason: { type: String, default: "" },
      strengths: [{ type: String }],
      weaknesses: [{ type: String }],
      reasoning: { type: String, default: "" },
      isFollowUp: { type: Boolean, default: false },
      skipped: { type: Boolean, default: false },
      repeatedAnswer: { type: Boolean, default: false },
      candidateAnswer: { type: String, default: "" },
      feedback: { type: String, default: "" },
      timestamp: { type: Date, default: Date.now },
    },
  ],
  feedback: { type: String, default: "" },
  isComplete: { type: Boolean, default: false },
  integrityReport: {
    tabSwitches: { type: Number, default: 0 },
    fullscreenExits: { type: Number, default: 0 },
    faceNotDetectedCount: { type: Number, default: 0 },
    multipleFacesCount: { type: Number, default: 0 },
    attentionWarnings: { type: Number, default: 0 },
    screenShareInterruptions: { type: Number, default: 0 },
    integrityStatus: { type: String, default: "VERIFIED" },
    events: [
      {
        type: { type: String },
        timestamp: { type: Date, default: Date.now },
        severity: { type: String },
        message: { type: String },
      },
    ],
  },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Interview", InterviewSchema);
