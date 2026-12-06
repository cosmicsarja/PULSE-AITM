import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import type {
  AssignmentSubmissionRow,
  AssignmentWithDetails,
  AttendanceRecordWithDetails,
  AttendanceSessionWithDetails,
  AuditLogRow,
  CampusIssueRow,
  DepartmentRow,
  EventRow,
  NoticeRow,
  NotificationView,
  SectionWithDetails,
  SemesterRow,
  StudentWithDetails,
  SubjectWithDetails,
  TeacherAssignmentWithDetails,
  TeacherWithDetails,
  TimetableSlotWithDetails,
} from "@/lib/erp-types";

function getEdgeConfig() {
  const url =
    (import.meta.env["VITE_SUPABASE_URL"] as string | undefined)?.replace(/\/+$/, "") ?? "";
  const key = (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) ?? "";
  return { url, key };
}

export async function invokeAdminErp<T = unknown>(
  accessToken: string,
  payload: Record<string, unknown>,
): Promise<T> {
  const { url, key } = getEdgeConfig();
  const res = await fetch(`${url}/functions/v1/admin-erp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error ?? `Admin operation failed (${res.status})`);
  }
  return data;
}

export async function invokeGeminiAssistant<T = unknown>(
  accessToken: string,
  payload: Record<string, unknown>,
): Promise<T> {
  const { url, key } = getEdgeConfig();
  const res = await fetch(`${url}/functions/v1/gemini-assistant`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as T & { error?: string; code?: string };
  if (!res.ok) {
    const err = new Error(data?.error ?? `AI request failed (${res.status})`) as Error & {
      code?: string;
    };
    if (data?.code) err.code = data.code;
    throw err;
  }
  return data;
}

export function useDepartments() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["erp", "departments"],
    enabled: Boolean(session),
    queryFn: async (): Promise<DepartmentRow[]> => {
      const { data, error } = await supabase.from("departments").select("*").order("code");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useSemesters() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["erp", "semesters"],
    enabled: Boolean(session),
    queryFn: async (): Promise<SemesterRow[]> => {
      const { data, error } = await supabase.from("semesters").select("*").order("number");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useSections() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["erp", "sections"],
    enabled: Boolean(session),
    queryFn: async (): Promise<SectionWithDetails[]> => {
      const { data, error } = await supabase
        .from("sections")
        .select("*, departments(id, code, name), semesters(id, number, name, academic_year)")
        .order("name");
      if (error) throw error;
      return (data as SectionWithDetails[] | null) ?? [];
    },
  });
}

export function useSubjects() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["erp", "subjects"],
    enabled: Boolean(session),
    queryFn: async (): Promise<SubjectWithDetails[]> => {
      const { data, error } = await supabase
        .from("subjects")
        .select("*, departments(id, code, name), semesters(id, number, name)")
        .order("code");
      if (error) throw error;
      return (data as SubjectWithDetails[] | null) ?? [];
    },
  });
}

export function useTeachers() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["erp", "teachers"],
    enabled: Boolean(session),
    queryFn: async (): Promise<TeacherWithDetails[]> => {
      const { data, error } = await supabase
        .from("teachers")
        .select("*, departments(id, code, name)")
        .order("full_name");
      if (error) throw error;
      return (data as TeacherWithDetails[] | null) ?? [];
    },
  });
}

export function useStudents(enabledOverride?: boolean) {
  const { session, role } = useAuth();
  return useQuery({
    queryKey: ["erp", "students", role],
    enabled: Boolean(session) && (enabledOverride ?? true),
    queryFn: async (): Promise<StudentWithDetails[]> => {
      const { data, error } = await supabase
        .from("students")
        .select(
          "*, departments(id, code, name), semesters(id, number, name, academic_year), sections(id, name, default_room)",
        )
        .order("usn");
      if (error) throw error;
      return (data as StudentWithDetails[] | null) ?? [];
    },
  });
}

export function useTeacherAssignments() {
  const { session, role } = useAuth();
  return useQuery({
    queryKey: ["erp", "teacher-assignments", role],
    enabled: Boolean(session),
    queryFn: async (): Promise<TeacherAssignmentWithDetails[]> => {
      const { data, error } = await supabase
        .from("teacher_assignments")
        .select(
          "*, teachers(id, employee_code, full_name, email), subjects(id, code, name, credits, tone), sections(id, name, department_id, departments(id, code, name)), semesters(id, number, name)",
        );
      if (error) throw error;
      return (data as TeacherAssignmentWithDetails[] | null) ?? [];
    },
  });
}

export function useTimetableSlots(sectionId?: string) {
  const { session, role } = useAuth();
  return useQuery({
    queryKey: ["erp", "timetable", role, sectionId ?? "all"],
    enabled: Boolean(session),
    queryFn: async (): Promise<TimetableSlotWithDetails[]> => {
      let query = supabase
        .from("timetable_slots")
        .select(
          "*, subjects(id, code, name, credits), teachers(id, employee_code, full_name), sections(id, name, departments(id, code, name)), semesters(id, number, name)",
        )
        .order("start_time");
      if (sectionId) {
        query = query.eq("section_id", sectionId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data as TimetableSlotWithDetails[] | null) ?? [];
    },
  });
}

export function useAttendanceSessions() {
  const { session, role } = useAuth();
  return useQuery({
    queryKey: ["erp", "attendance-sessions", role],
    enabled: Boolean(session),
    queryFn: async (): Promise<AttendanceSessionWithDetails[]> => {
      const { data, error } = await supabase
        .from("attendance_sessions")
        .select(
          "*, subjects(id, code, name), teachers(id, employee_code, full_name), sections(id, name, departments(id, code)), semesters(id, number, name)",
        )
        .order("session_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as AttendanceSessionWithDetails[] | null) ?? [];
    },
  });
}

export function useAttendanceRecords(sessionId?: string) {
  const { session, role } = useAuth();
  return useQuery({
    queryKey: ["erp", "attendance-records", role, sessionId ?? "all"],
    enabled: Boolean(session),
    queryFn: async (): Promise<AttendanceRecordWithDetails[]> => {
      let query = supabase
        .from("attendance_records")
        .select(
          "*, subjects(id, code, name, tone), teachers(id, full_name), attendance_sessions(id, session_label, topic, is_locked)",
        )
        .order("session_date", { ascending: false })
        .order("marked_at", { ascending: false });
      if (sessionId) {
        query = query.eq("session_id", sessionId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data as AttendanceRecordWithDetails[] | null) ?? [];
    },
  });
}

export function useAssignments() {
  const { session, role } = useAuth();
  return useQuery({
    queryKey: ["erp", "assignments", role],
    enabled: Boolean(session),
    queryFn: async (): Promise<AssignmentWithDetails[]> => {
      const { data, error } = await supabase
        .from("assignments")
        .select("*, subjects(id, code, name), teachers(id, full_name), sections(id, name)")
        .order("due_date", { ascending: true });
      if (error) throw error;
      return (data as AssignmentWithDetails[] | null) ?? [];
    },
  });
}

export function useAssignmentSubmissions() {
  const { session, role, student } = useAuth();
  return useQuery({
    queryKey: ["erp", "assignment-submissions", role, student?.id ?? "all"],
    enabled: Boolean(session),
    queryFn: async (): Promise<AssignmentSubmissionRow[]> => {
      const { data, error } = await supabase.from("assignment_submissions").select("*");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useNotices() {
  const { session, role } = useAuth();
  return useQuery({
    queryKey: ["erp", "notices", role],
    enabled: Boolean(session),
    queryFn: async (): Promise<NoticeRow[]> => {
      const { data, error } = await supabase
        .from("notices")
        .select("*")
        .order("published_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useEvents() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["erp", "events"],
    enabled: Boolean(session),
    queryFn: async (): Promise<EventRow[]> => {
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .order("event_date", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useEventRegistrations() {
  const { session, user } = useAuth();
  return useQuery({
    queryKey: ["erp", "event-registrations", user?.id ?? "none"],
    enabled: Boolean(session && user),
    queryFn: async (): Promise<string[]> => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("event_registrations")
        .select("event_id")
        .eq("user_id", user.id);
      if (error) throw error;
      return (data ?? []).map((row) => row.event_id);
    },
  });
}

export function useCampusIssues() {
  const { session, role } = useAuth();
  return useQuery({
    queryKey: ["erp", "campus-issues", role],
    enabled: Boolean(session),
    queryFn: async (): Promise<CampusIssueRow[]> => {
      const { data, error } = await supabase
        .from("campus_issues")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useNotifications() {
  const { session, user } = useAuth();
  return useQuery({
    queryKey: ["erp", "notifications", user?.id ?? "none"],
    enabled: Boolean(session && user),
    queryFn: async (): Promise<NotificationView[]> => {
      if (!user) return [];
      const [notifRes, readRes] = await Promise.all([
        supabase
          .from("notifications")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(30),
        supabase.from("notification_reads").select("notification_id").eq("user_id", user.id),
      ]);
      if (notifRes.error) throw notifRes.error;
      if (readRes.error) throw readRes.error;
      const readSet = new Set((readRes.data ?? []).map((r) => r.notification_id));
      return (notifRes.data ?? []).map((item) => ({
        id: item.id,
        title: item.title,
        description: item.description,
        type: item.type as NotificationView["type"],
        link_path: item.link_path,
        created_at: item.created_at,
        unread: !readSet.has(item.id),
      }));
    },
  });
}

export function useAuditLogs() {
  const { session, role } = useAuth();
  return useQuery({
    queryKey: ["erp", "audit-logs"],
    enabled: Boolean(session && role === "admin"),
    queryFn: async (): Promise<AuditLogRow[]> => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });
}
