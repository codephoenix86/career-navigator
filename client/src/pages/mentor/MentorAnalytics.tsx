import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { mentorAnalyticsApi } from "@/services/mentorPortal.service";
import { Award, Download, Flame, Loader2 } from "lucide-react";

const PRIMARY = "hsl(217, 71%, 53%)";
const TEAL = "hsl(162, 72%, 40%)";
const axisTick = { fontSize: 12, fill: "hsl(var(--muted-foreground))" };
const show = (v: number | null, suffix = "%") => (v == null ? "—" : `${v}${suffix}`);

const MentorAnalytics = () => {
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["mentor", "analytics"], queryFn: mentorAnalyticsApi.get });

  const exportCsv = async () => {
    try {
      setExporting(true);
      await mentorAnalyticsApi.exportCsv();
    } catch (e) {
      toast({ title: "Export failed", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Crunching your numbers…
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-sm">
        <p className="text-muted-foreground">Couldn't load analytics.</p>
        <Button size="sm" variant="outline" className="mt-3" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const { overall } = data;
  const marked = data.perSession.filter((s) => s.attendanceRate != null).slice(0, 8).reverse();
  const unmarked = data.perSession.filter((s) => s.attendanceRate == null && s.registered > 0);
  const trendTotal = data.enrollmentTrend.reduce((s, m) => s + m.enrollments, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Live figures from your courses, quizzes and sessions.</p>
        <Button variant="outline" onClick={() => void exportCsv()} disabled={exporting || overall.enrollments === 0}>
          {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
          Export student progress (CSV)
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ["Students taught", String(overall.studentsTaught), "courses + sessions"],
          ["Enrollments", String(overall.enrollments), "active and completed"],
          ["Completion rate", show(overall.completionRate), "of enrollments finished"],
          ["Avg. quiz score", show(overall.averageQuizScore), "best graded attempt"],
          ["Attendance", show(overall.averageAttendanceRate), "of registered, marked sessions"],
        ].map(([label, value, hint]) => (
          <div key={label} className="glass-card rounded-lg p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground">{value}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>
          </div>
        ))}
      </div>

      {(overall.mostPopularCourse || overall.topPerformingCourse) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {overall.mostPopularCourse && (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-4">
              <Flame className="h-5 w-5 shrink-0 text-amber-500" />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Most popular course</p>
                <p className="truncate font-medium text-foreground">
                  {overall.mostPopularCourse.title}{" "}
                  <span className="font-normal text-muted-foreground">· {overall.mostPopularCourse.enrolled} enrolled</span>
                </p>
              </div>
            </div>
          )}
          {overall.topPerformingCourse && (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-4">
              <Award className="h-5 w-5 shrink-0 text-emerald-600" />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Highest-performing cohort</p>
                <p className="truncate font-medium text-foreground">
                  {overall.topPerformingCourse.title}{" "}
                  <span className="font-normal text-muted-foreground">· {overall.topPerformingCourse.averageProgress}% avg progress</span>
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-lg p-5">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h3 className="font-semibold text-foreground">New enrollments</h3>
            <span className="text-xs text-muted-foreground">Last 6 months · {trendTotal} total</span>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.enrollmentTrend} margin={{ top: 16, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tick={axisTick} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} />
              <Tooltip cursor={{ fill: "hsl(var(--muted) / 0.4)" }} formatter={(v: number) => [v, "Enrollments"]} />
              <Bar dataKey="enrollments" fill={PRIMARY} radius={[6, 6, 0, 0]} maxBarSize={40}>
                <LabelList dataKey="enrollments" position="top" style={{ fontSize: 11, fill: "hsl(var(--foreground))" }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card rounded-lg p-5">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h3 className="font-semibold text-foreground">Session attendance</h3>
            <span className="text-xs text-muted-foreground">Present ÷ registered</span>
          </div>
          {marked.length === 0 ? (
            <div className="flex h-[220px] flex-col items-center justify-center text-center text-sm text-muted-foreground">
              No attendance marked yet.
              <span className="mt-1 text-xs">Open a past class in Classes and click "Attendance".</span>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={marked.map((s) => ({ ...s, label: `${s.attendanceRate}%` }))} margin={{ top: 16, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tick={axisTick} />
                <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={axisTick} unit="%" />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
                  labelFormatter={(_l, p) => (p?.[0]?.payload as { topic?: string } | undefined)?.topic ?? ""}
                  formatter={(v: number, _n, item) => {
                    const s = item.payload as { present: number; registered: number };
                    return [`${v}% (${s.present}/${s.registered})`, "Attendance"];
                  }}
                />
                <Bar dataKey="attendanceRate" fill={TEAL} radius={[6, 6, 0, 0]} maxBarSize={40}>
                  <LabelList dataKey="label" position="top" style={{ fontSize: 11, fill: "hsl(var(--foreground))" }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
          {unmarked.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              {unmarked.length} past session{unmarked.length === 1 ? "" : "s"} with registrations still need attendance marked.
            </p>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-card">
        <div className="border-b border-border px-5 py-4">
          <h3 className="font-semibold text-foreground">Courses</h3>
        </div>
        {data.perCourse.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No courses yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-5 py-3 font-medium">Course</th>
                <th className="px-4 py-3 text-right font-medium">Enrolled</th>
                <th className="px-4 py-3 text-right font-medium">Completed</th>
                <th className="px-4 py-3 font-medium">Avg. progress</th>
                <th className="px-4 py-3 text-right font-medium">Avg. quiz</th>
                <th className="px-4 py-3 text-right font-medium">Quiz pass rate</th>
              </tr>
            </thead>
            <tbody>
              {data.perCourse.map((c) => (
                <tr key={c.courseId} className="border-b border-border/60 last:border-0">
                  <td className="px-5 py-3">
                    <p className="font-medium text-foreground">{c.title}</p>
                    {!c.isPublished && <p className="text-[11px] text-muted-foreground">Draft</p>}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.enrolled}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.completed}</td>
                  <td className="px-4 py-3">
                    {c.averageProgress == null ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <div className="flex min-w-[140px] items-center gap-2">
                        <Progress value={c.averageProgress} className="h-1.5 flex-1" />
                        <span className="w-9 text-right text-xs tabular-nums">{c.averageProgress}%</span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{show(c.averageQuizScore)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{show(c.quizPassRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default MentorAnalytics;
