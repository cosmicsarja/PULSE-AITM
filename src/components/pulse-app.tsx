import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Cloud,
  Copy,
  FileText,
  Filter,
  GraduationCap,
  Lightbulb,
  ListChecks,
  LoaderCircle,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
  Users,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  assignments as demoAssignments,
  events as demoEvents,
  faculty,
  initialIssues,
  initialNotifications,
  notices as demoNotices,
  subjects,
  todaySchedule,
  weekdays,
  weeklyTimetable,
  type AssignmentRecord,
  type DemoRole,
  type EventRecord,
  type IssueRecord,
  type NotificationRecord,
  type NoticeRecord,
  type ScheduleItem,
  type Tone,
} from "@/data/mock-data";
import { cn } from "@/lib/utils";

type PageId =
  | "overview"
  | "my-day"
  | "timetable"
  | "subjects"
  | "notices"
  | "assistant"
  | "assignments"
  | "attendance"
  | "issues"
  | "events"
  | "settings"
  | "admin"
  | "login";

type ThemeMode = "light" | "dark";

interface PulseState {
  role: DemoRole;
  setRole: (role: DemoRole) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  assignments: AssignmentRecord[];
  setAssignments: Dispatch<SetStateAction<AssignmentRecord[]>>;
  notices: NoticeRecord[];
  setNotices: Dispatch<SetStateAction<NoticeRecord[]>>;
  issues: IssueRecord[];
  setIssues: Dispatch<SetStateAction<IssueRecord[]>>;
  events: EventRecord[];
  setEvents: Dispatch<SetStateAction<EventRecord[]>>;
  notifications: NotificationRecord[];
  setNotifications: Dispatch<SetStateAction<NotificationRecord[]>>;
}

const navigation = [
  { id: "overview", label: "Overview", path: "/", icon: Activity },
  { id: "my-day", label: "My day", path: "/my-day", icon: Clock3 },
  { id: "timetable", label: "Timetable", path: "/timetable", icon: CalendarDays },
  { id: "subjects", label: "Subjects & faculty", path: "/subjects", icon: BookOpen },
  { id: "notices", label: "Notices", path: "/notices", icon: FileText },
  { id: "assistant", label: "PULSE AI", path: "/assistant", icon: Sparkles },
  { id: "assignments", label: "Assignments", path: "/assignments", icon: ListChecks },
  { id: "attendance", label: "Attendance", path: "/attendance", icon: ClipboardCheck },
  { id: "issues", label: "Campus issues", path: "/issues", icon: Wifi },
  { id: "events", label: "Events", path: "/events", icon: Zap },
  { id: "settings", label: "Settings", path: "/settings", icon: Settings2 },
] as const;

const pageTitles: Record<PageId, string> = {
  overview: "Overview",
  "my-day": "My day",
  timetable: "Timetable",
  subjects: "Subjects & faculty",
  notices: "Notice intelligence",
  assistant: "Ask PULSE AI",
  assignments: "Assignments",
  attendance: "Attendance",
  issues: "Campus issues",
  events: "Campus events",
  settings: "Settings",
  admin: "Admin dashboard",
  login: "Welcome back",
};

const toneClasses: Record<Tone, string> = {
  indigo: "border-tone-indigo/20 bg-tone-indigo/10 text-tone-indigo",
  teal: "border-tone-teal/20 bg-tone-teal/10 text-tone-teal",
  amber: "border-tone-amber/20 bg-tone-amber/10 text-tone-amber",
  rose: "border-tone-rose/20 bg-tone-rose/10 text-tone-rose",
  blue: "border-tone-blue/20 bg-tone-blue/10 text-tone-blue",
  green: "border-tone-green/20 bg-tone-green/10 text-tone-green",
};

const toneFills: Record<Tone, string> = {
  indigo: "var(--tone-indigo)",
  teal: "var(--tone-teal)",
  amber: "var(--tone-amber)",
  rose: "var(--tone-rose)",
  blue: "var(--tone-blue)",
  green: "var(--tone-green)",
};

const weeklyAttendance = [
  { day: "Mon", attendance: 91, classes: 5 },
  { day: "Tue", attendance: 86, classes: 4 },
  { day: "Wed", attendance: 96, classes: 5 },
  { day: "Thu", attendance: 82, classes: 4 },
  { day: "Fri", attendance: 94, classes: 5 },
  { day: "Sat", attendance: 88, classes: 3 },
];

const monthlyAttendance = [
  { month: "Jul", attendance: 89 },
  { month: "Aug", attendance: 92 },
  { month: "Sep", attendance: 87 },
  { month: "Oct", attendance: 94 },
  { month: "Nov", attendance: 91 },
  { month: "Dec", attendance: 93 },
];

function usePersistentState<T>(key: string, initialValue: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState(initialValue);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved) setValue(JSON.parse(saved) as T);
    } catch {
      toast.error("Saved demo data could not be loaded.");
    }
    setLoaded(true);
  }, [key]);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      toast.error("Your browser could not save this demo change.");
    }
  }, [key, loaded, value]);

  return [value, setValue];
}

export function PulseApp({ page }: { page: PageId }) {
  const [role, setRole] = usePersistentState<DemoRole>("pulse-demo-role", "Student");
  const [theme, setTheme] = usePersistentState<ThemeMode>("pulse-theme", "light");
  const [assignments, setAssignments] = usePersistentState("pulse-assignments", demoAssignments);
  const [notices, setNotices] = usePersistentState("pulse-notices", demoNotices);
  const [issues, setIssues] = usePersistentState("pulse-issues", initialIssues);
  const [events, setEvents] = usePersistentState("pulse-events", demoEvents);
  const [notifications, setNotifications] = usePersistentState("pulse-notifications", initialNotifications);
  const [search, setSearch] = useState("");
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const state: PulseState = {
    role,
    setRole,
    theme,
    setTheme,
    assignments,
    setAssignments,
    notices,
    setNotices,
    issues,
    setIssues,
    events,
    setEvents,
    notifications,
    setNotifications,
  };

  if (page === "login") {
    return <LoginScreen onContinue={setRole} />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground md:flex">
      <aside className="pulse-sidebar hidden w-64 shrink-0 flex-col border-r border-border bg-card md:flex">
        <BrandMark />
        <div className="px-4 pb-3 pt-1">
          <div className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2.5">
            <div className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
              <GraduationCap className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">AITM · CSE</p>
              <p className="truncate text-[11px] text-muted-foreground">Section C · Semester 6</p>
            </div>
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-2" aria-label="Main navigation">
          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Workspace</p>
          <div className="space-y-1">
            {navigation.map((item) => {
              const active = page === item.id;
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  to={item.path}
                  className={cn(
                    "flex min-h-9 items-center gap-3 rounded-md px-2.5 text-[13px] transition-colors",
                    active
                      ? "bg-primary/10 font-semibold text-primary"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  <Icon className="size-[17px] shrink-0" strokeWidth={1.8} />
                  <span>{item.label}</span>
                  {item.id === "notices" && <span className="ml-auto size-1.5 rounded-full bg-tone-rose" />}
                </Link>
              );
            })}
          </div>
          <div className="my-4 border-t border-border" />
          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Campus</p>
          <Link
            to="/admin"
            className={cn(
              "flex min-h-9 items-center gap-3 rounded-md px-2.5 text-[13px] transition-colors",
              page === "admin" ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <ShieldCheck className="size-[17px]" strokeWidth={1.8} />
            Admin dashboard
            <Badge variant="outline" className="ml-auto px-1.5 py-0 text-[9px]">DEMO</Badge>
          </Link>
        </nav>
        <div className="border-t border-border p-3">
          <div className="flex items-center gap-2.5 rounded-md px-2 py-2">
            <div className="grid size-8 shrink-0 place-items-center rounded-full bg-tone-indigo/15 text-xs font-bold text-tone-indigo">SD</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">Shivprasad Desai</p>
              <p className="truncate text-[11px] text-muted-foreground">{role} · Demo profile</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground"
              aria-label="Open settings"
              title="Open settings"
              onClick={() => { window.location.href = "/settings"; }}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <Button
              variant="ghost"
              size="icon"
              className="size-9 md:hidden"
              aria-label="Toggle navigation"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>
            <div className="hidden min-w-0 items-center gap-2 text-sm text-muted-foreground sm:flex">
              <span>Workspace</span><ChevronRight className="size-3.5" />
              <span className="truncate font-medium text-foreground">{pageTitles[page]}</span>
            </div>
            <div className="relative ml-auto flex w-full max-w-[320px] items-center sm:ml-auto">
              <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
              <Input
                aria-label="Search campus"
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                placeholder="Search campus…"
                className="h-9 border-transparent bg-muted/70 pl-9 text-sm shadow-none focus-visible:border-input"
              />
              {search && <SearchResults query={search} onChoose={() => setSearch("")} />}
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-9 shrink-0"
              aria-label="Open notifications"
              onClick={() => setNotificationOpen(true)}
            >
              <Bell className="size-[18px]" />
              {notifications.some((item) => item.unread) && <span className="absolute right-2 top-2 size-2 rounded-full border-2 border-background bg-tone-rose" />}
            </Button>
            <div className="hidden items-center gap-2 border-l border-border pl-3 sm:flex">
              <span className="hidden text-xs text-muted-foreground lg:block">Demo role</span>
              <select
                value={role}
                onChange={(event) => setRole(event.currentTarget.value as DemoRole)}
                aria-label="Select demo role"
                className="h-9 max-w-28 cursor-pointer rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option>Student</option><option>Faculty</option><option>Admin</option>
              </select>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="hidden size-9 shrink-0 sm:inline-flex"
              title={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            >
              {theme === "light" ? <Moon className="size-[18px]" /> : <Sun className="size-[18px]" />}
            </Button>
          </div>
          {mobileMenuOpen && (
            <nav className="grid grid-cols-2 gap-1 border-t border-border bg-card p-3 sm:grid-cols-3 md:hidden" aria-label="Mobile navigation">
              {navigation.map((item) => {
                const Icon = item.icon;
                return <Link key={item.id} to={item.path} onClick={() => setMobileMenuOpen(false)} className={cn("flex items-center gap-2 rounded-md px-2 py-2 text-xs", page === item.id ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-accent")}><Icon className="size-4" /><span className="truncate">{item.label}</span></Link>;
              })}
              <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 rounded-md px-2 py-2 text-xs text-muted-foreground hover:bg-accent"><ShieldCheck className="size-4" />Admin dashboard</Link>
              <Link to="/login" className="flex items-center gap-2 rounded-md px-2 py-2 text-xs text-muted-foreground hover:bg-accent"><LogOut className="size-4" />Sign out</Link>
            </nav>
          )}
        </header>

        <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-[1480px] px-4 pb-24 pt-7 sm:px-6 lg:px-8 lg:pb-10">
          <PageContent page={page} state={state} />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-card/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur md:hidden" aria-label="Mobile bottom navigation">
        {[navigation[0], navigation[2], navigation[6], navigation[9], navigation[10]].map((item) => {
          const Icon = item.icon;
          return <Link key={item.id} to={item.path} className={cn("flex min-h-14 flex-col items-center justify-center gap-1 text-[10px]", page === item.id ? "font-semibold text-primary" : "text-muted-foreground")}><Icon className="size-[18px]" /><span className="max-w-full truncate">{item.id === "assignments" ? "Tasks" : item.id === "settings" ? "Settings" : item.label}</span></Link>;
        })}
      </nav>

      <NotificationCenter
        open={notificationOpen}
        onOpenChange={setNotificationOpen}
        notifications={notifications}
        setNotifications={setNotifications}
      />
    </div>
  );
}

function BrandMark() {
  return (
    <Link to="/" className="flex h-[72px] items-center gap-2.5 px-5" aria-label="PULSE 2.0 home">
      <div className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground">
        <Activity className="size-5" strokeWidth={2.2} />
      </div>
      <div>
        <p className="text-[15px] font-bold leading-tight">PULSE <span className="font-medium text-primary">2.0</span></p>
        <p className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Campus, connected</p>
      </div>
    </Link>
  );
}

function SearchResults({ query, onChoose }: { query: string; onChoose: () => void }) {
  const searchItems = [
    ...subjects.map((item) => ({ label: item.name, detail: `${item.code} · ${item.faculty}`, to: "/subjects" as const })),
    ...demoAssignments.map((item) => ({ label: item.title, detail: `${item.subject} · Due ${item.due}`, to: "/assignments" as const })),
    ...demoNotices.map((item) => ({ label: item.title, detail: `${item.category} · ${item.date}`, to: "/notices" as const })),
    ...demoEvents.map((item) => ({ label: item.title, detail: `${item.category} · ${item.date}`, to: "/events" as const })),
  ];
  const results = searchItems.filter((item) => `${item.label} ${item.detail}`.toLowerCase().includes(query.toLowerCase())).slice(0, 5);
  return (
    <div className="absolute right-0 top-11 z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-md border border-border bg-popover shadow-lg">
      <p className="border-b border-border px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Campus results</p>
      {results.length ? results.map((item) => <Link key={`${item.to}-${item.label}`} to={item.to} onClick={onChoose} className="block border-b border-border/70 px-3 py-2.5 last:border-0 hover:bg-accent"><p className="text-xs font-medium">{item.label}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{item.detail}</p></Link>) : <p className="px-3 py-5 text-center text-xs text-muted-foreground">No campus results found.</p>}
    </div>
  );
}

function PageContent({ page, state }: { page: PageId; state: PulseState }) {
  switch (page) {
    case "overview": return <Overview state={state} />;
    case "my-day": return <MyDay />;
    case "timetable": return <Timetable />;
    case "subjects": return <SubjectsDirectory />;
    case "notices": return <NoticeIntelligence state={state} />;
    case "assistant": return <Assistant />;
    case "assignments": return <AssignmentsPage state={state} />;
    case "attendance": return <AttendancePage />;
    case "issues": return <IssuesPage state={state} />;
    case "events": return <EventsPage state={state} />;
    case "settings": return <SettingsPage state={state} />;
    case "admin": return <AdminPage state={state} />;
    default: return <Overview state={state} />;
  }
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        {eyebrow && <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold leading-tight tracking-normal sm:text-[28px]">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

function SectionTitle({ title, detail, action }: { title: string; detail?: string; action?: React.ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">{title}</h2>{detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}</div>{action}</div>;
}

function MetricCard({ label, value, change, icon: Icon, tone, helper }: { label: string; value: string; change: string; icon: typeof Activity; tone: Tone; helper: string }) {
  return (
    <Card className="rounded-lg border-border/80 bg-card p-4 shadow-none sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="text-xs font-medium text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p></div>
        <div className={cn("grid size-9 shrink-0 place-items-center rounded-md border", toneClasses[tone])}><Icon className="size-[17px]" strokeWidth={1.9} /></div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-2 text-[11px]"><span className="flex items-center gap-1 font-medium text-success"><ArrowUpRight className="size-3.5" />{change}</span><span className="truncate text-muted-foreground">{helper}</span></div>
    </Card>
  );
}

function Overview({ state }: { state: PulseState }) {
  const pendingCount = state.assignments.filter((item) => item.status !== "Completed").length;
  const unreadCount = state.notifications.filter((item) => item.unread).length;
  return (
    <>
      <PageHeading eyebrow="Wednesday · December 2, 2026" title="Good morning, Shivprasad" description="Here’s what’s happening on your campus today." action={<Link to="/my-day" className="inline-flex h-9 items-center gap-2 rounded-md border border-input bg-card px-3 text-xs font-medium hover:bg-accent">Open my day<ArrowRight className="size-3.5" /></Link>} />
      <div className="mb-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Attendance" value="88.4%" change="2.6%" helper="above your target" tone="green" icon={ClipboardCheck} />
        <MetricCard label="Pending work" value={String(pendingCount).padStart(2, "0")} change="2 due soon" helper="next one in 2 days" tone="amber" icon={ListChecks} />
        <MetricCard label="Classes today" value="05" change="Next at 9:00" helper="Block B · Room 302" tone="indigo" icon={CalendarDays} />
        <MetricCard label="New updates" value={String(unreadCount).padStart(2, "0")} change="1 important" helper="exams schedule posted" tone="rose" icon={Bell} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.9fr)]">
        <section>
          <Card className="rounded-lg border-border/80 bg-card p-4 shadow-none sm:p-5">
            <SectionTitle title="Today’s schedule" detail="Wednesday, December 2 · Section C" action={<Link to="/timetable" className="text-xs font-medium text-primary hover:underline">Full timetable <ArrowRight className="ml-1 inline size-3.5" /></Link>} />
            <div className="mt-5 space-y-0">
              {todaySchedule.slice(0, 4).map((item, index) => <ScheduleRow key={item.id} item={item} current={index === 0} />)}
              <button type="button" className="ml-[74px] mt-3 text-xs font-medium text-muted-foreground hover:text-primary" onClick={() => toast.message("Two more classes are scheduled later today.")}>Show 2 more classes</button>
            </div>
          </Card>
          <Card className="mt-5 rounded-lg border-border/80 bg-card p-4 shadow-none sm:p-5">
            <SectionTitle title="Academic pulse" detail="Your learning activity this week" action={<Link to="/attendance" className="text-xs font-medium text-primary hover:underline">View analytics <ArrowRight className="ml-1 inline size-3.5" /></Link>} />
            <div className="grid gap-5 md:grid-cols-[1.3fr_0.7fr]">
              <div className="h-48 min-w-0">
                <ResponsiveContainer width="100%" height="100%"><BarChart data={weeklyAttendance} margin={{ left: -26, right: 4, top: 8 }}><CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} /><YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} /><ChartTooltip cursor={{ fill: "var(--muted)" }} contentStyle={{ background: "var(--popover)", color: "var(--foreground)", borderColor: "var(--border)", borderRadius: 8, fontSize: 12 }} /><Bar dataKey="attendance" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={24} /></BarChart></ResponsiveContainer>
              </div>
              <div className="flex flex-col justify-center border-t border-border pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
                <p className="text-xs text-muted-foreground">Assignments completed</p><p className="mt-1 text-2xl font-semibold">{demoAssignments.filter((item) => item.status === "Completed").length}<span className="text-base font-medium text-muted-foreground"> / {demoAssignments.length}</span></p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full w-[72%] rounded-full bg-tone-teal" /></div>
                <p className="mt-2 text-[11px] text-muted-foreground">Good momentum · 3 due this week</p>
                <Link to="/assignments" className="mt-5 inline-flex items-center gap-1 text-xs font-medium text-primary">Go to assignments <ArrowRight className="size-3.5" /></Link>
              </div>
            </div>
          </Card>
        </section>
        <section className="space-y-5">
          <Card className="rounded-lg border-border/80 bg-card p-4 shadow-none sm:p-5">
            <SectionTitle title="Campus updates" detail="Latest from around AITM" action={<Link to="/notices" className="text-xs font-medium text-primary hover:underline">All notices</Link>} />
            <div className="divide-y divide-border">
              {state.notices.slice(0, 3).map((notice) => <NoticeListRow key={notice.id} notice={notice} />)}
            </div>
          </Card>
          <Card className="rounded-lg border-border/80 bg-card p-4 shadow-none sm:p-5">
            <SectionTitle title="Coming up" detail="Find your next campus moment" action={<Link to="/events" className="text-xs font-medium text-primary hover:underline">All events</Link>} />
            <div className="space-y-3">
              {state.events.slice(0, 2).map((event) => <EventCompact key={event.id} event={event} />)}
            </div>
          </Card>
          <div className="flex items-center gap-3 rounded-lg border border-tone-indigo/20 bg-tone-indigo/5 px-4 py-3.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-md bg-tone-indigo/10 text-tone-indigo"><Sparkles className="size-[18px]" /></div>
            <div className="min-w-0 flex-1"><p className="text-xs font-semibold">Need a hand?</p><p className="mt-0.5 text-[11px] text-muted-foreground">Your campus companion is ready.</p></div>
            <Link to="/assistant" className="text-xs font-semibold text-primary">Ask <ArrowRight className="ml-1 inline size-3.5" /></Link>
          </div>
        </section>
      </div>
    </>
  );
}

function ScheduleRow({ item, current = false }: { item: ScheduleItem; current?: boolean }) {
  if (item.kind === "break") return <div className="flex items-center gap-4 py-2"><span className="w-12 shrink-0 text-[11px] tabular-nums text-muted-foreground">{item.start}</span><div className="flex flex-1 items-center gap-2 border-y border-dashed border-border py-2 text-[11px] text-muted-foreground"><span className="size-1.5 rounded-full bg-tone-amber" />{item.subject}<span className="ml-auto">{item.room}</span></div></div>;
  return (
    <div className="group relative flex gap-4 py-2.5">
      <div className="w-12 shrink-0 pt-0.5 text-right"><p className="text-[11px] font-medium tabular-nums">{item.start}</p><p className="mt-1 text-[10px] tabular-nums text-muted-foreground">{item.end}</p></div>
      <div className={cn("relative min-w-0 flex-1 rounded-md border px-3.5 py-3", toneClasses[item.tone], current && "ring-1 ring-primary/40")}>
        {current && <span className="absolute -left-[7px] top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-card bg-primary" />}
        <div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><p className="truncate text-xs font-semibold">{item.subject}</p><p className="mt-1 truncate text-[10px] opacity-80">{item.faculty} · {item.room}</p></div><Badge variant="outline" className="border-current/20 bg-card/60 px-2 py-0.5 text-[9px] font-medium">{item.code}</Badge></div>
      </div>
    </div>
  );
}

function NoticeListRow({ notice }: { notice: NoticeRecord }) {
  return <div className="flex gap-3 py-3.5 first:pt-1 last:pb-1"><div className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-md border", notice.priority === "Important" ? toneClasses.rose : toneClasses.blue)}><FileText className="size-4" /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><p className="min-w-0 flex-1 truncate text-xs font-semibold">{notice.title}</p>{notice.priority === "Important" && <span className="size-1.5 rounded-full bg-tone-rose" />}</div><p className="mt-1 line-clamp-2 text-[11px] leading-4 text-muted-foreground">{notice.summary}</p><p className="mt-2 text-[10px] text-muted-foreground">{notice.category} · {notice.date}</p></div></div>;
}

function EventCompact({ event }: { event: EventRecord }) {
  return <div className="flex items-center gap-3 rounded-md border border-border/80 p-2.5"><div className={cn("grid size-10 shrink-0 place-items-center rounded-md border", toneClasses[event.tone])}><CalendarDays className="size-[18px]" /></div><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{event.title}</p><p className="mt-1 text-[10px] text-muted-foreground">{event.date} · {event.venue}</p></div><ArrowRight className="size-4 shrink-0 text-muted-foreground" /></div>;
}

function MyDay() {
  const [date, setDate] = useState("2026-12-02");
  const [selectedDay, setSelectedDay] = useState("Wednesday");
  const shiftDate = (offset: number) => {
    const parsed = new Date(`${date}T12:00:00`);
    parsed.setDate(parsed.getDate() + offset);
    setDate(parsed.toISOString().slice(0, 10));
    setSelectedDay(weekdays[(parsed.getDay() + 6) % 7] ?? "Monday");
  };
  return (
    <>
      <PageHeading eyebrow="Your personal schedule" title="Make today yours" description="Your classes, focus time, and deadlines in one clear view." action={<div className="flex items-center gap-1 rounded-md border border-input bg-card p-1"><Button variant="ghost" size="icon" className="size-8" aria-label="Previous day" onClick={() => shiftDate(-1)}><ChevronLeft className="size-4" /></Button><Input type="date" value={date} onChange={(event) => { setDate(event.currentTarget.value); const next = new Date(`${event.currentTarget.value}T12:00:00`); setSelectedDay(weekdays[(next.getDay() + 6) % 7] ?? "Monday"); }} className="h-8 w-[145px] border-0 bg-transparent px-1 text-xs shadow-none" /><Button variant="ghost" size="icon" className="size-8" aria-label="Next day" onClick={() => shiftDate(1)}><ChevronRight className="size-4" /></Button></div>} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.7fr)]">
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-border pb-3"><div><p className="text-xs font-semibold">{selectedDay}, December 2</p><p className="mt-1 text-[11px] text-muted-foreground">A steady day, with room to focus.</p></div><Badge variant="outline" className="text-[10px]">5 classes · 1 deadline</Badge></div>
          <div className="relative space-y-2 before:absolute before:bottom-4 before:left-[57px] before:top-4 before:w-px before:bg-border">
            {todaySchedule.map((item, index) => <div key={item.id} className="relative grid grid-cols-[44px_26px_minmax(0,1fr)] items-start gap-2"><span className="pt-4 text-right text-[10px] font-medium tabular-nums text-muted-foreground">{item.start}</span><div className="relative z-10 mt-[17px] grid size-3 place-items-center rounded-full border-2 border-background bg-primary"><span className="size-1 rounded-full bg-primary-foreground" /></div>{item.kind === "break" ? <div className="border-b border-dashed border-border px-2 py-4 text-xs text-muted-foreground">{item.subject}<span className="float-right text-[10px]">{item.room}</span></div> : <Card className={cn("my-1 rounded-lg border p-3.5 shadow-none", toneClasses[item.tone])}><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold">{item.subject}</p><p className="mt-1 text-[10px] opacity-80">{item.faculty} · {item.room}</p></div><span className="text-[10px] font-medium tabular-nums">{item.start}–{item.end}</span></div>{index === 0 && <p className="mt-3 flex items-center gap-1.5 text-[10px] font-semibold text-tone-indigo"><Clock3 className="size-3.5" />Up next</p>}</Card>}</div>)}
            <div className="grid grid-cols-[44px_26px_minmax(0,1fr)] items-start gap-2"><span className="pt-3 text-right text-[10px] tabular-nums text-muted-foreground">15:20</span><span className="relative z-10 mt-4 size-3 rounded-full border-2 border-background bg-tone-teal" /><div className="rounded-md border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">Open study time <span className="float-right text-[10px]">Library or home</span></div></div>
          </div>
        </section>
        <aside className="space-y-5">
          <Card className="rounded-lg border-border/80 p-4 shadow-none"><SectionTitle title="A few reminders" detail="Things to keep in view" /><div className="space-y-3"><Reminder icon={AlertCircle} tone="amber" title="Neural network mini-project" text="Due Friday · 2 days left" /><Reminder icon={FileText} tone="rose" title="Exam schedule posted" text="Review dates by December 5" /><Reminder icon={Users} tone="teal" title="Project review slots" text="Choose a team time this week" /></div></Card>
          <Card className="rounded-lg border-border/80 p-4 shadow-none"><SectionTitle title="Focus window" detail="Today · 3:30–5:00 PM" /><div className="rounded-md bg-muted/70 p-3"><p className="text-xs font-semibold">Project studio prep</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">A quiet block to polish the team prototype before your upcoming review.</p><Button variant="outline" size="sm" className="mt-3 h-8 text-[11px]" onClick={() => toast.success("Focus block added to your demo day.")}>Add to my day</Button></div></Card>
        </aside>
      </div>
    </>
  );
}

function Reminder({ icon: Icon, tone, title, text }: { icon: typeof Activity; tone: Tone; title: string; text: string }) {
  return <div className="flex gap-2.5"><div className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-md", toneClasses[tone])}><Icon className="size-3.5" /></div><div className="min-w-0"><p className="text-xs font-medium">{title}</p><p className="mt-1 text-[10px] text-muted-foreground">{text}</p></div></div>;
}

function Timetable() {
  const [mode, setMode] = useState<"week" | "day">("week");
  const [day, setDay] = useState<(typeof weekdays)[number]>("Monday");
  const [subjectFilter, setSubjectFilter] = useState("All subjects");
  const [facultyFilter, setFacultyFilter] = useState("All faculty");
  const [editItem, setEditItem] = useState<ScheduleItem | null>(null);
  const filtered = (items: ScheduleItem[]) => items.filter((item) => (subjectFilter === "All subjects" || item.subject === subjectFilter) && (facultyFilter === "All faculty" || item.faculty === facultyFilter));
  return (
    <>
      <PageHeading eyebrow="AITM · Computer Science · Section C" title="Your timetable" description="An editable demo schedule for Semester 6. Changes here stay in this browser." action={<Button variant="outline" size="sm" onClick={() => { setMode(mode === "week" ? "day" : "week"); toast.message(`Showing ${mode === "week" ? "daily" : "weekly"} view.`); }}><CalendarDays className="size-4" />{mode === "week" ? "Daily view" : "Weekly view"}</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2"><select aria-label="Filter by subject" value={subjectFilter} onChange={(event) => setSubjectFilter(event.currentTarget.value)} className="h-9 min-w-[150px] rounded-md border border-input bg-card px-3 text-xs"><option>All subjects</option>{subjects.map((item) => <option key={item.id}>{item.name}</option>)}</select><select aria-label="Filter by faculty" value={facultyFilter} onChange={(event) => setFacultyFilter(event.currentTarget.value)} className="h-9 min-w-[150px] rounded-md border border-input bg-card px-3 text-xs"><option>All faculty</option>{faculty.map((item) => <option key={item.name}>{item.name}</option>)}</select><Badge variant="outline" className="ml-auto gap-1.5 px-2.5 py-1 text-[10px]"><span className="size-1.5 rounded-full bg-tone-amber" />Demo schedule</Badge></div>
      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-border">{weekdays.map((item) => <Button key={item} variant="ghost" size="sm" onClick={() => { setDay(item); setMode("day"); }} className={cn("shrink-0 rounded-none border-b-2 border-transparent px-3 text-xs", day === item ? "border-primary text-primary" : "text-muted-foreground")}>{item.slice(0, 3)}</Button>)}</div>
      {mode === "day" ? <div className="max-w-3xl space-y-2">{filtered(weeklyTimetable[day]).map((item) => <Card key={item.id} className="flex items-center gap-4 rounded-lg border-border/80 p-3 shadow-none"><div className="w-24 shrink-0 text-right"><p className="text-xs font-semibold tabular-nums">{item.start} – {item.end}</p><p className="mt-1 text-[10px] text-muted-foreground">{item.kind === "break" ? "Break" : item.code}</p></div><div className={cn("min-w-0 flex-1 rounded-md border px-3 py-2.5", toneClasses[item.tone])}><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold">{item.subject}</p><p className="mt-1 text-[10px] opacity-80">{item.faculty} · {item.room}</p></div>{item.kind !== "break" && <Button variant="ghost" size="icon" className="size-8" aria-label={`Edit ${item.subject}`} onClick={() => setEditItem(item)}><Settings2 className="size-4" /></Button>}</div></div></Card>)}</div> : <div className="overflow-x-auto rounded-lg border border-border bg-card"><div className="min-w-[760px]"><div className="grid grid-cols-[82px_repeat(6,minmax(0,1fr))] border-b border-border bg-muted/50"><div className="p-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Time</div>{weekdays.map((item) => <div key={item} className="border-l border-border p-3 text-center text-[11px] font-semibold">{item.slice(0, 3)}</div>)}</div>{["09:00", "10:00", "11:20", "13:20", "14:20"].map((time, index) => <div key={time} className="grid min-h-[84px] grid-cols-[82px_repeat(6,minmax(0,1fr))] border-b border-border last:border-0"><div className="px-3 py-3 text-[10px] tabular-nums text-muted-foreground">{time}</div>{weekdays.map((weekday) => { const item = filtered(weeklyTimetable[weekday]).find((slot) => slot.start === time); return <div key={weekday} className="border-l border-border p-1.5">{item ? <button type="button" className={cn("h-full min-h-[68px] w-full rounded-md border p-2 text-left transition-shadow hover:shadow-sm", toneClasses[item.tone])} onClick={() => setEditItem(item)}><p className="line-clamp-2 text-[10px] font-semibold">{item.subject}</p><p className="mt-1 truncate text-[9px] opacity-75">{item.room}</p></button> : index === 2 ? <div className="grid h-full min-h-[68px] place-items-center text-[9px] text-muted-foreground">Break / free</div> : null}</div>; })}</div>)}</div></div>}
      <p className="mt-3 text-[10px] text-muted-foreground">Sample timetable for AITM CSE Section C · Semester 6 · All values are editable demo content.</p>
      <Dialog open={Boolean(editItem)} onOpenChange={(open) => { if (!open) setEditItem(null); }}><DialogContent><DialogHeader><DialogTitle>Edit timetable entry</DialogTitle><DialogDescription>Demo changes are kept on this screen.</DialogDescription></DialogHeader>{editItem && <div className="space-y-3"><Input aria-label="Subject name" value={editItem.subject} onChange={(event) => setEditItem({ ...editItem, subject: event.currentTarget.value })} /><div className="grid grid-cols-2 gap-3"><Input aria-label="Start time" type="time" value={editItem.start} onChange={(event) => setEditItem({ ...editItem, start: event.currentTarget.value })} /><Input aria-label="End time" type="time" value={editItem.end} onChange={(event) => setEditItem({ ...editItem, end: event.currentTarget.value })} /></div><Input aria-label="Classroom" value={editItem.room} onChange={(event) => setEditItem({ ...editItem, room: event.currentTarget.value })} /></div>}<DialogFooter><Button variant="outline" onClick={() => setEditItem(null)}>Cancel</Button><Button onClick={() => { toast.success("Timetable change saved for this demo."); setEditItem(null); }}>Save changes</Button></DialogFooter></DialogContent></Dialog>
    </>
  );
}

function SubjectsDirectory() {
  const [tab, setTab] = useState<"subjects" | "faculty">("subjects");
  const [search, setSearch] = useState("");
  const filteredSubjects = subjects.filter((item) => `${item.name} ${item.code} ${item.faculty}`.toLowerCase().includes(search.toLowerCase()));
  const filteredFaculty = faculty.filter((item) => `${item.name} ${item.department} ${item.subjects.join(" ")}`.toLowerCase().includes(search.toLowerCase()));
  return <>
    <PageHeading eyebrow="Semester 6 · AITM CSE" title="Your learning network" description="Find the people, subjects, and support behind your semester." />
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border"><div className="flex gap-1">{(["subjects", "faculty"] as const).map((value) => <Button key={value} variant="ghost" className={cn("rounded-none border-b-2 border-transparent px-3 text-xs", tab === value ? "border-primary text-primary" : "text-muted-foreground")} onClick={() => setTab(value)}>{value === "subjects" ? "Subjects" : "Faculty"}</Button>)}</div><div className="relative w-full max-w-[280px] pb-2"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.currentTarget.value)} aria-label="Search subjects and faculty" placeholder="Search names, codes…" className="h-9 pl-9" /></div></div>
    {tab === "subjects" ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{filteredSubjects.map((subject) => <Card key={subject.id} className="rounded-lg border-border/80 p-4 shadow-none"><div className="flex items-start justify-between gap-2"><div className={cn("grid size-9 shrink-0 place-items-center rounded-md border", toneClasses[subject.tone])}><BookOpen className="size-4" /></div><Badge variant="outline" className="text-[9px]">{subject.credits} credits</Badge></div><div className="mt-4"><p className="text-sm font-semibold">{subject.name}</p><p className="mt-1 text-[11px] text-muted-foreground">{subject.code} · {subject.semester}</p><p className="mt-3 min-h-10 text-[11px] leading-5 text-muted-foreground">{subject.description}</p></div><div className="mt-4 flex items-center justify-between border-t border-border pt-3"><div className="min-w-0"><p className="text-[10px] text-muted-foreground">Faculty</p><p className="mt-0.5 truncate text-xs font-medium">{subject.faculty}</p></div><div className="text-right"><p className="text-[10px] text-muted-foreground">Attendance</p><p className="mt-0.5 text-xs font-semibold">{subject.attendance}%</p></div></div></Card>)}</div> : <div className="divide-y divide-border border-y border-border">{filteredFaculty.map((person) => <div key={person.email} className="flex flex-wrap items-center gap-3 py-4"><div className="grid size-11 shrink-0 place-items-center rounded-full bg-tone-indigo/10 text-sm font-semibold text-tone-indigo">{person.name.split(" ").slice(-2).map((part) => part[0]).join("")}</div><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{person.name}</p><p className="mt-1 text-[11px] text-muted-foreground">{person.designation} · {person.department}</p><p className="mt-1 text-[10px] text-muted-foreground">Teaches {person.subjects.join(" · ")}</p></div><div className="min-w-0 text-right"><a className="text-xs font-medium text-primary hover:underline" href={`mailto:${person.email}`}>{person.email}</a><p className="mt-1 text-[10px] text-muted-foreground">Office · {person.office}</p></div></div>)}</div>}
  </>;
}

function NoticeIntelligence({ state }: { state: PulseState }) {
  const [noticeText, setNoticeText] = useState("");
  const [fileName, setFileName] = useState("");
  const [analysis, setAnalysis] = useState<NoticeRecord | null>(null);
  const [category, setCategory] = useState("Academic");
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const analyze = () => {
    if (!fileName && noticeText.trim().length < 8) { toast.error("Add notice text or choose a file to analyze."); return; }
    const title = noticeText.trim().split("\n")[0]?.slice(0, 70) || fileName.replace(/\.[^.]+$/, "").replaceAll("_", " ") || "Campus notice uploaded";
    const result: NoticeRecord = { id: `NT-${Date.now().toString().slice(-4)}`, title, category, date: "Dec 02, 2026", priority: "Important", audience: "AITM CSE · Section C", summary: "This demo analysis identifies the key message, the audience affected, and the next step from your uploaded notice. No real AI processing is connected.", action: "Check the original notice for the official deadline and share the key date with your team." };
    setAnalysis(result);
    toast.success("Demo analysis is ready.");
  };
  const acceptFile = (file?: File) => { if (!file) return; setFileName(file.name); if (file.type.startsWith("text/")) void file.text().then(setNoticeText); toast.message(`${file.name} added to this demo workspace.`); };
  const saveNotice = () => { if (!analysis) return; state.setNotices((items) => [analysis, ...items]); toast.success("Notice saved to your history."); setNoticeText(""); setFileName(""); setAnalysis(null); };
  return <>
    <PageHeading eyebrow="Notice intelligence · Demo analysis" title="Make every notice actionable" description="Bring a campus notice into focus: key dates, clear next steps, and the people it affects." action={<Badge variant="outline" className="gap-1.5 text-[10px]"><span className="size-1.5 rounded-full bg-tone-amber" />Demo mode</Badge>} />
    <div className="grid gap-7 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
      <section>
        <Card className="rounded-lg border-border/80 p-5 shadow-none sm:p-6">
          <SectionTitle title="Add a campus notice" detail="PDF, image, or pasted text" />
          <div onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFile(event.dataTransfer.files.item(0) ?? undefined); }} className={cn("mt-4 grid min-h-40 cursor-pointer place-items-center rounded-md border border-dashed px-4 py-6 text-center transition-colors", dragging ? "border-primary bg-primary/5" : "border-border bg-muted/30 hover:bg-muted/50")} onClick={() => fileInput.current?.click()} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") fileInput.current?.click(); }}>
            <input ref={fileInput} type="file" accept=".pdf,image/*,.txt" className="hidden" onChange={(event) => acceptFile(event.currentTarget.files?.item(0) ?? undefined)} />
            <div><div className="mx-auto grid size-10 place-items-center rounded-md bg-primary/10 text-primary"><Upload className="size-[18px]" /></div><p className="mt-3 text-xs font-semibold">Drop a file here, or browse</p><p className="mt-1 text-[10px] text-muted-foreground">PDF, PNG, JPG, or TXT · Up to 10 MB</p>{fileName && <p className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-background px-2.5 py-1.5 text-[10px] font-medium"><FileText className="size-3.5 text-primary" />{fileName}</p>}</div>
          </div>
          <div className="my-4 flex items-center gap-3 text-[10px] text-muted-foreground"><span className="h-px flex-1 bg-border" />OR PASTE THE NOTICE<span className="h-px flex-1 bg-border" /></div>
          <Textarea value={noticeText} onChange={(event) => setNoticeText(event.currentTarget.value)} placeholder="Paste the notice text here…" className="min-h-28 resize-y text-xs leading-5" />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><select aria-label="Notice category" value={category} onChange={(event) => setCategory(event.currentTarget.value)} className="h-9 rounded-md border border-input bg-card px-3 text-xs"><option>Academic</option><option>Examinations</option><option>Campus</option><option>Student services</option><option>Events</option></select><Button onClick={analyze}><Sparkles className="size-4" />Analyze notice</Button></div>
        </Card>
        <div className="mt-4 flex gap-3 rounded-md border border-tone-amber/20 bg-tone-amber/5 p-3.5"><AlertCircle className="mt-0.5 size-4 shrink-0 text-tone-amber" /><p className="text-[11px] leading-5 text-muted-foreground"><span className="font-semibold text-foreground">Demo analysis only.</span> This preview uses a sample response; it does not read or interpret your files with AI. Verify all dates against the original notice.</p></div>
      </section>
      <section>
        <SectionTitle title={analysis ? "Analysis preview" : "Notice history"} detail={analysis ? "Sample insight · verify with source" : `${state.notices.length} notices in this demo`} />
        {analysis ? <Card className="rounded-lg border-border/80 p-5 shadow-none"><div className="flex items-start justify-between gap-3"><div><Badge variant="outline" className="mb-2 text-[9px]">{analysis.category}</Badge><h2 className="text-sm font-semibold">{analysis.title}</h2></div><Badge className="bg-tone-rose text-white">Important</Badge></div><p className="mt-4 text-xs leading-5 text-muted-foreground">{analysis.summary}</p><div className="mt-5 border-t border-border pt-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Suggested next step</p><p className="mt-2 flex gap-2 text-xs leading-5"><Check className="mt-0.5 size-4 shrink-0 text-success" />{analysis.action}</p></div><div className="mt-4 flex items-center gap-2 border-t border-border pt-4 text-[10px] text-muted-foreground"><CalendarDays className="size-3.5" />Key date to verify · December 5</div><Button className="mt-5 w-full" onClick={saveNotice}>Save to notice history</Button></Card> : <div className="divide-y divide-border border-y border-border">{state.notices.map((notice) => <div key={notice.id} className="py-4 first:pt-1"><div className="flex items-center justify-between gap-3"><Badge variant="outline" className="text-[9px]">{notice.category}</Badge><span className="text-[10px] text-muted-foreground">{notice.date}</span></div><p className="mt-2 text-xs font-semibold">{notice.title}</p><p className="mt-1 line-clamp-2 text-[11px] leading-5 text-muted-foreground">{notice.summary}</p></div>)}</div>}
      </section>
    </div>
  </>;
}

interface ChatMessage { id: string; role: "user" | "assistant"; content: string; }

const suggestions = ["What is my next class?", "Which assignments are pending?", "Show my weekly timetable", "What events are coming up?"];

function Assistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: "hello", role: "assistant", content: "Hi Shivprasad — I’m your campus companion. I can help you find classes, deadlines, notices, and campus events. What’s on your mind?" }]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(true);
  const messagesEnd = useRef<HTMLDivElement>(null);
  useEffect(() => { messagesEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, typing]);
  const responseFor = (question: string) => {
    const lower = question.toLowerCase();
    if (lower.includes("class") || lower.includes("timetable")) return `Your next class is Machine Learning (CS601) at 9:00 AM in Block B · Room 302 with Dr. Priya Nair. You have five classes scheduled today.`;
    if (lower.includes("assignment") || lower.includes("deadline")) return `You have ${demoAssignments.filter((item) => item.status === "Pending").length} assignments to finish. Your next deadline is the Neural network mini-project on December 4.`;
    if (lower.includes("notice") || lower.includes("exam")) return "The latest important update is the tentative end-semester examination schedule, posted December 2. Review it and report any clashes by December 5.";
    if (lower.includes("event")) return "Build / Break / Repeat is coming up on December 7 at the Innovation Hub. Registration is open in the Campus events section.";
    if (lower.includes("faculty") || lower.includes("teach")) return "Dr. Priya Nair teaches Machine Learning and Project Studio. You can find faculty offices and contact details in Subjects & faculty.";
    if (lower.includes("attendance")) return "Your demo attendance is 88.4%, with Data Visualization currently your strongest subject. These figures are sample data, not official records.";
    return "I can help with your next class, weekly timetable, pending assignments, campus notices, faculty, and upcoming events. Try one of the suggested questions to explore.";
  };
  const send = (text = input) => {
    const trimmed = text.trim();
    if (!trimmed || typing) return;
    const userMessage: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: trimmed };
    setMessages((items) => [...items, userMessage]);
    setInput("");
    setTyping(true);
    window.setTimeout(() => {
      setMessages((items) => [...items, { id: `a-${Date.now()}`, role: "assistant", content: responseFor(trimmed) }]);
      setTyping(false);
    }, 750);
  };
  return <>
    <PageHeading eyebrow="PULSE AI · Campus companion" title="Ask PULSE AI" description="A calm place to find your way around campus. This assistant uses sample responses only." action={<Badge variant="outline" className="gap-1.5 text-[10px]"><span className="size-1.5 rounded-full bg-tone-teal" />Demo assistant</Badge>} />
    <div className="grid min-h-[580px] overflow-hidden rounded-lg border border-border bg-card lg:grid-cols-[230px_minmax(0,1fr)]">
      <aside className={cn("border-b border-border bg-muted/30 p-4 lg:border-b-0 lg:border-r", !historyOpen && "hidden lg:block")}><Button variant="outline" className="w-full justify-start" onClick={() => { setMessages([{ id: `welcome-${Date.now()}`, role: "assistant", content: "Starting fresh. What would you like to know about campus?" }]); toast.message("New conversation started."); }}><Plus className="size-4" />New conversation</Button><p className="mb-2 mt-6 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Recent</p>{["Today on campus", "Finding my deadlines", "Campus events"].map((title, index) => <button key={title} type="button" className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground" onClick={() => { setMessages([{ id: `hist-${index}`, role: "assistant", content: index === 0 ? "Here’s a quick campus snapshot: five classes today, two assignments due soon, and four new updates." : index === 1 ? "Your nearest deadline is the Neural network mini-project, due December 4." : "Build / Break / Repeat is on December 7 at the Innovation Hub." }]); }}><MessageCircle className="size-3.5 shrink-0" /><span className="truncate">{title}</span></button>)}</aside>
      <section className="flex min-w-0 flex-col"><div className="flex items-center justify-between border-b border-border px-4 py-3"><div className="flex items-center gap-2.5"><div className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground"><Sparkles className="size-4" /></div><div><p className="text-xs font-semibold">PULSE AI</p><p className="text-[10px] text-muted-foreground">Campus companion · demo</p></div></div><div className="flex gap-1"><Button variant="ghost" size="icon" className="size-8 lg:hidden" aria-label="Show chat history" onClick={() => setHistoryOpen(!historyOpen)}><Menu className="size-4" /></Button><Button variant="ghost" size="icon" className="size-8" aria-label="Clear conversation" title="Clear conversation" onClick={() => { setMessages([]); toast.message("Conversation cleared."); }}><X className="size-4" /></Button></div></div>
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">{messages.map((message) => <div key={message.id} className={cn("flex max-w-[90%] gap-2.5", message.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto")}><div className={cn("grid size-7 shrink-0 place-items-center rounded-full", message.role === "user" ? "bg-tone-teal/15 text-tone-teal" : "bg-primary/10 text-primary")}>{message.role === "user" ? <span className="text-[9px] font-bold">SD</span> : <Sparkles className="size-3.5" />}</div><div className={cn("rounded-lg px-3.5 py-3 text-xs leading-5", message.role === "user" ? "bg-primary text-primary-foreground" : "border border-border bg-background")}><p>{message.content}</p>{message.role === "assistant" && <Button variant="ghost" size="sm" className="-ml-2 mt-2 h-7 px-2 text-[10px] text-muted-foreground" onClick={() => { void navigator.clipboard?.writeText(message.content).then(() => toast.success("Response copied."), () => toast.error("Copy is unavailable in this browser.")); }}><Copy className="size-3" />Copy</Button>}</div></div>)}{typing && <div className="flex items-center gap-2.5"><div className="grid size-7 place-items-center rounded-full bg-primary/10 text-primary"><Sparkles className="size-3.5" /></div><div className="flex gap-1 rounded-lg border border-border bg-background px-3.5 py-3"><span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" /></div></div>}<div ref={messagesEnd} /></div>
        {messages.length <= 1 && <div className="flex flex-wrap gap-2 px-4 pb-3 sm:px-6">{suggestions.map((question) => <Button key={question} variant="outline" size="sm" className="h-auto whitespace-normal px-2.5 py-1.5 text-left text-[10px]" onClick={() => send(question)}>{question}</Button>)}</div>}
        <div className="border-t border-border p-3 sm:p-4"><div className="flex items-end gap-2 rounded-md border border-input bg-background p-2"><Textarea value={input} onChange={(event) => setInput(event.currentTarget.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); } }} placeholder="Ask anything about campus…" rows={1} className="max-h-28 min-h-9 resize-none border-0 px-2 py-2 shadow-none focus-visible:ring-0" /><Button size="icon" className="size-9 shrink-0" aria-label="Send message" disabled={!input.trim() || typing} onClick={() => send()}><Send className="size-4" /></Button></div><p className="mt-2 text-center text-[9px] text-muted-foreground">Demo answers may be incomplete. Confirm academic details with your college.</p></div>
      </section></div>
  </>;
}

function AssignmentsPage({ state }: { state: PulseState }) {
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState<AssignmentRecord | null>(null);
  const [submitting, setSubmitting] = useState<AssignmentRecord | null>(null);
  const [submissionNote, setSubmissionNote] = useState("");
  const filtered = state.assignments.filter((item) => filter === "All" || item.status === filter);
  const markComplete = (item: AssignmentRecord) => { state.setAssignments((items) => items.map((record) => record.id === item.id ? { ...record, status: "Completed" } : record)); toast.success("Assignment marked complete."); setSelected(null); };
  const submitWork = () => { if (!submitting) return; state.setAssignments((items) => items.map((record) => record.id === submitting.id ? { ...record, status: "Completed" } : record)); toast.success("Demo submission received."); setSubmitting(null); setSubmissionNote(""); };
  return <>
    <PageHeading eyebrow="Your coursework" title="Assignments, in focus" description="See what’s due, what’s done, and where to put your next hour." action={<Button variant="outline" size="sm" onClick={() => setFilter(filter === "All" ? "Pending" : "All")}><Filter className="size-4" />{filter === "All" ? "Focus on pending" : "Show everything"}</Button>} />
    <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4"><SmallStat label="Total assignments" value={String(state.assignments.length)} icon={ListChecks} /><SmallStat label="Pending" value={String(state.assignments.filter((item) => item.status === "Pending").length)} icon={Clock3} tone="amber" /><SmallStat label="Completed" value={String(state.assignments.filter((item) => item.status === "Completed").length)} icon={CheckCheck} tone="green" /><SmallStat label="Overdue" value={String(state.assignments.filter((item) => item.status === "Overdue").length)} icon={AlertCircle} tone="rose" /></div>
    <div className="mb-4 flex flex-wrap gap-1 border-b border-border">{["All", "Pending", "Completed", "Overdue"].map((item) => <Button key={item} variant="ghost" size="sm" onClick={() => setFilter(item)} className={cn("rounded-none border-b-2 border-transparent px-3 text-xs", filter === item ? "border-primary text-primary" : "text-muted-foreground")}>{item}<span className="ml-1 text-[10px] opacity-70">{item === "All" ? state.assignments.length : state.assignments.filter((assignment) => assignment.status === item).length}</span></Button>)}</div>
    {filtered.length ? <div className="divide-y divide-border border-y border-border">{filtered.map((item) => <div key={item.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_130px_100px] sm:items-center"><div className="flex min-w-0 items-start gap-3"><div className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-md border", item.status === "Completed" ? toneClasses.green : item.status === "Overdue" ? toneClasses.rose : toneClasses.indigo)}>{item.status === "Completed" ? <Check className="size-4" /> : <FileText className="size-4" />}</div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="text-xs font-semibold">{item.title}</p><Badge variant="outline" className={cn("px-1.5 py-0 text-[9px]", item.priority === "High" && "border-tone-rose/30 text-tone-rose")}>{item.priority} priority</Badge></div><p className="mt-1 text-[10px] text-muted-foreground">{item.subject} · {item.faculty}</p><p className="mt-1 text-[10px] text-muted-foreground">Due {item.due}</p></div></div><StatusBadge status={item.status} /><div className="flex gap-1 sm:justify-end"><Button variant="ghost" size="sm" className="h-8 text-[10px]" onClick={() => setSelected(item)}>Details</Button>{item.status !== "Completed" && <Button variant="outline" size="sm" className="h-8 text-[10px]" onClick={() => setSubmitting(item)}>Submit</Button>}</div></div>)}</div> : <EmptyState title="Nothing in this view" detail="Try another status filter to see more assignments." />}
    <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }}><DialogContent><DialogHeader><DialogTitle>{selected?.title}</DialogTitle><DialogDescription>{selected?.subject} · {selected?.faculty}</DialogDescription></DialogHeader><p className="text-xs leading-6 text-muted-foreground">{selected?.description}</p><div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5 text-xs"><span>Due {selected?.due}</span>{selected && <StatusBadge status={selected.status} />}</div><DialogFooter>{selected?.status !== "Completed" && <Button onClick={() => selected && markComplete(selected)}><Check className="size-4" />Mark complete</Button>}</DialogFooter></DialogContent></Dialog>
    <Dialog open={Boolean(submitting)} onOpenChange={(open) => { if (!open) setSubmitting(null); }}><DialogContent><DialogHeader><DialogTitle>Submit assignment</DialogTitle><DialogDescription>{submitting?.title} · demo submission only</DialogDescription></DialogHeader><div className="space-y-3"><Input type="file" aria-label="Choose assignment file" /><Textarea value={submissionNote} onChange={(event) => setSubmissionNote(event.currentTarget.value)} placeholder="Add a note for your faculty…" /></div><DialogFooter><Button variant="outline" onClick={() => setSubmitting(null)}>Cancel</Button><Button onClick={submitWork}>Submit demo work</Button></DialogFooter></DialogContent></Dialog>
  </>;
}

function SmallStat({ label, value, icon: Icon, tone = "indigo" }: { label: string; value: string; icon: typeof Activity; tone?: Tone }) {
  return <Card className="rounded-lg border-border/80 p-3.5 shadow-none"><div className="flex items-center justify-between gap-2"><span className="text-[10px] text-muted-foreground">{label}</span><Icon className={cn("size-4", tone === "amber" ? "text-tone-amber" : tone === "green" ? "text-tone-green" : tone === "rose" ? "text-tone-rose" : "text-primary")} /></div><p className="mt-2 text-xl font-semibold tabular-nums">{value}</p></Card>;
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = { Pending: "border-tone-amber/30 bg-tone-amber/10 text-tone-amber", Completed: "border-tone-green/30 bg-tone-green/10 text-tone-green", Overdue: "border-tone-rose/30 bg-tone-rose/10 text-tone-rose", Submitted: "border-tone-blue/30 bg-tone-blue/10 text-tone-blue", "Under Review": "border-tone-amber/30 bg-tone-amber/10 text-tone-amber", "In Progress": "border-tone-indigo/30 bg-tone-indigo/10 text-tone-indigo", Resolved: "border-tone-green/30 bg-tone-green/10 text-tone-green" };
  return <Badge variant="outline" className={cn("w-fit text-[9px]", styles[status] ?? "")}>{status}</Badge>;
}

function AttendancePage() {
  const [subjectFilter, setSubjectFilter] = useState("All subjects");
  const visibleSubjects = subjects.filter((item) => subjectFilter === "All subjects" || item.name === subjectFilter);
  const data = visibleSubjects.map((item) => ({ name: item.name.replace("Computer ", "Comp. ").replace("Software ", "Soft. "), attended: Math.round(item.attendance * 0.62), total: 62, rate: item.attendance }));
  return <>
    <PageHeading eyebrow="Academic analytics · demo figures" title="Attendance, at a glance" description="Sample attendance trends to help you spot patterns early. These figures are not official records." action={<select aria-label="Filter attendance subject" value={subjectFilter} onChange={(event) => setSubjectFilter(event.currentTarget.value)} className="h-9 rounded-md border border-input bg-card px-3 text-xs"><option>All subjects</option>{subjects.map((item) => <option key={item.id}>{item.name}</option>)}</select>} />
    <div className="mb-6 grid gap-3 sm:grid-cols-3"><Card className="rounded-lg border-border/80 p-4 shadow-none"><p className="text-xs text-muted-foreground">Overall attendance</p><div className="mt-2 flex items-end gap-2"><p className="text-3xl font-semibold">88.4<span className="text-lg">%</span></p><span className="mb-1 text-[10px] font-medium text-success">↑ 2.6% this month</span></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full w-[88.4%] rounded-full bg-tone-teal" /></div></Card><SmallStat label="Classes attended" value="132" icon={CheckCheck} tone="green" /><SmallStat label="Classes conducted" value="149" icon={CalendarDays} tone="blue" /></div>
    <div className="grid gap-5 lg:grid-cols-2"><Card className="rounded-lg border-border/80 p-4 shadow-none sm:p-5"><SectionTitle title="Weekly attendance" detail="Percentage by day" /><div className="h-60"><ResponsiveContainer width="100%" height="100%"><BarChart data={weeklyAttendance} margin={{ left: -20, right: 4, top: 10 }}><CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} /><YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} /><ChartTooltip contentStyle={{ background: "var(--popover)", color: "var(--foreground)", borderColor: "var(--border)", borderRadius: 8, fontSize: 12 }} /><Bar dataKey="attendance" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={28} /></BarChart></ResponsiveContainer></div></Card><Card className="rounded-lg border-border/80 p-4 shadow-none sm:p-5"><SectionTitle title="Monthly trend" detail="Semester 6 · Jul–Dec" /><div className="h-60"><ResponsiveContainer width="100%" height="100%"><LineChart data={monthlyAttendance} margin={{ left: -18, right: 8, top: 14 }}><CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} /><YAxis domain={[70, 100]} axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} /><ChartTooltip contentStyle={{ background: "var(--popover)", color: "var(--foreground)", borderColor: "var(--border)", borderRadius: 8, fontSize: 12 }} /><Line type="monotone" dataKey="attendance" stroke="var(--tone-teal)" strokeWidth={2.5} dot={{ fill: "var(--tone-teal)", r: 3 }} activeDot={{ r: 5 }} /></LineChart></ResponsiveContainer></div></Card></div>
    <section className="mt-7"><SectionTitle title="Subject breakdown" detail="Compare participation across your courses" /><Card className="overflow-x-auto rounded-lg border-border/80 shadow-none"><table className="w-full min-w-[600px] text-left"><thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-4 py-3 font-semibold">Subject</th><th className="px-4 py-3 font-semibold">Attended</th><th className="px-4 py-3 font-semibold">Attendance</th><th className="px-4 py-3 font-semibold">Trend</th></tr></thead><tbody className="divide-y divide-border">{visibleSubjects.map((item) => <tr key={item.id}><td className="px-4 py-3"><p className="text-xs font-semibold">{item.name}</p><p className="mt-1 text-[10px] text-muted-foreground">{item.code}</p></td><td className="px-4 py-3 text-xs tabular-nums">{Math.round(item.attendance * 0.62)} / 62</td><td className="px-4 py-3"><div className="flex items-center gap-2"><div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", item.attendance >= 85 ? "bg-tone-teal" : item.attendance >= 75 ? "bg-tone-amber" : "bg-tone-rose")} style={{ width: `${item.attendance}%` }} /></div><span className="text-xs font-semibold tabular-nums">{item.attendance}%</span></div></td><td className="px-4 py-3"><span className={cn("inline-flex items-center gap-1 text-[10px]", item.attendance >= 85 ? "text-success" : "text-tone-amber")}>{item.attendance >= 85 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{item.attendance >= 85 ? "On track" : "Keep an eye"}</span></td></tr>)}</tbody></table></Card><p className="mt-3 text-[10px] text-muted-foreground">Illustrative demo data only. Contact your faculty for official attendance records.</p></section>
  </>;
}

function IssuesPage({ state }: { state: PulseState }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<IssueRecord | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Wi-Fi connectivity");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"High" | "Medium" | "Low">("Medium");
  const createIssue = () => {
    if (!title.trim() || !location.trim() || description.trim().length < 8) { toast.error("Add a title, location, and a short description."); return; }
    const issue: IssueRecord = { id: `PUL-${Math.floor(2409 + Math.random() * 500)}`, title: title.trim(), category, location: location.trim(), date: "Dec 02, 2026", status: "Submitted", priority, description: description.trim() };
    state.setIssues((items) => [issue, ...items]);
    setSelected(issue); setDialogOpen(false); setTitle(""); setLocation(""); setDescription("");
    toast.success(`Report ${issue.id} submitted in demo mode.`);
  };
  return <>
    <PageHeading eyebrow="Community care · demo reports" title="Make campus better, together" description="Report a campus issue, follow its progress, and help your community thrive." action={<Button onClick={() => setDialogOpen(true)}><Plus className="size-4" />Report an issue</Button>} />
    <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4"><SmallStat label="My reports" value={String(state.issues.length)} icon={FileText} /><SmallStat label="In progress" value={String(state.issues.filter((item) => item.status === "In Progress").length)} icon={LoaderCircle} tone="blue" /><SmallStat label="Under review" value={String(state.issues.filter((item) => item.status === "Under Review").length)} icon={Clock3} tone="amber" /><SmallStat label="Resolved" value={String(state.issues.filter((item) => item.status === "Resolved").length)} icon={CheckCheck} tone="green" /></div>
    <section><SectionTitle title="Your reports" detail="Follow the latest status of each campus issue" /><div className="divide-y divide-border border-y border-border">{state.issues.map((issue) => <div key={issue.id} className="grid gap-3 py-4 md:grid-cols-[minmax(0,1fr)_130px_100px] md:items-center"><div className="flex min-w-0 gap-3"><div className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-md border", issue.status === "Resolved" ? toneClasses.green : issue.status === "In Progress" ? toneClasses.indigo : toneClasses.amber)}><Wifi className="size-4" /></div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="text-xs font-semibold">{issue.title}</p><Badge variant="outline" className="text-[9px]">{issue.id}</Badge></div><p className="mt-1 text-[10px] text-muted-foreground">{issue.category} · {issue.location}</p><p className="mt-1 line-clamp-1 text-[10px] text-muted-foreground">{issue.description}</p></div></div><StatusBadge status={issue.status} /><Button variant="ghost" size="sm" className="h-8 text-[10px]" onClick={() => setSelected(issue)}>Track report<ArrowRight className="size-3.5" /></Button></div>)}</div></section>
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Report a campus issue</DialogTitle><DialogDescription>Your report will be added to this demo workspace only.</DialogDescription></DialogHeader><div className="space-y-3"><Input value={title} onChange={(event) => setTitle(event.currentTarget.value)} placeholder="Issue title" aria-label="Issue title" /><div className="grid gap-3 sm:grid-cols-2"><select value={category} onChange={(event) => setCategory(event.currentTarget.value)} aria-label="Issue category" className="h-9 rounded-md border border-input bg-card px-3 text-xs"><option>Water supply</option><option>Classroom maintenance</option><option>Electrical</option><option>Washroom cleanliness</option><option>Wi-Fi connectivity</option><option>Library</option><option>Other</option></select><select value={priority} onChange={(event) => setPriority(event.currentTarget.value as "High" | "Medium" | "Low")} aria-label="Issue priority" className="h-9 rounded-md border border-input bg-card px-3 text-xs"><option>Low</option><option>Medium</option><option>High</option></select></div><Input value={location} onChange={(event) => setLocation(event.currentTarget.value)} placeholder="Location, e.g. Block B · Level 2" aria-label="Location" /><Textarea value={description} onChange={(event) => setDescription(event.currentTarget.value)} placeholder="What’s happening? Include any helpful details…" aria-label="Issue description" /><Input type="file" accept="image/*" aria-label="Attach an image" /></div><DialogFooter><Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button><Button onClick={createIssue}>Submit demo report</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }}><DialogContent><DialogHeader><DialogTitle>{selected?.title}</DialogTitle><DialogDescription>{selected?.id} · {selected?.category} · {selected?.location}</DialogDescription></DialogHeader><div className="space-y-4"><p className="text-xs leading-5 text-muted-foreground">{selected?.description}</p><div className="space-y-3">{["Submitted", "Under Review", "In Progress", "Resolved"].map((step, index) => { const statuses = ["Submitted", "Under Review", "In Progress", "Resolved"]; const currentIndex = statuses.indexOf(selected?.status ?? "Submitted"); const complete = index <= currentIndex; return <div key={step} className="flex items-center gap-3"><div className={cn("grid size-6 place-items-center rounded-full border", complete ? "border-success bg-success text-success-foreground" : "border-border text-muted-foreground")}>{complete ? <Check className="size-3" /> : <span className="text-[9px]">{index + 1}</span>}</div><p className={cn("text-xs", complete ? "font-medium" : "text-muted-foreground")}>{step}</p>{index === currentIndex && <span className="ml-auto text-[10px] text-muted-foreground">Current</span>}</div>; })}</div></div></DialogContent></Dialog>
  </>;
}

function EventsPage({ state }: { state: PulseState }) {
  const [filter, setFilter] = useState("All events");
  const [selected, setSelected] = useState<EventRecord | null>(null);
  const [registered, setRegistered] = usePersistentState<string[]>("pulse-registered-events", []);
  const categories = ["All events", ...new Set(state.events.map((item) => item.category))];
  const filtered = state.events.filter((item) => filter === "All events" || item.category === filter);
  const register = (event: EventRecord) => { if (registered.includes(event.id)) { toast.message("You’re already registered in this demo."); return; } setRegistered((items) => [...items, event.id]); toast.success(`Registration confirmed for ${event.title}.`); };
  return <>
    <PageHeading eyebrow="Find your people · Find your next thing" title="Campus events" description="Build something, learn something, or just spend a good evening together." action={<Button variant="outline" size="sm" onClick={() => setFilter("All events")}><CalendarDays className="size-4" />{filter === "All events" ? "All categories" : "Clear filter"}</Button>} />
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-border">{categories.map((category) => <Button key={category} variant="ghost" size="sm" onClick={() => setFilter(category)} className={cn("shrink-0 rounded-none border-b-2 border-transparent px-3 text-xs", filter === category ? "border-primary text-primary" : "text-muted-foreground")}>{category}</Button>)}</div>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map((event) => <Card key={event.id} className="overflow-hidden rounded-lg border-border/80 shadow-none"><div className={cn("relative flex h-32 items-center justify-between overflow-hidden px-5", `bg-tone-${event.tone}/10`)}><div className={cn("absolute -right-4 -top-8 size-36 rounded-full border-[18px] opacity-40", `border-tone-${event.tone}/20`)} /><div className={cn("relative z-10 grid size-12 place-items-center rounded-md border bg-card/75", toneClasses[event.tone])}><CalendarDays className="size-6" /></div><div className="relative z-10 text-right"><p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">{event.category}</p><p className="mt-1 text-xs font-semibold">{event.date}</p></div></div><div className="p-4"><div className="flex items-start justify-between gap-2"><div><h2 className="text-sm font-semibold">{event.title}</h2><p className="mt-1 text-[10px] text-muted-foreground">{event.time} · {event.venue}</p></div><Badge variant="outline" className="shrink-0 gap-1 text-[9px]"><Users className="size-3" />{event.attendees}</Badge></div><p className="mt-3 line-clamp-2 min-h-10 text-[11px] leading-5 text-muted-foreground">{event.description}</p><div className="mt-4 flex items-center justify-between border-t border-border pt-3"><span className="truncate text-[10px] text-muted-foreground">{event.organizer}</span><Button variant="ghost" size="sm" className="h-8 text-[10px]" onClick={() => setSelected(event)}>Details<ArrowRight className="size-3.5" /></Button></div></div></Card>)}</div>
    <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }}><DialogContent><DialogHeader><DialogTitle>{selected?.title}</DialogTitle><DialogDescription>{selected?.category} · {selected?.date} · {selected?.time}</DialogDescription></DialogHeader><div className={cn("rounded-md border p-3 text-xs", toneClasses[selected?.tone ?? "indigo"])}><p className="font-medium">{selected?.venue}</p><p className="mt-1 opacity-80">Organised by {selected?.organizer}</p></div><p className="text-xs leading-5 text-muted-foreground">{selected?.description}</p><div className="flex items-center justify-between text-[11px] text-muted-foreground"><span>{selected?.attendees} people interested</span><span>Open to all students</span></div><DialogFooter><Button variant="outline" onClick={() => setSelected(null)}>Close</Button><Button onClick={() => { if (selected) register(selected); setSelected(null); }}>{selected && registered.includes(selected.id) ? "Registered" : "Register for event"}</Button></DialogFooter></DialogContent></Dialog>
  </>;
}

function SettingsPage({ state }: { state: PulseState }) {
  const [emailNotices, setEmailNotices] = usePersistentState("pulse-pref-notices", true);
  const [assignmentReminders, setAssignmentReminders] = usePersistentState("pulse-pref-assignments", true);
  const [eventUpdates, setEventUpdates] = usePersistentState("pulse-pref-events", false);
  const [language, setLanguage] = usePersistentState("pulse-language", "English");
  const [name, setName] = usePersistentState("pulse-profile-name", "Shivprasad Desai");
  return <>
    <PageHeading eyebrow="Your space" title="Settings" description="A few thoughtful choices to make campus feel more like yours." />
    <div className="max-w-3xl divide-y divide-border border-y border-border">
      <section className="grid gap-4 py-6 sm:grid-cols-[180px_minmax(0,1fr)]"><div><h2 className="text-xs font-semibold">Profile</h2><p className="mt-1 text-[10px] text-muted-foreground">Demo account details</p></div><div className="space-y-3"><div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1.5 text-[10px] font-medium text-muted-foreground">Full name<Input value={name} onChange={(event) => setName(event.currentTarget.value)} className="h-9 text-xs text-foreground" /></label><label className="space-y-1.5 text-[10px] font-medium text-muted-foreground">College email<Input value="shivprasad.desai@aitm.edu.in" readOnly className="h-9 text-xs text-foreground" /></label></div><p className="text-[10px] text-muted-foreground">AITM · Computer Science · Section C · Semester 6</p></div></section>
      <section className="grid gap-4 py-6 sm:grid-cols-[180px_minmax(0,1fr)]"><div><h2 className="text-xs font-semibold">Appearance</h2><p className="mt-1 text-[10px] text-muted-foreground">Choose a comfortable theme</p></div><div className="flex flex-wrap items-center gap-3"><Button variant={state.theme === "light" ? "default" : "outline"} size="sm" onClick={() => state.setTheme("light")}><Sun className="size-4" />Light</Button><Button variant={state.theme === "dark" ? "default" : "outline"} size="sm" onClick={() => state.setTheme("dark")}><Moon className="size-4" />Dark</Button></div></section>
      <section className="grid gap-4 py-6 sm:grid-cols-[180px_minmax(0,1fr)]"><div><h2 className="text-xs font-semibold">Notifications</h2><p className="mt-1 text-[10px] text-muted-foreground">Pick what you hear about</p></div><div className="space-y-1"><PreferenceRow title="Campus notices" text="Important changes from your college" checked={emailNotices} onCheckedChange={setEmailNotices} /><PreferenceRow title="Assignment reminders" text="Deadlines and submission updates" checked={assignmentReminders} onCheckedChange={setAssignmentReminders} /><PreferenceRow title="Event updates" text="New events and registration reminders" checked={eventUpdates} onCheckedChange={setEventUpdates} /></div></section>
      <section className="grid gap-4 py-6 sm:grid-cols-[180px_minmax(0,1fr)]"><div><h2 className="text-xs font-semibold">Language</h2><p className="mt-1 text-[10px] text-muted-foreground">Display preference</p></div><select value={language} onChange={(event) => setLanguage(event.currentTarget.value)} aria-label="Language preference" className="h-9 w-full max-w-[220px] rounded-md border border-input bg-card px-3 text-xs"><option>English</option><option>Hindi</option><option>Kannada</option></select></section>
      <section className="grid gap-4 py-6 sm:grid-cols-[180px_minmax(0,1fr)]"><div><h2 className="text-xs font-semibold">Demo account</h2><p className="mt-1 text-[10px] text-muted-foreground">Preview profile only</p></div><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-medium">{state.role} access</p><p className="mt-1 text-[10px] text-muted-foreground">No real sign-in or account verification is active.</p></div><select value={state.role} onChange={(event) => state.setRole(event.currentTarget.value as DemoRole)} aria-label="Select demo role" className="h-9 rounded-md border border-input bg-card px-3 text-xs"><option>Student</option><option>Faculty</option><option>Admin</option></select></div></section>
    </div>
  </>;
}

function PreferenceRow({ title, text, checked, onCheckedChange }: { title: string; text: string; checked: boolean; onCheckedChange: (value: boolean) => void }) {
  return <div className="flex items-center justify-between gap-4 rounded-md px-2 py-3"><div><p className="text-xs font-medium">{title}</p><p className="mt-1 text-[10px] text-muted-foreground">{text}</p></div><Switch checked={checked} onCheckedChange={onCheckedChange} aria-label={title} /></div>;
}

function AdminPage({ state }: { state: PulseState }) {
  const [tab, setTab] = useState("Overview");
  const [noticeDialogOpen, setNoticeDialogOpen] = useState(false);
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<NoticeRecord | null>(null);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeSummary, setNoticeSummary] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState("2026-12-20");
  const [eventVenue, setEventVenue] = useState("");
  const [selectedTimetable, setSelectedTimetable] = useState<ScheduleItem | null>(null);
  const tabs = ["Overview", "Notices", "Complaints", "Timetable", "Events", "Students", "Faculty"];
  const openNewNotice = () => { setEditingNotice(null); setNoticeTitle(""); setNoticeSummary(""); setNoticeDialogOpen(true); };
  const saveNotice = () => {
    if (!noticeTitle.trim() || noticeSummary.trim().length < 8) { toast.error("Add a title and a short notice summary."); return; }
    if (editingNotice) {
      state.setNotices((items) => items.map((item) => item.id === editingNotice.id ? { ...item, title: noticeTitle.trim(), summary: noticeSummary.trim() } : item));
      toast.success("Demo notice updated.");
    } else {
      const notice: NoticeRecord = { id: `NT-${Date.now().toString().slice(-4)}`, title: noticeTitle.trim(), category: "Academic", date: "Dec 02, 2026", priority: "Standard", audience: "AITM students", summary: noticeSummary.trim(), action: "Review the update with your class." };
      state.setNotices((items) => [notice, ...items]); toast.success("Demo notice added.");
    }
    setNoticeDialogOpen(false);
  };
  const createEvent = () => { if (!eventTitle.trim() || !eventVenue.trim()) { toast.error("Add an event name and venue."); return; } const event: EventRecord = { id: `EV-${Date.now().toString().slice(-3)}`, title: eventTitle.trim(), category: "Campus", date: new Date(`${eventDate}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }), time: "10:00 AM – 1:00 PM", venue: eventVenue.trim(), organizer: "AITM Administration", description: "A new campus event created in this administration demo.", tone: "blue", attendees: 0 }; state.setEvents((items) => [event, ...items]); setEventTitle(""); setEventVenue(""); setEventDialogOpen(false); toast.success("Demo event created."); };
  const updateIssue = (id: string, status: IssueRecord["status"]) => { state.setIssues((items) => items.map((item) => item.id === id ? { ...item, status } : item)); toast.success(`Complaint status updated to ${status}.`); };
  return <>
    <PageHeading eyebrow="Campus operations · demo role" title="Admin dashboard" description="A frontend-only campus management workspace. Every change is a local demo." action={<Badge variant="outline" className="gap-1.5 text-[10px]"><ShieldCheck className="size-3.5" />Admin demo</Badge>} />
    <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-5"><SmallStat label="Students" value="2,486" icon={GraduationCap} /><SmallStat label="Faculty" value="126" icon={Users} tone="blue" /><SmallStat label="Active notices" value={String(state.notices.length)} icon={FileText} tone="indigo" /><SmallStat label="Open complaints" value={String(state.issues.filter((item) => item.status !== "Resolved").length)} icon={AlertCircle} tone="amber" /><SmallStat label="Upcoming events" value={String(state.events.length)} icon={CalendarDays} tone="green" /></div>
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-border">{tabs.map((item) => <Button key={item} variant="ghost" size="sm" onClick={() => setTab(item)} className={cn("shrink-0 rounded-none border-b-2 border-transparent px-3 text-xs", tab === item ? "border-primary text-primary" : "text-muted-foreground")}>{item}</Button>)}</div>
    {tab === "Overview" && <div className="grid gap-5 lg:grid-cols-2"><Card className="rounded-lg border-border/80 p-4 shadow-none"><SectionTitle title="Recent notices" detail="Manage campus-wide updates" action={<Button variant="outline" size="sm" onClick={openNewNotice}><Plus className="size-3.5" />Add notice</Button>} /><div className="divide-y divide-border">{state.notices.slice(0, 4).map((item) => <div key={item.id} className="flex items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium">{item.title}</p><p className="mt-1 text-[10px] text-muted-foreground">{item.category} · {item.date}</p></div><Button variant="ghost" size="sm" className="h-8 text-[10px]" onClick={() => { setEditingNotice(item); setNoticeTitle(item.title); setNoticeSummary(item.summary); setNoticeDialogOpen(true); }}>Edit</Button></div>)}</div></Card><Card className="rounded-lg border-border/80 p-4 shadow-none"><SectionTitle title="Needs attention" detail="Campus reports still in progress" action={<Button variant="ghost" size="sm" className="text-xs" onClick={() => setTab("Complaints")}>All reports<ArrowRight className="size-3.5" /></Button>} /><div className="divide-y divide-border">{state.issues.filter((item) => item.status !== "Resolved").slice(0, 4).map((item) => <div key={item.id} className="flex items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium">{item.title}</p><p className="mt-1 text-[10px] text-muted-foreground">{item.id} · {item.location}</p></div><StatusBadge status={item.status} /></div>)}</div></Card></div>}
    {tab === "Notices" && <section><SectionTitle title="Notice management" detail={`${state.notices.length} demo notices`} action={<Button size="sm" onClick={openNewNotice}><Plus className="size-4" />Add notice</Button>} /><div className="divide-y divide-border border-y border-border">{state.notices.map((item) => <div key={item.id} className="flex flex-wrap items-center gap-3 py-3.5"><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{item.title}</p><p className="mt-1 text-[10px] text-muted-foreground">{item.category} · {item.audience} · {item.date}</p></div><Button variant="outline" size="sm" className="h-8 text-[10px]" onClick={() => { setEditingNotice(item); setNoticeTitle(item.title); setNoticeSummary(item.summary); setNoticeDialogOpen(true); }}>Edit</Button><Button variant="ghost" size="icon" className="size-8 text-destructive" aria-label={`Delete ${item.title}`} onClick={() => { if (window.confirm(`Delete “${item.title}” from this demo?`)) { state.setNotices((items) => items.filter((notice) => notice.id !== item.id)); toast.success("Demo notice deleted."); } }}><X className="size-4" /></Button></div>)}</div></section>}
    {tab === "Complaints" && <section><SectionTitle title="Complaint management" detail="Update a report to keep students informed" /><Card className="overflow-x-auto rounded-lg border-border/80 shadow-none"><table className="w-full min-w-[700px] text-left"><thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-4 py-3">Report</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Priority</th><th className="px-4 py-3">Status</th></tr></thead><tbody className="divide-y divide-border">{state.issues.map((issue) => <tr key={issue.id}><td className="px-4 py-3"><p className="text-xs font-medium">{issue.title}</p><p className="mt-1 text-[10px] text-muted-foreground">{issue.id} · {issue.location}</p></td><td className="px-4 py-3 text-xs">{issue.category}</td><td className="px-4 py-3 text-xs">{issue.priority}</td><td className="px-4 py-3"><select value={issue.status} onChange={(event) => updateIssue(issue.id, event.currentTarget.value as IssueRecord["status"])} aria-label={`Status for ${issue.id}`} className="h-8 rounded-md border border-input bg-card px-2 text-[10px]"><option>Submitted</option><option>Under Review</option><option>In Progress</option><option>Resolved</option></select></td></tr>)}</tbody></table></Card></section>}
    {tab === "Timetable" && <section><SectionTitle title="Timetable entries" detail="Select a demo class to review its details" /><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{todaySchedule.filter((item) => item.kind !== "break").map((item) => <button key={item.id} type="button" onClick={() => setSelectedTimetable(item)} className={cn("rounded-md border p-3 text-left hover:shadow-sm", toneClasses[item.tone])}><p className="text-xs font-semibold">{item.subject}</p><p className="mt-1 text-[10px] opacity-80">{item.start}–{item.end} · {item.room}</p><p className="mt-1 text-[10px] opacity-80">{item.faculty}</p></button>)}</div></section>}
    {tab === "Events" && <section><SectionTitle title="Events" detail="Create campus events for your community" action={<Button size="sm" onClick={() => setEventDialogOpen(true)}><Plus className="size-4" />Create event</Button>} /><div className="divide-y divide-border border-y border-border">{state.events.map((item) => <div key={item.id} className="flex flex-wrap items-center gap-3 py-3.5"><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{item.title}</p><p className="mt-1 text-[10px] text-muted-foreground">{item.date} · {item.venue} · {item.attendees} interested</p></div><Badge variant="outline" className="text-[9px]">{item.category}</Badge></div>)}</div></section>}
    {tab === "Students" && <DirectoryPreview kind="Students" />}
    {tab === "Faculty" && <DirectoryPreview kind="Faculty" />}
    <Dialog open={noticeDialogOpen} onOpenChange={setNoticeDialogOpen}><DialogContent><DialogHeader><DialogTitle>{editingNotice ? "Edit notice" : "Create a demo notice"}</DialogTitle><DialogDescription>Visible to the campus in this local demo only.</DialogDescription></DialogHeader><div className="space-y-3"><Input value={noticeTitle} onChange={(event) => setNoticeTitle(event.currentTarget.value)} placeholder="Notice title" /><Textarea value={noticeSummary} onChange={(event) => setNoticeSummary(event.currentTarget.value)} placeholder="What should students know?" /></div><DialogFooter><Button variant="outline" onClick={() => setNoticeDialogOpen(false)}>Cancel</Button><Button onClick={saveNotice}>{editingNotice ? "Save changes" : "Add notice"}</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={eventDialogOpen} onOpenChange={setEventDialogOpen}><DialogContent><DialogHeader><DialogTitle>Create a demo event</DialogTitle><DialogDescription>Share a new campus event in this local preview.</DialogDescription></DialogHeader><div className="space-y-3"><Input value={eventTitle} onChange={(event) => setEventTitle(event.currentTarget.value)} placeholder="Event name" /><div className="grid grid-cols-2 gap-3"><Input value={eventDate} onChange={(event) => setEventDate(event.currentTarget.value)} type="date" aria-label="Event date" /><Input value={eventVenue} onChange={(event) => setEventVenue(event.currentTarget.value)} placeholder="Venue" aria-label="Venue" /></div></div><DialogFooter><Button variant="outline" onClick={() => setEventDialogOpen(false)}>Cancel</Button><Button onClick={createEvent}>Create event</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={Boolean(selectedTimetable)} onOpenChange={(open) => { if (!open) setSelectedTimetable(null); }}><DialogContent><DialogHeader><DialogTitle>{selectedTimetable?.subject}</DialogTitle><DialogDescription>{selectedTimetable?.code} · {selectedTimetable?.faculty}</DialogDescription></DialogHeader><p className="text-xs text-muted-foreground">{selectedTimetable?.start}–{selectedTimetable?.end} · {selectedTimetable?.room}</p><DialogFooter><Button variant="outline" onClick={() => setSelectedTimetable(null)}>Close</Button><Link to="/timetable" className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">Open timetable<ArrowRight className="size-4" /></Link></DialogFooter></DialogContent></Dialog>
  </>;
}

function DirectoryPreview({ kind }: { kind: "Students" | "Faculty" }) {
  const people = kind === "Students" ? ["Shivprasad Desai", "Ananya Kulkarni", "Rohan Patil", "Megha Shetty"] : faculty.map((person) => person.name);
  return <section><SectionTitle title={`${kind} directory`} detail={`${people.length} sample ${kind.toLowerCase()} profiles`} /><div className="divide-y divide-border border-y border-border">{people.map((name, index) => <div key={name} className="flex items-center gap-3 py-3"><div className="grid size-9 place-items-center rounded-full bg-tone-indigo/10 text-[10px] font-semibold text-tone-indigo">{name.split(" ").slice(-2).map((part) => part[0]).join("")}</div><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{name}</p><p className="mt-1 text-[10px] text-muted-foreground">{kind === "Students" ? `CSE · Section C · USN 4MT23CS${String(index + 11).padStart(3, "0")}` : "Computer Science · Faculty"}</p></div><Badge variant="outline" className="text-[9px]">Demo profile</Badge></div>)}</div></section>;
}

function NotificationCenter({ open, onOpenChange, notifications, setNotifications }: { open: boolean; onOpenChange: (value: boolean) => void; notifications: NotificationRecord[]; setNotifications: Dispatch<SetStateAction<NotificationRecord[]>> }) {
  const markRead = (id: string) => setNotifications((items) => items.map((item) => item.id === id ? { ...item, unread: false } : item));
  const iconFor = (type: NotificationRecord["type"]) => type === "notice" ? FileText : type === "assignment" ? ListChecks : type === "event" ? CalendarDays : Wifi;
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg"><DialogHeader><DialogTitle>Notifications</DialogTitle><DialogDescription>Campus updates, deadlines, and reminders.</DialogDescription></DialogHeader><div className="flex justify-end"><Button variant="ghost" size="sm" className="h-8 text-[10px]" onClick={() => { setNotifications((items) => items.map((item) => ({ ...item, unread: false }))); toast.success("All notifications marked as read."); }}>Mark all as read</Button></div><div className="divide-y divide-border">{notifications.length ? notifications.map((item) => { const Icon = iconFor(item.type); return <div key={item.id} className={cn("flex gap-3 py-3", item.unread && "bg-primary/[0.03]")}><div className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-md", item.type === "notice" ? toneClasses.rose : item.type === "event" ? toneClasses.indigo : item.type === "assignment" ? toneClasses.amber : toneClasses.teal)}><Icon className="size-4" /></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{item.title}</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">{item.description}</p><p className="mt-1 text-[10px] text-muted-foreground">{item.time}</p></div>{item.unread ? <Button variant="ghost" size="icon" className="size-7 shrink-0" aria-label={`Mark ${item.title} as read`} onClick={() => markRead(item.id)}><Check className="size-4" /></Button> : <span className="mt-3 size-1.5 shrink-0 rounded-full bg-border" />}</div>; }) : <EmptyState title="You're all caught up" detail="New campus updates will show up here." />}</div></DialogContent></Dialog>;
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="grid min-h-48 place-items-center text-center"><div><div className="mx-auto grid size-10 place-items-center rounded-full bg-muted text-muted-foreground"><FileText className="size-5" /></div><p className="mt-3 text-xs font-semibold">{title}</p><p className="mt-1 text-[11px] text-muted-foreground">{detail}</p></div></div>;
}

function LoginScreen({ onContinue }: { onContinue: (role: DemoRole) => void }) {
  const [role, setRole] = useState<DemoRole>("Student");
  const [email, setEmail] = useState("shivprasad.desai@aitm.edu.in");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const navigateToApp = () => { if (!email.includes("@")) { toast.error("Enter a college-style email address for this demo."); return; } onContinue(role); window.location.href = "/"; };
  return <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[1.05fr_0.95fr]">
    <section className="relative hidden overflow-hidden border-r border-border bg-primary p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between xl:p-14"><div className="absolute -right-24 top-20 size-[420px] rounded-full border border-primary-foreground/10" /><div className="absolute -right-8 top-36 size-[290px] rounded-full border border-primary-foreground/10" /><BrandMark /><div className="relative z-10 max-w-xl"><div className="mb-6 grid size-14 place-items-center rounded-lg border border-primary-foreground/20 bg-primary-foreground/10"><Activity className="size-7" /></div><h1 className="text-4xl font-semibold leading-tight">Your campus,<br />in rhythm.</h1><p className="mt-5 max-w-md text-sm leading-7 text-primary-foreground/75">One place for the people, plans, and possibilities that make campus life yours.</p><div className="mt-10 flex flex-wrap gap-2">{["Learn", "Connect", "Belong"].map((item) => <span key={item} className="rounded-md border border-primary-foreground/20 px-3 py-1.5 text-xs">{item}</span>)}</div></div><p className="relative z-10 text-xs text-primary-foreground/65">PULSE 2.0 · Your Campus. Connected. Intelligent.</p></section>
    <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8"><div className="w-full max-w-md"><div className="mb-8 flex items-center gap-2.5 lg:hidden"><div className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground"><Activity className="size-5" /></div><p className="text-sm font-bold">PULSE <span className="text-primary">2.0</span></p></div><Badge variant="outline" className="mb-4 border-tone-indigo/20 bg-tone-indigo/5 text-tone-indigo">Campus preview</Badge><h2 className="text-2xl font-semibold">Welcome back</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Sign in to your campus space. This is a frontend demo; no account or password is verified.</p>
      <form className="mt-7 space-y-4" onSubmit={(event) => { event.preventDefault(); navigateToApp(); }}><label className="block space-y-1.5 text-xs font-medium">College email<Input type="email" value={email} onChange={(event) => setEmail(event.currentTarget.value)} autoComplete="email" required className="h-10" /></label><label className="block space-y-1.5 text-xs font-medium">Password<div className="relative"><Input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.currentTarget.value)} autoComplete="current-password" placeholder="Enter any demo password" className="h-10 pr-16" /><Button variant="ghost" size="sm" type="button" className="absolute right-1 top-1 h-8 px-2 text-[10px] text-muted-foreground" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</Button></div></label><div className="flex items-center justify-between gap-2"><label className="flex items-center gap-2 text-[11px] text-muted-foreground"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.currentTarget.checked)} className="size-3.5 accent-primary" />Remember me</label><Button variant="link" type="button" className="h-auto p-0 text-[11px]" onClick={() => toast.message("Password recovery is not available in this demo.")}>Forgot password?</Button></div>
        <div className="pt-1"><p className="mb-2 text-[11px] font-medium text-muted-foreground">Choose a demo role</p><div className="grid grid-cols-3 gap-2">{(["Student", "Faculty", "Admin"] as const).map((item) => <Button key={item} type="button" variant={role === item ? "default" : "outline"} className="h-9 text-xs" onClick={() => setRole(item)}>{item}</Button>)}</div></div>
        <Button type="submit" className="mt-2 h-10 w-full">Continue to PULSE <ArrowRight className="size-4" /></Button></form><p className="mt-5 text-center text-[10px] leading-5 text-muted-foreground">Demo access only · No real authentication, verification, or data connection.</p><div className="mt-8 border-t border-border pt-5 text-center"><p className="text-[10px] text-muted-foreground">New to PULSE 2.0? <Link to="/" className="font-semibold text-primary hover:underline">Explore the campus demo</Link></p></div>
    </div></section>
  </div>;
}