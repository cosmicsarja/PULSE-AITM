import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  ClipboardCheck,
  Clock3,
  LoaderCircle,
  Lock,
  LockOpen,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import {
  useAttendanceRecords,
  useAttendanceSessions,
  useStudents,
  useSubjects,
  useTeacherAssignments,
  useTimetableSlots,
} from "@/lib/erp-queries";
import { WEEKDAYS, type Tone } from "@/lib/erp-types";
import { cn } from "@/lib/utils";

type AttendanceStatus = "Present" | "Absent" | "Late";

function SmallStat({
  label,
  value,
  icon: Icon,
  tone = "indigo",
}: {
  label: string;
  value: string;
  icon: typeof CalendarDays;
  tone?: Tone;
}) {
  return (
    <Card className="rounded-lg border-border/80 p-3.5 shadow-none">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground">{label}</span>
        <Icon
          className={cn(
            "size-4",
            tone === "amber"
              ? "text-tone-amber"
              : tone === "green"
                ? "text-tone-green"
                : tone === "rose"
                  ? "text-tone-rose"
                  : "text-primary",
          )}
        />
      </div>
      <p className="mt-2 text-xl font-semibold tabular-nums">{value}</p>
    </Card>
  );
}

export function AttendanceWorkspace() {
  const { role } = useAuth();
  if (role === "teacher") return <TeacherAttendancePanel />;
  if (role === "admin") return <AdminAttendancePanel />;
  return <StudentAttendancePanel />;
}

function StudentAttendancePanel() {
  const { student } = useAuth();
  const { data: records = [], isLoading } = useAttendanceRecords();
  const { data: subjects = [] } = useSubjects();
  const [subjectFilter, setSubjectFilter] = useState("All subjects");

  const semesterSubjects = useMemo(
    () =>
      subjects.filter(
        (sub) =>
          (!student?.semester_id || sub.semester_id === student.semester_id) &&
          (!student?.department_id ||
            sub.department_id === student.department_id ||
            sub.code === "CS605"),
      ),
    [subjects, student],
  );

  const visibleRecords = useMemo(
    () =>
      records.filter(
        (rec) => subjectFilter === "All subjects" || rec.subjects?.name === subjectFilter,
      ),
    [records, subjectFilter],
  );

  const attendedCount = visibleRecords.filter(
    (r) => r.status === "Present" || r.status === "Late",
  ).length;
  const totalCount = visibleRecords.length;
  const overallPct = totalCount > 0 ? Math.round((attendedCount / totalCount) * 1000) / 10 : 0;

  const weeklyData = useMemo(() => {
    const map: Record<string, { attended: number; total: number }> = {};
    for (const day of WEEKDAYS) map[day.slice(0, 3)] = { attended: 0, total: 0 };
    for (const rec of visibleRecords) {
      if (!rec.session_date) continue;
      const parsed = new Date(`${rec.session_date}T12:00:00`);
      const dayName = WEEKDAYS[(parsed.getDay() + 6) % 7];
      const key = (dayName ?? "Monday").slice(0, 3);
      const bucket = map[key];
      if (!bucket) continue;
      bucket.total++;
      if (rec.status === "Present" || rec.status === "Late") bucket.attended++;
    }
    return WEEKDAYS.map((day) => {
      const key = day.slice(0, 3);
      const b = map[key] ?? { attended: 0, total: 0 };
      return {
        day: key,
        attendance: b.total > 0 ? Math.round((b.attended / b.total) * 100) : 0,
        classes: b.total,
      };
    });
  }, [visibleRecords]);

  const monthlyData = useMemo(() => {
    const buckets = new Map<string, { label: string; attended: number; total: number }>();
    const sorted = visibleRecords
      .filter((r) => Boolean(r.session_date))
      .sort((a, b) => a.session_date.localeCompare(b.session_date));
    for (const rec of sorted) {
      const monthKey = rec.session_date.slice(0, 7);
      const label = new Date(`${rec.session_date}T12:00:00`).toLocaleDateString("en-US", {
        month: "short",
      });
      const curr = buckets.get(monthKey) ?? { label, attended: 0, total: 0 };
      curr.total++;
      if (rec.status === "Present" || rec.status === "Late") curr.attended++;
      buckets.set(monthKey, curr);
    }
    return Array.from(buckets.values()).map((b) => ({
      month: b.label,
      attendance: b.total > 0 ? Math.round((b.attended / b.total) * 100) : 0,
    }));
  }, [visibleRecords]);

  const subjectSummary = useMemo(() => {
    const bySub = new Map<
      string,
      { id: string; name: string; code: string; attended: number; total: number }
    >();
    for (const sub of semesterSubjects) {
      if (subjectFilter !== "All subjects" && sub.name !== subjectFilter) continue;
      bySub.set(sub.id, { id: sub.id, name: sub.name, code: sub.code, attended: 0, total: 0 });
    }
    for (const rec of visibleRecords) {
      const sid = rec.subject_id;
      const existing = bySub.get(sid) ?? {
        id: sid,
        name: rec.subjects?.name ?? "Subject",
        code: rec.subjects?.code ?? "",
        attended: 0,
        total: 0,
      };
      existing.total++;
      if (rec.status === "Present" || rec.status === "Late") existing.attended++;
      bySub.set(sid, existing);
    }
    return Array.from(bySub.values()).map((row) => ({
      ...row,
      rate: row.total > 0 ? Math.round((row.attended / row.total) * 1000) / 10 : 0,
    }));
  }, [semesterSubjects, visibleRecords, subjectFilter]);

  if (isLoading) {
    return (
      <div className="grid min-h-64 place-items-center">
        <LoaderCircle className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
            {student
              ? `${student.usn} · ${student.departments?.code ?? ""} Section ${student.sections?.name ?? ""}`
              : "Student attendance"}
          </p>
          <h1 className="text-2xl font-semibold leading-tight tracking-normal sm:text-[28px]">
            Attendance, at a glance
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Live attendance synced from your faculty sessions. Late arrivals count toward attended
            classes.
          </p>
        </div>
        <select
          aria-label="Filter attendance subject"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.currentTarget.value)}
          className="h-9 rounded-md border border-input bg-card px-3 text-xs"
        >
          <option>All subjects</option>
          {semesterSubjects.map((item) => (
            <option key={item.id}>{item.name}</option>
          ))}
        </select>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card className="rounded-lg border-border/80 p-4 shadow-none">
          <p className="text-xs text-muted-foreground">Overall attendance</p>
          <div className="mt-2 flex items-end gap-2">
            <p className="text-3xl font-semibold tabular-nums">
              {overallPct}
              <span className="text-lg">%</span>
            </p>
            <span
              className={cn(
                "mb-1 text-[10px] font-medium",
                overallPct >= 75 ? "text-success" : "text-tone-rose",
              )}
            >
              {overallPct >= 75 ? "Eligible (>=75%)" : "Below 75% threshold"}
            </span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full",
                overallPct >= 75 ? "bg-tone-teal" : "bg-tone-rose",
              )}
              style={{ width: `${Math.min(100, overallPct)}%` }}
            />
          </div>
        </Card>
        <SmallStat
          label="Classes attended"
          value={String(attendedCount)}
          icon={CheckCheck}
          tone="green"
        />
        <SmallStat
          label="Classes conducted"
          value={String(totalCount)}
          icon={CalendarDays}
          tone="blue"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-lg border-border/80 p-4 shadow-none sm:p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold">Weekly attendance</h2>
            <p className="mt-1 text-xs text-muted-foreground">Percentage by weekday</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ left: -20, right: 4, top: 10 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <YAxis
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                />
                <ChartTooltip
                  contentStyle={{
                    background: "var(--popover)",
                    color: "var(--foreground)",
                    borderColor: "var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="attendance"
                  fill="var(--primary)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="rounded-lg border-border/80 p-4 shadow-none sm:p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold">Monthly trend</h2>
            <p className="mt-1 text-xs text-muted-foreground">Recorded sessions by month</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData} margin={{ left: -18, right: 8, top: 14 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <YAxis
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                />
                <ChartTooltip
                  contentStyle={{
                    background: "var(--popover)",
                    color: "var(--foreground)",
                    borderColor: "var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="attendance"
                  stroke="var(--tone-teal)"
                  strokeWidth={2.5}
                  dot={{ fill: "var(--tone-teal)", r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <section className="mt-7">
        <div className="mb-4">
          <h2 className="text-sm font-semibold">Subject breakdown</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Subject-wise attendance calculated from recorded sessions
          </p>
        </div>
        <div className="space-y-2.5 md:hidden">
          {subjectSummary.map((item) => (
            <Card key={item.id} className="rounded-xl p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold">{item.name}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{item.code}</p>
                </div>
                <span className="shrink-0 text-sm font-bold tabular-nums">{item.rate}%</span>
              </div>
              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full",
                    item.rate >= 85
                      ? "bg-tone-teal"
                      : item.rate >= 75
                        ? "bg-tone-amber"
                        : "bg-tone-rose",
                  )}
                  style={{ width: `${Math.min(100, item.rate)}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
                <span>
                  {item.attended} / {item.total} attended
                </span>
                <span
                  className={cn(
                    "font-medium",
                    item.total === 0
                      ? "text-muted-foreground"
                      : item.rate >= 75
                        ? "text-success"
                        : "text-tone-rose",
                  )}
                >
                  {item.total === 0
                    ? "No sessions yet"
                    : item.rate >= 85
                      ? "On track"
                      : item.rate >= 75
                        ? "Keep an eye"
                        : "Low attendance"}
                </span>
              </div>
            </Card>
          ))}
        </div>
        <Card className="hidden overflow-x-auto rounded-lg border-border/80 shadow-none md:block">
          <table className="w-full min-w-[600px] text-left">
            <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Subject</th>
                <th className="px-4 py-3 font-semibold">Attended</th>
                <th className="px-4 py-3 font-semibold">Attendance</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {subjectSummary.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3">
                    <p className="text-xs font-semibold">{item.name}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">{item.code}</p>
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    {item.attended} / {item.total}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            item.rate >= 85
                              ? "bg-tone-teal"
                              : item.rate >= 75
                                ? "bg-tone-amber"
                                : "bg-tone-rose",
                          )}
                          style={{ width: `${Math.min(100, item.rate)}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold tabular-nums">{item.rate}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-[10px]",
                        item.total === 0
                          ? "text-muted-foreground"
                          : item.rate >= 75
                            ? "text-success"
                            : "text-tone-rose",
                      )}
                    >
                      {item.total === 0 ? null : item.rate >= 75 ? (
                        <ArrowUpRight className="size-3.5" />
                      ) : (
                        <ArrowDownRight className="size-3.5" />
                      )}
                      {item.total === 0
                        ? "No sessions yet"
                        : item.rate >= 85
                          ? "On track"
                          : item.rate >= 75
                            ? "Keep an eye"
                            : "Low attendance"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section className="mt-7">
        <div className="mb-4">
          <h2 className="text-sm font-semibold">Attendance history</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Session-by-session log recorded against your USN
          </p>
        </div>
        <div className="space-y-2 md:hidden">
          {visibleRecords.length > 0 ? (
            visibleRecords.map((rec) => (
              <Card key={rec.id} className="rounded-xl p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">{rec.subjects?.name ?? "Subject"}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {rec.session_date} · {rec.attendance_sessions?.session_label ?? "Class"}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "shrink-0 text-[10px]",
                      rec.status === "Present"
                        ? "border-success/30 bg-success/10 text-success"
                        : rec.status === "Late"
                          ? "border-tone-amber/30 bg-tone-amber/10 text-tone-amber"
                          : "border-tone-rose/30 bg-tone-rose/10 text-tone-rose",
                    )}
                  >
                    {rec.status}
                  </Badge>
                </div>
                <p className="mt-1.5 text-[10px] text-muted-foreground">
                  {rec.teachers?.full_name ?? "—"}
                  {rec.attendance_sessions?.topic ? ` · ${rec.attendance_sessions.topic}` : ""}
                </p>
              </Card>
            ))
          ) : (
            <Card className="rounded-xl p-6 text-center text-xs text-muted-foreground">
              No attendance sessions recorded yet.
            </Card>
          )}
        </div>
        <Card className="hidden overflow-x-auto rounded-lg border-border/80 shadow-none md:block">
          <table className="w-full min-w-[660px] text-left">
            <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Date &amp; Session</th>
                <th className="px-4 py-3 font-semibold">Subject</th>
                <th className="px-4 py-3 font-semibold">Faculty</th>
                <th className="px-4 py-3 font-semibold">Topic</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibleRecords.length > 0 ? (
                visibleRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      <p className="font-medium">{rec.session_date}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {rec.attendance_sessions?.session_label ?? "Class session"}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium">{rec.subjects?.name ?? "Subject"}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {rec.subjects?.code}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {rec.teachers?.full_name ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {rec.attendance_sessions?.topic || rec.remarks || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px]",
                          rec.status === "Present"
                            ? "border-success/30 bg-success/10 text-success"
                            : rec.status === "Late"
                              ? "border-tone-amber/30 bg-tone-amber/10 text-tone-amber"
                              : "border-tone-rose/30 bg-tone-rose/10 text-tone-rose",
                        )}
                      >
                        {rec.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-muted-foreground">
                    No attendance sessions recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>
      </section>
    </>
  );
}

function TeacherAttendancePanel() {
  const { user, teacher } = useAuth();
  const queryClient = useQueryClient();
  const { data: assignments = [], isLoading: loadingAssignments } = useTeacherAssignments();
  const { data: students = [], isLoading: loadingStudents } = useStudents();
  const { data: timetableSlots = [] } = useTimetableSlots();
  const { data: sessions = [] } = useAttendanceSessions();

  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>("");
  const [sessionDate, setSessionDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [sessionLabel, setSessionLabel] = useState<string>("09:00 - 10:00");
  const [topic, setTopic] = useState<string>("");
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [existingSessionId, setExistingSessionId] = useState<string | null>(null);
  const [existingLocked, setExistingLocked] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [saving, setSaving] = useState(false);

  const myAssignments = useMemo(
    () => assignments.filter((a) => !teacher || a.teacher_id === teacher.id),
    [assignments, teacher],
  );

  useEffect(() => {
    if (!selectedAssignmentId && myAssignments[0]) {
      setSelectedAssignmentId(myAssignments[0].id);
    }
  }, [myAssignments, selectedAssignmentId]);

  const activeAssignment = useMemo(
    () => myAssignments.find((a) => a.id === selectedAssignmentId) ?? null,
    [myAssignments, selectedAssignmentId],
  );

  const matchingSlots = useMemo(() => {
    if (!activeAssignment) return [];
    const parsed = new Date(`${sessionDate}T12:00:00`);
    const weekday = WEEKDAYS[(parsed.getDay() + 6) % 7];
    return timetableSlots.filter(
      (s) =>
        s.section_id === activeAssignment.section_id &&
        s.subject_id === activeAssignment.subject_id &&
        (!weekday || s.day_of_week === weekday),
    );
  }, [activeAssignment, sessionDate, timetableSlots]);

  useEffect(() => {
    if (matchingSlots[0]) {
      setSessionLabel(
        `${matchingSlots[0].start_time.slice(0, 5)} - ${matchingSlots[0].end_time.slice(0, 5)}`,
      );
    }
  }, [matchingSlots]);

  const classStudents = useMemo(() => {
    if (!activeAssignment) return [];
    return students
      .filter((s) => s.section_id === activeAssignment.section_id && s.status === "active")
      .sort((a, b) => a.usn.localeCompare(b.usn));
  }, [activeAssignment, students]);

  // Check for existing session to prevent duplicates and load prior markings
  useEffect(() => {
    if (!activeAssignment || !sessionDate || !sessionLabel.trim()) return;
    let active = true;
    const loadExisting = async () => {
      setLoadingExisting(true);
      try {
        const { data: sess } = await supabase
          .from("attendance_sessions")
          .select("id, topic, is_locked, teacher_id")
          .eq("section_id", activeAssignment.section_id)
          .eq("subject_id", activeAssignment.subject_id)
          .eq("session_date", sessionDate)
          .eq("session_label", sessionLabel.trim())
          .maybeSingle();

        if (!active) return;

        if (sess) {
          setExistingSessionId(sess.id);
          setExistingLocked(sess.is_locked);
          setTopic(sess.topic ?? "");
          const { data: recs } = await supabase
            .from("attendance_records")
            .select("student_id, status, remarks")
            .eq("session_id", sess.id);

          if (!active) return;
          const nextMarks: Record<string, AttendanceStatus> = {};
          const nextRemarks: Record<string, string> = {};
          for (const st of classStudents) nextMarks[st.id] = "Present";
          for (const r of recs ?? []) {
            nextMarks[r.student_id] = r.status as AttendanceStatus;
            if (r.remarks) nextRemarks[r.student_id] = r.remarks;
          }
          setMarks(nextMarks);
          setRemarksMap(nextRemarks);
        } else {
          setExistingSessionId(null);
          setExistingLocked(false);
          const defaults: Record<string, AttendanceStatus> = {};
          for (const st of classStudents) defaults[st.id] = "Present";
          setMarks(defaults);
          setRemarksMap({});
        }
      } finally {
        if (active) setLoadingExisting(false);
      }
    };
    void loadExisting();
    return () => {
      active = false;
    };
  }, [activeAssignment, sessionDate, sessionLabel, classStudents]);

  const setAllStatus = (status: AttendanceStatus) => {
    const next: Record<string, AttendanceStatus> = {};
    for (const st of classStudents) next[st.id] = status;
    setMarks(next);
  };

  const handleSubmit = async () => {
    if (!teacher || !user || !activeAssignment) {
      toast.error("Select an assigned subject and class.");
      return;
    }
    if (classStudents.length === 0) {
      toast.error("No active students found in this section.");
      return;
    }
    if (existingLocked) {
      toast.error("This attendance session is locked and cannot be edited.");
      return;
    }

    setSaving(true);
    try {
      let targetSessionId = existingSessionId;

      if (!targetSessionId) {
        const slotMatch = matchingSlots[0];
        const { data: insertedSess, error: sessErr } = await supabase
          .from("attendance_sessions")
          .insert({
            teacher_id: teacher.id,
            subject_id: activeAssignment.subject_id,
            section_id: activeAssignment.section_id,
            semester_id: activeAssignment.semester_id,
            timetable_slot_id: slotMatch?.id ?? null,
            session_date: sessionDate,
            session_label: sessionLabel.trim(),
            topic: topic.trim() || null,
            created_by: user.id,
          })
          .select("id")
          .single();

        if (sessErr) {
          if (sessErr.code === "23505") {
            throw new Error(
              "Attendance for this class, subject, date, and session already exists.",
            );
          }
          throw new Error(sessErr.message);
        }
        targetSessionId = insertedSess.id;
      } else {
        const { error: updErr } = await supabase
          .from("attendance_sessions")
          .update({ topic: topic.trim() || null })
          .eq("id", targetSessionId);
        if (updErr) throw new Error(updErr.message);
      }

      const recordRows = classStudents.map((st) => ({
        session_id: targetSessionId!,
        student_id: st.id,
        student_usn: st.usn,
        subject_id: activeAssignment.subject_id,
        teacher_id: teacher.id,
        session_date: sessionDate,
        status: marks[st.id] ?? "Present",
        remarks: remarksMap[st.id]?.trim() || null,
        marked_by: user.id,
      }));

      const { error: recErr } = await supabase
        .from("attendance_records")
        .upsert(recordRows, { onConflict: "session_id,student_id" });

      if (recErr) throw new Error(recErr.message);

      setExistingSessionId(targetSessionId);
      await queryClient.invalidateQueries({ queryKey: ["erp"] });
      toast.success(
        existingSessionId
          ? `Attendance updated for ${classStudents.length} students.`
          : `Attendance submitted for ${classStudents.length} students.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save attendance.");
    } finally {
      setSaving(false);
    }
  };

  if (loadingAssignments || loadingStudents) {
    return (
      <div className="grid min-h-64 place-items-center">
        <LoaderCircle className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  const presentCnt = classStudents.filter((s) => (marks[s.id] ?? "Present") === "Present").length;
  const lateCnt = classStudents.filter((s) => marks[s.id] === "Late").length;
  const absentCnt = classStudents.filter((s) => marks[s.id] === "Absent").length;

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
            Faculty workspace · {teacher?.employee_code ?? ""}
          </p>
          <h1 className="text-2xl font-semibold leading-tight tracking-normal sm:text-[28px]">
            Mark &amp; manage attendance
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Select one of your assigned subjects and sections to record session attendance against
            student USNs.
          </p>
        </div>
        <Badge variant="outline" className="gap-1.5 px-2.5 py-1 text-[10px]">
          <Users className="size-3.5" />
          {myAssignments.length} assigned classes
        </Badge>
      </div>

      {myAssignments.length === 0 ? (
        <Card className="rounded-lg border-border/80 p-8 text-center shadow-none">
          <p className="text-sm font-semibold">No subject assignments found</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Ask an administrator to assign your subjects and sections in the Admin dashboard.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card className="rounded-lg border-border/80 p-4 shadow-none sm:p-5">
            <div className="grid gap-3 md:grid-cols-4">
              <label className="space-y-1.5 text-[11px] font-medium text-muted-foreground md:col-span-2">
                Assigned subject &amp; section
                <select
                  value={selectedAssignmentId}
                  onChange={(e) => setSelectedAssignmentId(e.currentTarget.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground"
                >
                  {myAssignments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.subjects?.code} · {a.subjects?.name} —{" "}
                      {a.sections?.departments?.code ?? ""} Sec {a.sections?.name} (
                      {a.semesters?.name})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 text-[11px] font-medium text-muted-foreground">
                Date
                <Input
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.currentTarget.value)}
                  className="h-9 text-xs text-foreground"
                />
              </label>

              <label className="space-y-1.5 text-[11px] font-medium text-muted-foreground">
                Class session
                <Input
                  value={sessionLabel}
                  onChange={(e) => setSessionLabel(e.currentTarget.value)}
                  placeholder="e.g. 09:00 - 10:00"
                  className="h-9 text-xs text-foreground"
                />
              </label>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <Input
                value={topic}
                onChange={(e) => setTopic(e.currentTarget.value)}
                placeholder="Optional topic covered in this session…"
                className="h-9 max-w-md text-xs"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-[11px]"
                  disabled={existingLocked}
                  onClick={() => setAllStatus("Present")}
                >
                  All Present
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-[11px]"
                  disabled={existingLocked}
                  onClick={() => setAllStatus("Absent")}
                >
                  All Absent
                </Button>
              </div>
            </div>

            {existingSessionId && (
              <div
                className={cn(
                  "mt-4 flex items-center gap-2 rounded-md border px-3 py-2 text-xs",
                  existingLocked
                    ? "border-destructive/30 bg-destructive/10 text-destructive"
                    : "border-tone-amber/30 bg-tone-amber/10 text-tone-amber",
                )}
              >
                {existingLocked ? (
                  <Lock className="size-4 shrink-0" />
                ) : (
                  <AlertCircle className="size-4 shrink-0" />
                )}
                <span>
                  {existingLocked
                    ? "This session is locked by administration. Duplicate submission and edits are blocked."
                    : "Attendance already recorded for this session. Saving updates the existing records without creating duplicates."}
                </span>
              </div>
            )}

            <div className="mt-4 space-y-2.5 md:hidden">
              {loadingExisting ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Loading student roster…
                </p>
              ) : classStudents.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No active students enrolled in this section.
                </p>
              ) : (
                classStudents.map((st) => {
                  const status = marks[st.id] ?? "Present";
                  return (
                    <div
                      key={st.id}
                      className="rounded-xl border border-border/80 bg-background/60 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-primary">{st.usn}</p>
                          <p className="text-xs font-medium">{st.full_name}</p>
                        </div>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                        {(["Present", "Absent", "Late"] as const).map((opt) => (
                          <Button
                            key={opt}
                            type="button"
                            size="sm"
                            variant={status === opt ? "default" : "outline"}
                            disabled={existingLocked}
                            className={cn(
                              "h-8 text-[11px]",
                              status === opt &&
                                opt === "Present" &&
                                "bg-success text-success-foreground hover:bg-success/90",
                              status === opt &&
                                opt === "Absent" &&
                                "bg-destructive text-destructive-foreground hover:bg-destructive/90",
                              status === opt &&
                                opt === "Late" &&
                                "bg-tone-amber text-white hover:bg-tone-amber/90",
                            )}
                            onClick={() => setMarks((prev) => ({ ...prev, [st.id]: opt }))}
                          >
                            {opt}
                          </Button>
                        ))}
                      </div>
                      <Input
                        value={remarksMap[st.id] ?? ""}
                        disabled={existingLocked}
                        onChange={(e) =>
                          setRemarksMap((prev) => ({
                            ...prev,
                            [st.id]: e.currentTarget.value,
                          }))
                        }
                        placeholder="Optional remark…"
                        className="mt-2 h-8 text-xs"
                      />
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-4 hidden overflow-x-auto rounded-md border border-border md:block">
              <table className="w-full min-w-[640px] text-left">
                <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">USN</th>
                    <th className="px-4 py-2.5 font-semibold">Student</th>
                    <th className="px-4 py-2.5 font-semibold">Mark</th>
                    <th className="px-4 py-2.5 font-semibold">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loadingExisting ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-xs text-muted-foreground"
                      >
                        Loading student roster…
                      </td>
                    </tr>
                  ) : classStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-xs text-muted-foreground"
                      >
                        No active students enrolled in this section.
                      </td>
                    </tr>
                  ) : (
                    classStudents.map((st) => {
                      const status = marks[st.id] ?? "Present";
                      return (
                        <tr key={st.id}>
                          <td className="px-4 py-2.5 font-mono text-xs font-semibold">{st.usn}</td>
                          <td className="px-4 py-2.5 text-xs">
                            <p className="font-medium">{st.full_name}</p>
                            <p className="text-[10px] text-muted-foreground">{st.email}</p>
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex gap-1">
                              {(["Present", "Absent", "Late"] as const).map((opt) => (
                                <Button
                                  key={opt}
                                  type="button"
                                  size="sm"
                                  variant={status === opt ? "default" : "outline"}
                                  disabled={existingLocked}
                                  className={cn(
                                    "h-7 px-2.5 text-[10px]",
                                    status === opt &&
                                      opt === "Present" &&
                                      "bg-success text-success-foreground hover:bg-success/90",
                                    status === opt &&
                                      opt === "Absent" &&
                                      "bg-destructive text-destructive-foreground hover:bg-destructive/90",
                                    status === opt &&
                                      opt === "Late" &&
                                      "bg-tone-amber text-white hover:bg-tone-amber/90",
                                  )}
                                  onClick={() => setMarks((prev) => ({ ...prev, [st.id]: opt }))}
                                >
                                  {opt}
                                </Button>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <Input
                              value={remarksMap[st.id] ?? ""}
                              disabled={existingLocked}
                              onChange={(e) =>
                                setRemarksMap((prev) => ({
                                  ...prev,
                                  [st.id]: e.currentTarget.value,
                                }))
                              }
                              placeholder="Optional note"
                              className="h-7 text-[11px]"
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span>Total: {classStudents.length}</span>
                <span className="text-success">Present: {presentCnt}</span>
                <span className="text-tone-amber">Late: {lateCnt}</span>
                <span className="text-destructive">Absent: {absentCnt}</span>
              </div>
              <Button
                disabled={saving || existingLocked || classStudents.length === 0}
                onClick={() => void handleSubmit()}
              >
                {saving ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <ClipboardCheck className="size-4" />
                )}
                {saving
                  ? "Saving…"
                  : existingSessionId
                    ? "Update session attendance"
                    : "Submit attendance"}
              </Button>
            </div>
          </Card>

          <section>
            <div className="mb-3">
              <h2 className="text-sm font-semibold">Your recorded attendance sessions</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Click a session to inspect or update unlocked records
              </p>
            </div>
            <Card className="overflow-x-auto rounded-lg border-border/80 shadow-none">
              <table className="w-full min-w-[640px] text-left">
                <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Date &amp; Session</th>
                    <th className="px-4 py-2.5">Subject</th>
                    <th className="px-4 py-2.5">Class</th>
                    <th className="px-4 py-2.5">Topic</th>
                    <th className="px-4 py-2.5">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sessions.length > 0 ? (
                    sessions.map((sess) => (
                      <tr
                        key={sess.id}
                        className="cursor-pointer hover:bg-muted/40"
                        onClick={() => {
                          const match = myAssignments.find(
                            (a) =>
                              a.subject_id === sess.subject_id && a.section_id === sess.section_id,
                          );
                          if (match) setSelectedAssignmentId(match.id);
                          setSessionDate(sess.session_date);
                          setSessionLabel(sess.session_label);
                        }}
                      >
                        <td className="px-4 py-3 text-xs tabular-nums">
                          <p className="font-medium">{sess.session_date}</p>
                          <p className="text-[10px] text-muted-foreground">{sess.session_label}</p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {sess.subjects?.code} · {sess.subjects?.name}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {sess.sections?.departments?.code} · Sec {sess.sections?.name}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {sess.topic || "—"}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className="text-[10px]">
                            {sess.is_locked ? "Locked" : "Editable"}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-6 text-center text-xs text-muted-foreground"
                      >
                        No sessions recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </Card>
          </section>
        </div>
      )}
    </>
  );
}

function AdminAttendancePanel() {
  const queryClient = useQueryClient();
  const { data: sessions = [], isLoading } = useAttendanceSessions();
  const { data: records = [] } = useAttendanceRecords();

  const toggleLock = async (sessionId: string, currentlyLocked: boolean) => {
    const { error } = await supabase
      .from("attendance_sessions")
      .update({ is_locked: !currentlyLocked })
      .eq("id", sessionId);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["erp"] });
    toast.success(currentlyLocked ? "Session unlocked." : "Session locked.");
  };

  if (isLoading) {
    return (
      <div className="grid min-h-64 place-items-center">
        <LoaderCircle className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  const totalMarked = records.length;
  const presentOrLate = records.filter((r) => r.status === "Present" || r.status === "Late").length;
  const campusRate = totalMarked > 0 ? Math.round((presentOrLate / totalMarked) * 1000) / 10 : 0;

  return (
    <>
      <div className="mb-7">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
          Administration · Attendance monitoring
        </p>
        <h1 className="text-2xl font-semibold leading-tight tracking-normal sm:text-[28px]">
          Campus attendance monitor
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Monitor faculty attendance submissions across classes and lock finalized sessions.
        </p>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <SmallStat
          label="Campus attendance"
          value={`${campusRate}%`}
          icon={ClipboardCheck}
          tone="green"
        />
        <SmallStat
          label="Sessions recorded"
          value={String(sessions.length)}
          icon={CalendarDays}
          tone="indigo"
        />
        <SmallStat label="Student entries" value={String(totalMarked)} icon={Clock3} tone="blue" />
      </div>

      <Card className="overflow-x-auto rounded-lg border-border/80 shadow-none">
        <table className="w-full min-w-[700px] text-left">
          <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Date &amp; Session</th>
              <th className="px-4 py-3">Class</th>
              <th className="px-4 py-3">Subject</th>
              <th className="px-4 py-3">Faculty</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Lock control</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sessions.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 text-xs tabular-nums">
                  <p className="font-medium">{s.session_date}</p>
                  <p className="text-[10px] text-muted-foreground">{s.session_label}</p>
                </td>
                <td className="px-4 py-3 text-xs">
                  {s.sections?.departments?.code} · Sec {s.sections?.name}
                </td>
                <td className="px-4 py-3 text-xs">
                  {s.subjects?.code} · {s.subjects?.name}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{s.teachers?.full_name}</td>
                <td className="px-4 py-3">
                  <Badge variant="outline" className="text-[10px]">
                    {s.is_locked ? "Locked" : "Open"}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-[10px]"
                    onClick={() => void toggleLock(s.id, s.is_locked)}
                  >
                    {s.is_locked ? (
                      <LockOpen className="size-3.5" />
                    ) : (
                      <Lock className="size-3.5" />
                    )}
                    {s.is_locked ? "Unlock" : "Lock"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
