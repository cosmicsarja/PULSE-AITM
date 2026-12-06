import type { Tables } from "@/integrations/supabase/types";

export type UserRole = "student" | "teacher" | "admin";
export type Tone = "indigo" | "teal" | "amber" | "rose" | "blue" | "green";
export type ThemeMode = "light" | "dark";
export type Weekday = "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday";

export const WEEKDAYS: readonly Weekday[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export type DepartmentRow = Tables<"departments">;
export type SemesterRow = Tables<"semesters">;
export type SectionRow = Tables<"sections">;
export type ProfileRow = Tables<"profiles">;
export type TeacherRow = Tables<"teachers">;
export type StudentRow = Tables<"students">;
export type SubjectRow = Tables<"subjects">;
export type TeacherAssignmentRow = Tables<"teacher_assignments">;
export type TimetableSlotRow = Tables<"timetable_slots">;
export type AttendanceSessionRow = Tables<"attendance_sessions">;
export type AttendanceRecordRow = Tables<"attendance_records">;
export type AssignmentRow = Tables<"assignments">;
export type AssignmentSubmissionRow = Tables<"assignment_submissions">;
export type NoticeRow = Tables<"notices">;
export type EventRow = Tables<"events">;
export type EventRegistrationRow = Tables<"event_registrations">;
export type CampusIssueRow = Tables<"campus_issues">;
export type NotificationRow = Tables<"notifications">;
export type AuditLogRow = Tables<"audit_logs">;

export interface StudentWithDetails extends StudentRow {
  departments: Pick<DepartmentRow, "id" | "code" | "name"> | null;
  semesters: Pick<SemesterRow, "id" | "number" | "name" | "academic_year"> | null;
  sections: Pick<SectionRow, "id" | "name" | "default_room"> | null;
}

export interface TeacherWithDetails extends TeacherRow {
  departments: Pick<DepartmentRow, "id" | "code" | "name"> | null;
}

export interface SectionWithDetails extends SectionRow {
  departments: Pick<DepartmentRow, "id" | "code" | "name"> | null;
  semesters: Pick<SemesterRow, "id" | "number" | "name" | "academic_year"> | null;
}

export interface SubjectWithDetails extends SubjectRow {
  departments: Pick<DepartmentRow, "id" | "code" | "name"> | null;
  semesters: Pick<SemesterRow, "id" | "number" | "name"> | null;
}

export interface TeacherAssignmentWithDetails extends TeacherAssignmentRow {
  teachers: Pick<TeacherRow, "id" | "employee_code" | "full_name" | "email"> | null;
  subjects: Pick<SubjectRow, "id" | "code" | "name" | "credits" | "tone"> | null;
  sections:
    | (Pick<SectionRow, "id" | "name" | "department_id"> & {
        departments: Pick<DepartmentRow, "id" | "code" | "name"> | null;
      })
    | null;
  semesters: Pick<SemesterRow, "id" | "number" | "name"> | null;
}

export interface TimetableSlotWithDetails extends TimetableSlotRow {
  subjects: Pick<SubjectRow, "id" | "code" | "name" | "credits"> | null;
  teachers: Pick<TeacherRow, "id" | "employee_code" | "full_name"> | null;
  sections:
    | (Pick<SectionRow, "id" | "name"> & {
        departments: Pick<DepartmentRow, "id" | "code" | "name"> | null;
      })
    | null;
  semesters: Pick<SemesterRow, "id" | "number" | "name"> | null;
}

export interface AttendanceSessionWithDetails extends AttendanceSessionRow {
  subjects: Pick<SubjectRow, "id" | "code" | "name"> | null;
  teachers: Pick<TeacherRow, "id" | "employee_code" | "full_name"> | null;
  sections:
    | (Pick<SectionRow, "id" | "name"> & {
        departments: Pick<DepartmentRow, "id" | "code"> | null;
      })
    | null;
  semesters: Pick<SemesterRow, "id" | "number" | "name"> | null;
}

export interface AttendanceRecordWithDetails extends AttendanceRecordRow {
  subjects: Pick<SubjectRow, "id" | "code" | "name" | "tone"> | null;
  teachers: Pick<TeacherRow, "id" | "full_name"> | null;
  attendance_sessions: Pick<
    AttendanceSessionRow,
    "id" | "session_label" | "topic" | "is_locked"
  > | null;
}

export interface AssignmentWithDetails extends AssignmentRow {
  subjects: Pick<SubjectRow, "id" | "code" | "name"> | null;
  teachers: Pick<TeacherRow, "id" | "full_name"> | null;
  sections: Pick<SectionRow, "id" | "name"> | null;
}

export interface NotificationView {
  id: string;
  title: string;
  description: string;
  type: "notice" | "assignment" | "event" | "issue" | "attendance" | "system";
  link_path: string | null;
  created_at: string;
  unread: boolean;
}

export function normalizeTone(value: string | null | undefined): Tone {
  if (
    value === "indigo" ||
    value === "teal" ||
    value === "amber" ||
    value === "rose" ||
    value === "blue" ||
    value === "green"
  ) {
    return value;
  }
  return "indigo";
}

export function initialsFor(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PU";
  if (parts.length === 1) return (parts[0] ?? "PU").slice(0, 2).toUpperCase();
  const first = parts[0]?.[0] ?? "";
  const last = parts[parts.length - 1]?.[0] ?? "";
  return (first + last).toUpperCase();
}
