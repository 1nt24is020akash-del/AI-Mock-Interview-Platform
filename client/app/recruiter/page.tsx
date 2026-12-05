"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import axiosInstance from "@/lib/axios";
import { RoleGuard } from "@/components/RoleGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Building2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Send,
  SkipForward,
  RotateCcw,
  Award,
  Sliders,
} from "lucide-react";

interface CompanyProfile {
  id: string;
  name: string;
  logo: string;
  category: string;
  tagline: string;
  interviewStyle: string;
  defaultDifficulty: string;
  hiringBar: number;
  focusAreas: string[];
  criteria: { name: string; weight: number }[];
}

interface SimulationReport {
  score: number;
  currentDifficulty: string;
  companyProfile: CompanyProfile;
  companyEvaluation: {
    overallFitScore: number;
    hiringVerdict: string;
    meetsExpectations: boolean;
    criteriaBreakdown: {
      criterion: string;
      weight: number;
      score: number;
      observation: string;
    }[];
    companyFeedback: string;
  };
  difficultyHistory: any[];
}

export default function RecruiterSimulatorPage() {
  const [companies, setCompanies] = useState<CompanyProfile[]>([]);
  const [pastSims, setPastSims] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedId, setSelectedId] = useState<string>("google");
  const [roleFocus, setRoleFocus] = useState("Software Engineer");
  const [useCustom, setUseCustom] = useState(false);
  const [customCompany, setCustomCompany] = useState({
    name: "",
    category: "Fintech / SaaS",
    focus: "System Design, Reliability, Ownership",
    difficulty: "MEDIUM",
  });

  // Active simulation state
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [activeCompany, setActiveCompany] = useState<CompanyProfile | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState("");
  const [currentDifficulty, setCurrentDifficulty] = useState("MEDIUM");
  const [roundNumber, setRoundNumber] = useState(1);
  const [answer, setAnswer] = useState("");
  const [lastFeedback, setLastFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [report, setReport] = useState<SimulationReport | null>(null);

  const loadCompanies = async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get("/api/recruiter/companies");
      setCompanies(data.companies || []);
      setPastSims(data.simulations || []);
    } catch (err) {
      console.error("Failed to load companies:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompanies();
  }, []);

  const handleStart = async () => {
    setStarting(true);
    setReport(null);
    setLastFeedback("");
    try {
      const payload = useCustom
        ? { customCompany, roleFocus }
        : { companyId: selectedId, roleFocus };
      const { data } = await axiosInstance.post("/api/recruiter/start", payload);
      setSessionId(data.sessionId);
      setActiveCompany(data.companyProfile);
      setCurrentQuestion(data.question);
      setCurrentDifficulty(data.difficulty);
      setRoundNumber(1);
      setAnswer("");
    } catch (err: any) {
      alert(err?.response?.data?.message || "Failed to start simulation.");
    } finally {
      setStarting(false);
    }
  };

  const handleSubmit = async (skip = false) => {
    if (!sessionId) return;
    if (!skip && !answer.trim()) return;
    setSubmitting(true);
    try {
      const { data } = await axiosInstance.post("/api/recruiter/submit-answer", {
        sessionId,
        answer,
        skip,
      });
      if (data.isComplete) {
        setReport(data);
        setSessionId(null);
        loadCompanies();
      } else {
        setLastFeedback(data.feedback || "");
        setCurrentQuestion(data.nextQuestion);
        setCurrentDifficulty(data.currentDifficulty);
        setRoundNumber((r) => r + 1);
        setAnswer("");
      }
    } catch (err: any) {
      alert(err?.response?.data?.message || "Failed to evaluate response.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RoleGuard requiredPermission="recruiter:simulate">
      <div className="min-h-screen bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-2">
                <Building2 className="w-3.5 h-3.5" /> AI Recruiter Simulator
              </div>
              <h1 className="text-3xl font-black text-foreground">
                Company-Specific Interview Simulator
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Experience tailored hiring styles, difficulty curves, and evaluation rubrics for
                top tech firms, IT consultancies, or high-growth startups.
              </p>
            </div>
            <Link href="/dashboard">
              <Button variant="outline" className="rounded-full text-xs">
                ← Back to Dashboard
              </Button>
            </Link>
          </div>

          {/* Active Simulation Runner */}
          {sessionId && activeCompany ? (
            <Card className="p-6 border border-primary/30 bg-card shadow-lg space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border/60">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{activeCompany.logo}</span>
                  <div>
                    <h2 className="text-lg font-black text-foreground">
                      {activeCompany.name} — {roleFocus}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {activeCompany.category} • Hiring Bar: {activeCompany.hiringBar}%
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold">
                    Round {roundNumber} of 3
                  </span>
                  <span className="px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 text-xs font-bold">
                    {currentDifficulty}
                  </span>
                </div>
              </div>

              {lastFeedback && (
                <div className="p-3.5 rounded-xl bg-blue-500/5 border border-blue-500/20 text-xs text-foreground">
                  <strong className="text-primary">Recruiter Evaluation: </strong>
                  {lastFeedback}
                </div>
              )}

              <div className="p-5 rounded-2xl bg-muted/40 border border-border/60 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  {activeCompany.name} Interviewer Prompt
                </span>
                <p className="text-base font-semibold text-foreground leading-relaxed">
                  {currentQuestion}
                </p>
              </div>

              <div className="space-y-3">
                <textarea
                  rows={5}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder={`Answer as you would in a live ${activeCompany.name} interview (include trade-offs, metrics, or STAR structure)...`}
                  className="w-full rounded-xl border border-border bg-background p-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                <div className="flex items-center justify-between gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submitting}
                    onClick={() => handleSubmit(true)}
                    className="rounded-full text-xs gap-1.5"
                  >
                    <SkipForward className="w-3.5 h-3.5" /> Skip Question
                  </Button>
                  <Button
                    type="button"
                    disabled={submitting || !answer.trim()}
                    onClick={() => handleSubmit(false)}
                    className="rounded-full text-xs gap-1.5 px-6"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submitting ? "Evaluating..." : "Submit Response"}
                  </Button>
                </div>
              </div>
            </Card>
          ) : report ? (
            /* Hiring Bar Verdict Report */
            <Card className="p-6 border border-primary/30 bg-card shadow-lg space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/60">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{report.companyProfile.logo}</span>
                  <div>
                    <h2 className="text-xl font-black text-foreground">
                      {report.companyProfile.name} Recruiter Verdict
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Target Hiring Bar: {report.companyProfile.hiringBar}% • Final Difficulty:{" "}
                      {report.currentDifficulty}
                    </p>
                  </div>
                </div>
                <div
                  className={`px-4 py-2 rounded-full text-xs font-black inline-flex items-center gap-2 ${
                    report.companyEvaluation.meetsExpectations
                      ? "bg-emerald-500/15 text-emerald-600 border border-emerald-500/30"
                      : "bg-amber-500/15 text-amber-600 border border-amber-500/30"
                  }`}
                >
                  {report.companyEvaluation.meetsExpectations ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <AlertTriangle className="w-4 h-4" />
                  )}
                  {report.companyEvaluation.hiringVerdict} ({report.score}%)
                </div>
              </div>

              <div className="p-4 rounded-xl bg-muted/40 border border-border/60 text-sm text-foreground">
                {report.companyEvaluation.companyFeedback}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {report.companyEvaluation.criteriaBreakdown.map((c) => (
                  <div
                    key={c.criterion}
                    className="p-4 rounded-xl border border-border/60 bg-background space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">
                        {c.criterion} ({c.weight}%)
                      </span>
                      <span className="font-black text-primary">{c.score}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${c.score}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">{c.observation}</p>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={() => setReport(null)} className="rounded-full text-xs">
                  Choose Another Company
                </Button>
                <Button onClick={handleStart} className="rounded-full text-xs gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5" /> Retry {report.companyProfile.name}
                </Button>
              </div>
            </Card>
          ) : (
            /* Company Selector */
            <div className="space-y-6">
              <Card className="p-5 border border-border/60 flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="flex-1 space-y-1.5">
                  <label className="text-xs font-bold">Target Job Role</label>
                  <Input
                    value={roleFocus}
                    onChange={(e) => setRoleFocus(e.target.value)}
                    placeholder="e.g., SDE-1, Full-Stack Engineer, Cloud Intern"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant={useCustom ? "default" : "outline"}
                    onClick={() => setUseCustom((v) => !v)}
                    className="rounded-full text-xs gap-1.5"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    {useCustom ? "Using Custom Company" : "Custom Company Profile"}
                  </Button>
                  <Button
                    type="button"
                    disabled={starting || (useCustom && !customCompany.name.trim())}
                    onClick={handleStart}
                    className="rounded-full text-xs gap-1.5 px-6"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {starting ? "Launching..." : "Start Simulation →"}
                  </Button>
                </div>
              </Card>

              {useCustom ? (
                <Card className="p-6 border border-primary/30 space-y-4">
                  <h3 className="text-base font-bold">Configure Custom Company Profile</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Company Name</label>
                      <Input
                        value={customCompany.name}
                        onChange={(e) => setCustomCompany({ ...customCompany, name: e.target.value })}
                        placeholder="e.g., Stripe, Flipkart, Zerodha"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Company Type</label>
                      <Input
                        value={customCompany.category}
                        onChange={(e) =>
                          setCustomCompany({ ...customCompany, category: e.target.value })
                        }
                        placeholder="e.g., Fintech Product"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Focus Areas</label>
                      <Input
                        value={customCompany.focus}
                        onChange={(e) => setCustomCompany({ ...customCompany, focus: e.target.value })}
                        placeholder="Comma-separated topics"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Difficulty Tier</label>
                      <select
                        value={customCompany.difficulty}
                        onChange={(e) =>
                          setCustomCompany({ ...customCompany, difficulty: e.target.value })
                        }
                        className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs"
                      >
                        <option value="EASY">EASY</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HARD">HARD</option>
                      </select>
                    </div>
                  </div>
                </Card>
              ) : loading ? (
                <Card className="p-10 text-center text-sm text-muted-foreground">
                  Loading company hiring profiles...
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {companies.map((c) => {
                    const selected = selectedId === c.id;
                    return (
                      <Card
                        key={c.id}
                        onClick={() => setSelectedId(c.id)}
                        className={`p-5 cursor-pointer transition-all border ${
                          selected
                            ? "border-primary bg-primary/[0.03] shadow-md ring-1 ring-primary/30"
                            : "border-border/60 hover:border-primary/40"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2.5">
                            <span className="text-2xl">{c.logo}</span>
                            <div>
                              <h3 className="font-bold text-base text-foreground">{c.name}</h3>
                              <span className="text-[11px] text-muted-foreground">{c.category}</span>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                            Bar: {c.hiringBar}%
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                          {c.interviewStyle}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {c.focusAreas.slice(0, 3).map((f) => (
                            <span
                              key={f}
                              className="text-[10px] px-2 py-0.5 rounded bg-muted text-muted-foreground"
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}

              {pastSims.length > 0 && (
                <Card className="p-6 border border-border/60 space-y-3">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Award className="w-4 h-4 text-primary" /> Past Company Simulations
                  </h3>
                  <div className="space-y-2">
                    {pastSims.map((s) => (
                      <div
                        key={s._id}
                        className="flex items-center justify-between p-3 rounded-xl border border-border/50 bg-muted/20 text-xs"
                      >
                        <div>
                          <strong className="text-foreground">{s.domain}</strong>
                          <p className="text-muted-foreground">
                            {s.companyEvaluation?.hiringVerdict || "Completed"} •{" "}
                            {new Date(s.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="font-black text-sm text-primary">{s.score}%</span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>
      </div>
    </RoleGuard>
  );
}
