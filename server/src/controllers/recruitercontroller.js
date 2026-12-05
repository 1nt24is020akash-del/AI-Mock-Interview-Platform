const Groq = require("groq-sdk");
const Interview = require("../models/Interview.js");
const { COMPANY_PROFILES, getCompanyProfile } = require("../config/companies.config.js");
const {
  classifyPerformance,
  calculateNextDifficulty,
  generateSmartFeedback,
  validateAnswer,
  isRepeatedAnswer,
} = require("./interviewcontroller.js");
const { saveReadinessSnapshot } = require("../services/readiness.service.js");

function pickCompanyQuestion(profile, difficulty, askedQuestions = [], index = 0) {
  const tier = (difficulty || "MEDIUM").toUpperCase();
  const bank = profile.sampleQuestions || {};
  const list = bank[tier] || bank.MEDIUM || bank.EASY || [];
  const askedNorm = new Set(
    (askedQuestions || []).map((q) => q.toLowerCase().replace(/[^a-z0-9]/g, ""))
  );

  for (let i = 0; i < list.length; i++) {
    const q = list[(index + i) % list.length];
    if (!askedNorm.has(q.toLowerCase().replace(/[^a-z0-9]/g, ""))) {
      return q;
    }
  }
  for (const t of ["MEDIUM", "EASY", "HARD"]) {
    for (const q of bank[t] || []) {
      if (!askedNorm.has(q.toLowerCase().replace(/[^a-z0-9]/g, ""))) {
        return q;
      }
    }
  }
  return `In the context of ${profile.name}'s ${profile.category} environment, how do you design, test, and scale a production feature under ${tier} complexity constraints?`;
}

function buildCompanyEvaluation(profile, difficultyHistory, avgScore) {
  const hiringBar = profile.hiringBar || 75;
  const criteria = profile.criteria || [
    { name: "Technical Depth", weight: 0.4 },
    { name: "Problem Solving", weight: 0.3 },
    { name: "Communication", weight: 0.3 },
  ];

  const answeredItems = (difficultyHistory || []).filter((h) => !h.skipped);
  const skippedCount = (difficultyHistory || []).filter((h) => h.skipped).length;
  const strongCount = answeredItems.filter((h) => (h.score || 0) >= 80).length;

  const criteriaBreakdown = criteria.map((c, idx) => {
    const offset = idx === 0 ? 3 : idx === 1 ? -2 : 1;
    const raw = Math.min(100, Math.max(0, Math.round(avgScore + offset - skippedCount * 4)));
    let observation = "";
    if (raw >= hiringBar + 5) {
      observation = `Exceeds ${profile.name}'s standard for ${c.name}.`;
    } else if (raw >= hiringBar) {
      observation = `Meets ${profile.name}'s bar for ${c.name}.`;
    } else {
      observation = `Below ${profile.name}'s target (${hiringBar}%) on ${c.name}; practice deeper concrete examples.`;
    }
    return {
      criterion: c.name,
      weight: Math.round(c.weight * 100),
      score: raw,
      observation,
    };
  });

  let hiringVerdict = "Below Expected Standard";
  let meetsExpectations = false;

  if (avgScore >= hiringBar + 8 && strongCount >= 2) {
    hiringVerdict = "Strong Hire Signal";
    meetsExpectations = true;
  } else if (avgScore >= hiringBar) {
    hiringVerdict = "Meets Hiring Bar";
    meetsExpectations = true;
  } else if (avgScore >= hiringBar - 10) {
    hiringVerdict = "Borderline — Needs Coaching";
    meetsExpectations = false;
  }

  const companyFeedback = meetsExpectations
    ? `Your performance (${avgScore}%) meets ${profile.name}'s ${profile.category} hiring bar (${hiringBar}%). You demonstrated strong alignment with ${profile.focusAreas.slice(0, 2).join(" & ")}.`
    : `Your overall score (${avgScore}%) is currently below ${profile.name}'s expected threshold (${hiringBar}%). Focus on ${profile.focusAreas.slice(0, 2).join(" and ")} to match ${profile.name}'s interview bar.`;

  return {
    overallFitScore: avgScore,
    hiringVerdict,
    meetsExpectations,
    criteriaBreakdown,
    companyFeedback,
  };
}

// GET /api/recruiter/companies
const getCompanyProfiles = async (req, res) => {
  try {
    const history = await Interview.find({
      userId: req.userId,
      simulationMode: "company",
      isComplete: true,
    })
      .select("domain score duration companyProfile companyEvaluation currentDifficulty createdAt")
      .sort({ createdAt: -1 })
      .limit(15)
      .lean();

    res.json({
      success: true,
      companies: COMPANY_PROFILES,
      simulations: history,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to load company profiles" });
  }
};

// POST /api/recruiter/start
const startCompanySimulation = async (req, res) => {
  try {
    const { companyId, customCompany, roleFocus = "Software Engineer" } = req.body;
    const profile = getCompanyProfile(companyId, customCompany);
    const difficulty = profile.defaultDifficulty || "MEDIUM";

    let firstQuestion = "";
    const apiKey = process.env.GROQ_API_KEY;
    if (apiKey && !apiKey.includes("placeholder") && apiKey.startsWith("gsk_")) {
      try {
        const groq = new Groq({ apiKey });
        const completion = await groq.chat.completions.create({
          model: "llama-3.3-70b-versatile",
          messages: [
            {
              role: "system",
              content: `You are a lead technical recruiter/interviewer at ${profile.name} (${profile.category}). Style: ${profile.interviewStyle}. Difficulty: ${difficulty}. Focus areas: ${profile.focusAreas.join(", ")}. Ask ONLY one clear interview question tailored to ${profile.name}'s hiring process for a ${roleFocus} candidate.`,
            },
            {
              role: "user",
              content: `Start the ${profile.name} interview simulation. Ask question #1 at ${difficulty} difficulty. Return ONLY the question.`,
            },
          ],
          temperature: 0.7,
          max_tokens: 180,
        });
        firstQuestion = completion.choices[0]?.message?.content?.trim() || "";
      } catch (err) {
        console.warn("[RecruiterSim] Groq unavailable, using curated question:", err.message);
      }
    }

    if (!firstQuestion) {
      firstQuestion = pickCompanyQuestion(profile, difficulty, [], 0);
    }

    const interview = await Interview.create({
      userId: req.userId,
      domain: `${profile.name} (${roleFocus})`,
      simulationMode: "company",
      companyProfile: {
        id: profile.id,
        name: profile.name,
        category: profile.category,
        style: profile.interviewStyle,
        hiringBar: profile.hiringBar,
        criteria: profile.criteria,
      },
      currentDifficulty: difficulty,
      currentQuestion: firstQuestion,
      askedQuestions: [firstQuestion],
      difficultyHistory: [
        {
          questionIndex: 1,
          questionText: firstQuestion,
          difficulty,
          score: null,
          performance: null,
          timestamp: new Date(),
        },
      ],
      messages: [{ role: "ai", content: firstQuestion, isQuestion: true, isFollowUp: false }],
    });

    res.status(201).json({
      success: true,
      sessionId: interview._id,
      companyProfile: profile,
      question: firstQuestion,
      difficulty,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to start company simulation" });
  }
};

// POST /api/recruiter/submit-answer
const submitCompanyAnswer = async (req, res) => {
  try {
    const { sessionId, answer = "", skip = false } = req.body;
    if (!sessionId) return res.status(400).json({ message: "sessionId is required." });

    const interview = await Interview.findOne({
      _id: sessionId,
      userId: req.userId,
      simulationMode: "company",
    });
    if (!interview) return res.status(404).json({ message: "Simulation session not found." });

    const profile = getCompanyProfile(
      interview.companyProfile?.id,
      interview.companyProfile?.id?.startsWith("custom-")
        ? {
            name: interview.companyProfile.name,
            category: interview.companyProfile.category,
            style: interview.companyProfile.style,
          }
        : null
    );

    const totalProcessed = (interview.questionsAnswered || 0) + (interview.questionsSkipped || 0);
    const isComplete = totalProcessed >= 2; // 3-round company simulation
    const currentDifficulty = interview.currentDifficulty || "MEDIUM";
    const currentQuestion = interview.currentQuestion || "";

    if (skip) {
      interview.questionsSkipped = (interview.questionsSkipped || 0) + 1;
      const nextQuestion = isComplete
        ? ""
        : pickCompanyQuestion(profile, currentDifficulty, interview.askedQuestions, totalProcessed + 1);

      const skipEntry = {
        questionIndex: totalProcessed + 1,
        questionText: currentQuestion,
        difficulty: currentDifficulty,
        score: 0,
        performance: "WEAK",
        action: "SKIP",
        actionReason: `Skipped round; ${profile.name} difficulty maintained at ${currentDifficulty}.`,
        isFollowUp: false,
        skipped: true,
        candidateAnswer: "[Skipped]",
        feedback: "Round skipped.",
        timestamp: new Date(),
      };

      if (
        interview.difficultyHistory.length === 1 &&
        interview.difficultyHistory[0].score === null
      ) {
        interview.difficultyHistory[0] = skipEntry;
      } else {
        interview.difficultyHistory.push(skipEntry);
      }

      interview.messages.push({ role: "user", content: "[Skipped]", skipped: true });
      if (!isComplete && nextQuestion) {
        interview.currentQuestion = nextQuestion;
        interview.askedQuestions.push(nextQuestion);
        interview.messages.push({ role: "ai", content: nextQuestion, isQuestion: true });
      }
    } else {
      const trimmed = String(answer).trim();
      if (!trimmed) {
        return res.status(400).json({ message: "Please provide a response or choose Skip." });
      }

      const prevAnswers = (interview.messages || [])
        .filter((m) => m.role === "user" && !m.skipped)
        .map((m) => m.content);
      const repeated = isRepeatedAnswer(trimmed, prevAnswers);
      const validCheck = validateAnswer(trimmed, currentQuestion);

      let evalResult;
      if (repeated) {
        evalResult = {
          score: 0,
          feedback: `Duplicate response detected. ${profile.name} interviewers evaluate distinct reasoning per round.`,
          strengths: [],
          weaknesses: ["Repeated answer from previous round"],
          reasoning: "Duplicate response.",
          action: "NEW_QUESTION",
        };
      } else if (!validCheck.isValid) {
        evalResult = {
          score: 0,
          feedback: validCheck.feedback,
          strengths: [],
          weaknesses: ["Non-substantive response"],
          reasoning: "Invalid answer.",
          action: "NEW_QUESTION",
        };
      } else {
        evalResult = generateSmartFeedback(
          trimmed,
          "System Design",
          currentDifficulty,
          totalProcessed,
          0,
          currentQuestion
        );
      }

      const performance = classifyPerformance(evalResult.score);
      const nextDifficulty = repeated
        ? currentDifficulty
        : calculateNextDifficulty(currentDifficulty, performance);

      const nextQuestion = isComplete
        ? ""
        : pickCompanyQuestion(profile, nextDifficulty, interview.askedQuestions, totalProcessed + 1);

      interview.currentDifficulty = nextDifficulty;
      interview.questionsAnswered = (interview.questionsAnswered || 0) + 1;

      const entry = {
        questionIndex: totalProcessed + 1,
        questionText: currentQuestion,
        difficulty: currentDifficulty,
        score: evalResult.score,
        performance,
        action: evalResult.action || "NEW_QUESTION",
        actionReason: `Evaluated against ${profile.name}'s ${profile.category} bar.`,
        strengths: evalResult.strengths || [],
        weaknesses: evalResult.weaknesses || [],
        reasoning: evalResult.reasoning || "",
        isFollowUp: false,
        skipped: false,
        repeatedAnswer: repeated,
        candidateAnswer: trimmed,
        feedback: evalResult.feedback,
        timestamp: new Date(),
      };

      if (
        interview.difficultyHistory.length === 1 &&
        interview.difficultyHistory[0].score === null
      ) {
        interview.difficultyHistory[0] = entry;
      } else {
        interview.difficultyHistory.push(entry);
      }

      interview.messages.push({ role: "user", content: trimmed });
      interview.messages.push({ role: "ai", content: evalResult.feedback, isQuestion: false });

      if (!isComplete && nextQuestion) {
        interview.currentQuestion = nextQuestion;
        interview.askedQuestions.push(nextQuestion);
        interview.messages.push({ role: "ai", content: nextQuestion, isQuestion: true });
      }
    }

    const validScores = interview.difficultyHistory
      .filter((h) => !h.skipped && typeof h.score === "number")
      .map((h) => h.score);
    const avgScore = validScores.length
      ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length)
      : 0;

    if (isComplete) {
      const companyEvaluation = buildCompanyEvaluation(
        profile,
        interview.difficultyHistory,
        avgScore
      );
      interview.score = avgScore;
      interview.isComplete = true;
      interview.feedback = companyEvaluation.companyFeedback;
      interview.companyEvaluation = companyEvaluation;
      interview.duration = Math.max(
        1,
        Math.round((Date.now() - new Date(interview.createdAt).getTime()) / 60000)
      );
      await interview.save();

      saveReadinessSnapshot(interview.userId, {
        interviewScore: avgScore,
        source: "interview",
      }).catch(() => {});

      return res.json({
        success: true,
        isComplete: true,
        score: avgScore,
        currentDifficulty: interview.currentDifficulty,
        difficultyHistory: interview.difficultyHistory,
        companyProfile: profile,
        companyEvaluation,
      });
    }

    await interview.save();
    return res.json({
      success: true,
      isComplete: false,
      nextQuestion: interview.currentQuestion,
      currentDifficulty: interview.currentDifficulty,
      feedback: interview.messages[interview.messages.length - 2]?.content || "",
      difficultyHistory: interview.difficultyHistory,
      questionsAnswered: interview.questionsAnswered,
      questionsSkipped: interview.questionsSkipped,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to evaluate simulation answer" });
  }
};

module.exports = {
  getCompanyProfiles,
  startCompanySimulation,
  submitCompanyAnswer,
};
