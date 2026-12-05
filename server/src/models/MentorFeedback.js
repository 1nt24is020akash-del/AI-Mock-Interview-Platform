const mongoose = require("mongoose");

const mentorFeedbackSchema = new mongoose.Schema({
  mentorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  interviewId: { type: mongoose.Schema.Types.ObjectId, ref: "Interview", default: null },
  rating: { type: Number, min: 1, max: 5, required: true },
  strengths: [{ type: String }],
  improvements: [{ type: String }],
  comment: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("MentorFeedback", mentorFeedbackSchema);
