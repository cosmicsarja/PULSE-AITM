import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Download,
  FileJson,
  FileText,
  GraduationCap,
  KeyRound,
  LoaderCircle,
  Lock,
  LockOpen,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { JsonUploader } from "@/components/json-uploader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import {
  invokeAdminErp,
  useAttendanceRecords,
  useAttendanceSessions,
  useAuditLogs,
  useCampusIssues,
  useDepartments,
  useEvents,
  useNotices,
  useSections,
  useSemesters,
  useStudents,
  useSubjects,
  useTeacherAssignments,
  useTeachers,
  useTimetableSlots,
} from "@/lib/erp-queries";
import type { JsonUploadKind } from "@/lib/json-templates";
import {
  initialsFor,
  normalizeTone,
  WEEKDAYS,
  type CampusIssueRow,
  type EventRow,
  type NoticeRow,
  type StudentWithDetails,
  type SubjectWithDetails,
  type TeacherWithDetails,
  type TimetableSlotWithDetails,
  type Tone,
} from "@/lib/erp-types";
import { cn } from "@/lib/utils";

type AdminTab =
  | "Overview"
  | "Students"
  | "Teachers"
  | "Academics"
  | "Timetable"
  | "Attendance"
  | "Notices"
  | "Events"
  | "Complaints"
  | "JSON Import"
  | "Audit Logs";

const ADMIN_TABS: readonly AdminTab[] = [
  "Overview",
  "Students",
  "Teachers",
  "Academics",
  "Timetable",
  "Attendance",
  "Notices",
  "Events",
  "Complaints",
  "JSON Import",
  "Audit Logs",
] as const;

const TONES: readonly Tone[] = ["indigo", "teal", "amber", "rose", "blue", "green"] as const;

function StatCard({
  label,
  value,
  icon: Icon,
  tone = "indigo",
}: {
  label: string;
  value: string;
  icon: typeof Users;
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
                : tone === "blue"
                  ? "text-tone-blue"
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

export function AdminDashboard() {
  const { role, session, user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>("Overview");
  const [jsonDialogKind, setJsonDialogKind] = useState<JsonUploadKind | null>(null);
  const [jsonTabKind, setJsonTabKind] = useState<JsonUploadKind>("students");

  const { data: departments = [] } = useDepartments();
  const { data: semesters = [] } = useSemesters();
  const { data: sections = [] } = useSections();
  const { data: subjects = [] } = useSubjects();
  const { data: teachers = [] } = useTeachers();
  const { data: students = [] } = useStudents(role === "admin");
  const { data: teacherAssignments = [] } = useTeacherAssignments();
  const { data: timetableSlots = [] } = useTimetableSlots();
  const { data: attendanceSessions = [] } = useAttendanceSessions();
  const { data: attendanceRecords = [] } = useAttendanceRecords();
  const { data: notices = [] } = useNotices();
  const { data: events = [] } = useEvents();
  const { data: issues = [] } = useCampusIssues();
  const { data: auditLogs = [] } = useAuditLogs();

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ["erp"] });
  };

  if (role !== "admin") {
    return (
      <Card className="mx-auto mt-10 max-w-lg rounded-lg border-border/80 p-8 text-center shadow-none">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
          <ShieldAlert className="size-6" />
        </div>
        <h1 className="mt-4 text-lg font-semibold">Administrator access required</h1>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          You are currently signed in as{" "}
          <span className="font-semibold capitalize">{role ?? "guest"}</span>. Only verified college
          administrators can open the Admin dashboard.
        </p>
      </Card>
    );
  }

  // Real-time campus analytics
  const openIssues = issues.filter((i) => i.status !== "Resolved");
  const totalAttRecords = attendanceRecords.length;
  const presentAttRecords = attendanceRecords.filter(
    (r) => r.status === "Present" || r.status === "Late",
  ).length;
  const campusAttendancePct =
    totalAttRecords > 0 ? Math.round((presentAttRecords / totalAttRecords) * 1000) / 10 : 0;

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
            Department of Computer Science &amp; Engineering · Live Supabase
          </p>
          <h1 className="text-2xl font-semibold leading-tight tracking-normal sm:text-[28px]">
            CSE Admin dashboard
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Manage CSE students, faculty, academics, timetables, attendance reports, notices,
            events, and bulk JSON imports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setTab("JSON Import")}>
            <FileJson className="size-4" />
            JSON Import Hub
          </Button>
          <Badge variant="outline" className="gap-1.5 px-2.5 py-1 text-[10px]">
            <ShieldCheck className="size-3.5 text-success" />
            Admin verified
          </Badge>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Students" value={String(students.length)} icon={GraduationCap} />
        <StatCard label="Faculty" value={String(teachers.length)} icon={Users} tone="blue" />
        <StatCard
          label="Departments"
          value={String(departments.length)}
          icon={Building2}
          tone="indigo"
        />
        <StatCard label="Subjects" value={String(subjects.length)} icon={BookOpen} tone="green" />
        <StatCard
          label="Active notices"
          value={String(notices.length)}
          icon={FileText}
          tone="indigo"
        />
        <StatCard
          label="Campus attendance"
          value={`${campusAttendancePct}%`}
          icon={ClipboardCheck}
          tone="amber"
        />
      </div>

      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-border">
        {ADMIN_TABS.map((item) => (
          <Button
            key={item}
            variant="ghost"
            size="sm"
            onClick={() => setTab(item)}
            className={cn(
              "shrink-0 rounded-none border-b-2 border-transparent px-3 text-xs",
              tab === item ? "border-primary text-primary" : "text-muted-foreground",
            )}
          >
            {item}
          </Button>
        ))}
      </div>

      {tab === "Overview" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="rounded-lg border-border/80 p-4 shadow-none">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">Recent notices</h2>
                <p className="text-xs text-muted-foreground">
                  Latest published campus announcements
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setTab("Notices")}>
                Manage
              </Button>
            </div>
            <div className="divide-y divide-border">
              {notices.slice(0, 4).map((n) => (
                <div key={n.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{n.title}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {n.category} · {n.audience_label} · {n.published_date}
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-[9px]">
                    {n.priority}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card className="rounded-lg border-border/80 p-4 shadow-none">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">Open campus issues</h2>
                <p className="text-xs text-muted-foreground">
                  {openIssues.length} unresolved tickets
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setTab("Complaints")}>
                Review all
              </Button>
            </div>
            <div className="divide-y divide-border">
              {openIssues.length > 0 ? (
                openIssues.slice(0, 4).map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{item.title}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {item.ticket_code} · {item.location}
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0 text-[9px]">
                      {item.status}
                    </Badge>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  All campus issues are resolved.
                </p>
              )}
            </div>
          </Card>

          <Card className="rounded-lg border-border/80 p-4 shadow-none">
            <h2 className="text-sm font-semibold">Department enrollment</h2>
            <p className="mb-3 text-xs text-muted-foreground">
              Real student distribution by department
            </p>
            <div className="space-y-3">
              {departments.map((d) => {
                const count = students.filter((s) => s.department_id === d.id).length;
                const pct = students.length > 0 ? Math.round((count / students.length) * 100) : 0;
                return (
                  <div key={d.id}>
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">
                        {d.code} · {d.name}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {count} students ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="rounded-lg border-border/80 p-4 shadow-none">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">Recent audit trail</h2>
                <p className="text-xs text-muted-foreground">
                  Latest database &amp; authentication events
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setTab("Audit Logs")}>
                Full log
              </Button>
            </div>
            <div className="divide-y divide-border">
              {auditLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {log.action} · {log.entity_type}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {log.actor_label ?? "system"}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === "Students" && (
        <StudentsAdminTab
          students={students}
          departments={departments}
          semesters={semesters}
          sections={sections}
          accessToken={session?.access_token ?? ""}
          onRefresh={refreshAll}
          onOpenJson={() => setJsonDialogKind("students")}
        />
      )}

      {tab === "Teachers" && (
        <TeachersAdminTab
          teachers={teachers}
          departments={departments}
          accessToken={session?.access_token ?? ""}
          onRefresh={refreshAll}
        />
      )}

      {tab === "Academics" && (
        <AcademicsAdminTab
          departments={departments}
          semesters={semesters}
          sections={sections}
          subjects={subjects}
          teachers={teachers}
          teacherAssignments={teacherAssignments}
          onRefresh={refreshAll}
        />
      )}

      {tab === "Timetable" && (
        <TimetableAdminTab
          slots={timetableSlots}
          sections={sections}
          subjects={subjects}
          teachers={teachers}
          onRefresh={refreshAll}
          onOpenJson={() => setJsonDialogKind("timetable")}
        />
      )}

      {tab === "Attendance" && (
        <AttendanceAdminTab
          students={students}
          sections={sections}
          subjects={subjects}
          sessions={attendanceSessions}
          records={attendanceRecords}
          onRefresh={refreshAll}
        />
      )}

      {tab === "Notices" && (
        <NoticesAdminTab
          notices={notices}
          departments={departments}
          sections={sections}
          userId={user?.id ?? ""}
          onRefresh={refreshAll}
          onOpenJson={() => setJsonDialogKind("notices")}
        />
      )}

      {tab === "Events" && (
        <EventsAdminTab
          events={events}
          userId={user?.id ?? ""}
          onRefresh={refreshAll}
          onOpenJson={() => setJsonDialogKind("events")}
        />
      )}

      {tab === "Complaints" && <ComplaintsAdminTab issues={issues} onRefresh={refreshAll} />}

      {tab === "JSON Import" && (
        <JsonUploader
          kind={jsonTabKind}
          onKindChange={setJsonTabKind}
          showKindTabs
          existingStudents={students}
          existingTimetable={timetableSlots}
          existingNotices={notices}
          existingEvents={events}
        />
      )}

      {tab === "Audit Logs" && (
        <Card className="overflow-x-auto rounded-lg border-border/80 shadow-none">
          <table className="w-full min-w-[720px] text-left">
            <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Module</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 text-[11px] tabular-nums text-muted-foreground">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    <span className="font-medium">{log.actor_label ?? "system"}</span>
                    <span className="ml-1.5 text-[10px] uppercase text-muted-foreground">
                      {log.actor_role}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs font-semibold">{log.action}</td>
                  <td className="px-4 py-2.5 text-xs">{log.entity_type}</td>
                  <td className="max-w-xs truncate px-4 py-2.5 font-mono text-[10px] text-muted-foreground">
                    {JSON.stringify(log.details)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Dialog
        open={Boolean(jsonDialogKind)}
        onOpenChange={(open) => !open && setJsonDialogKind(null)}
      >
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Bulk JSON Upload Automation</DialogTitle>
            <DialogDescription>
              Validate records, detect duplicates, preview rows, and insert cleanly into Supabase.
            </DialogDescription>
          </DialogHeader>
          {jsonDialogKind && (
            <JsonUploader
              kind={jsonDialogKind}
              existingStudents={students}
              existingTimetable={timetableSlots}
              existingNotices={notices}
              existingEvents={events}
              onImported={() => void refreshAll()}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ==================== STUDENTS TAB ==================== */
function StudentsAdminTab({
  students,
  departments,
  semesters,
  sections,
  accessToken,
  onRefresh,
  onOpenJson,
}: {
  students: StudentWithDetails[];
  departments: ReturnType<typeof useDepartments>["data"] & {};
  semesters: ReturnType<typeof useSemesters>["data"] & {};
  sections: ReturnType<typeof useSections>["data"] & {};
  accessToken: string;
  onRefresh: () => Promise<void>;
  onOpenJson: () => void;
}) {
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<StudentWithDetails | null>(null);
  const [usn, setUsn] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("Student@2026!");
  const [departmentId, setDepartmentId] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [batchYear, setBatchYear] = useState("2025");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setUsn("");
    setFullName("");
    setEmail("");
    setPassword("Student@2026!");
    setDepartmentId(departments[0]?.id ?? "");
    setSemesterId(semesters[0]?.id ?? "");
    setSectionId(sections[0]?.id ?? "");
    setBatchYear("2025");
    setPhone("");
    setDialogOpen(true);
  };

  const openEdit = (st: StudentWithDetails) => {
    setEditing(st);
    setUsn(st.usn);
    setFullName(st.full_name);
    setEmail(st.email);
    setDepartmentId(st.department_id);
    setSemesterId(st.semester_id);
    setSectionId(st.section_id);
    setBatchYear(String(st.batch_year));
    setPhone(st.phone ?? "");
    setDialogOpen(true);
  };

  const saveStudent = async () => {
    if (
      !usn.trim() ||
      !fullName.trim() ||
      !email.trim() ||
      !departmentId ||
      !semesterId ||
      !sectionId
    ) {
      toast.error("Fill in USN, name, email, department, semester, and section.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const { error } = await supabase
          .from("students")
          .update({
            full_name: fullName.trim(),
            department_id: departmentId,
            semester_id: semesterId,
            section_id: sectionId,
            batch_year: Number(batchYear),
            phone: phone.trim() || null,
          })
          .eq("id", editing.id);
        if (error) throw new Error(error.message);
        if (editing.user_id) {
          await supabase
            .from("profiles")
            .update({ full_name: fullName.trim() })
            .eq("id", editing.user_id);
        }
        toast.success("Student updated.");
      } else {
        await invokeAdminErp(accessToken, {
          action: "create_student",
          usn: usn.trim().toUpperCase(),
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          department_id: departmentId,
          semester_id: semesterId,
          section_id: sectionId,
          batch_year: Number(batchYear),
          phone: phone.trim() || null,
        });
        toast.success(`Student ${usn.trim().toUpperCase()} registered with Auth account.`);
      }
      setDialogOpen(false);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save student.");
    } finally {
      setSaving(false);
    }
  };

  const resetPwd = async (st: StudentWithDetails) => {
    if (!st.user_id) return;
    const next = window.prompt(`Enter new password for ${st.usn} (min 6 chars):`, "Student@2026!");
    if (!next || next.length < 6) return;
    try {
      await invokeAdminErp(accessToken, {
        action: "reset_password",
        user_id: st.user_id,
        password: next,
      });
      toast.success(`Password updated for ${st.usn}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reset failed.");
    }
  };

  const toggleActive = async (st: StudentWithDetails) => {
    if (!st.user_id) return;
    try {
      await invokeAdminErp(accessToken, {
        action: "set_user_active",
        user_id: st.user_id,
        is_active: st.status !== "active",
      });
      await onRefresh();
      toast.success(`${st.usn} status updated.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update status.");
    }
  };

  const deleteStudent = async (st: StudentWithDetails) => {
    if (!window.confirm(`Delete student ${st.full_name} (${st.usn}) and their Auth account?`))
      return;
    try {
      await invokeAdminErp(accessToken, { action: "delete_student", student_id: st.id });
      await onRefresh();
      toast.success("Student deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  const filtered = students.filter((st) => {
    const q = search.trim().toLowerCase();
    const matchesQ = !q || `${st.usn} ${st.full_name} ${st.email}`.toLowerCase().includes(q);
    const matchesDept = deptFilter === "ALL" || st.department_id === deptFilter;
    const matchesSec = sectionFilter === "ALL" || st.section_id === sectionFilter;
    return matchesQ && matchesDept && matchesSec;
  });

  const availableSections = sections.filter(
    (sec) =>
      (!departmentId || sec.department_id === departmentId) &&
      (!semesterId || sec.semester_id === semesterId),
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-60">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
              placeholder="Search USN, name, email…"
              className="h-9 pl-9 text-xs"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.currentTarget.value)}
            className="h-9 rounded-md border border-input bg-card px-2.5 text-xs"
          >
            <option value="ALL">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code}
              </option>
            ))}
          </select>
          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.currentTarget.value)}
            className="h-9 rounded-md border border-input bg-card px-2.5 text-xs"
          >
            <option value="ALL">All sections</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.departments?.code} · Sem {s.semesters?.number} · Sec {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={onOpenJson}>
            <Upload className="size-4" />
            Bulk Student JSON
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="size-4" />
            Register student
          </Button>
        </div>
      </div>

      <Card className="overflow-x-auto rounded-lg border-border/80 shadow-none">
        <table className="w-full min-w-[760px] text-left">
          <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Student &amp; USN</th>
              <th className="px-4 py-3">Academic Cohort</th>
              <th className="px-4 py-3">Batch</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((st) => (
              <tr key={st.id}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="grid size-8 shrink-0 place-items-center rounded-full bg-tone-indigo/10 text-[10px] font-semibold text-tone-indigo">
                      {initialsFor(st.full_name)}
                    </div>
                    <div>
                      <p className="text-xs font-semibold">
                        {st.full_name}{" "}
                        <span className="ml-1 font-mono text-[10px] text-primary">{st.usn}</span>
                      </p>
                      <p className="text-[10px] text-muted-foreground">{st.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs">
                  {st.departments?.code} · {st.semesters?.name} · Sec {st.sections?.name}
                </td>
                <td className="px-4 py-3 text-xs tabular-nums">{st.batch_year}</td>
                <td className="px-4 py-3">
                  <Badge variant="outline" className="text-[9px] capitalize">
                    {st.status}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      title="Edit"
                      onClick={() => openEdit(st)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      title="Reset password"
                      onClick={() => void resetPwd(st)}
                    >
                      <KeyRound className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      title="Toggle active"
                      onClick={() => void toggleActive(st)}
                    >
                      {st.status === "active" ? (
                        <Lock className="size-3.5" />
                      ) : (
                        <LockOpen className="size-3.5" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-destructive"
                      title="Delete"
                      onClick={() => void deleteStudent(st)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.usn}` : "Register new student"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update student academic details."
                : "Creates both the Supabase Auth login and student profile."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                value={usn}
                disabled={Boolean(editing)}
                onChange={(e) => setUsn(e.currentTarget.value.toUpperCase())}
                placeholder="USN e.g. 2AG25CS015"
              />
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.currentTarget.value)}
                placeholder="Full name"
              />
            </div>
            <Input
              type="email"
              value={email}
              disabled={Boolean(editing)}
              onChange={(e) => setEmail(e.currentTarget.value)}
              placeholder="College email"
            />
            {!editing && (
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.currentTarget.value)}
                placeholder="Initial password"
              />
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.currentTarget.value)}
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code}
                  </option>
                ))}
              </select>
              <select
                value={semesterId}
                onChange={(e) => setSemesterId(e.currentTarget.value)}
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              >
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={sectionId}
                onChange={(e) => setSectionId(e.currentTarget.value)}
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              >
                {(availableSections.length ? availableSections : sections).map((s) => (
                  <option key={s.id} value={s.id}>
                    Sec {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                value={batchYear}
                onChange={(e) => setBatchYear(e.currentTarget.value)}
                placeholder="Batch year"
              />
              <Input
                value={phone}
                onChange={(e) => setPhone(e.currentTarget.value)}
                placeholder="Phone (optional)"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button disabled={saving} onClick={() => void saveStudent()}>
              {saving && <LoaderCircle className="size-4 animate-spin" />}
              {editing ? "Save changes" : "Register student"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* ==================== TEACHERS TAB ==================== */
function TeachersAdminTab({
  teachers,
  departments,
  accessToken,
  onRefresh,
}: {
  teachers: TeacherWithDetails[];
  departments: ReturnType<typeof useDepartments>["data"] & {};
  accessToken: string;
  onRefresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TeacherWithDetails | null>(null);
  const [empCode, setEmpCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("Teacher@2026!");
  const [departmentId, setDepartmentId] = useState("");
  const [designation, setDesignation] = useState("Assistant Professor");
  const [office, setOffice] = useState("");
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setEmpCode("");
    setFullName("");
    setEmail("");
    setPassword("Teacher@2026!");
    setDepartmentId(departments[0]?.id ?? "");
    setDesignation("Assistant Professor");
    setOffice("");
    setDialogOpen(true);
  };

  const openEdit = (t: TeacherWithDetails) => {
    setEditing(t);
    setEmpCode(t.employee_code);
    setFullName(t.full_name);
    setEmail(t.email);
    setDepartmentId(t.department_id);
    setDesignation(t.designation);
    setOffice(t.office ?? "");
    setDialogOpen(true);
  };

  const saveTeacher = async () => {
    if (!empCode.trim() || !fullName.trim() || !email.trim() || !departmentId) {
      toast.error("Fill in employee code, full name, email, and department.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const { error } = await supabase
          .from("teachers")
          .update({
            full_name: fullName.trim(),
            department_id: departmentId,
            designation: designation.trim(),
            office: office.trim() || null,
          })
          .eq("id", editing.id);
        if (error) throw new Error(error.message);
        if (editing.user_id) {
          await supabase
            .from("profiles")
            .update({ full_name: fullName.trim() })
            .eq("id", editing.user_id);
        }
        toast.success("Teacher updated.");
      } else {
        await invokeAdminErp(accessToken, {
          action: "create_teacher",
          employee_code: empCode.trim().toUpperCase(),
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          department_id: departmentId,
          designation: designation.trim(),
          office: office.trim() || null,
        });
        toast.success(`Teacher ${empCode.trim().toUpperCase()} added.`);
      }
      setDialogOpen(false);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save teacher.");
    } finally {
      setSaving(false);
    }
  };

  const deleteTeacher = async (t: TeacherWithDetails) => {
    if (!window.confirm(`Delete faculty member ${t.full_name}?`)) return;
    try {
      await invokeAdminErp(accessToken, { action: "delete_teacher", teacher_id: t.id });
      await onRefresh();
      toast.success("Teacher removed.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not delete teacher (may have attendance sessions).",
      );
    }
  };

  const filtered = teachers.filter((t) => {
    const q = search.trim().toLowerCase();
    return !q || `${t.employee_code} ${t.full_name} ${t.email}`.toLowerCase().includes(q);
  });

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            placeholder="Search faculty ID, name…"
            className="h-9 pl-9 text-xs"
          />
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="size-4" />
          Add teacher
        </Button>
      </div>

      <div className="divide-y divide-border rounded-lg border border-border bg-card">
        {filtered.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-full bg-tone-indigo/10 text-[10px] font-semibold text-tone-indigo">
              {initialsFor(t.full_name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">
                {t.full_name}{" "}
                <span className="ml-1 font-mono text-[10px] text-primary">{t.employee_code}</span>
              </p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                {t.designation} · {t.departments?.code} · {t.email}
                {t.office ? ` · Office ${t.office}` : ""}
              </p>
            </div>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" className="size-8" onClick={() => openEdit(t)}>
                <Pencil className="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-destructive"
                onClick={() => void deleteTeacher(t)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.employee_code}` : "Add teacher"}</DialogTitle>
            <DialogDescription>Manage faculty directory &amp; login access.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                value={empCode}
                disabled={Boolean(editing)}
                onChange={(e) => setEmpCode(e.currentTarget.value.toUpperCase())}
                placeholder="Employee code (e.g. FAC006)"
              />
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.currentTarget.value)}
                placeholder="Full name"
              />
            </div>
            <Input
              type="email"
              value={email}
              disabled={Boolean(editing)}
              onChange={(e) => setEmail(e.currentTarget.value)}
              placeholder="Faculty email"
            />
            {!editing && (
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.currentTarget.value)}
                placeholder="Initial password"
              />
            )}
            <div className="grid grid-cols-2 gap-3">
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.currentTarget.value)}
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} · {d.name}
                  </option>
                ))}
              </select>
              <Input
                value={designation}
                onChange={(e) => setDesignation(e.currentTarget.value)}
                placeholder="Designation"
              />
            </div>
            <Input
              value={office}
              onChange={(e) => setOffice(e.currentTarget.value)}
              placeholder="Office location"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button disabled={saving} onClick={() => void saveTeacher()}>
              {saving && <LoaderCircle className="size-4 animate-spin" />}
              Save teacher
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* ==================== ACADEMICS & ASSIGNMENTS TAB ==================== */
function AcademicsAdminTab({
  departments,
  semesters,
  sections,
  subjects,
  teachers,
  teacherAssignments,
  onRefresh,
}: {
  departments: ReturnType<typeof useDepartments>["data"] & {};
  semesters: ReturnType<typeof useSemesters>["data"] & {};
  sections: ReturnType<typeof useSections>["data"] & {};
  subjects: SubjectWithDetails[];
  teachers: TeacherWithDetails[];
  teacherAssignments: ReturnType<typeof useTeacherAssignments>["data"] & {};
  onRefresh: () => Promise<void>;
}) {
  const cseDept = departments.find((d) => d.code === "CSE") ?? departments[0];

  // Semester form
  const [semNumber, setSemNumber] = useState("3");
  const [semYear, setSemYear] = useState("2026-27");

  // Section form
  const [secSemId, setSecSemId] = useState(semesters[0]?.id ?? "");
  const [secName, setSecName] = useState("");
  const [secRoom, setSecRoom] = useState("");

  // Subject form
  const [subCode, setSubCode] = useState("");
  const [subName, setSubName] = useState("");
  const [subSemId, setSubSemId] = useState(semesters[0]?.id ?? "");
  const [subCredits, setSubCredits] = useState("4");
  const [subTone, setSubTone] = useState<Tone>("indigo");

  // Teacher Assignment form
  const [taTeacherId, setTaTeacherId] = useState(teachers[0]?.id ?? "");
  const [taSubjectId, setTaSubjectId] = useState(subjects[0]?.id ?? "");
  const [taSectionId, setTaSectionId] = useState(sections[0]?.id ?? "");

  const addSemester = async () => {
    const num = Number(semNumber);
    if (!Number.isInteger(num) || num < 1 || num > 8) {
      toast.error("Semester must be 1–8.");
      return;
    }
    const { error } = await supabase.from("semesters").insert({
      number: num,
      name: `Semester ${num}`,
      academic_year: semYear.trim() || "2026-27",
      is_active: true,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    await onRefresh();
    toast.success(`Semester ${num} created.`);
  };

  const addSection = async () => {
    const dId = cseDept?.id;
    const sId = secSemId || semesters[0]?.id;
    if (!dId || !sId || !secName.trim()) {
      toast.error("Choose semester and section name.");
      return;
    }
    const { error } = await supabase.from("sections").insert({
      department_id: dId,
      semester_id: sId,
      name: secName.trim().toUpperCase(),
      default_room: secRoom.trim() || null,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setSecName("");
    setSecRoom("");
    await onRefresh();
    toast.success("CSE section created.");
  };

  const addSubject = async () => {
    const dId = cseDept?.id;
    const sId = subSemId || semesters[0]?.id;
    if (!subCode.trim() || !subName.trim() || !dId || !sId) {
      toast.error("Enter subject code, name, and semester.");
      return;
    }
    const { error } = await supabase.from("subjects").insert({
      code: subCode.trim().toUpperCase(),
      name: subName.trim(),
      department_id: dId,
      semester_id: sId,
      credits: Number(subCredits) || 3,
      tone: subTone,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setSubCode("");
    setSubName("");
    await onRefresh();
    toast.success("Subject added.");
  };

  const addTeacherAssignment = async () => {
    const tId = taTeacherId || teachers[0]?.id;
    const subId = taSubjectId || subjects[0]?.id;
    const secId = taSectionId || sections[0]?.id;
    const targetSec = sections.find((s) => s.id === secId);
    if (!tId || !subId || !secId || !targetSec) {
      toast.error("Choose teacher, subject, and section.");
      return;
    }
    const { error } = await supabase.from("teacher_assignments").insert({
      teacher_id: tId,
      subject_id: subId,
      section_id: secId,
      semester_id: targetSec.semester_id,
      academic_year: targetSec.semesters?.academic_year ?? "2026-27",
      is_primary: true,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    await onRefresh();
    toast.success("Teacher assigned to subject & class.");
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-lg border-border/80 p-4 shadow-none">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold">Active Department</h3>
            <Badge
              variant="outline"
              className="border-primary/25 bg-primary/5 text-[10px] text-primary"
            >
              CSE Only Portal
            </Badge>
          </div>
          <div className="mt-3 rounded-lg border border-border/70 bg-background/50 p-3.5 text-xs">
            <p className="font-semibold">
              <span className="font-mono text-primary">{cseDept?.code ?? "CSE"}</span> ·{" "}
              {cseDept?.name ?? "Computer Science & Engineering"}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              HOD: {cseDept?.hod_name ?? "Dr. D.S. Kulkarni"} · Angadi Institute of Technology and
              Management, Belagavi
            </p>
          </div>
        </Card>

        <Card className="rounded-lg border-border/80 p-4 shadow-none">
          <h3 className="text-xs font-semibold">Semesters &amp; Sections</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <Input
              value={semNumber}
              onChange={(e) => setSemNumber(e.currentTarget.value)}
              placeholder="Sem 1-8"
              className="h-8 w-20 text-xs"
            />
            <Input
              value={semYear}
              onChange={(e) => setSemYear(e.currentTarget.value)}
              placeholder="2026-27"
              className="h-8 w-28 text-xs"
            />
            <Button size="sm" className="h-8 text-xs" onClick={() => void addSemester()}>
              Add semester
            </Button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="inline-flex h-8 items-center rounded-md border border-input bg-muted/40 px-2.5 text-xs font-medium">
              {cseDept?.code ?? "CSE"}
            </span>
            <select
              value={secSemId || semesters[0]?.id || ""}
              onChange={(e) => setSecSemId(e.currentTarget.value)}
              className="h-8 rounded-md border border-input bg-card px-2 text-xs"
            >
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <Input
              value={secName}
              onChange={(e) => setSecName(e.currentTarget.value)}
              placeholder="Sec (A/B/C)"
              className="h-8 w-24 text-xs"
            />
            <Input
              value={secRoom}
              onChange={(e) => setSecRoom(e.currentTarget.value)}
              placeholder="Default room"
              className="h-8 flex-1 text-xs"
            />
            <Button size="sm" className="h-8 text-xs" onClick={() => void addSection()}>
              Add section
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {sections.map((s) => (
              <Badge key={s.id} variant="outline" className="gap-1.5 py-1 text-[10px]">
                {s.departments?.code} · Sem {s.semesters?.number} · Sec {s.name}
                <button
                  type="button"
                  aria-label={`Delete section ${s.name}`}
                  className="text-destructive hover:opacity-70"
                  onClick={() =>
                    void supabase
                      .from("sections")
                      .delete()
                      .eq("id", s.id)
                      .then(({ error }) => (error ? toast.error(error.message) : void onRefresh()))
                  }
                >
                  ×
                </button>
              </Badge>
            ))}
          </div>
        </Card>
      </div>

      <Card className="rounded-lg border-border/80 p-4 shadow-none">
        <h3 className="text-xs font-semibold">Subjects ({subjects.length})</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <Input
            value={subCode}
            onChange={(e) => setSubCode(e.currentTarget.value)}
            placeholder="Code (CS606)"
            className="h-8 w-24 text-xs"
          />
          <Input
            value={subName}
            onChange={(e) => setSubName(e.currentTarget.value)}
            placeholder="Subject title"
            className="h-8 min-w-44 flex-1 text-xs"
          />
          <span className="inline-flex h-8 items-center rounded-md border border-input bg-muted/40 px-2.5 text-xs font-medium">
            {cseDept?.code ?? "CSE"}
          </span>
          <select
            value={subSemId || semesters[0]?.id || ""}
            onChange={(e) => setSubSemId(e.currentTarget.value)}
            className="h-8 rounded-md border border-input bg-card px-2 text-xs"
          >
            {semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <Input
            value={subCredits}
            onChange={(e) => setSubCredits(e.currentTarget.value)}
            placeholder="Credits"
            className="h-8 w-16 text-xs"
          />
          <select
            value={subTone}
            onChange={(e) => setSubTone(normalizeTone(e.currentTarget.value))}
            className="h-8 rounded-md border border-input bg-card px-2 text-xs"
          >
            {TONES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <Button size="sm" className="h-8 text-xs" onClick={() => void addSubject()}>
            Add subject
          </Button>
        </div>
        <div className="mt-3 divide-y divide-border">
          {subjects.map((sub) => (
            <div key={sub.id} className="flex items-center justify-between py-2 text-xs">
              <span>
                <span className="font-mono font-semibold">{sub.code}</span> · {sub.name}{" "}
                <span className="text-[10px] text-muted-foreground">
                  ({sub.departments?.code} · {sub.semesters?.name} · {sub.credits} cr)
                </span>
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-destructive"
                onClick={() =>
                  void supabase
                    .from("subjects")
                    .delete()
                    .eq("id", sub.id)
                    .then(({ error }) => (error ? toast.error(error.message) : void onRefresh()))
                }
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </Card>

      <Card className="rounded-lg border-border/80 p-4 shadow-none">
        <h3 className="text-xs font-semibold">
          Teacher–Subject Assignments ({teacherAssignments.length})
        </h3>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Teachers can only take attendance for subjects &amp; sections assigned to them here.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <select
            value={taTeacherId || teachers[0]?.id || ""}
            onChange={(e) => setTaTeacherId(e.currentTarget.value)}
            className="h-8 rounded-md border border-input bg-card px-2 text-xs"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name} ({t.employee_code})
              </option>
            ))}
          </select>
          <select
            value={taSubjectId || subjects[0]?.id || ""}
            onChange={(e) => setTaSubjectId(e.currentTarget.value)}
            className="h-8 rounded-md border border-input bg-card px-2 text-xs"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} · {s.name}
              </option>
            ))}
          </select>
          <select
            value={taSectionId || sections[0]?.id || ""}
            onChange={(e) => setTaSectionId(e.currentTarget.value)}
            className="h-8 rounded-md border border-input bg-card px-2 text-xs"
          >
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.departments?.code} · Sem {s.semesters?.number} · Sec {s.name}
              </option>
            ))}
          </select>
          <Button size="sm" className="h-8 text-xs" onClick={() => void addTeacherAssignment()}>
            Assign
          </Button>
        </div>
        <div className="mt-3 divide-y divide-border">
          {teacherAssignments.map((ta) => (
            <div key={ta.id} className="flex items-center justify-between py-2 text-xs">
              <span>
                <span className="font-medium">{ta.teachers?.full_name}</span> → {ta.subjects?.code}{" "}
                {ta.subjects?.name} ·{" "}
                <span className="text-muted-foreground">
                  {ta.sections?.departments?.code} Sec {ta.sections?.name}
                </span>
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-destructive"
                onClick={() =>
                  void supabase
                    .from("teacher_assignments")
                    .delete()
                    .eq("id", ta.id)
                    .then(({ error }) => (error ? toast.error(error.message) : void onRefresh()))
                }
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ==================== TIMETABLE TAB ==================== */
function TimetableAdminTab({
  slots,
  sections,
  subjects,
  teachers,
  onRefresh,
  onOpenJson,
}: {
  slots: TimetableSlotWithDetails[];
  sections: ReturnType<typeof useSections>["data"] & {};
  subjects: SubjectWithDetails[];
  teachers: TeacherWithDetails[];
  onRefresh: () => Promise<void>;
  onOpenJson: () => void;
}) {
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [day, setDay] = useState("Monday");
  const [period, setPeriod] = useState("1");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [room, setRoom] = useState("Block B · 302");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [teacherId, setTeacherId] = useState(teachers[0]?.id ?? "");
  const [slotKind, setSlotKind] = useState<"class" | "lab" | "break">("class");

  const activeSecId = sectionId || sections[0]?.id || "";
  const activeSec = sections.find((s) => s.id === activeSecId);

  const addSlot = async () => {
    if (!activeSec) {
      toast.error("Select a section.");
      return;
    }
    if (endTime <= startTime) {
      toast.error("End time must be after start time.");
      return;
    }
    const { error } = await supabase.from("timetable_slots").insert({
      section_id: activeSec.id,
      semester_id: activeSec.semester_id,
      subject_id: slotKind === "break" ? null : subjectId || subjects[0]?.id || null,
      teacher_id: slotKind === "break" ? null : teacherId || teachers[0]?.id || null,
      day_of_week: day,
      period_number: Number(period) || 1,
      start_time: startTime,
      end_time: endTime,
      room: room.trim() || "TBA",
      slot_kind: slotKind,
      title_override: slotKind === "break" ? "Morning break" : null,
      tone: slotKind === "break" ? "amber" : "indigo",
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    await onRefresh();
    toast.success("Timetable slot saved.");
  };

  const filteredSlots = slots.filter((s) => s.section_id === activeSecId);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={activeSecId}
          onChange={(e) => setSectionId(e.currentTarget.value)}
          className="h-9 rounded-md border border-input bg-card px-3 text-xs"
        >
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.departments?.code} · {s.semesters?.name} · Section {s.name}
            </option>
          ))}
        </select>
        <Button variant="outline" size="sm" onClick={onOpenJson}>
          <Upload className="size-4" />
          Bulk Timetable JSON
        </Button>
      </div>

      <Card className="rounded-lg border-border/80 p-4 shadow-none">
        <h3 className="text-xs font-semibold">Add timetable slot</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-4 lg:grid-cols-8">
          <select
            value={day}
            onChange={(e) => setDay(e.currentTarget.value)}
            className="h-8 rounded-md border border-input bg-card px-2 text-xs"
          >
            {WEEKDAYS.map((w) => (
              <option key={w}>{w}</option>
            ))}
          </select>
          <Input
            value={period}
            onChange={(e) => setPeriod(e.currentTarget.value)}
            placeholder="Period"
            className="h-8 text-xs"
          />
          <Input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.currentTarget.value)}
            className="h-8 text-xs"
          />
          <Input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.currentTarget.value)}
            className="h-8 text-xs"
          />
          <select
            value={slotKind}
            onChange={(e) => setSlotKind(e.currentTarget.value as "class" | "lab" | "break")}
            className="h-8 rounded-md border border-input bg-card px-2 text-xs"
          >
            <option value="class">Class</option>
            <option value="lab">Lab</option>
            <option value="break">Break</option>
          </select>
          <select
            value={subjectId || subjects[0]?.id || ""}
            disabled={slotKind === "break"}
            onChange={(e) => setSubjectId(e.currentTarget.value)}
            className="h-8 rounded-md border border-input bg-card px-2 text-xs"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} · {s.name}
              </option>
            ))}
          </select>
          <select
            value={teacherId || teachers[0]?.id || ""}
            disabled={slotKind === "break"}
            onChange={(e) => setTeacherId(e.currentTarget.value)}
            className="h-8 rounded-md border border-input bg-card px-2 text-xs"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </select>
          <div className="flex gap-1">
            <Input
              value={room}
              onChange={(e) => setRoom(e.currentTarget.value)}
              placeholder="Room"
              className="h-8 text-xs"
            />
            <Button size="sm" className="h-8 text-xs" onClick={() => void addSlot()}>
              Add
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {filteredSlots.map((slot) => (
          <Card
            key={slot.id}
            className="flex items-start justify-between gap-2 rounded-lg border-border/80 p-3 shadow-none"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold">
                {slot.day_of_week} · {slot.start_time.slice(0, 5)}–{slot.end_time.slice(0, 5)}
              </p>
              <p className="mt-1 text-xs">
                {slot.slot_kind === "break"
                  ? (slot.title_override ?? "Break")
                  : `${slot.subjects?.code ?? ""} ${slot.subjects?.name ?? "Subject"}`}
              </p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                {slot.teachers?.full_name ? `${slot.teachers.full_name} · ` : ""}
                {slot.room}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 text-destructive"
              onClick={() =>
                void supabase
                  .from("timetable_slots")
                  .delete()
                  .eq("id", slot.id)
                  .then(({ error }) => (error ? toast.error(error.message) : void onRefresh()))
              }
            >
              <Trash2 className="size-3.5" />
            </Button>
          </Card>
        ))}
      </div>
    </section>
  );
}

/* ==================== ATTENDANCE MONITORING & REPORTS TAB ==================== */
function AttendanceAdminTab({
  students,
  sections,
  subjects,
  sessions,
  records,
  onRefresh,
}: {
  students: StudentWithDetails[];
  sections: ReturnType<typeof useSections>["data"] & {};
  subjects: SubjectWithDetails[];
  sessions: ReturnType<typeof useAttendanceSessions>["data"] & {};
  records: ReturnType<typeof useAttendanceRecords>["data"] & {};
  onRefresh: () => Promise<void>;
}) {
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [subjectFilter, setSubjectFilter] = useState("ALL");

  const filteredRecords = records.filter((r) => {
    const matchSub = subjectFilter === "ALL" || r.subject_id === subjectFilter;
    if (!matchSub) return false;
    if (sectionFilter === "ALL") return true;
    const st = students.find((s) => s.id === r.student_id);
    return st?.section_id === sectionFilter;
  });

  const reportRows = useMemo(() => {
    return students
      .filter((st) => sectionFilter === "ALL" || st.section_id === sectionFilter)
      .map((st) => {
        const mine = filteredRecords.filter((r) => r.student_id === st.id);
        const attended = mine.filter((r) => r.status === "Present" || r.status === "Late").length;
        const pct = mine.length > 0 ? Math.round((attended / mine.length) * 1000) / 10 : 0;
        return { student: st, attended, total: mine.length, pct };
      });
  }, [students, filteredRecords, sectionFilter]);

  const exportCsv = () => {
    const header = "USN,Name,Department,Semester,Section,Attended,Conducted,Percentage\n";
    const lines = reportRows
      .map(
        (r) =>
          `${r.student.usn},"${r.student.full_name}",${r.student.departments?.code ?? ""},${r.student.semesters?.number ?? ""},${r.student.sections?.name ?? ""},${r.attended},${r.total},${r.pct}%`,
      )
      .join("\n");
    const blob = new Blob([header + lines], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "pulse-attendance-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.currentTarget.value)}
            className="h-9 rounded-md border border-input bg-card px-2.5 text-xs"
          >
            <option value="ALL">All sections</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.departments?.code} · Sem {s.semesters?.number} · Sec {s.name}
              </option>
            ))}
          </select>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.currentTarget.value)}
            className="h-9 rounded-md border border-input bg-card px-2.5 text-xs"
          >
            <option value="ALL">All subjects</option>
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.code} · {sub.name}
              </option>
            ))}
          </select>
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv}>
          <Download className="size-4" />
          Export CSV report
        </Button>
      </div>

      <Card className="overflow-x-auto rounded-lg border-border/80 shadow-none">
        <table className="w-full min-w-[680px] text-left">
          <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">USN</th>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Class</th>
              <th className="px-4 py-3">Attended</th>
              <th className="px-4 py-3">Percentage</th>
              <th className="px-4 py-3">Standing</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {reportRows.map((row) => (
              <tr key={row.student.id}>
                <td className="px-4 py-2.5 font-mono text-xs font-semibold">{row.student.usn}</td>
                <td className="px-4 py-2.5 text-xs">{row.student.full_name}</td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">
                  {row.student.departments?.code} Sec {row.student.sections?.name}
                </td>
                <td className="px-4 py-2.5 text-xs tabular-nums">
                  {row.attended} / {row.total}
                </td>
                <td className="px-4 py-2.5 text-xs font-semibold tabular-nums">{row.pct}%</td>
                <td className="px-4 py-2.5">
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[9px]",
                      row.total === 0
                        ? ""
                        : row.pct >= 75
                          ? "border-success/30 text-success"
                          : "border-destructive/30 text-destructive",
                    )}
                  >
                    {row.total === 0 ? "No data" : row.pct >= 75 ? "Eligible" : "Defaulter (<75%)"}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="overflow-x-auto rounded-lg border-border/80 shadow-none">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-xs font-semibold">Recent faculty sessions ({sessions.length})</h3>
        </div>
        <table className="w-full min-w-[660px] text-left">
          <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5">Date &amp; Session</th>
              <th className="px-4 py-2.5">Subject</th>
              <th className="px-4 py-2.5">Class</th>
              <th className="px-4 py-2.5">Teacher</th>
              <th className="px-4 py-2.5 text-right">Lock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sessions.slice(0, 15).map((sess) => (
              <tr key={sess.id}>
                <td className="px-4 py-2.5 text-xs tabular-nums">
                  {sess.session_date} · {sess.session_label}
                </td>
                <td className="px-4 py-2.5 text-xs">
                  {sess.subjects?.code} {sess.subjects?.name}
                </td>
                <td className="px-4 py-2.5 text-xs">
                  {sess.sections?.departments?.code} Sec {sess.sections?.name}
                </td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">
                  {sess.teachers?.full_name}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-[10px]"
                    onClick={() =>
                      void supabase
                        .from("attendance_sessions")
                        .update({ is_locked: !sess.is_locked })
                        .eq("id", sess.id)
                        .then(({ error }) =>
                          error ? toast.error(error.message) : void onRefresh(),
                        )
                    }
                  >
                    {sess.is_locked ? (
                      <LockOpen className="size-3.5" />
                    ) : (
                      <Lock className="size-3.5" />
                    )}
                    {sess.is_locked ? "Unlock" : "Lock"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

/* ==================== NOTICES TAB ==================== */
function NoticesAdminTab({
  notices,
  departments,
  sections,
  userId,
  onRefresh,
  onOpenJson,
}: {
  notices: NoticeRow[];
  departments: ReturnType<typeof useDepartments>["data"] & {};
  sections: ReturnType<typeof useSections>["data"] & {};
  userId: string;
  onRefresh: () => Promise<void>;
  onOpenJson: () => void;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<NoticeRow | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Academic");
  const [priority, setPriority] = useState<"Important" | "Standard">("Standard");
  const [scope, setScope] = useState<"all" | "department" | "section">("all");
  const [departmentId, setDepartmentId] = useState(departments[0]?.id ?? "");
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [summary, setSummary] = useState("");
  const [actionRequired, setActionRequired] = useState("");
  const [saving, setSaving] = useState(false);

  const openNew = () => {
    setEditing(null);
    setTitle("");
    setCategory("Academic");
    setPriority("Standard");
    setScope("all");
    setSummary("");
    setActionRequired("");
    setDialogOpen(true);
  };

  const openEdit = (n: NoticeRow) => {
    setEditing(n);
    setTitle(n.title);
    setCategory(n.category);
    setPriority(n.priority as "Important" | "Standard");
    setScope(n.audience_scope as "all" | "department" | "section");
    setDepartmentId(n.department_id ?? departments[0]?.id ?? "");
    setSectionId(n.section_id ?? sections[0]?.id ?? "");
    setSummary(n.summary);
    setActionRequired(n.action_required);
    setDialogOpen(true);
  };

  const saveNotice = async () => {
    if (!title.trim() || summary.trim().length < 4) {
      toast.error("Provide a notice title and summary.");
      return;
    }
    setSaving(true);
    try {
      const targetDept =
        scope === "department" ? departments.find((d) => d.id === departmentId) : null;
      const targetSec = scope === "section" ? sections.find((s) => s.id === sectionId) : null;
      const audienceLabel =
        scope === "all"
          ? "All students"
          : scope === "department"
            ? `${targetDept?.code ?? "Department"} students`
            : `${targetSec?.departments?.code ?? ""} · Sec ${targetSec?.name ?? ""}`;

      const payload = {
        title: title.trim(),
        category,
        priority,
        audience_scope: scope,
        department_id:
          scope === "department"
            ? (targetDept?.id ?? null)
            : scope === "section"
              ? (targetSec?.department_id ?? null)
              : null,
        section_id: scope === "section" ? (targetSec?.id ?? null) : null,
        audience_label: audienceLabel,
        summary: summary.trim(),
        action_required: actionRequired.trim(),
      };

      if (editing) {
        const { error } = await supabase.from("notices").update(payload).eq("id", editing.id);
        if (error) throw new Error(error.message);
        toast.success("Notice updated.");
      } else {
        const { error } = await supabase.from("notices").insert({
          ...payload,
          published_date: new Date().toISOString().slice(0, 10),
          created_by: userId,
        });
        if (error) throw new Error(error.message);
        toast.success("Notice published.");
      }
      setDialogOpen(false);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save notice.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{notices.length} published notices</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onOpenJson}>
            <Upload className="size-4" />
            Bulk Notice JSON
          </Button>
          <Button size="sm" onClick={openNew}>
            <Plus className="size-4" />
            Publish notice
          </Button>
        </div>
      </div>

      <div className="divide-y divide-border rounded-lg border border-border bg-card">
        {notices.map((n) => (
          <div key={n.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold">{n.title}</p>
                <Badge variant="outline" className="text-[9px]">
                  {n.priority}
                </Badge>
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {n.category} · {n.audience_label} · {n.published_date}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[10px]"
              onClick={() => openEdit(n)}
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-destructive"
              onClick={() => {
                if (window.confirm(`Delete "${n.title}"?`)) {
                  void supabase
                    .from("notices")
                    .delete()
                    .eq("id", n.id)
                    .then(({ error }) => (error ? toast.error(error.message) : void onRefresh()));
                }
              }}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit notice" : "Publish campus notice"}</DialogTitle>
            <DialogDescription>
              Automatically sends notifications to targeted students.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={title}
              onChange={(e) => setTitle(e.currentTarget.value)}
              placeholder="Notice title"
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={category}
                onChange={(e) => setCategory(e.currentTarget.value)}
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              >
                <option>Academic</option>
                <option>Examinations</option>
                <option>Campus</option>
                <option>Student services</option>
                <option>Events</option>
              </select>
              <select
                value={priority}
                onChange={(e) => setPriority(e.currentTarget.value as "Important" | "Standard")}
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              >
                <option>Standard</option>
                <option>Important</option>
              </select>
              <select
                value={scope}
                onChange={(e) =>
                  setScope(e.currentTarget.value as "all" | "department" | "section")
                }
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              >
                <option value="all">All students</option>
                <option value="department">Department</option>
                <option value="section">Section</option>
              </select>
            </div>
            {scope === "department" && (
              <select
                value={departmentId || departments[0]?.id || ""}
                onChange={(e) => setDepartmentId(e.currentTarget.value)}
                className="h-9 w-full rounded-md border border-input bg-card px-2 text-xs"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} · {d.name}
                  </option>
                ))}
              </select>
            )}
            {scope === "section" && (
              <select
                value={sectionId || sections[0]?.id || ""}
                onChange={(e) => setSectionId(e.currentTarget.value)}
                className="h-9 w-full rounded-md border border-input bg-card px-2 text-xs"
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.departments?.code} · Sem {s.semesters?.number} · Sec {s.name}
                  </option>
                ))}
              </select>
            )}
            <Textarea
              value={summary}
              onChange={(e) => setSummary(e.currentTarget.value)}
              placeholder="Notice summary…"
            />
            <Input
              value={actionRequired}
              onChange={(e) => setActionRequired(e.currentTarget.value)}
              placeholder="Action required / deadline note"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button disabled={saving} onClick={() => void saveNotice()}>
              {saving && <LoaderCircle className="size-4 animate-spin" />}
              {editing ? "Save notice" : "Publish notice"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* ==================== EVENTS TAB ==================== */
function EventsAdminTab({
  events,
  userId,
  onRefresh,
  onOpenJson,
}: {
  events: EventRow[];
  userId: string;
  onRefresh: () => Promise<void>;
  onOpenJson: () => void;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EventRow | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Technical");
  const [eventDate, setEventDate] = useState("2026-12-20");
  const [timeLabel, setTimeLabel] = useState("10:00 AM – 1:00 PM");
  const [venue, setVenue] = useState("");
  const [organizer, setOrganizer] = useState("AITM Administration");
  const [description, setDescription] = useState("");
  const [registrationDetails, setRegistrationDetails] = useState("Open to all students");
  const [maxCapacity, setMaxCapacity] = useState("");
  const [tone, setTone] = useState<Tone>("indigo");
  const [saving, setSaving] = useState(false);

  const openNew = () => {
    setEditing(null);
    setTitle("");
    setCategory("Technical");
    setEventDate("2026-12-20");
    setTimeLabel("10:00 AM – 1:00 PM");
    setVenue("");
    setOrganizer("AITM Administration");
    setDescription("");
    setRegistrationDetails("Open to all students");
    setMaxCapacity("");
    setTone("indigo");
    setDialogOpen(true);
  };

  const openEdit = (ev: EventRow) => {
    setEditing(ev);
    setTitle(ev.title);
    setCategory(ev.category);
    setEventDate(ev.event_date);
    setTimeLabel(ev.time_label);
    setVenue(ev.venue);
    setOrganizer(ev.organizer);
    setDescription(ev.description);
    setRegistrationDetails(ev.registration_details);
    setMaxCapacity(ev.max_capacity ? String(ev.max_capacity) : "");
    setTone(normalizeTone(ev.tone));
    setDialogOpen(true);
  };

  const saveEvent = async () => {
    if (!title.trim() || !eventDate || !venue.trim()) {
      toast.error("Provide event title, date, and venue.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category: category.trim(),
        event_date: eventDate,
        time_label: timeLabel.trim(),
        venue: venue.trim(),
        organizer: organizer.trim(),
        description: description.trim(),
        registration_details: registrationDetails.trim(),
        max_capacity: maxCapacity ? Number(maxCapacity) : null,
        tone,
      };
      if (editing) {
        const { error } = await supabase.from("events").update(payload).eq("id", editing.id);
        if (error) throw new Error(error.message);
        toast.success("Event updated.");
      } else {
        const { error } = await supabase.from("events").insert({ ...payload, created_by: userId });
        if (error) throw new Error(error.message);
        toast.success("Event published.");
      }
      setDialogOpen(false);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save event.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{events.length} scheduled events</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onOpenJson}>
            <Upload className="size-4" />
            Bulk Event JSON
          </Button>
          <Button size="sm" onClick={openNew}>
            <Plus className="size-4" />
            Create event
          </Button>
        </div>
      </div>

      <div className="divide-y divide-border rounded-lg border border-border bg-card">
        {events.map((ev) => (
          <div key={ev.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">{ev.title}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {ev.event_date} · {ev.time_label} · {ev.venue} · {ev.attendees_count} registered
              </p>
            </div>
            <Badge variant="outline" className="text-[9px]">
              {ev.category}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[10px]"
              onClick={() => openEdit(ev)}
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-destructive"
              onClick={() => {
                if (window.confirm(`Delete event "${ev.title}"?`)) {
                  void supabase
                    .from("events")
                    .delete()
                    .eq("id", ev.id)
                    .then(({ error }) => (error ? toast.error(error.message) : void onRefresh()));
                }
              }}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit event" : "Create campus event"}</DialogTitle>
            <DialogDescription>Students can discover and register immediately.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={title}
              onChange={(e) => setTitle(e.currentTarget.value)}
              placeholder="Event title"
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                value={category}
                onChange={(e) => setCategory(e.currentTarget.value)}
                placeholder="Category (Hackathon/Workshop)"
              />
              <Input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.currentTarget.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                value={timeLabel}
                onChange={(e) => setTimeLabel(e.currentTarget.value)}
                placeholder="Time e.g. 10:00 AM – 1:00 PM"
              />
              <Input
                value={venue}
                onChange={(e) => setVenue(e.currentTarget.value)}
                placeholder="Venue"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Input
                value={organizer}
                onChange={(e) => setOrganizer(e.currentTarget.value)}
                placeholder="Organizer"
                className="col-span-2"
              />
              <Input
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(e.currentTarget.value)}
                placeholder="Capacity"
              />
            </div>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.currentTarget.value)}
              placeholder="Event description…"
            />
            <Input
              value={registrationDetails}
              onChange={(e) => setRegistrationDetails(e.currentTarget.value)}
              placeholder="Registration details"
            />
            <select
              value={tone}
              onChange={(e) => setTone(normalizeTone(e.currentTarget.value))}
              className="h-9 w-full rounded-md border border-input bg-card px-2 text-xs"
            >
              {TONES.map((t) => (
                <option key={t} value={t}>
                  Color tone: {t}
                </option>
              ))}
            </select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button disabled={saving} onClick={() => void saveEvent()}>
              {saving && <LoaderCircle className="size-4 animate-spin" />}
              {editing ? "Save changes" : "Create event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* ==================== COMPLAINTS TAB ==================== */
function ComplaintsAdminTab({
  issues,
  onRefresh,
}: {
  issues: CampusIssueRow[];
  onRefresh: () => Promise<void>;
}) {
  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("campus_issues").update({ status }).eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await onRefresh();
    toast.success(`Complaint status updated to ${status}.`);
  };

  return (
    <Card className="overflow-x-auto rounded-lg border-border/80 shadow-none">
      <table className="w-full min-w-[700px] text-left">
        <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Report</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Priority</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {issues.map((issue) => (
            <tr key={issue.id}>
              <td className="px-4 py-3">
                <p className="text-xs font-medium">{issue.title}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {issue.ticket_code} · {issue.location}
                </p>
              </td>
              <td className="px-4 py-3 text-xs">{issue.category}</td>
              <td className="px-4 py-3 text-xs">{issue.priority}</td>
              <td className="px-4 py-3">
                <select
                  value={issue.status}
                  onChange={(e) => void updateStatus(issue.id, e.currentTarget.value)}
                  aria-label={`Status for ${issue.ticket_code}`}
                  className="h-8 rounded-md border border-input bg-card px-2 text-[10px]"
                >
                  <option>Submitted</option>
                  <option>Under Review</option>
                  <option>In Progress</option>
                  <option>Resolved</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
