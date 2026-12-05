"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import axiosInstance from "@/lib/axios";
import { RoleGuard } from "@/components/RoleGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Sparkles,
  Swords,
  TrendingUp,
  Trophy,
  Users,
  X,
} from "lucide-react";

type Category = "HR" | "Technical" | "Aptitude" | "Domain-Specific";
type Cadence = "Daily" | "Weekly" | "Custom";

function RankHistorySvg({ history }: { history: any[] }) {
  if (!history || history.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-muted-foreground">
        Complete a Peer Arena challenge to chart your ranking progression.
      </div>
    );
  }
  const w = 640;
  const h = 190;
  const padX = 40;
  const padY = 26;
  const maxR = Math.max(...history.map((x) => x.rank || 10), 10);
  const getX = (i: number) =>
    history.length === 1 ? w / 2 : padX + (i / (history.length - 1)) * (w - padX * 2);
  const getY = (r: number) =>
    padY + ((r - 1) / Math.max(1, maxR - 1)) * (h - padY * 2);

  const pts = history.map((item, i) => ({ x: getX(i), y: getY(item.rank), item }));
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
      <path d={d} fill="none" stroke="#2563eb" strokeWidth="3" strokeLinecap="round" />
      {pts.map((p, idx) => (
        <g key={idx}>
          <circle cx={p.x} cy={p.y} r="5" fill="#ffffff" stroke="#2563eb" strokeWidth="3" />
          <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill="#2563eb">
            #{p.item.rank}
          </text>
          <text x={p.x} y={h - 6} textAnchor="middle" fontSize="10" fill="#64748b">
            {p.item.label || `#${idx + 1}`}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function PeerArenaPage() {
  const [arena, setArena] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"challenges" | "leaderboard" | "ranks">("challenges");

  // Filters
  const [catFilter, setCatFilter] = useState<"All" | Category>("All");
  const [cadenceFilter, setCadenceFilter] = useState<"All" | Cadence>("All");
  const [lbCategory, setLbCategory] = useState<"Overall" | Category>("Overall");
  const [lbSearch, setLbSearch] = useState("");

  // AI Generator modal
  const [showGen, setShowGen] = useState(false);
  const [genForm, setGenForm] = useState({
    category: "Technical" as Category,
    cadence: "Daily" as Cadence,
    difficulty: "Intermediate",
    topic: "",
  });
  const [generating, setGenerating] = useState(false);

  // Runner modal
  const [activeChallenge, setActiveChallenge] = useState<any>(null);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [elapsed, setElapsed] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);

  const loadArena = async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get("/api/arena");
      setArena(data);
    } catch (err) {
      console.error("Failed to load arena:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadArena();
  }, []);

  useEffect(() => {
    if (!activeChallenge || result) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [activeChallenge, result]);

  const filteredChallenges = useMemo(() => {
    if (!arena?.challenges) return [];
    return arena.challenges.filter((c: any) => {
      if (catFilter !== "All" && c.category !== catFilter) return false;
      if (cadenceFilter !== "All" && c.cadence !== cadenceFilter) return false;
      return true;
    });
  }, [arena, catFilter, cadenceFilter]);

  const leaderboardRows = useMemo(() => {
    if (!arena?.leaderboard) return [];
    const sorted = [...arena.leaderboard].sort((a: any, b: any) => {
      if (lbCategory === "Overall") return b.xp - a.xp || b.avgScore - a.avgScore;
      return (b.categoryScores?.[lbCategory] || 0) - (a.categoryScores?.[lbCategory] || 0);
    });
    return sorted
      .map((row: any, i: number) => ({ ...row, displayRank: i + 1 }))
      .filter((r: any) =>
        !lbSearch.trim() ? true : r.name.toLowerCase().includes(lbSearch.toLowerCase())
      );
  }, [arena, lbCategory, lbSearch]);

  const startRound = (ch: any) => {
    setActiveChallenge(ch);
    setQIdx(0);
    setAnswers({});
    setElapsed(0);
    setResult(null);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const { data } = await axiosInstance.post("/api/arena/generate", genForm);
      setShowGen(false);
      await loadArena();
      if (data.challenge) startRound(data.challenge);
    } catch (err: any) {
      alert(err?.response?.data?.message || "Failed to generate challenge.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitRound = async () => {
    if (!activeChallenge) return;
    setSubmitting(true);
    try {
      const { data } = await axiosInstance.post("/api/arena/submit", {
        challengeId: activeChallenge._id,
        answers,
        timeSpentSeconds: elapsed,
      });
      setResult(data.evaluation);
      loadArena();
    } catch (err: any) {
      alert(err?.response?.data?.message || "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RoleGuard requiredPermission="arena:compete">
      <div className="min-h-screen bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-2">
                <Swords className="w-3.5 h-3.5" /> Competitive Peer Arena
              </div>
              <h1 className="text-3xl font-black text-foreground">Peer Challenge Arena</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Compete in AI-generated Daily &amp; Weekly challenges across HR, Technical,
                Aptitude &amp; Domain-Specific rounds.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={() => setShowGen(true)} className="rounded-full text-xs gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Generate AI Challenge
              </Button>
              <Link href="/dashboard">
                <Button variant="outline" className="rounded-full text-xs">
                  ← Dashboard
                </Button>
              </Link>
            </div>
          </div>

          {loading || !arena ? (
            <Card className="p-12 text-center text-sm text-muted-foreground">
              Loading Peer Challenge Arena...
            </Card>
          ) : (
            <>
              {/* Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-4 border border-primary/30 bg-primary/[0.03]">
                  <span className="text-xs text-muted-foreground">Peer Rank</span>
                  <p className="text-2xl font-black mt-1">
                    #{arena.standing.rank}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      of {arena.standing.totalPeers}
                    </span>
                  </p>
                </Card>
                <Card className="p-4 border border-border/60">
                  <span className="text-xs text-muted-foreground">Current Rank Tier</span>
                  <p className="text-xl font-black mt-1">
                    {arena.rankProgress.current.emoji} {arena.rankProgress.current.name} (
                    {arena.userStats.xp} XP)
                  </p>
                </Card>
                <Card className="p-4 border border-border/60">
                  <span className="text-xs text-muted-foreground">Active Streak</span>
                  <p className="text-2xl font-black mt-1 flex items-center gap-1.5 text-orange-600">
                    <Flame className="w-5 h-5" /> {arena.userStats.streak}d
                  </p>
                </Card>
                <Card className="p-4 border border-border/60">
                  <span className="text-xs text-muted-foreground">Completed / Avg</span>
                  <p className="text-2xl font-black mt-1">
                    {arena.userStats.completedCount} · {arena.userStats.avgScore}%
                  </p>
                </Card>
              </div>

              {/* Sub-Navigation Tabs */}
              <div className="flex gap-2 border-b border-border/60">
                {(
                  [
                    { id: "challenges", label: "Active Challenges", icon: Swords },
                    { id: "leaderboard", label: "Peer Leaderboard", icon: Trophy },
                    { id: "ranks", label: "Ranks, Badges & History", icon: Award },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setTab(t.id)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                        tab === t.id
                          ? "border-primary text-primary"
                          : "border-transparent text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* TAB 1: CHALLENGES */}
              {tab === "challenges" && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(["All", "Technical", "HR", "Aptitude", "Domain-Specific"] as const).map(
                        (c) => (
                          <button
                            key={c}
                            onClick={() => setCatFilter(c)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                              catFilter === c
                                ? "bg-primary text-white border-primary"
                                : "bg-card border-border/60 text-muted-foreground"
                            }`}
                          >
                            {c}
                          </button>
                        )
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      {(["All", "Daily", "Weekly", "Custom"] as const).map((cad) => (
                        <button
                          key={cad}
                          onClick={() => setCadenceFilter(cad)}
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            cadenceFilter === cad
                              ? "bg-muted text-foreground font-bold"
                              : "text-muted-foreground"
                          }`}
                        >
                          {cad}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredChallenges.map((ch: any) => {
                      const attempted = arena.userStats.attempts?.find(
                        (a: any) => String(a.challengeId) === String(ch._id)
                      );
                      return (
                        <Card
                          key={ch._id}
                          className="p-5 border border-border/60 flex flex-col justify-between gap-4"
                        >
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary">
                                {ch.cadence}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-muted text-muted-foreground">
                                {ch.category}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-600">
                                {ch.difficulty}
                              </span>
                              {attempted && (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" /> {attempted.score}%
                                </span>
                              )}
                            </div>
                            <h3 className="text-base font-bold text-foreground">{ch.title}</h3>
                            <p className="text-xs text-muted-foreground">{ch.subtitle}</p>
                          </div>

                          <div className="space-y-3">
                            <div className="grid grid-cols-4 gap-2 p-2.5 rounded-xl bg-muted/40 text-center text-[11px]">
                              <div>
                                <span className="text-muted-foreground block">Rounds</span>
                                <strong>{ch.questions?.length || 3}</strong>
                              </div>
                              <div>
                                <span className="text-muted-foreground block">Peer Avg</span>
                                <strong>{ch.peerAvgScore}%</strong>
                              </div>
                              <div>
                                <span className="text-muted-foreground block">Top Score</span>
                                <strong>{ch.topPeerScore}%</strong>
                              </div>
                              <div>
                                <span className="text-muted-foreground block">Reward</span>
                                <strong className="text-primary">+{ch.xpReward} XP</strong>
                              </div>
                            </div>

                            <div className="flex items-center justify-between">
                              <span className="text-xs text-muted-foreground flex items-center gap-1">
                                <Users className="w-3.5 h-3.5" /> {ch.participantsCount} peers
                              </span>
                              <Button
                                size="sm"
                                onClick={() => startRound(ch)}
                                className="rounded-full text-xs"
                              >
                                {attempted ? "Retake Round" : "Start Challenge →"}
                              </Button>
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: LEADERBOARD */}
              {tab === "leaderboard" && (
                <Card className="p-6 border border-border/60 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(["Overall", "Technical", "HR", "Aptitude", "Domain-Specific"] as const).map(
                        (cat) => (
                          <button
                            key={cat}
                            onClick={() => setLbCategory(cat)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                              lbCategory === cat
                                ? "bg-primary text-white border-primary"
                                : "bg-card border-border/60 text-muted-foreground"
                            }`}
                          >
                            {cat}
                          </button>
                        )
                      )}
                    </div>
                    <Input
                      value={lbSearch}
                      onChange={(e) => setLbSearch(e.target.value)}
                      placeholder="Search candidate..."
                      className="w-52 h-8 text-xs"
                    />
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border/60 text-muted-foreground text-left">
                          <th className="py-2.5 px-3">Rank</th>
                          <th className="py-2.5 px-3">Candidate</th>
                          <th className="py-2.5 px-3">Tier</th>
                          <th className="py-2.5 px-3">
                            {lbCategory === "Overall" ? "XP" : `${lbCategory} Avg`}
                          </th>
                          <th className="py-2.5 px-3">Avg Score</th>
                          <th className="py-2.5 px-3">Streak</th>
                          <th className="py-2.5 px-3">Badges</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leaderboardRows.map((r: any) => (
                          <tr
                            key={r.id}
                            className={`border-b border-border/40 ${
                              r.isCurrentUser ? "bg-primary/10 font-semibold" : ""
                            }`}
                          >
                            <td className="py-3 px-3 font-bold">#{r.displayRank}</td>
                            <td className="py-3 px-3">
                              {r.name}{" "}
                              {r.isCurrentUser && (
                                <span className="ml-1 px-1.5 py-0.5 rounded bg-primary text-white text-[9px]">
                                  YOU
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3">{r.rankTier}</td>
                            <td className="py-3 px-3 font-bold text-primary">
                              {lbCategory === "Overall"
                                ? `${r.xp} XP`
                                : `${r.categoryScores?.[lbCategory] || 0}%`}
                            </td>
                            <td className="py-3 px-3">{r.avgScore}%</td>
                            <td className="py-3 px-3">🔥 {r.streak}d</td>
                            <td className="py-3 px-3">🏅 {r.badgesCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {/* TAB 3: RANKS, BADGES & HISTORY */}
              {tab === "ranks" && (
                <div className="space-y-6">
                  {/* Rank Tiers */}
                  <Card className="p-6 border border-border/60 space-y-4">
                    <h3 className="text-base font-bold">Rank Progression Ladder</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                      {arena.rankTiers.map((tier: any) => {
                        const unlocked = arena.userStats.xp >= tier.minXp;
                        return (
                          <div
                            key={tier.id}
                            className={`p-3.5 rounded-xl border text-xs ${
                              unlocked
                                ? "border-primary/40 bg-primary/[0.04]"
                                : "border-border/50 opacity-60"
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xl">{tier.emoji}</span>
                              {unlocked ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <Lock className="w-3.5 h-3.5 text-muted-foreground" />
                              )}
                            </div>
                            <strong className="block">{tier.name}</strong>
                            <span className="text-[10px] text-primary">{tier.minXp}+ XP</span>
                            <p className="text-[10px] text-muted-foreground mt-1">{tier.perk}</p>
                          </div>
                        );
                      })}
                    </div>
                  </Card>

                  {/* Ranking History & Category Stats */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card className="p-6 border border-border/60 space-y-3">
                      <h3 className="text-base font-bold flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-primary" /> Ranking History
                      </h3>
                      <RankHistorySvg history={arena.userStats.rankingHistory} />
                    </Card>

                    <Card className="p-6 border border-border/60 space-y-3">
                      <h3 className="text-base font-bold">Category Completion Stats</h3>
                      <div className="grid grid-cols-2 gap-3">
                        {(["HR", "Technical", "Aptitude", "Domain-Specific"] as const).map(
                          (cat) => {
                            const st = arena.userStats.categoryStats?.[cat] || {
                              completed: 0,
                              avgScore: 0,
                              bestScore: 0,
                            };
                            return (
                              <div
                                key={cat}
                                className="p-3.5 rounded-xl border border-border/50 bg-muted/20 text-xs"
                              >
                                <span className="text-muted-foreground">{cat}</span>
                                <strong className="block text-base mt-0.5">
                                  {st.completed} completed
                                </strong>
                                <span className="text-[11px] text-primary">
                                  Avg {st.avgScore}% · Best {st.bestScore}%
                                </span>
                              </div>
                            );
                          }
                        )}
                      </div>
                    </Card>
                  </div>

                  {/* Achievement Badges */}
                  <Card className="p-6 border border-border/60 space-y-4">
                    <h3 className="text-base font-bold">Achievement Badges</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                      {arena.userStats.badges.map((b: any) => (
                        <div
                          key={b.id}
                          className={`p-3.5 rounded-xl border text-xs flex flex-col justify-between ${
                            b.unlocked
                              ? "border-emerald-500/40 bg-emerald-500/5"
                              : "border-border/50 opacity-70"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-2xl">{b.icon}</span>
                              <span className="text-[10px] font-bold">
                                {b.unlocked ? "Unlocked" : b.category}
                              </span>
                            </div>
                            <strong className="block">{b.name}</strong>
                            <p className="text-[11px] text-muted-foreground mt-1">
                              {b.description}
                            </p>
                          </div>
                          <div className="mt-2 pt-2 border-t border-border/40 text-[10px] flex justify-between">
                            <span>{b.requirement}</span>
                            <span>
                              {b.progress}/{b.target}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}
            </>
          )}
        </div>

        {/* AI Challenge Generator Modal */}
        {showGen && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <Card className="max-w-lg w-full p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" /> Generate AI Challenge
                </h2>
                <button onClick={() => setShowGen(false)} className="text-muted-foreground">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleGenerate} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Category</label>
                  <select
                    value={genForm.category}
                    onChange={(e) =>
                      setGenForm({ ...genForm, category: e.target.value as Category })
                    }
                    className="w-full h-9 rounded-md border border-border bg-background px-3"
                  >
                    <option value="Technical">Technical</option>
                    <option value="HR">HR</option>
                    <option value="Aptitude">Aptitude</option>
                    <option value="Domain-Specific">Domain-Specific</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Cadence</label>
                    <select
                      value={genForm.cadence}
                      onChange={(e) =>
                        setGenForm({ ...genForm, cadence: e.target.value as Cadence })
                      }
                      className="w-full h-9 rounded-md border border-border bg-background px-3"
                    >
                      <option value="Daily">Daily</option>
                      <option value="Weekly">Weekly</option>
                      <option value="Custom">Custom</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Difficulty</label>
                    <select
                      value={genForm.difficulty}
                      onChange={(e) => setGenForm({ ...genForm, difficulty: e.target.value })}
                      className="w-full h-9 rounded-md border border-border bg-background px-3"
                    >
                      <option value="Entry">Entry</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Topic / Focus (optional)</label>
                  <Input
                    value={genForm.topic}
                    onChange={(e) => setGenForm({ ...genForm, topic: e.target.value })}
                    placeholder="e.g., React Performance, Probability, Conflict Resolution"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setShowGen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={generating}>
                    {generating ? "Generating..." : "Generate & Start"}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}

        {/* Active Challenge Runner Modal */}
        {activeChallenge && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-border/60">
                <div>
                  <span className="text-[11px] font-bold text-primary">
                    {activeChallenge.category} • {activeChallenge.cadence}
                  </span>
                  <h2 className="text-lg font-bold">{activeChallenge.title}</h2>
                </div>
                <div className="flex items-center gap-2">
                  {!result && (
                    <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-muted flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {Math.floor(elapsed / 60)}:
                      {String(elapsed % 60).padStart(2, "0")}
                    </span>
                  )}
                  <button
                    onClick={() => {
                      setActiveChallenge(null);
                      setResult(null);
                    }}
                    className="text-muted-foreground"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {result ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-between">
                    <div>
                      <strong className="text-lg block">
                        Score: {result.attempt.score}% (+{result.attempt.xpEarned} XP)
                      </strong>
                      <span className="text-xs text-muted-foreground">
                        Outperformed {result.attempt.percentile}% of peers • Rank #{result.newRank}
                      </span>
                    </div>
                    <span className="text-xl">{result.newTier.emoji}</span>
                  </div>

                  {result.newlyUnlockedBadges?.length > 0 && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs">
                      <strong>Badges Unlocked: </strong>
                      {result.newlyUnlockedBadges.map((b: any) => `${b.icon} ${b.name}`).join(", ")}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {result.attempt.questionResults.map((qr: any, idx: number) => (
                      <div key={idx} className="p-3 rounded-xl border border-border/60 text-xs space-y-1">
                        <div className="flex justify-between font-bold">
                          <span>Q{idx + 1}</span>
                          <span>
                            {qr.score}/{qr.maxPoints} pts
                          </span>
                        </div>
                        <p>{qr.feedback}</p>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end">
                    <Button
                      onClick={() => {
                        setActiveChallenge(null);
                        setResult(null);
                      }}
                    >
                      Done
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {(() => {
                    const q = activeChallenge.questions[qIdx];
                    return (
                      <>
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>
                            Question {qIdx + 1} of {activeChallenge.questions.length}
                          </span>
                          <span>{q.points} pts</span>
                        </div>
                        <p className="text-base font-semibold">{q.prompt}</p>
                        {q.type === "mcq" && q.options ? (
                          <div className="space-y-2">
                            {q.options.map((opt: string, idx: number) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setAnswers({ ...answers, [q.id]: idx })}
                                className={`w-full text-left p-3 rounded-xl border text-xs ${
                                  answers[q.id] === idx
                                    ? "border-primary bg-primary/10 font-semibold"
                                    : "border-border/60"
                                }`}
                              >
                                {String.fromCharCode(65 + idx)}. {opt}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <textarea
                            rows={5}
                            value={String(answers[q.id] || "")}
                            onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                            placeholder="Write your structured interview response..."
                            className="w-full rounded-xl border border-border bg-background p-3 text-xs"
                          />
                        )}
                      </>
                    );
                  })()}

                  <div className="flex justify-between pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={qIdx === 0}
                      onClick={() => setQIdx((i) => i - 1)}
                    >
                      Previous
                    </Button>
                    {qIdx < activeChallenge.questions.length - 1 ? (
                      <Button size="sm" onClick={() => setQIdx((i) => i + 1)}>
                        Next Question
                      </Button>
                    ) : (
                      <Button size="sm" disabled={submitting} onClick={handleSubmitRound}>
                        {submitting ? "Scoring..." : "Submit Challenge"}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
