"use client";

import React, { useEffect, useState } from "react";
import axiosInstance from "@/lib/axios";
import { RoleGuard } from "@/components/RoleGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GraduationCap, MessageSquarePlus, Star, Users } from "lucide-react";

export default function MentorHubPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [details, setDetails] = useState<{ interviews: any[]; feedbacks: any[] } | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    rating: 5,
    strengths: "",
    improvements: "",
    comment: "",
  });
  const [saving, setSaving] = useState(false);

  const loadStudents = async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get("/api/rbac/mentor/students");
      setStudents(data.students || []);
    } catch (err) {
      console.error("Failed to fetch students:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const selectStudent = async (st: any) => {
    setSelectedStudent(st);
    try {
      const { data } = await axiosInstance.get(`/api/rbac/mentor/students/${st.id}`);
      setDetails({ interviews: data.interviews || [], feedbacks: data.feedbacks || [] });
    } catch {
      setDetails({ interviews: [], feedbacks: [] });
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !form.comment.trim()) return;
    setSaving(true);
    try {
      await axiosInstance.post("/api/rbac/mentor/feedback", {
        studentId: selectedStudent.id,
        rating: form.rating,
        strengths: form.strengths
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        improvements: form.improvements
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        comment: form.comment.trim(),
      });
      setForm({ rating: 5, strengths: "", improvements: "", comment: "" });
      await selectStudent(selectedStudent);
      await loadStudents();
    } catch (err: any) {
      alert(err?.response?.data?.message || "Failed to submit feedback.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <RoleGuard allowedRoles={["mentor", "admin"]} requiredPermission="mentor:review_students">
      <div className="min-h-screen bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-2">
              <GraduationCap className="w-3.5 h-3.5" /> Mentor Review Portal
            </div>
            <h1 className="text-3xl font-black text-foreground">Mentor Coaching Hub</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Review student interview performance, track readiness metrics, and provide structured
              mentorship feedback.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Student List */}
            <Card className="lg:col-span-5 p-5 border border-border/60 space-y-4">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" /> Registered Students ({students.length})
              </h2>
              {loading ? (
                <p className="text-xs text-muted-foreground">Loading students...</p>
              ) : students.length === 0 ? (
                <p className="text-xs text-muted-foreground">No student accounts registered yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
                  {students.map((st) => (
                    <button
                      key={st.id}
                      onClick={() => selectStudent(st)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all text-xs ${
                        selectedStudent?.id === st.id
                          ? "border-primary bg-primary/5"
                          : "border-border/60 hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-sm text-foreground">{st.name}</strong>
                        <span className="font-bold text-primary">{st.avgInterviewScore}% avg</span>
                      </div>
                      <p className="text-muted-foreground mt-0.5">{st.email}</p>
                      <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
                        <span>{st.interviewsCount} interviews</span>
                        <span>{st.arenaXp} Arena XP</span>
                        <span>{st.feedbackCount} reviews</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </Card>

            {/* Student Performance & Feedback Form */}
            <Card className="lg:col-span-7 p-6 border border-border/60 space-y-5">
              {!selectedStudent ? (
                <div className="py-16 text-center text-sm text-muted-foreground">
                  Select a student on the left to review their interview history and send feedback.
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between pb-3 border-b border-border/60">
                    <div>
                      <h2 className="text-lg font-bold">{selectedStudent.name}</h2>
                      <p className="text-xs text-muted-foreground">
                        {selectedStudent.email} • {selectedStudent.candidateType}
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold">
                      Avg Score: {selectedStudent.avgInterviewScore}%
                    </span>
                  </div>

                  {/* Provide Feedback Form */}
                  <form
                    onSubmit={handleSubmitFeedback}
                    className="p-4 rounded-xl bg-muted/30 border border-border/60 space-y-3 text-xs"
                  >
                    <h3 className="font-bold flex items-center gap-1.5 text-sm">
                      <MessageSquarePlus className="w-4 h-4 text-primary" /> Provide Mentor Feedback
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-semibold mb-1">Rating (1-5)</label>
                        <select
                          value={form.rating}
                          onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}
                          className="w-full h-9 rounded-md border border-border bg-background px-3"
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n} Star{n > 1 ? "s" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Strengths (comma-sep)</label>
                        <Input
                          value={form.strengths}
                          onChange={(e) => setForm({ ...form, strengths: e.target.value })}
                          placeholder="React hooks, clarity"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Focus Areas (comma-sep)</label>
                        <Input
                          value={form.improvements}
                          onChange={(e) => setForm({ ...form, improvements: e.target.value })}
                          placeholder="SQL indexing, edge cases"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Coaching Comment</label>
                      <textarea
                        rows={3}
                        required
                        value={form.comment}
                        onChange={(e) => setForm({ ...form, comment: e.target.value })}
                        placeholder="Write actionable feedback for this candidate..."
                        className="w-full rounded-lg border border-border bg-background p-3"
                      />
                    </div>
                    <Button type="submit" size="sm" disabled={saving} className="rounded-full">
                      {saving ? "Saving..." : "Send Feedback to Student"}
                    </Button>
                  </form>

                  {/* Recent Interviews */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Recent Interviews ({details?.interviews.length || 0})
                    </h3>
                    {details?.interviews.length ? (
                      <div className="space-y-2 max-h-44 overflow-y-auto">
                        {details.interviews.map((iv) => (
                          <div
                            key={iv._id}
                            className="p-3 rounded-xl border border-border/50 text-xs flex justify-between"
                          >
                            <div>
                              <strong>{iv.domain}</strong>
                              <p className="text-muted-foreground line-clamp-1">{iv.feedback}</p>
                            </div>
                            <span className="font-bold text-primary">{iv.score}%</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">No completed interviews yet.</p>
                    )}
                  </div>

                  {/* Past Feedback */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Mentor Reviews ({details?.feedbacks.length || 0})
                    </h3>
                    {details?.feedbacks.map((fb) => (
                      <div key={fb._id} className="p-3 rounded-xl border border-border/50 text-xs space-y-1">
                        <div className="flex justify-between font-bold">
                          <span className="flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />{" "}
                            {fb.rating}/5 by {fb.mentorId?.name || "Mentor"}
                          </span>
                          <span className="text-muted-foreground">
                            {new Date(fb.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p>{fb.comment}</p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </Card>
          </div>
        </div>
      </div>
    </RoleGuard>
  );
}
