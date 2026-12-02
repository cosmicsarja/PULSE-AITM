export type DemoRole = "Student" | "Faculty" | "Admin";

export type Tone = "indigo" | "teal" | "amber" | "rose" | "blue" | "green";

export interface ScheduleItem {
  id: string;
  start: string;
  end: string;
  subject: string;
  code: string;
  faculty: string;
  room: string;
  tone: Tone;
  kind?: "class" | "break";
}

export interface SubjectRecord {
  id: string;
  name: string;
  code: string;
  faculty: string;
  credits: number;
  semester: string;
  description: string;
  attendance: number;
  grade: string;
  tone: Tone;
}

export interface AssignmentRecord {
  id: string;
  title: string;
  subject: string;
  faculty: string;
  due: string;
  priority: "High" | "Medium" | "Low";
  status: "Pending" | "Completed" | "Overdue";
  description: string;
}

export interface NoticeRecord {
  id: string;
  title: string;
  category: string;
  date: string;
  priority: "Important" | "Standard";
  audience: string;
  summary: string;
  action: string;
}

export interface EventRecord {
  id: string;
  title: string;
  category: string;
  date: string;
  time: string;
  venue: string;
  organizer: string;
  description: string;
  tone: Tone;
  attendees: number;
}

export interface IssueRecord {
  id: string;
  title: string;
  category: string;
  location: string;
  date: string;
  status: "Submitted" | "Under Review" | "In Progress" | "Resolved";
  priority: "High" | "Medium" | "Low";
  description: string;
}

export interface NotificationRecord {
  id: string;
  title: string;
  description: string;
  time: string;
  type: "notice" | "assignment" | "event" | "issue";
  unread: boolean;
}

export const todaySchedule: ScheduleItem[] = [
  {
    id: "cls-1",
    start: "09:00",
    end: "10:00",
    subject: "Machine Learning",
    code: "CS601",
    faculty: "Dr. Priya Nair",
    room: "Block B · 302",
    tone: "indigo",
  },
  {
    id: "cls-2",
    start: "10:00",
    end: "11:00",
    subject: "Cloud Computing",
    code: "CS602",
    faculty: "Prof. Arjun Rao",
    room: "Lab 2 · Block C",
    tone: "teal",
  },
  { id: "break-1", start: "11:00", end: "11:20", subject: "Morning break", code: "", faculty: "", room: "Courtyard", tone: "amber", kind: "break" },
  {
    id: "cls-3",
    start: "11:20",
    end: "12:20",
    subject: "Software Engineering",
    code: "CS603",
    faculty: "Dr. Kavita Menon",
    room: "Block A · 205",
    tone: "rose",
  },
  {
    id: "cls-4",
    start: "13:20",
    end: "14:20",
    subject: "Computer Networks",
    code: "CS604",
    faculty: "Prof. Imran Sheikh",
    room: "Block B · 118",
    tone: "blue",
  },
  {
    id: "cls-5",
    start: "14:20",
    end: "15:20",
    subject: "Project Studio",
    code: "CS690",
    faculty: "Dr. Priya Nair",
    room: "Innovation Hub",
    tone: "green",
  },
];

function scheduleItem(index: number): ScheduleItem {
  const item = todaySchedule[index];
  if (!item) throw new Error("Missing demo timetable entry.");
  return item;
}

export const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export const weeklyTimetable: Record<(typeof weekdays)[number], ScheduleItem[]> = {
  Monday: todaySchedule,
  Tuesday: [
    { ...scheduleItem(1), id: "tue-1", start: "09:00", end: "10:00" },
    { ...scheduleItem(2), id: "tue-2", start: "10:00", end: "11:00" },
    { ...scheduleItem(4), id: "tue-3", start: "11:20", end: "12:20" },
    { ...scheduleItem(0), id: "tue-4", start: "13:20", end: "14:20" },
  ],
  Wednesday: [
    { ...scheduleItem(0), id: "wed-1" },
    { ...scheduleItem(4), id: "wed-2", start: "10:00", end: "11:00" },
    { ...scheduleItem(1), id: "wed-3", start: "11:20", end: "12:20" },
    { ...scheduleItem(3), id: "wed-4", start: "13:20", end: "14:20" },
  ],
  Thursday: [
    { ...scheduleItem(3), id: "thu-1" },
    { ...scheduleItem(2), id: "thu-2", start: "10:00", end: "11:00" },
    { ...scheduleItem(0), id: "thu-3", start: "11:20", end: "12:20" },
    { ...scheduleItem(4), id: "thu-4", start: "13:20", end: "14:20" },
  ],
  Friday: [
    { ...scheduleItem(4), id: "fri-1" },
    { ...scheduleItem(1), id: "fri-2", start: "10:00", end: "11:00" },
    { ...scheduleItem(3), id: "fri-3", start: "11:20", end: "12:20" },
    { ...scheduleItem(2), id: "fri-4", start: "13:20", end: "14:20" },
  ],
  Saturday: [
    { ...scheduleItem(2), id: "sat-1", start: "09:00", end: "10:00" },
    { ...scheduleItem(0), id: "sat-2", start: "10:00", end: "11:00" },
    { ...scheduleItem(4), id: "sat-3", start: "11:20", end: "12:20" },
  ],
};

export const subjects: SubjectRecord[] = [
  { id: "CS601", name: "Machine Learning", code: "CS601", faculty: "Dr. Priya Nair", credits: 4, semester: "Semester 6", description: "Build a strong foundation in supervised learning, neural networks, and applied model evaluation.", attendance: 92, grade: "A", tone: "indigo" },
  { id: "CS602", name: "Cloud Computing", code: "CS602", faculty: "Prof. Arjun Rao", credits: 3, semester: "Semester 6", description: "Explore distributed systems, cloud architecture, deployment, and modern infrastructure patterns.", attendance: 86, grade: "A−", tone: "teal" },
  { id: "CS603", name: "Software Engineering", code: "CS603", faculty: "Dr. Kavita Menon", credits: 3, semester: "Semester 6", description: "Turn product ideas into dependable software through design, testing, and agile delivery.", attendance: 78, grade: "B+", tone: "rose" },
  { id: "CS604", name: "Computer Networks", code: "CS604", faculty: "Prof. Imran Sheikh", credits: 4, semester: "Semester 6", description: "Understand network protocols, routing, security, and the systems that connect the world.", attendance: 84, grade: "A−", tone: "blue" },
  { id: "CS605", name: "Data Visualization", code: "CS605", faculty: "Dr. Meera Joshi", credits: 3, semester: "Semester 6", description: "Communicate insight through visual encoding, interaction, and thoughtful dashboard design.", attendance: 95, grade: "A", tone: "green" },
  { id: "CS690", name: "Project Studio", code: "CS690", faculty: "Dr. Priya Nair", credits: 2, semester: "Semester 6", description: "A collaborative studio for prototyping and presenting an interdisciplinary capstone.", attendance: 89, grade: "A", tone: "amber" },
];

export const assignments: AssignmentRecord[] = [
  { id: "AS-204", title: "Neural network mini-project", subject: "Machine Learning", faculty: "Dr. Priya Nair", due: "Dec 04, 2026", priority: "High", status: "Pending", description: "Train and evaluate a compact classifier on the provided image dataset. Submit a short report with model choices, metrics, and error analysis." },
  { id: "AS-198", title: "Cloud deployment lab", subject: "Cloud Computing", faculty: "Prof. Arjun Rao", due: "Dec 06, 2026", priority: "Medium", status: "Pending", description: "Deploy a containerised service, document the architecture, and include a working health-check endpoint in the lab report." },
  { id: "AS-191", title: "Sequence diagram review", subject: "Software Engineering", faculty: "Dr. Kavita Menon", due: "Nov 29, 2026", priority: "High", status: "Overdue", description: "Model the checkout flow as a sequence diagram and annotate the main failure paths and recovery behaviour." },
  { id: "AS-186", title: "Routing protocol worksheet", subject: "Computer Networks", faculty: "Prof. Imran Sheikh", due: "Dec 01, 2026", priority: "Low", status: "Completed", description: "Compare link-state and distance-vector routing using the sample topology from this week’s seminar." },
  { id: "AS-180", title: "Dashboard critique", subject: "Data Visualization", faculty: "Dr. Meera Joshi", due: "Dec 10, 2026", priority: "Medium", status: "Pending", description: "Review a public data dashboard and write a one-page critique of its hierarchy, scale choices, and accessibility." },
];

export const notices: NoticeRecord[] = [
  { id: "NT-041", title: "End-semester examination schedule", category: "Examinations", date: "Dec 02, 2026", priority: "Important", audience: "All Semester 6 students", summary: "The tentative examination calendar is now available for review. Check your subject dates and report clashes to the academic office.", action: "Review the schedule and report any clash by December 5." },
  { id: "NT-039", title: "Project studio review slots", category: "Academic", date: "Dec 01, 2026", priority: "Important", audience: "CSE · Section C", summary: "Capstone review slots are open for teams to reserve. Each group will have a 12-minute presentation and 8 minutes of discussion.", action: "Choose a slot before December 6." },
  { id: "NT-036", title: "Library extended hours", category: "Campus", date: "Nov 30, 2026", priority: "Standard", audience: "All students", summary: "The central library will remain open until 10 PM during the examination preparation period.", action: "Bring your campus ID for entry after 7 PM." },
  { id: "NT-031", title: "Scholarship renewal window", category: "Student services", date: "Nov 26, 2026", priority: "Standard", audience: "Eligible students", summary: "The scholarship renewal portal will accept applications through the student services desk this week.", action: "Prepare your current semester results and bank details." },
];

export const events: EventRecord[] = [
  { id: "EV-208", title: "Build / Break / Repeat", category: "Hackathon", date: "Dec 07, 2026", time: "9:00 AM – 6:00 PM", venue: "Innovation Hub", organizer: "Pulse Coding Club", description: "A one-day campus build sprint for teams ready to turn a small idea into a working prototype.", tone: "indigo", attendees: 124 },
  { id: "EV-205", title: "Designing with Data", category: "Workshop", date: "Dec 09, 2026", time: "2:00 PM – 4:00 PM", venue: "Seminar Hall 2", organizer: "CSE Department", description: "An interactive workshop on visual storytelling, accessible charts, and choosing the right measure.", tone: "teal", attendees: 68 },
  { id: "EV-201", title: "Campus Open Mic", category: "Culture", date: "Dec 12, 2026", time: "5:30 PM – 8:00 PM", venue: "Amphitheatre", organizer: "Student Council", description: "An easygoing evening for music, poetry, stand-up, and the people who make campus feel like home.", tone: "rose", attendees: 214 },
  { id: "EV-197", title: "Cloud Native Lab", category: "Technical", date: "Dec 15, 2026", time: "10:00 AM – 1:00 PM", venue: "Computer Lab 2", organizer: "Cloud Community", description: "Get hands-on with containers, deployment workflows, and the foundations of cloud-native apps.", tone: "blue", attendees: 45 },
];

export const initialIssues: IssueRecord[] = [
  { id: "PUL-2408", title: "Wi-Fi drops in the north library wing", category: "Wi-Fi connectivity", location: "Central Library · Level 2", date: "Dec 01, 2026", status: "In Progress", priority: "Medium", description: "The connection drops every few minutes near the group study tables. Several students are unable to join online lectures." },
  { id: "PUL-2391", title: "Water dispenser needs attention", category: "Water supply", location: "Block B · Level 3", date: "Nov 28, 2026", status: "Under Review", priority: "Low", description: "The dispenser has been out of service since yesterday afternoon." },
  { id: "PUL-2354", title: "Projector flickers during lectures", category: "Electrical", location: "Block A · Room 205", date: "Nov 24, 2026", status: "Resolved", priority: "Medium", description: "The projector used to flicker when switched to HDMI. The support team replaced the cable." },
];

export const initialNotifications: NotificationRecord[] = [
  { id: "N-01", title: "Examination schedule posted", description: "A new schedule is available for Semester 6.", time: "12 min ago", type: "notice", unread: true },
  { id: "N-02", title: "Project studio review", description: "Reserve your capstone review slot by Dec 6.", time: "1 hr ago", type: "assignment", unread: true },
  { id: "N-03", title: "Build / Break / Repeat", description: "Registration is open for the campus hackathon.", time: "3 hrs ago", type: "event", unread: true },
  { id: "N-04", title: "Issue update · PUL-2408", description: "Your Wi-Fi report is now in progress.", time: "Yesterday", type: "issue", unread: false },
];

export const faculty = [
  { name: "Dr. Priya Nair", department: "Computer Science", designation: "Associate Professor", email: "priya.nair@aitm.edu.in", office: "Block B · 410", subjects: ["Machine Learning", "Project Studio"] },
  { name: "Prof. Arjun Rao", department: "Computer Science", designation: "Assistant Professor", email: "arjun.rao@aitm.edu.in", office: "Block C · 208", subjects: ["Cloud Computing"] },
  { name: "Dr. Kavita Menon", department: "Computer Science", designation: "Associate Professor", email: "kavita.menon@aitm.edu.in", office: "Block A · 312", subjects: ["Software Engineering"] },
  { name: "Prof. Imran Sheikh", department: "Computer Science", designation: "Assistant Professor", email: "imran.sheikh@aitm.edu.in", office: "Block B · 226", subjects: ["Computer Networks"] },
  { name: "Dr. Meera Joshi", department: "Information Science", designation: "Assistant Professor", email: "meera.joshi@aitm.edu.in", office: "Block A · 118", subjects: ["Data Visualization"] },
];