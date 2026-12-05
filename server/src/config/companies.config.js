/**
 * Predefined Company Profiles for the AI Recruiter Simulator
 */

const COMPANY_PROFILES = [
  {
    id: "google",
    name: "Google",
    logo: "🔍",
    category: "Product-Based (FAANG)",
    tagline: "Algorithmic Depth, Scale & First-Principles Thinking",
    interviewStyle: "Rigorous, open-ended engineering depth with emphasis on optimal Big-O complexity, distributed systems, and Googleyness.",
    defaultDifficulty: "HARD",
    hiringBar: 80,
    focusAreas: ["Data Structures & Algorithms", "Distributed System Design", "Edge-Case Rigor", "Clean Abstractions"],
    criteria: [
      { name: "Algorithmic & Technical Depth", weight: 0.40 },
      { name: "Scalability & System Design", weight: 0.30 },
      { name: "Edge-Case Handling", weight: 0.15 },
      { name: "Structured Communication", weight: 0.15 },
    ],
    sampleQuestions: {
      EASY: [
        "Walk me through how you choose between a hash map, a balanced BST, and a trie when designing an autocomplete prefix service.",
        "Explain how you systematically analyze both time and space complexity when optimizing a nested loop processing millions of logs."
      ],
      MEDIUM: [
        "Design an autocomplete search suggestion service like Google Search that returns top-10 queries in under 50ms globally.",
        "Suppose a distributed cache starts experiencing hot-key skew on trending queries. How do you detect and mitigate it cleanly?"
      ],
      HARD: [
        "How would you architect a globally distributed rate-limiter across 20 edge data centers while keeping false-rejections near zero under network partitions?",
        "Design a real-time collaborative document engine supporting thousands of concurrent editors with deterministic conflict resolution."
      ],
    },
  },
  {
    id: "amazon",
    name: "Amazon",
    logo: "📦",
    category: "Product-Based (Leadership & Scale)",
    tagline: "Leadership Principles, Ownership & High-Throughput Architecture",
    interviewStyle: "Combines Customer Obsession & Ownership STAR scenarios with resilient, high-throughput service architecture.",
    defaultDifficulty: "MEDIUM",
    hiringBar: 78,
    focusAreas: ["Ownership & Customer Obsession", "High-Availability Services", "STAR Behavioral Depth", "Trade-Off Analysis"],
    criteria: [
      { name: "Ownership & Leadership Principles", weight: 0.35 },
      { name: "Architecture & Reliability", weight: 0.30 },
      { name: "Measurable Impact & Metrics", weight: 0.20 },
      { name: "Problem-Solving Clarity", weight: 0.15 },
    ],
    sampleQuestions: {
      EASY: [
        "Tell me about a time you took ownership of a bug or broken workflow that was technically outside your assigned scope. What was the measurable result?",
        "How do you design an API endpoint to safely handle duplicate checkout requests if a user clicks 'Pay Now' twice?"
      ],
      MEDIUM: [
        "Describe a situation where you had to disagree with a technical decision using data to protect customer experience. How did you align the team?",
        "Design an order-processing queue for Amazon Prime Day capable of absorbing 10x traffic spikes without dropping orders."
      ],
      HARD: [
        "Tell me about a high-stakes production outage or missed commitment you owned, and how you engineered permanent automated safeguards afterward.",
        "Design an eventually consistent inventory reservation system across regional fulfillment centers that prevents overselling during flash sales."
      ],
    },
  },
  {
    id: "microsoft",
    name: "Microsoft",
    logo: "🪟",
    category: "Enterprise Cloud & Systems",
    tagline: "Clean Design Patterns, Cloud Reliability & Growth Mindset",
    interviewStyle: "Collaborative problem-solving focused on maintainable OOP/design patterns, cloud resilience, and cross-team clarity.",
    defaultDifficulty: "MEDIUM",
    hiringBar: 76,
    focusAreas: ["OOP & Design Patterns", "Cloud Microservices", "Concurrency & Testing", "Growth Mindset"],
    criteria: [
      { name: "Code Modularity & Design Patterns", weight: 0.35 },
      { name: "Cloud & Concurrency Reasoning", weight: 0.30 },
      { name: "Testing & Maintainability", weight: 0.20 },
      { name: "Collaborative Communication", weight: 0.15 },
    ],
    sampleQuestions: {
      EASY: [
        "How do you apply SOLID principles in practice when refactoring a monolithic service module into clean, testable interfaces?",
        "Explain the difference between synchronous REST calls and asynchronous message-broker communication in enterprise microservices."
      ],
      MEDIUM: [
        "Design a multi-tenant notification service (email, Teams, SMS) with retry policies, dead-letter queues, and per-tenant rate limits.",
        "How do you prevent race conditions and deadlocks when multiple workers update shared state in a cloud backend?"
      ],
      HARD: [
        "Architect a multi-region RBAC authorization and audit-logging service with sub-20ms token verification and instant permission revocation.",
        "How do you lead an architectural migration from a tightly coupled SQL database to event-driven services with zero downtime?"
      ],
    },
  },
  {
    id: "tcs",
    name: "TCS",
    logo: "🏢",
    category: "IT Services & Enterprise Consulting",
    tagline: "Core CS Fundamentals, SQL/OOP & Client-Ready Communication",
    interviewStyle: "Structured fundamentals assessment covering OOP, DBMS/SQL, SDLC practices, and clear client-facing communication.",
    defaultDifficulty: "EASY",
    hiringBar: 68,
    focusAreas: ["Core OOP & Java/Python", "DBMS & SQL Joins", "SDLC & Agile Delivery", "Client Communication"],
    criteria: [
      { name: "Core CS & Database Fundamentals", weight: 0.40 },
      { name: "Communication & Clarity", weight: 0.25 },
      { name: "SDLC & Practical Debugging", weight: 0.20 },
      { name: "Adaptability & Teamwork", weight: 0.15 },
    ],
    sampleQuestions: {
      EASY: [
        "Explain the four pillars of Object-Oriented Programming with a real-world enterprise example such as a banking or employee portal.",
        "What is the difference between INNER JOIN, LEFT JOIN, and GROUP BY in SQL, and when would you add an index to a table?"
      ],
      MEDIUM: [
        "Explain the Software Development Life Cycle (SDLC) in an Agile sprint and how you handle changing client requirements mid-sprint.",
        "How do you debug a REST API returning HTTP 500 in production when logs show a database connection timeout?"
      ],
      HARD: [
        "A legacy enterprise application experiences slow reporting queries during peak business hours. Walk through how you optimize its SQL schema, indexes, and caching.",
        "How do you ensure data security, input validation, and role-based access control when building a multi-department client portal?"
      ],
    },
  },
  {
    id: "infosys",
    name: "Infosys",
    logo: "💼",
    category: "Global Digital & Consulting",
    tagline: "Programming Logic, DBMS, Agile Execution & Scenario Problem Solving",
    interviewStyle: "Balanced blend of core programming logic, database design, software engineering scenarios, and structured articulation.",
    defaultDifficulty: "EASY",
    hiringBar: 70,
    focusAreas: ["Programming Logic & DSA Basics", "DBMS Normalization & ACID", "Web APIs & Security", "Scenario Clarity"],
    criteria: [
      { name: "Programming & Analytical Logic", weight: 0.35 },
      { name: "Database & Web Fundamentals", weight: 0.30 },
      { name: "Structured Articulation", weight: 0.20 },
      { name: "Testing & Quality Mindset", weight: 0.15 },
    ],
    sampleQuestions: {
      EASY: [
        "What is database normalization (1NF, 2NF, 3NF) and why are ACID properties vital for financial transactions?",
        "Explain how authentication using JWT tokens works between a frontend client and an Express/Node.js API."
      ],
      MEDIUM: [
        "Suppose an e-commerce checkout API is slow because it executes multiple sequential queries per item. How do you optimize it?",
        "Walk through a full-stack project you built: how did you structure the database, API endpoints, and error handling?"
      ],
      HARD: [
        "How would you modernize a monolithic enterprise application into modular services while maintaining backward compatibility for existing clients?",
        "Design a robust automated testing and CI/CD validation pipeline for a banking API handling sensitive customer records."
      ],
    },
  },
  {
    id: "startup",
    name: "High-Growth Startup",
    logo: "🚀",
    category: "Fast-Paced Product Startup",
    tagline: "Pragmatic Problem-Solving, Full-Stack Ownership & Rapid Iteration",
    interviewStyle: "Hands-on product engineering focused on shipping fast without breaking reliability, debugging real bottlenecks, and MVP trade-offs.",
    defaultDifficulty: "MEDIUM",
    hiringBar: 75,
    focusAreas: ["Pragmatic System Trade-offs", "End-to-End Product Ownership", "Debugging & Speed", "UX & Customer Focus"],
    criteria: [
      { name: "Pragmatic Problem-Solving", weight: 0.40 },
      { name: "Full-Stack Execution Speed", weight: 0.25 },
      { name: "Product & User Empathy", weight: 0.20 },
      { name: "Ownership & Adaptability", weight: 0.15 },
    ],
    sampleQuestions: {
      EASY: [
        "You have 48 hours to ship an MVP feature with real user data. How do you decide what to build now versus defer?",
        "Tell me about a time you diagnosed a tricky full-stack bug spanning the frontend UI, API layer, and database."
      ],
      MEDIUM: [
        "Our Next.js dashboard feels sluggish as user records grow from 100 to 50,000. What concrete frontend and backend fixes do you ship first?",
        "How do you design an AI-powered user feature so it stays fast, affordable, and gracefully falls back if an external LLM API fails?"
      ],
      HARD: [
        "Design the complete v1-to-scale architecture for a real-time multiplayer SaaS tool starting with a small 3-engineer team.",
        "A key enterprise customer demands a custom permission workflow tomorrow. How do you design a clean, extensible RBAC model instead of hardcoding hacks?"
      ],
    },
  },
];

function getCompanyProfile(companyId, customCompany = null) {
  if (customCompany && customCompany.name) {
    const name = String(customCompany.name).trim();
    const category = customCompany.category || "Custom Target Company";
    const style =
      customCompany.style ||
      `Tailored ${category} interview focusing on ${customCompany.focus || "problem solving, system design, and cultural fit"}.`;
    const diff = ["EASY", "MEDIUM", "HARD"].includes(
      String(customCompany.difficulty || "").toUpperCase()
    )
      ? String(customCompany.difficulty).toUpperCase()
      : "MEDIUM";
    return {
      id: `custom-${name.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
      name,
      logo: "🏛️",
      category,
      tagline: customCompany.focus || "Custom Company Simulation",
      interviewStyle: style,
      defaultDifficulty: diff,
      hiringBar: diff === "HARD" ? 80 : diff === "MEDIUM" ? 75 : 68,
      focusAreas: (customCompany.focus || "Technical Depth, Problem Solving, Communication")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      criteria: [
        { name: "Technical & Role Depth", weight: 0.40 },
        { name: "Problem-Solving & Trade-offs", weight: 0.30 },
        { name: "Company Culture Alignment", weight: 0.15 },
        { name: "Communication Clarity", weight: 0.15 },
      ],
      sampleQuestions: COMPANY_PROFILES[1].sampleQuestions,
    };
  }

  const found = COMPANY_PROFILES.find(
    (c) =>
      c.id === String(companyId || "").toLowerCase() ||
      c.name.toLowerCase() === String(companyId || "").toLowerCase()
  );
  return found || COMPANY_PROFILES[0];
}

module.exports = {
  COMPANY_PROFILES,
  getCompanyProfile,
};
