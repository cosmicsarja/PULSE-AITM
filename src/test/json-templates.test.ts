import { describe, expect, it } from "vitest";

import { initialsFor, normalizeTone } from "@/lib/erp-types";
import { SAMPLE_JSON_TEMPLATES, validateJsonUploadRows } from "@/lib/json-templates";

describe("ERP helpers", () => {
  it("computes initials cleanly", () => {
    expect(initialsFor("Shivprasad Desai")).toBe("SD");
    expect(initialsFor("Dr. Priya Nair")).toBe("DN");
    expect(initialsFor("")).toBe("PU");
  });

  it("normalizes tone values safely", () => {
    expect(normalizeTone("teal")).toBe("teal");
    expect(normalizeTone("unknown")).toBe("indigo");
  });
});

describe("JSON Upload Automation validation", () => {
  it("validates sample student JSON and detects duplicate USNs", () => {
    const sample = SAMPLE_JSON_TEMPLATES.students;
    const validRun = validateJsonUploadRows("students", sample, { students: [] });
    expect(validRun.fatalError).toBeNull();
    expect(validRun.rows.every((r) => r.status === "valid")).toBe(true);

    const dupPayload = [sample[0], sample[0]];
    const dupRun = validateJsonUploadRows("students", dupPayload, { students: [] });
    expect(dupRun.rows[0]?.status).toBe("valid");
    expect(dupRun.rows[1]?.status).toBe("duplicate");
  });

  it("catches invalid timetable time ranges and invalid days", () => {
    const badTimetable = [
      {
        department_code: "CSE",
        semester_number: 6,
        section_name: "C",
        day_of_week: "Funday",
        start_time: "10:00",
        end_time: "09:00",
        slot_kind: "class",
        subject_code: "CS601",
        subject_name: "ML",
      },
    ];
    const res = validateJsonUploadRows("timetable", badTimetable, {});
    expect(res.rows[0]?.status).toBe("invalid");
  });

  it("validates sample notices and events cleanly", () => {
    const noticeRes = validateJsonUploadRows("notices", SAMPLE_JSON_TEMPLATES.notices, {
      notices: [],
    });
    expect(noticeRes.fatalError).toBeNull();
    expect(noticeRes.rows.every((r) => r.status === "valid")).toBe(true);

    const eventRes = validateJsonUploadRows("events", SAMPLE_JSON_TEMPLATES.events, { events: [] });
    expect(eventRes.fatalError).toBeNull();
    expect(eventRes.rows.every((r) => r.status === "valid")).toBe(true);
  });
});
