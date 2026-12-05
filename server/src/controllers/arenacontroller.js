const Groq = require("groq-sdk");
const User = require("../models/User.js");
const PeerChallenge = require("../models/PeerChallenge.js");
const PeerChallengeAttempt = require("../models/PeerChallengeAttempt.js");

const RANK_TIERS = [
  { id: "rookie", name: "Rookie", minXp: 0, maxXp: 499, emoji: "🌱", perk: "Daily & Weekly Arena Access" },
  { id: "contender", name: "Contender", minXp: 500, maxXp: 1199, emoji: "⚡", perk: "Custom AI Blitz Generator" },
  { id: "specialist", name: "Specialist", minXp: 1200, maxXp: 2199, emoji: "🎯", perk: "Category Mastery & Percentiles" },
  { id: "strategist", name: "Strategist", minXp: 2200, maxXp: 3499, emoji: "🛡️", perk: "Top-Peer Spotlight & Rubrics" },
  { id: "principal", name: "Principal", minXp: 3500, maxXp: 4999, emoji: "🔥", perk: "Elite Domain Architect Rounds" },
  { id: "grandmaster", name: "Grandmaster", minXp: 5000, maxXp: null, emoji: "👑", perk: "Hall of Fame Mentor Emblem" },
];

const BADGE_DEFINITIONS = [
  { id: "first-arena", name: "Arena Contender", description: "Complete your first Peer Arena challenge.", icon: "⚔️", category: "General", requirement: "1 challenge", target: 1 },
  { id: "streak-3", name: "Momentum Builder", description: "Reach a 3-day active challenge streak.", icon: "🔥", category: "Streak", requirement: "3-day streak", target: 3 },
  { id: "streak-7", name: "Iron Discipline", description: "Reach a 7-day consecutive streak.", icon: "💎", category: "Streak", requirement: "7-day streak", target: 7 },
  { id: "hr-virtuoso", name: "HR Virtuoso", description: "Score 85%+ in an HR Behavioral round.", icon: "🤝", category: "HR", requirement: "85%+ in HR", target: 85 },
  { id: "tech-titan", name: "Technical Titan", description: "Complete 3 Technical rounds.", icon: "⚙️", category: "Technical", requirement: "3 Technical rounds", target: 3 },
  { id: "aptitude-ace", name: "Aptitude Ace", description: "Score 90%+ in an Aptitude blitz.", icon: "🧮", category: "Aptitude", requirement: "90%+ in Aptitude", target: 90 },
  { id: "domain-architect", name: "Domain Architect", description: "Complete 2 Domain-Specific rounds.", icon: "🏗️", category: "Domain-Specific", requirement: "2 Domain rounds", target: 2 },
  { id: "top-3-peer", name: "Podium Finisher", description: "Reach Top 3 on the Peer Leaderboard.", icon: "🏆", category: "General", requirement: "Top 3 rank", target: 1 },
  { id: "ai-creator", name: "Prompt Challenger", description: "Compete in a custom AI-generated challenge.", icon: "✨", category: "General", requirement: "1 AI custom round", target: 1 },
  { id: "strategist-rank", name: "Strategist Unlocked", description: "Earn 2,200+ XP to unlock Strategist tier.", icon: "🛡️", category: "General", requirement: "2,200 XP", target: 2200 },
];

const BASELINE_PEERS = [
  { id: "peer-1", name: "Aarav Mehta", role: "Backend Systems", xp: 3640, avgScore: 93, streak: 14, completedCount: 19, badgesCount: 8, categoryScores: { HR: 90, Technical: 96, Aptitude: 92, "Domain-Specific": 94 } },
  { id: "peer-2", name: "Diya Nair", role: "Full-Stack Dev", xp: 2980, avgScore: 90, streak: 11, completedCount: 16, badgesCount: 7, categoryScores: { HR: 92, Technical: 89, Aptitude: 87, "Domain-Specific": 92 } },
  { id: "peer-3", name: "Rohan Verma", role: "AI/ML Engineer", xp: 2450, avgScore: 88, streak: 8, completedCount: 13, badgesCount: 6, categoryScores: { HR: 84, Technical: 90, Aptitude: 88, "Domain-Specific": 91 } },
  { id: "peer-4", name: "Sneha Kulkarni", role: "Frontend Lead", xp: 1790, avgScore: 86, streak: 6, completedCount: 9, badgesCount: 5, categoryScores: { HR: 91, Technical: 83, Aptitude: 82, "Domain-Specific": 88 } },
  { id: "peer-5", name: "Kabir Sharma", role: "Cloud & DevOps", xp: 1320, avgScore: 81, streak: 5, completedCount: 7, badgesCount: 4, categoryScores: { HR: 78, Technical: 84, Aptitude: 80, "Domain-Specific": 82 } },
  { id: "peer-6", name: "Ananya Iyer", role: "Data Analyst", xp: 1140, avgScore: 79, streak: 4, completedCount: 6, badgesCount: 3, categoryScores: { HR: 80, Technical: 75, Aptitude: 88, "Domain-Specific": 74 } },
  { id: "peer-7", name: "Vikram Joshi", role: "SDE-1 Aspirant", xp: 820, avgScore: 76, streak: 3, completedCount: 5, badgesCount: 3, categoryScores: { HR: 74, Technical: 79, Aptitude: 77, "Domain-Specific": 74 } },
  { id: "peer-8", name: "Meera Krishnan", role: "Web Engineer", xp: 450, avgScore: 74, streak: 2, completedCount: 3, badgesCount: 2, categoryScores: { HR: 77, Technical: 71, Aptitude: 72, "Domain-Specific": 76 } },
];

function getRankForXp(xp = 0) {
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (xp >= RANK_TIERS[i].minXp) return RANK_TIERS[i];
  }
  return RANK_TIERS[0];
}

function getNextRankProgress(xp = 0) {
  const current = getRankForXp(xp);
  const idx = RANK_TIERS.findIndex((t) => t.id === current.id);
  const next = idx < RANK_TIERS.length - 1 ? RANK_TIERS[idx + 1] : null;
  if (!next) return { current, next: null, progressPercent: 100, xpNeeded: 0 };
  const span = next.minXp - current.minXp;
  const pct = Math.min(100, Math.max(0, Math.round(((xp - current.minXp) / span) * 100)));
  return { current, next, progressPercent: pct, xpNeeded: Math.max(0, next.minXp - xp) };
}

function getDefaultChallengesSeed() {
  const in24h = new Date(Date.now() + 24 * 3600 * 1000);
  const in7d = new Date(Date.now() + 7 * 24 * 3600 * 1000);
  return [
    {
      slug: "daily-technical-caching",
      title: "Daily Technical Sprint: Distributed Caching & API Latency",
      subtitle: "Optimize high-throughput APIs and reason through cache invalidation trade-offs.",
      category: "Technical",
      cadence: "Daily",
      difficulty: "Intermediate",
      domainTag: "Backend & Systems",
      timeLimitMinutes: 12,
      xpReward: 180,
      participantsCount: 148,
      peerAvgScore: 74,
      topPeerScore: 96,
      expiresAt: in24h,
      questions: [
        {
          id: "dt1-q1",
          type: "mcq",
          prompt: "Your catalog API serves 40k req/s with a 5-min Redis cache. When items go out of stock, stale cache hits cause failed checkouts. Best fix?",
          options: [
            "Disable Redis caching permanently",
            "Write-through invalidation (delete/update key on mutation) with short fallback TTL",
            "Increase Redis TTL to 24 hours",
            "Store inventory in browser localStorage",
          ],
          correctIndex: 1,
          explanation: "Write-through invalidation removes stale data immediately on stock mutation while keeping high read hit rates.",
          points: 30,
        },
        {
          id: "dt1-q2",
          type: "mcq",
          prompt: "During a flash sale, a hot cache key expires and 8,000 concurrent requests hit the DB (cache stampede). Cleanest mitigation?",
          options: [
            "Singleflight / request coalescing or probabilistic early expiration",
            "Restarting DB connection pool every 10s",
            "Switching HTTP GET to POST",
            "Dropping DB indexes",
          ],
          correctIndex: 0,
          explanation: "Singleflight ensures only one worker recomputes the expired key while concurrent callers share that result.",
          points: 30,
        },
        {
          id: "dt1-q3",
          type: "open",
          prompt: "Explain how you would design distributed rate limiting for an AI interview API supporting free and pro tiers.",
          hint: "Mention token bucket / sliding window, Redis atomic Lua scripts, HTTP 429 & Retry-After headers.",
          expectedKeywords: ["token bucket", "sliding window", "redis", "429", "tier", "atomic", "lua", "headers"],
          sampleKeyPoints: [
            "Use Token Bucket or Sliding Window Counter in Redis.",
            "Execute check-and-decrement atomically via Redis Lua script.",
            "Return HTTP 429 with Retry-After and X-RateLimit headers.",
          ],
          explanation: "Redis atomic counters + clear 429 headers provide accurate distributed rate limiting.",
          points: 40,
        },
      ],
    },
    {
      slug: "daily-hr-ownership",
      title: "Daily HR & Leadership Challenge: Conflict & Ownership",
      subtitle: "Master structured STAR behavioral storytelling under interview pressure.",
      category: "HR",
      cadence: "Daily",
      difficulty: "Entry",
      domainTag: "Behavioral & Leadership",
      timeLimitMinutes: 10,
      xpReward: 150,
      participantsCount: 194,
      peerAvgScore: 78,
      topPeerScore: 94,
      expiresAt: in24h,
      questions: [
        {
          id: "dh1-q1",
          type: "mcq",
          prompt: "When answering 'Tell me about a time you disagreed with a senior teammate', which response scores highest?",
          options: [
            "Escalating immediately to HR without speaking to them",
            "Focusing on data/user impact, active listening, reaching alignment, and quantifying the outcome",
            "Saying you never disagree with anyone",
            "Blaming the teammate's competence",
          ],
          correctIndex: 1,
          explanation: "Interviewers look for data-driven advocacy, empathy, and measurable results.",
          points: 30,
        },
        {
          id: "dh1-q2",
          type: "mcq",
          prompt: "In the STAR framework, which area do candidates most commonly under-deliver on?",
          options: [
            "Situation — spending 4 minutes on background",
            "Action & Result — saying 'we' instead of 'I' and omitting measurable impact metrics",
            "Repeating the question word for word",
            "Avoiding metrics completely",
          ],
          correctIndex: 1,
          explanation: "Individual ownership ('I implemented') plus concrete metrics differentiates top answers.",
          points: 30,
        },
        {
          id: "dh1-q3",
          type: "open",
          prompt: "How would you answer: 'Tell me about a project that missed a deadline or failed initially. What did you own and change?'",
          hint: "Include Situation, Task, personal Action/ownership, stakeholder communication, and measurable Result.",
          expectedKeywords: ["situation", "action", "result", "ownership", "stakeholder", "communicate", "learned", "metric"],
          sampleKeyPoints: [
            "Acknowledge ownership directly without shifting blame.",
            "Communicate risk early to stakeholders.",
            "Describe the concrete safeguard/process fix implemented afterward.",
          ],
          explanation: "Accountability, proactive communication, and systemic fixes define strong HR answers.",
          points: 40,
        },
      ],
    },
    {
      slug: "daily-aptitude-quant",
      title: "Daily Aptitude Blitz: Probability, Ratios & Analytical Logic",
      subtitle: "Fast-paced quantitative reasoning and logical deduction modeled after tech screenings.",
      category: "Aptitude",
      cadence: "Daily",
      difficulty: "Intermediate",
      domainTag: "Quant & Logic",
      timeLimitMinutes: 8,
      xpReward: 160,
      participantsCount: 221,
      peerAvgScore: 72,
      topPeerScore: 98,
      expiresAt: in24h,
      questions: [
        {
          id: "da1-q1",
          type: "mcq",
          prompt: "An automated grader processes 36 submissions in 12 minutes. After optimization, throughput rises by 50%. How many submissions in 20 minutes?",
          options: ["60 submissions", "75 submissions", "90 submissions", "108 submissions"],
          correctIndex: 2,
          explanation: "36/12 = 3/min. +50% = 4.5/min. 4.5 × 20 = 90 submissions.",
          points: 30,
        },
        {
          id: "da1-q2",
          type: "mcq",
          prompt: "In a peer arena of 100 candidates, 65 solved Technical, 55 solved Aptitude, and 20 solved neither. How many solved BOTH?",
          options: ["25", "35", "40", "45"],
          correctIndex: 2,
          explanation: "80 solved at least one. 65 + 55 - Both = 80 => Both = 40.",
          points: 35,
        },
        {
          id: "da1-q3",
          type: "mcq",
          prompt: "A service routes 60% traffic to Server A (2% error) and 40% to Server B (5% error). Overall error probability?",
          options: ["2.8%", "3.2%", "3.5%", "7.0%"],
          correctIndex: 1,
          explanation: "(0.6 × 0.02) + (0.4 × 0.05) = 0.012 + 0.020 = 3.2%.",
          points: 35,
        },
      ],
    },
    {
      slug: "weekly-domain-fullstack-ai",
      title: "Weekly Domain Championship: Full-Stack AI Architecture",
      subtitle: "End-to-end engineering round covering Next.js App Router, LLM streaming, and resilience.",
      category: "Domain-Specific",
      cadence: "Weekly",
      difficulty: "Advanced",
      domainTag: "Full-Stack Engineering",
      timeLimitMinutes: 18,
      xpReward: 350,
      participantsCount: 312,
      peerAvgScore: 71,
      topPeerScore: 95,
      expiresAt: in7d,
      questions: [
        {
          id: "wd1-q1",
          type: "mcq",
          prompt: "In Next.js App Router, where should LLM API secrets and token streaming logic live?",
          options: [
            "Inside a 'use client' React component",
            "Inside a server Route Handler (app/api/...) returning a ReadableStream",
            "Inside globals.css",
            "Inside localStorage",
          ],
          correctIndex: 1,
          explanation: "Server Route Handlers keep secrets strictly server-side while streaming chunks cleanly.",
          points: 30,
        },
        {
          id: "wd1-q2",
          type: "mcq",
          prompt: "How do you prevent hallucinated or inconsistent scoring when an LLM evaluates mock interviews?",
          options: [
            "Set temperature to 2.0",
            "Enforce structured JSON schema validation, low temperature, and explicit anchored rubrics",
            "Return raw unparsed strings",
            "Remove all prompt instructions",
          ],
          correctIndex: 1,
          explanation: "Schema validation + low temperature + explicit rubrics yield consistent scoring.",
          points: 30,
        },
        {
          id: "wd1-q3",
          type: "open",
          prompt: "Design a zero-downtime deployment & database migration workflow for a live AI interview platform.",
          hint: "Mention expand-and-contract backward-compatible migrations, rolling/blue-green deploys, and health checks.",
          expectedKeywords: ["zero-downtime", "migration", "backward", "blue-green", "canary", "rollback", "health", "expand"],
          sampleKeyPoints: [
            "Use expand-and-contract backward-compatible DB migrations.",
            "Roll out via blue-green or canary with readiness probes.",
            "Keep automated smoke checks and instant rollback.",
          ],
          explanation: "Backward-compatible schema changes decouple DB migrations from app code rollouts.",
          points: 40,
        },
      ],
    },
  ];
}

async function ensureSeededChallenges() {
  const count = await PeerChallenge.countDocuments();
  if (count === 0) {
    const seeds = getDefaultChallengesSeed();
    for (const s of seeds) {
      await PeerChallenge.updateOne({ slug: s.slug }, { $setOnInsert: s }, { upsert: true });
    }
  }
}

async function buildLeaderboard(currentUserId) {
  const realUsers = await User.find()
    .select("name role candidateType arenaXp arenaAvgScore arenaStreak arenaCompletedCount arenaBadges arenaCategoryStats")
    .lean();

  const realEntries = realUsers.map((u) => ({
    id: String(u._id),
    name: u.name,
    role: u.candidateType ? u.candidateType.replace("_", " ") : u.role || "Candidate",
    avatarInitial: (u.name?.[0] || "U").toUpperCase(),
    isCurrentUser: String(u._id) === String(currentUserId),
    xp: u.arenaXp || 0,
    rankTier: getRankForXp(u.arenaXp || 0).name,
    avgScore: u.arenaAvgScore || 0,
    weeklyScore: u.arenaAvgScore || 0,
    dailyScore: u.arenaAvgScore || 0,
    streak: u.arenaStreak || 0,
    completedCount: u.arenaCompletedCount || 0,
    badgesCount: Array.isArray(u.arenaBadges) ? u.arenaBadges.length : 0,
    categoryScores: {
      HR: u.arenaCategoryStats?.HR?.avgScore || 0,
      Technical: u.arenaCategoryStats?.Technical?.avgScore || 0,
      Aptitude: u.arenaCategoryStats?.Aptitude?.avgScore || 0,
      "Domain-Specific": u.arenaCategoryStats?.["Domain-Specific"]?.avgScore || 0,
    },
  }));

  const baselineEntries = BASELINE_PEERS.map((p) => ({
    ...p,
    avatarInitial: p.name[0],
    isCurrentUser: false,
    rankTier: getRankForXp(p.xp).name,
    weeklyScore: p.avgScore,
    dailyScore: p.avgScore,
  }));

  return [...realEntries, ...baselineEntries].sort((a, b) => b.xp - a.xp || b.avgScore - a.avgScore);
}

function buildBadgesPayload(user) {
  const unlockedMap = new Map((user.arenaBadges || []).map((b) => [b.id, b]));
  const catStats = user.arenaCategoryStats || {};
  return BADGE_DEFINITIONS.map((def) => {
    const unlockedEntry = unlockedMap.get(def.id);
    let progress = 0;
    if (def.id === "first-arena") progress = user.arenaCompletedCount || 0;
    else if (def.id === "streak-3" || def.id === "streak-7") progress = user.arenaStreak || 0;
    else if (def.id === "hr-virtuoso") progress = catStats.HR?.bestScore || 0;
    else if (def.id === "tech-titan") progress = catStats.Technical?.completed || 0;
    else if (def.id === "aptitude-ace") progress = catStats.Aptitude?.bestScore || 0;
    else if (def.id === "domain-architect") progress = catStats["Domain-Specific"]?.completed || 0;
    else if (def.id === "strategist-rank") progress = user.arenaXp || 0;
    else if (unlockedEntry) progress = def.target;

    return {
      ...def,
      unlocked: Boolean(unlockedEntry),
      unlockedAt: unlockedEntry?.unlockedAt || null,
      progress: Math.min(def.target, progress),
    };
  });
}

// GET /api/arena
const getArenaOverview = async (req, res) => {
  try {
    await ensureSeededChallenges();
    const [challenges, user, attempts, leaderboard] = await Promise.all([
      PeerChallenge.find().sort({ createdAt: -1 }).lean(),
      User.findById(req.userId).lean(),
      PeerChallengeAttempt.find({ userId: req.userId }).sort({ completedAt: -1 }).limit(20).lean(),
      buildLeaderboard(req.userId),
    ]);

    if (!user) return res.status(404).json({ message: "User not found" });

    const myIdx = leaderboard.findIndex((e) => e.isCurrentUser);
    const rank = myIdx >= 0 ? myIdx + 1 : leaderboard.length;
    const totalPeers = leaderboard.length;
    const percentile = Math.max(1, Math.round(((totalPeers - rank + 1) / totalPeers) * 100));

    res.json({
      success: true,
      challenges,
      leaderboard,
      standing: { rank, totalPeers, percentile },
      rankProgress: getNextRankProgress(user.arenaXp || 0),
      rankTiers: RANK_TIERS,
      userStats: {
        name: user.name,
        xp: user.arenaXp || 0,
        streak: user.arenaStreak || 0,
        longestStreak: user.arenaLongestStreak || 0,
        completedCount: user.arenaCompletedCount || 0,
        avgScore: user.arenaAvgScore || 0,
        bestScore: user.arenaBestScore || 0,
        categoryStats: user.arenaCategoryStats || {
          HR: { completed: 0, avgScore: 0, bestScore: 0 },
          Technical: { completed: 0, avgScore: 0, bestScore: 0 },
          Aptitude: { completed: 0, avgScore: 0, bestScore: 0 },
          "Domain-Specific": { completed: 0, avgScore: 0, bestScore: 0 },
        },
        badges: buildBadgesPayload(user),
        rankingHistory: user.arenaRankingHistory || [],
        streakHistory: user.arenaStreakHistory || [],
        attempts,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to load Peer Arena" });
  }
};

// POST /api/arena/generate
const generateArenaChallenge = async (req, res) => {
  try {
    const {
      category = "Technical",
      cadence = "Daily",
      difficulty = "Intermediate",
      topic = "",
    } = req.body;

    const validCats = ["HR", "Technical", "Aptitude", "Domain-Specific"];
    if (!validCats.includes(category)) {
      return res.status(400).json({ message: "Invalid category." });
    }

    const cleanTopic = String(topic || "").trim() || category;
    let questions = null;
    let title = `${cadence} AI Challenge: ${cleanTopic}`;
    let subtitle = `AI-generated ${difficulty.toLowerCase()} ${category} challenge benchmarked against peers.`;

    const apiKey = process.env.GROQ_API_KEY;
    if (apiKey && !apiKey.includes("placeholder") && apiKey.startsWith("gsk_")) {
      try {
        const groq = new Groq({ apiKey });
        const completion = await groq.chat.completions.create({
          model: "llama-3.3-70b-versatile",
          messages: [
            {
              role: "user",
              content: `Generate a ${difficulty} ${cadence} interview challenge in category "${category}" focused on "${cleanTopic}". Return strict JSON: {"title":"...","subtitle":"...","questions":[{"type":"mcq","prompt":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"...","points":30},{"type":"mcq","prompt":"...","options":["...","...","...","..."],"correctIndex":1,"explanation":"...","points":30},{"type":"open","prompt":"...","hint":"...","expectedKeywords":["...","...","..."],"sampleKeyPoints":["...","..."],"explanation":"...","points":40}]}`,
            },
          ],
          temperature: 0.4,
          response_format: { type: "json_object" },
        });
        const parsed = JSON.parse(completion.choices[0]?.message?.content || "{}");
        if (parsed.title && Array.isArray(parsed.questions) && parsed.questions.length >= 2) {
          title = parsed.title;
          subtitle = parsed.subtitle || subtitle;
          questions = parsed.questions.map((q, i) => ({
            ...q,
            id: `ai-${Date.now()}-${i}`,
          }));
        }
      } catch (err) {
        console.warn("[ArenaGenerate] Groq unavailable, using curated synthesis:", err.message);
      }
    }

    if (!questions) {
      const seeds = getDefaultChallengesSeed();
      const match = seeds.find((s) => s.category === category) || seeds[0];
      const uid = Date.now().toString(36);
      questions = match.questions.map((q, i) => ({
        ...q,
        id: `ai-${uid}-${i}`,
        prompt: topic.trim() && q.type === "open" ? `[Focus: ${topic.trim()}] ${q.prompt}` : q.prompt,
      }));
    }

    const xpBase = cadence === "Weekly" ? 300 : cadence === "Daily" ? 175 : 140;
    const diffBonus = difficulty === "Advanced" ? 60 : difficulty === "Intermediate" ? 25 : 0;
    const expiresHours = cadence === "Weekly" ? 168 : 24;

    const challenge = await PeerChallenge.create({
      slug: `ai-${category.toLowerCase().replace(/[^a-z]/g, "")}-${Date.now().toString(36)}`,
      title,
      subtitle,
      category,
      cadence,
      difficulty,
      domainTag: cleanTopic,
      timeLimitMinutes: difficulty === "Advanced" ? 16 : difficulty === "Intermediate" ? 12 : 9,
      xpReward: xpBase + diffBonus,
      participantsCount: 18,
      peerAvgScore: difficulty === "Advanced" ? 71 : 76,
      topPeerScore: 94,
      generatedByAI: true,
      createdBy: req.userId,
      expiresAt: new Date(Date.now() + expiresHours * 3600 * 1000),
      questions,
    });

    res.status(201).json({ success: true, challenge });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to generate AI challenge" });
  }
};

// POST /api/arena/submit
const submitArenaChallenge = async (req, res) => {
  try {
    const { challengeId, answers = {}, timeSpentSeconds = 90 } = req.body;
    if (!challengeId) return res.status(400).json({ message: "challengeId is required" });

    const [challenge, user] = await Promise.all([
      PeerChallenge.findById(challengeId),
      User.findById(req.userId),
    ]);

    if (!challenge) return res.status(404).json({ message: "Challenge not found" });
    if (!user) return res.status(404).json({ message: "User not found" });

    const beforeBoard = await buildLeaderboard(req.userId);
    const beforeRank = beforeBoard.findIndex((e) => e.isCurrentUser) + 1 || beforeBoard.length;
    const prevTier = getRankForXp(user.arenaXp || 0);

    let earnedPts = 0;
    let totalPts = 0;

    const questionResults = challenge.questions.map((q) => {
      totalPts += q.points || 30;
      const ans = answers[q.id];

      if (q.type === "mcq") {
        const idx = typeof ans === "number" ? ans : Number(ans);
        const isCorrect = !Number.isNaN(idx) && idx === q.correctIndex;
        const pts = isCorrect ? q.points : 0;
        earnedPts += pts;
        const userText = q.options?.[idx] || "No option selected";
        const correctText = q.options?.[q.correctIndex] || "";
        return {
          questionId: q.id,
          prompt: q.prompt,
          type: "mcq",
          userAnswer: userText,
          score: pts,
          maxPoints: q.points,
          isStrong: isCorrect,
          feedback: isCorrect
            ? `Exact match! ${q.explanation}`
            : `Expected "${correctText}". ${q.explanation}`,
          idealPoints: [correctText, q.explanation].filter(Boolean),
        };
      }

      const text = typeof ans === "string" ? ans.trim() : "";
      const lower = text.toLowerCase();
      const kws = q.expectedKeywords || [];
      const matched = kws.filter((k) => lower.includes(k.toLowerCase()));
      const words = text ? text.split(/\s+/).length : 0;
      let ratio = 0;
      if (words > 0) {
        const depth = Math.min(0.55, (words / 36) * 0.55);
        const kwRatio = kws.length ? Math.min(0.45, (matched.length / Math.min(4, kws.length)) * 0.45) : 0.35;
        ratio = Math.min(1, Math.max(0.25, depth + kwRatio));
      }
      const pts = Math.round(q.points * ratio);
      earnedPts += pts;
      const isStrong = ratio >= 0.72;

      return {
        questionId: q.id,
        prompt: q.prompt,
        type: "open",
        userAnswer: text || "(No response submitted)",
        score: pts,
        maxPoints: q.points,
        isStrong,
        feedback:
          words === 0
            ? "No answer provided."
            : isStrong
              ? `Strong response (${words} words) covering key concepts (${matched.slice(0, 3).join(", ") || "clear reasoning"}). ${q.explanation}`
              : `Good start (${words} words). Expand on ${kws.filter((k) => !matched.includes(k)).slice(0, 3).join(", ") || "concrete metrics"}. ${q.explanation}`,
        idealPoints: q.sampleKeyPoints || [q.explanation],
      };
    });

    const basePct = totalPts > 0 ? Math.round((earnedPts / totalPts) * 100) : 0;
    const speedBonus = timeSpentSeconds > 0 && timeSpentSeconds <= challenge.timeLimitMinutes * 35 && basePct >= 60 ? 4 : 0;
    const finalScore = Math.min(100, basePct + speedBonus);
    const xpEarned = Math.max(40, Math.round((challenge.xpReward * finalScore) / 100) + (finalScore >= 85 ? 25 : 0));
    const percentile = Math.min(99, Math.max(12, Math.round(50 + (finalScore - challenge.peerAvgScore) * 1.6)));

    // Update challenge aggregates
    challenge.participantsCount += 1;
    challenge.peerAvgScore = Math.round(
      (challenge.peerAvgScore * (challenge.participantsCount - 1) + finalScore) /
        challenge.participantsCount
    );
    if (finalScore > challenge.topPeerScore) challenge.topPeerScore = finalScore;
    await challenge.save();

    // Update user gamification stats
    const prevCompleted = user.arenaCompletedCount || 0;
    user.arenaXp = (user.arenaXp || 0) + xpEarned;
    user.arenaCompletedCount = prevCompleted + 1;
    user.arenaAvgScore = Math.round(
      ((user.arenaAvgScore || 0) * prevCompleted + finalScore) / user.arenaCompletedCount
    );
    user.arenaBestScore = Math.max(user.arenaBestScore || 0, finalScore);

    if (!user.arenaCategoryStats) {
      user.arenaCategoryStats = {
        HR: { completed: 0, avgScore: 0, bestScore: 0 },
        Technical: { completed: 0, avgScore: 0, bestScore: 0 },
        Aptitude: { completed: 0, avgScore: 0, bestScore: 0 },
        "Domain-Specific": { completed: 0, avgScore: 0, bestScore: 0 },
      };
    }
    const cs = user.arenaCategoryStats[challenge.category] || { completed: 0, avgScore: 0, bestScore: 0 };
    const prevCsCount = cs.completed || 0;
    cs.completed = prevCsCount + 1;
    cs.avgScore = Math.round(((cs.avgScore || 0) * prevCsCount + finalScore) / cs.completed);
    cs.bestScore = Math.max(cs.bestScore || 0, finalScore);
    user.arenaCategoryStats[challenge.category] = cs;

    // Streak update
    const todayStr = new Date().toISOString().slice(0, 10);
    const yesterdayStr = new Date(Date.now() - 86400 * 1000).toISOString().slice(0, 10);
    if (user.arenaLastChallengeDate !== todayStr) {
      user.arenaStreak = user.arenaLastChallengeDate === yesterdayStr ? (user.arenaStreak || 0) + 1 : 1;
      user.arenaLastChallengeDate = todayStr;
    } else if (!user.arenaStreak) {
      user.arenaStreak = 1;
    }
    user.arenaLongestStreak = Math.max(user.arenaLongestStreak || 0, user.arenaStreak);

    if (!Array.isArray(user.arenaStreakHistory)) user.arenaStreakHistory = [];
    const existingDay = user.arenaStreakHistory.find((d) => d.date === todayStr);
    if (existingDay) existingDay.challengesDone += 1;
    else user.arenaStreakHistory.push({ date: todayStr, challengesDone: 1 });
    user.arenaStreakHistory = user.arenaStreakHistory.slice(-14);

    await user.save();

    const afterBoard = await buildLeaderboard(req.userId);
    const afterRank = afterBoard.findIndex((e) => e.isCurrentUser) + 1 || afterBoard.length;
    const newTier = getRankForXp(user.arenaXp);

    // Check newly unlocked badges
    const existingBadgeIds = new Set((user.arenaBadges || []).map((b) => b.id));
    const newlyUnlockedBadges = [];
    const checkUnlock = (id, condition) => {
      if (condition && !existingBadgeIds.has(id)) {
        const def = BADGE_DEFINITIONS.find((b) => b.id === id);
        if (def) {
          const bObj = { id: def.id, name: def.name, icon: def.icon, category: def.category, unlockedAt: new Date() };
          user.arenaBadges.push(bObj);
          newlyUnlockedBadges.push(bObj);
        }
      }
    };

    checkUnlock("first-arena", user.arenaCompletedCount >= 1);
    checkUnlock("streak-3", user.arenaStreak >= 3);
    checkUnlock("streak-7", user.arenaStreak >= 7);
    checkUnlock("hr-virtuoso", (user.arenaCategoryStats.HR?.bestScore || 0) >= 85);
    checkUnlock("tech-titan", (user.arenaCategoryStats.Technical?.completed || 0) >= 3);
    checkUnlock("aptitude-ace", (user.arenaCategoryStats.Aptitude?.bestScore || 0) >= 90);
    checkUnlock("domain-architect", (user.arenaCategoryStats["Domain-Specific"]?.completed || 0) >= 2);
    checkUnlock("top-3-peer", afterRank <= 3);
    checkUnlock("ai-creator", challenge.slug.startsWith("ai-"));
    checkUnlock("strategist-rank", user.arenaXp >= 2200);

    if (!Array.isArray(user.arenaRankingHistory)) user.arenaRankingHistory = [];
    user.arenaRankingHistory.push({
      label: `#${user.arenaCompletedCount}`,
      rank: afterRank,
      xp: user.arenaXp,
      event: `${challenge.category}: ${finalScore}%`,
      delta: beforeRank - afterRank,
      date: new Date(),
    });
    user.arenaRankingHistory = user.arenaRankingHistory.slice(-12);
    await user.save();

    const attempt = await PeerChallengeAttempt.create({
      userId: user._id,
      challengeId: challenge._id,
      challengeSlug: challenge.slug,
      challengeTitle: challenge.title,
      category: challenge.category,
      cadence: challenge.cadence,
      score: finalScore,
      xpEarned,
      timeSpentSeconds,
      percentile,
      peerAvgScore: challenge.peerAvgScore,
      rankAfter: afterRank,
      questionResults,
    });

    res.json({
      success: true,
      evaluation: {
        attempt,
        newlyUnlockedBadges,
        previousRank: beforeRank,
        newRank: afterRank,
        previousTier: prevTier,
        newTier,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to evaluate challenge submission" });
  }
};

module.exports = {
  getArenaOverview,
  generateArenaChallenge,
  submitArenaChallenge,
};
