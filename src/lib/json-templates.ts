import type {
  NoticeRow,
  StudentWithDetails,
  EventRow,
  TimetableSlotWithDetails,
} from "@/lib/erp-types";

export type JsonUploadKind = "students" | "timetable" | "notices" | "events";

export interface JsonPreviewRow {
  rowIndex: number;
  summary: string;
  detail: string;
  status: "valid" | "duplicate" | "invalid";
  message: string;
  raw: Record<string, unknown>;
}

export const SAMPLE_JSON_TEMPLATES: Record<JsonUploadKind, unknown[]> = {
  students: [
    {
      usn: "2AG25CS011",
      full_name: "Aarav Deshmukh",
      email: "aarav.deshmukh@aitm.edu.in",
      department_code: "CSE",
      semester_number: 6,
      section_name: "C",
      batch_year: 2025,
      phone: "+91 9876543210",
      password: "Student@2026!",
    },
    {
      usn: "2AG25CS012",
      full_name: "Nandini Kulkarni",
      email: "nandini.kulkarni@aitm.edu.in",
      department_code: "CSE",
      semester_number: 6,
      section_name: "C",
      batch_year: 2025,
      phone: "+91 9876543211",
      password: "Student@2026!",
    },
  ],
  timetable: [
    {
      department_code: "CSE",
      semester_number: 6,
      section_name: "A",
      day_of_week: "Monday",
      period_number: 1,
      start_time: "09:00",
      end_time: "10:00",
      room: "Block A · 104",
      slot_kind: "class",
      subject_code: "CS601",
      subject_name: "Machine Learning",
      credits: 4,
      teacher_employee_code: "FAC001",
      teacher_name: "Dr. Priya Nair",
      teacher_email: "priya.nair@aitm.edu.in",
      tone: "indigo",
    },
    {
      department_code: "CSE",
      semester_number: 6,
      section_name: "A",
      day_of_week: "Monday",
      period_number: 2,
      start_time: "10:00",
      end_time: "11:00",
      room: "Lab 2 · Block C",
      slot_kind: "lab",
      subject_code: "CS602",
      subject_name: "Cloud Computing",
      credits: 3,
      teacher_employee_code: "FAC002",
      teacher_name: "Prof. Arjun Rao",
      teacher_email: "arjun.rao@aitm.edu.in",
      tone: "teal",
    },
  ],
  notices: [
    {
      title: "Internal Assessment II Timetable",
      category: "Examinations",
      priority: "Important",
      audience_scope: "department",
      department_code: "CSE",
      audience_label: "CSE Department · All Semesters",
      summary:
        "Second internal assessments will be conducted from December 18 to December 21 across Block A and Block B.",
      action_required: "Collect your lab hall tickets from the department office by December 15.",
      published_date: "2026-12-06",
    },
    {
      title: "Winter Campus Shuttle Schedule",
      category: "Campus",
      priority: "Standard",
      audience_scope: "all",
      audience_label: "All students",
      summary:
        "Morning and evening campus shuttle buses will operate on extended schedules during exam week.",
      action_required: "Carry your college ID card when boarding.",
      published_date: "2026-12-06",
    },
  ],
  events: [
    {
      title: "AI Systems Symposium 2026",
      category: "Technical",
      event_date: "2026-12-24",
      time_label: "10:00 AM – 4:00 PM",
      venue: "Main Auditorium",
      organizer: "Department of Computer Science & Engineering",
      description:
        "Industry speakers and student project showcases covering applied machine learning and cloud architectures.",
      registration_details:
        "Register online with your USN; e-certificates provided to participants.",
      max_capacity: 200,
      tone: "indigo",
    },
  ],
};

export function downloadSampleJson(kind: JsonUploadKind) {
  const content = JSON.stringify(SAMPLE_JSON_TEMPLATES[kind], null, 2);
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `pulse-${kind}-template.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

const VALID_DAYS = new Set(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
const VALID_KINDS = new Set(["class", "lab", "break"]);

export function validateJsonUploadRows(
  kind: JsonUploadKind,
  parsed: unknown,
  existing: {
    students?: StudentWithDetails[];
    timetable?: TimetableSlotWithDetails[];
    notices?: NoticeRow[];
    events?: EventRow[];
  },
): { rows: JsonPreviewRow[]; fatalError: string | null } {
  if (!Array.isArray(parsed)) {
    return { rows: [], fatalError: "JSON root must be an array of records." };
  }
  if (parsed.length === 0) {
    return { rows: [], fatalError: "JSON array is empty. Add at least one record." };
  }

  const rows: JsonPreviewRow[] = [];

  if (kind === "students") {
    const existingUsns = new Set((existing.students ?? []).map((s) => s.usn.toUpperCase()));
    const existingEmails = new Set((existing.students ?? []).map((s) => s.email.toLowerCase()));
    const seenUsns = new Set<string>();
    const seenEmails = new Set<string>();

    parsed.forEach((entry, idx) => {
      const rec = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
      const usn = String(rec["usn"] ?? "")
        .trim()
        .toUpperCase();
      const name = String(rec["full_name"] ?? rec["name"] ?? "").trim();
      const email = String(rec["email"] ?? (usn ? `${usn.toLowerCase()}@aitm.edu.in` : ""))
        .trim()
        .toLowerCase();
      const dept = String(rec["department_code"] ?? rec["department"] ?? "CSE")
        .trim()
        .toUpperCase();
      const sem = Number(rec["semester_number"] ?? rec["semester"] ?? 6);
      const sec = String(rec["section_name"] ?? rec["section"] ?? "C")
        .trim()
        .toUpperCase();

      let status: JsonPreviewRow["status"] = "valid";
      let message = "Ready to register";

      if (!usn || !/^[A-Z0-9]{5,24}$/.test(usn)) {
        status = "invalid";
        message = "Invalid USN (5–24 alphanumeric characters)";
      } else if (name.length < 2) {
        status = "invalid";
        message = "Missing student full_name";
      } else if (!email.includes("@")) {
        status = "invalid";
        message = "Invalid email address";
      } else if (!Number.isInteger(sem) || sem < 1 || sem > 8) {
        status = "invalid";
        message = "semester_number must be 1–8";
      } else if (seenUsns.has(usn) || seenEmails.has(email)) {
        status = "duplicate";
        message = "Duplicate USN/email inside JSON file";
      } else if (existingUsns.has(usn) || existingEmails.has(email)) {
        status = "duplicate";
        message = "Already registered in database";
      }

      if (usn) seenUsns.add(usn);
      if (email) seenEmails.add(email);

      rows.push({
        rowIndex: idx + 1,
        summary: `${usn || "No USN"} · ${name || "Unnamed"}`,
        detail: `${dept} · Sem ${Number.isFinite(sem) ? sem : "?"} · Sec ${sec} · ${email}`,
        status,
        message,
        raw: rec,
      });
    });
  } else if (kind === "timetable") {
    const existingKeys = new Set(
      (existing.timetable ?? []).map((t) => {
        const dept = t.sections?.departments?.code ?? "";
        const sec = t.sections?.name ?? "";
        return `${dept}|${sec}|${t.day_of_week}|${t.start_time.slice(0, 5)}`;
      }),
    );
    const seenKeys = new Set<string>();

    parsed.forEach((entry, idx) => {
      const rec = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
      const dept = String(rec["department_code"] ?? "CSE")
        .trim()
        .toUpperCase();
      const sec = String(rec["section_name"] ?? "C")
        .trim()
        .toUpperCase();
      const day = String(rec["day_of_week"] ?? "").trim();
      const start = String(rec["start_time"] ?? "")
        .trim()
        .slice(0, 5);
      const end = String(rec["end_time"] ?? "")
        .trim()
        .slice(0, 5);
      const kindVal = String(rec["slot_kind"] ?? "class")
        .trim()
        .toLowerCase();
      const subCode = String(rec["subject_code"] ?? "")
        .trim()
        .toUpperCase();
      const subName = String(rec["subject_name"] ?? subCode).trim();
      const room = String(rec["room"] ?? "TBA").trim();

      const key = `${dept}|${sec}|${day}|${start}`;
      let status: JsonPreviewRow["status"] = "valid";
      let message = "Ready to schedule";

      if (!VALID_DAYS.has(day)) {
        status = "invalid";
        message = "day_of_week must be Monday–Saturday";
      } else if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end) || end <= start) {
        status = "invalid";
        message = "Valid HH:MM start_time and end_time (> start) required";
      } else if (!VALID_KINDS.has(kindVal)) {
        status = "invalid";
        message = "slot_kind must be class, lab, or break";
      } else if (kindVal !== "break" && (!subCode || !subName)) {
        status = "invalid";
        message = "Class/lab slots require subject_code and subject_name";
      } else if (seenKeys.has(key)) {
        status = "duplicate";
        message = "Duplicate section/day/start_time inside JSON";
      } else if (existingKeys.has(key)) {
        status = "duplicate";
        message = "Slot already exists in timetable";
      }

      seenKeys.add(key);

      rows.push({
        rowIndex: idx + 1,
        summary:
          kindVal === "break"
            ? `${day} ${start}–${end} · Break`
            : `${day} ${start}–${end} · ${subCode} ${subName}`,
        detail: `${dept} Sec ${sec} · ${room}`,
        status,
        message,
        raw: rec,
      });
    });
  } else if (kind === "notices") {
    const existingKeys = new Set(
      (existing.notices ?? []).map((n) => `${n.title.trim().toLowerCase()}|${n.published_date}`),
    );
    const seenKeys = new Set<string>();

    parsed.forEach((entry, idx) => {
      const rec = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
      const title = String(rec["title"] ?? "").trim();
      const summary = String(rec["summary"] ?? "").trim();
      const pubDate = String(rec["published_date"] ?? new Date().toISOString().slice(0, 10)).trim();
      const scope = String(rec["audience_scope"] ?? "all")
        .trim()
        .toLowerCase();

      const key = `${title.toLowerCase()}|${pubDate}`;
      let status: JsonPreviewRow["status"] = "valid";
      let message = "Ready to publish";

      if (title.length < 2) {
        status = "invalid";
        message = "Title is required";
      } else if (summary.length < 4) {
        status = "invalid";
        message = "Summary must be at least 4 characters";
      } else if (!["all", "department", "section"].includes(scope)) {
        status = "invalid";
        message = "audience_scope must be all, department, or section";
      } else if (seenKeys.has(key)) {
        status = "duplicate";
        message = "Duplicate notice in JSON";
      } else if (existingKeys.has(key)) {
        status = "duplicate";
        message = "Notice with same title & date already exists";
      }

      seenKeys.add(key);

      rows.push({
        rowIndex: idx + 1,
        summary: title || "Untitled notice",
        detail: `${String(rec["category"] ?? "Academic")} · ${scope} · ${pubDate}`,
        status,
        message,
        raw: rec,
      });
    });
  } else {
    const existingKeys = new Set(
      (existing.events ?? []).map((e) => `${e.title.trim().toLowerCase()}|${e.event_date}`),
    );
    const seenKeys = new Set<string>();

    parsed.forEach((entry, idx) => {
      const rec = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
      const title = String(rec["title"] ?? "").trim();
      const eventDate = String(rec["event_date"] ?? rec["date"] ?? "").trim();
      const venue = String(rec["venue"] ?? "").trim();

      const key = `${title.toLowerCase()}|${eventDate}`;
      let status: JsonPreviewRow["status"] = "valid";
      let message = "Ready to publish";

      if (title.length < 2) {
        status = "invalid";
        message = "Event title is required";
      } else if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
        status = "invalid";
        message = "event_date must be YYYY-MM-DD";
      } else if (!venue) {
        status = "invalid";
        message = "Venue is required";
      } else if (seenKeys.has(key)) {
        status = "duplicate";
        message = "Duplicate event in JSON";
      } else if (existingKeys.has(key)) {
        status = "duplicate";
        message = "Event with same title & date already exists";
      }

      seenKeys.add(key);

      rows.push({
        rowIndex: idx + 1,
        summary: title || "Untitled event",
        detail: `${eventDate} · ${venue || "No venue"}`,
        status,
        message,
        raw: rec,
      });
    });
  }

  return { rows, fatalError: null };
}
