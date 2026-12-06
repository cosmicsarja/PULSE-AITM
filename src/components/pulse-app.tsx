import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertCircle,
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
  Copy,
  Download,
  FileText,
  Filter,
  GraduationCap,
  ListChecks,
  LoaderCircle,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  MoreVertical,
  Phone,
  Plus,
  Search,
  Send,
  Settings2,
  Share,
  ShieldCheck,
  Smartphone,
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
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import { LoginScreen } from "@/components/login-screen";
import { Badge } from "@/components/ui/badge";

const AdminDashboard = lazy(() =>
  import("@/components/admin-dashboard").then((m) => ({ default: m.AdminDashboard })),
);
const AttendanceWorkspace = lazy(() =>
  import("@/components/teacher-attendance").then((m) => ({ default: m.AttendanceWorkspace })),
);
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
import { supabase } from "@/integrations/supabase/client";
import { usePwaInstall } from "@/hooks/use-pwa-install";
import { useAuth } from "@/lib/auth-context";
import {
  invokeGeminiAssistant,
  useAssignments,
  useAssignmentSubmissions,
  useAttendanceRecords,
  useAttendanceSessions,
  useCampusIssues,
  useEventRegistrations,
  useEvents,
  useNotices,
  useNotifications,
  useSections,
  useStudents,
  useSubjects,
  useTeacherAssignments,
  useTeachers,
  useTimetableSlots,
} from "@/lib/erp-queries";
import {
  initialsFor,
  normalizeTone,
  WEEKDAYS,
  type AssignmentWithDetails,
  type CampusIssueRow,
  type EventRow,
  type NoticeRow,
  type NotificationView,
  type TimetableSlotWithDetails,
  type Tone,
  type Weekday,
} from "@/lib/erp-types";
import { cn } from "@/lib/utils";

export type PageId =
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

const CENTER_PRIMARY_IDS = new Set([
  "overview",
  "timetable",
  "attendance",
  "notices",
  "subjects",
  "assistant",
]);
const SECONDARY_NAV_IDS = new Set(["my-day", "assignments", "issues", "events", "settings"]);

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

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function weekdayForDate(isoDate: string): Weekday {
  const parsed = new Date(`${isoDate}T12:00:00`);
  const idx = (parsed.getDay() + 6) % 7;
  return WEEKDAYS[idx] ?? "Monday";
}

function formatLongDate(isoDate: string) {
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatShortTime(raw: string) {
  return raw.slice(0, 5);
}

function formatTime12(raw: string) {
  const [hStr = "0", mStr = "00"] = raw.slice(0, 5).split(":");
  const h = Number(hStr);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

function pickPrimarySectionId(
  slots: TimetableSlotWithDetails[],
  preferredSectionId?: string | null,
) {
  if (preferredSectionId && slots.some((s) => s.section_id === preferredSectionId)) {
    return preferredSectionId;
  }
  const sem3SecC = slots.find((s) => s.semesters?.number === 3 && s.sections?.name === "C");
  return sem3SecC?.section_id ?? slots[0]?.section_id ?? "";
}

function formatRelativeTime(isoTimestamp: string) {
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(isoTimestamp).getTime()) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr${diffHr === 1 ? "" : "s"} ago`;
  return new Date(isoTimestamp).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function PulseApp({ page }: { page: PageId }) {
  const navigate = useNavigate();
  const { session, profile, student, teacher, role, loading, theme, setTheme, signOut } = useAuth();
  const { data: notifications = [] } = useNotifications();
  const pwa = usePwaInstall();
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [desktopMoreOpen, setDesktopMoreOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
    setDesktopMoreOpen(false);
    setSearchOpen(false);
    setSearch("");
  }, [page]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (event.key === "Escape") {
        setMobileMenuOpen(false);
        setDesktopMoreOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-3">
          <LoaderCircle className="size-7 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground">Loading PULSE-AITM…</p>
        </div>
      </div>
    );
  }

  if (page === "login") {
    if (session && profile) {
      return (
        <div className="grid min-h-screen place-items-center bg-background px-4 text-center">
          <Card className="max-w-sm rounded-lg border-border/80 p-6 shadow-none">
            <p className="text-sm font-semibold">Signed in as {profile.full_name}</p>
            <p className="mt-1 text-xs text-muted-foreground">Role: {profile.role}</p>
            <div className="mt-5 flex justify-center gap-2">
              <Button size="sm" onClick={() => void navigate({ to: "/" })}>
                Go to workspace
              </Button>
              <Button variant="outline" size="sm" onClick={() => void signOut()}>
                Sign out
              </Button>
            </div>
          </Card>
        </div>
      );
    }
    return <LoginScreen onAuthenticated={() => void navigate({ to: "/" })} />;
  }

  if (!session || !profile) {
    return <LoginScreen onAuthenticated={() => void navigate({ to: "/" })} />;
  }

  const cohortHeader =
    role === "student" && student
      ? {
          top: "AITM · CSE Dept",
          bottom: `Section ${student.sections?.name ?? "—"} · ${student.semesters?.name ?? "—"}`,
          sublabel: `Student · ${student.usn}`,
        }
      : role === "teacher" && teacher
        ? {
            top: "AITM · CSE Faculty",
            bottom: teacher.designation,
            sublabel: `Faculty · ${teacher.employee_code}`,
          }
        : {
            top: "AITM · CSE Admin",
            bottom: "Computer Science ERP",
            sublabel: "Admin · Full access",
          };

  const unreadNotifications = notifications.filter((n) => n.unread).length;
  const centerPrimaryNav = navigation.filter((item) => CENTER_PRIMARY_IDS.has(item.id));
  const secondaryNav = navigation.filter((item) => SECONDARY_NAV_IDS.has(item.id));
  const anyOverlayOpen = mobileMenuOpen || desktopMoreOpen || searchOpen;

  return (
    <div className="min-h-screen bg-transparent text-foreground">
      {anyOverlayOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-20 bg-background/20 backdrop-blur-[1px]"
          onClick={() => {
            setMobileMenuOpen(false);
            setDesktopMoreOpen(false);
            setSearchOpen(false);
          }}
        />
      )}

      <header className="pulse-glass-panel sticky top-0 z-30 border-b border-border/60">
        <div className="mx-auto grid h-14 max-w-[1440px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-5 lg:px-8">
          {/* Left: Compact Brand Emblem */}
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2"
            aria-label="PULSE-AITM CS Department Home"
          >
            <img
              src="/pulse-aitm-logo.png"
              alt="PULSE-AITM CS Logo"
              className="size-8 shrink-0 rounded-lg border border-border/60 object-cover shadow-xs sm:size-9"
            />
            <div className="hidden min-w-0 min-[360px]:block">
              <p className="truncate text-xs font-bold leading-tight sm:text-[14px]">
                PULSE-<span className="text-primary">AITM</span>
              </p>
              <p className="hidden truncate text-[9px] font-medium uppercase tracking-[0.14em] text-muted-foreground lg:block">
                {cohortHeader.top}
              </p>
            </div>
          </Link>

          {/* MIDDLE: Responsive Centered Menu Bar (Desktop/Tablet horizontal pill bar, Mobile centered page trigger) */}
          <div className="flex min-w-0 justify-center">
            <nav
              aria-label="Primary navigation"
              className="no-scrollbar hidden max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-border/70 bg-background/70 p-1 shadow-xs backdrop-blur-md md:inline-flex"
            >
              {centerPrimaryNav.map((item) => {
                const Icon = item.icon;
                const active = page === item.id;
                const shortLabel = item.id === "subjects" ? "Subjects" : item.label;
                return (
                  <Link
                    key={item.id}
                    to={item.path}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-all lg:px-3 xl:text-xs",
                      active
                        ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-accent/80 hover:text-foreground",
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" strokeWidth={1.9} />
                    <span>{shortLabel}</span>
                    {item.id === "notices" && !active && (
                      <span className="size-1.5 rounded-full bg-tone-rose" />
                    )}
                  </Link>
                );
              })}
              {role === "admin" && (
                <Link
                  to="/admin"
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-all lg:px-3 xl:text-xs",
                    page === "admin"
                      ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-accent/80 hover:text-foreground",
                  )}
                >
                  <ShieldCheck className="size-3.5 shrink-0" strokeWidth={1.9} />
                  <span>Admin</span>
                </Link>
              )}
              <button
                type="button"
                aria-expanded={desktopMoreOpen}
                aria-label="More workspace pages"
                onClick={() => {
                  setDesktopMoreOpen((prev) => !prev);
                  setSearchOpen(false);
                }}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-all lg:px-3 xl:text-xs",
                  SECONDARY_NAV_IDS.has(page) || desktopMoreOpen
                    ? "bg-primary/12 font-semibold text-primary"
                    : "text-muted-foreground hover:bg-accent/80 hover:text-foreground",
                )}
              >
                <span>More</span>
                <ChevronDown
                  className={cn("size-3.5 transition-transform", desktopMoreOpen && "rotate-180")}
                />
              </button>
            </nav>

            {/* Mobile top-middle active page & quick menu trigger */}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen((prev) => !prev);
                setSearchOpen(false);
              }}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle menu"
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-[11px] font-semibold shadow-xs transition-transform active:scale-95 md:hidden"
            >
              <span className="truncate">{pageTitles[page]}</span>
              <ChevronDown
                className={cn(
                  "size-3.5 shrink-0 text-muted-foreground transition-transform",
                  mobileMenuOpen && "rotate-180 text-primary",
                )}
              />
            </button>
          </div>

          {/* Right: Search, Install App, Notifications, Theme, User */}
          <div className="flex items-center justify-end gap-1 sm:gap-1.5">
            <Button
              variant={searchOpen ? "secondary" : "ghost"}
              size="icon"
              className="size-8 shrink-0 rounded-full sm:size-9"
              aria-label={searchOpen ? "Close search" : "Search campus (Ctrl+K)"}
              title="Search (⌘K)"
              onClick={() => {
                setSearchOpen((prev) => !prev);
                setDesktopMoreOpen(false);
                setMobileMenuOpen(false);
              }}
            >
              {searchOpen ? <X className="size-4" /> : <Search className="size-4" />}
            </Button>
            {pwa.canShowInstallButton && (
              <Button
                size="sm"
                onClick={() => void pwa.triggerInstall()}
                className="h-8 shrink-0 gap-1.5 rounded-full px-2.5 text-[11px] font-semibold sm:px-3"
                aria-label="Download Web App"
                title="Download PULSE-AITM Web App to your device"
              >
                <Download className="size-3.5" />
                <span className="hidden lg:inline">Download App</span>
                <span className="lg:hidden">App</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="relative size-8 shrink-0 rounded-full sm:size-9"
              aria-label="Open notifications"
              onClick={() => setNotificationOpen(true)}
            >
              <Bell className="size-4" />
              {unreadNotifications > 0 && (
                <span className="absolute right-1.5 top-1.5 size-2 rounded-full border-2 border-background bg-tone-rose" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 shrink-0 rounded-full sm:size-9"
              title={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              onClick={() => void setTheme(theme === "light" ? "dark" : "light")}
            >
              {theme === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}
            </Button>
            <div className="hidden items-center gap-1.5 border-l border-border/70 pl-2 md:flex">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void navigate({ to: "/settings" })}
                className="h-8 gap-2 rounded-full px-2 text-xs"
                title={`${profile.full_name} · ${cohortHeader.sublabel}`}
              >
                <span className="grid size-6 place-items-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                  {initialsFor(profile.full_name)}
                </span>
                <span className="hidden max-w-[96px] truncate xl:inline">
                  {profile.full_name.split(" ")[0]}
                </span>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-full text-muted-foreground"
                title="Sign out"
                aria-label="Sign out"
                onClick={() => void signOut()}
              >
                <LogOut className="size-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Centered Desktop/Tablet "More" Menu Popover */}
        {desktopMoreOpen && (
          <div className="hidden md:block">
            <div className="pulse-glass-panel pulse-page-enter absolute left-1/2 top-full z-40 mt-2 w-[min(92vw,420px)] -translate-x-1/2 rounded-2xl border border-border/70 p-3 shadow-2xl">
              <div className="mb-2.5 flex items-center justify-between border-b border-border/60 px-1 pb-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">{profile.full_name}</p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {cohortHeader.bottom} · {cohortHeader.sublabel}
                  </p>
                </div>
                <Badge variant="outline" className="shrink-0 text-[9px] capitalize">
                  {role}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {secondaryNav.map((item) => {
                  const Icon = item.icon;
                  const active = page === item.id;
                  return (
                    <Link
                      key={item.id}
                      to={item.path}
                      onClick={() => setDesktopMoreOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors",
                        active
                          ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                          : "text-foreground/85 hover:bg-accent/80",
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setDesktopMoreOpen(false);
                    void signOut();
                  }}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-destructive hover:bg-destructive/10"
                >
                  <LogOut className="size-4 shrink-0" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Responsive Command Search Drop-Down */}
        {searchOpen && (
          <div className="border-t border-border/60 px-3 py-2.5 sm:px-6">
            <div className="relative mx-auto max-w-lg">
              <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input
                aria-label="Search campus"
                autoFocus
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                placeholder="Search subjects, notices, assignments, events…"
                className="h-9 rounded-full border-border/70 bg-background/85 pl-9 pr-8 text-xs shadow-none sm:text-sm"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-2.5 text-muted-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
              {search && (
                <SearchResults
                  query={search}
                  onChoose={() => {
                    setSearch("");
                    setSearchOpen(false);
                  }}
                />
              )}
            </div>
          </div>
        )}
      </header>

      <main
        key={page}
        className="pulse-page-enter mx-auto min-h-[calc(100dvh-4rem)] max-w-[1380px] px-3.5 pb-28 pt-5 sm:px-6 sm:pt-7 md:pb-12 lg:px-8"
      >
        <Suspense fallback={<PageLoader />}>
          <PageContent page={page} />
        </Suspense>
      </main>

      {/* Mobile Full Workspace Menu Sheet (Centered above dock/top pill) */}
      {mobileMenuOpen && (
        <div
          aria-label="Mobile navigation"
          className="pulse-glass-panel pulse-page-enter fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-1/2 z-40 w-[min(calc(100vw-1rem),420px)] -translate-x-1/2 rounded-2xl border border-border/70 p-3.5 shadow-2xl md:hidden"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-border/60 pb-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                {initialsFor(profile.full_name)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">{profile.full_name}</p>
                <p className="truncate text-[10px] text-muted-foreground">
                  {cohortHeader.bottom} · {cohortHeader.sublabel}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 shrink-0 rounded-full"
              aria-label="Close menu"
              onClick={() => setMobileMenuOpen(false)}
            >
              <X className="size-4" />
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = page === item.id;
              return (
                <Link
                  key={item.id}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "flex min-h-10 items-center gap-2 rounded-xl px-2.5 py-2 text-xs transition-colors active:scale-[0.98]",
                    active
                      ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                      : "text-foreground/85 hover:bg-accent",
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
            {role === "admin" && (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "flex min-h-10 items-center gap-2 rounded-xl px-2.5 py-2 text-xs transition-colors active:scale-[0.98]",
                  page === "admin"
                    ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                    : "text-foreground/85 hover:bg-accent",
                )}
              >
                <ShieldCheck className="size-4 shrink-0" />
                <span>Admin dashboard</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                void signOut();
              }}
              className="flex min-h-10 items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs text-destructive hover:bg-destructive/10 active:scale-[0.98]"
            >
              <LogOut className="size-4 shrink-0" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Centered Floating Bottom Dock with Menu Hub in the exact middle */}
      <nav
        className="pulse-glass-panel fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-1/2 z-30 grid w-[min(calc(100vw-1rem),420px)] -translate-x-1/2 grid-cols-5 items-center rounded-2xl border border-border/70 px-1 py-1.5 shadow-xl md:hidden"
        aria-label="Mobile bottom navigation"
      >
        {[navigation[0], navigation[2]].map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <Link
              key={item.id}
              to={item.path}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center gap-0.5 text-[10px] transition-transform active:scale-95",
                active ? "font-semibold text-primary" : "text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "grid h-7 w-10 place-items-center rounded-full transition-colors",
                  active && "bg-primary/15 text-primary",
                )}
              >
                <Icon className="size-[17px]" />
              </span>
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}

        {/* Exact Middle Menu Hub Button */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen((prev) => !prev);
            setSearchOpen(false);
          }}
          aria-expanded={mobileMenuOpen}
          aria-label="Open all pages menu"
          className="flex min-h-12 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-transform active:scale-95"
        >
          <span
            className={cn(
              "grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-md transition-transform",
              mobileMenuOpen && "scale-95 bg-primary/90",
            )}
          >
            {mobileMenuOpen ? <X className="size-[18px]" /> : <Menu className="size-[18px]" />}
          </span>
          <span className="text-[9px] text-primary">Menu</span>
        </button>

        {[navigation[7], navigation[10]].map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <Link
              key={item.id}
              to={item.path}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center gap-0.5 text-[10px] transition-transform active:scale-95",
                active ? "font-semibold text-primary" : "text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "grid h-7 w-10 place-items-center rounded-full transition-colors",
                  active && "bg-primary/15 text-primary",
                )}
              >
                <Icon className="size-[17px]" />
              </span>
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <NotificationCenter
        open={notificationOpen}
        onOpenChange={setNotificationOpen}
        notifications={notifications}
      />

      <Dialog open={pwa.installDialogOpen} onOpenChange={pwa.setInstallDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <img
                src="/pulse-aitm-logo.png"
                alt="PULSE-AITM App Icon"
                className="size-11 rounded-xl border border-border object-cover shadow-sm"
              />
              <div>
                <DialogTitle>Install PULSE-AITM Web App</DialogTitle>
                <DialogDescription>
                  Add the CS Department ERP app to your mobile home screen for instant full-screen
                  access.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            {pwa.isIos ? (
              <div className="space-y-2 rounded-lg border border-border/80 bg-muted/40 p-3.5">
                <p className="flex items-center gap-2 font-semibold">
                  <Smartphone className="size-4 text-primary" />
                  iPhone / iPad (Safari)
                </p>
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Share className="size-3.5 shrink-0 text-primary" />
                  1. Tap the <strong>Share</strong> icon in your Safari toolbar.
                </p>
                <p className="text-muted-foreground">
                  2. Scroll and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>, then confirm{" "}
                  <strong>Add</strong>.
                </p>
              </div>
            ) : (
              <div className="space-y-2 rounded-lg border border-border/80 bg-muted/40 p-3.5">
                <p className="flex items-center gap-2 font-semibold">
                  <Smartphone className="size-4 text-primary" />
                  Android / Chrome / Edge
                </p>
                <p className="flex items-center gap-2 text-muted-foreground">
                  <MoreVertical className="size-3.5 shrink-0 text-primary" />
                  1. Open your browser menu (<strong>⋮</strong>) or address bar install icon.
                </p>
                <p className="text-muted-foreground">
                  2. Select <strong>&ldquo;Install app&rdquo;</strong> or{" "}
                  <strong>&ldquo;Add to Home screen&rdquo;</strong>.
                </p>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            <Button variant="outline" size="sm" onClick={() => pwa.setInstallDialogOpen(false)}>
              Later
            </Button>
            <Button size="sm" onClick={() => pwa.markInstalled(true)}>
              Done, I installed it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PageLoader() {
  return (
    <div className="grid min-h-64 place-items-center">
      <LoaderCircle className="size-6 animate-spin text-primary" />
    </div>
  );
}

function SearchResults({ query, onChoose }: { query: string; onChoose: () => void }) {
  const { data: subjects = [] } = useSubjects();
  const { data: assignments = [] } = useAssignments();
  const { data: notices = [] } = useNotices();
  const { data: events = [] } = useEvents();

  const searchItems = [
    ...subjects.map((item) => ({
      label: item.name,
      detail: `${item.code} · ${item.credits} credits`,
      to: "/subjects" as const,
    })),
    ...assignments.map((item) => ({
      label: item.title,
      detail: `${item.subjects?.name ?? "Course"} · Due ${item.due_date}`,
      to: "/assignments" as const,
    })),
    ...notices.map((item) => ({
      label: item.title,
      detail: `${item.category} · ${item.published_date}`,
      to: "/notices" as const,
    })),
    ...events.map((item) => ({
      label: item.title,
      detail: `${item.category} · ${item.event_date}`,
      to: "/events" as const,
    })),
  ];
  const results = searchItems
    .filter((item) => `${item.label} ${item.detail}`.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 5);

  return (
    <div className="absolute right-0 top-11 z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-md border border-border bg-popover shadow-lg">
      <p className="border-b border-border px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Campus results
      </p>
      {results.length ? (
        results.map((item) => (
          <Link
            key={`${item.to}-${item.label}`}
            to={item.to}
            onClick={onChoose}
            className="block border-b border-border/70 px-3 py-2.5 last:border-0 hover:bg-accent"
          >
            <p className="text-xs font-medium">{item.label}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">{item.detail}</p>
          </Link>
        ))
      ) : (
        <p className="px-3 py-5 text-center text-xs text-muted-foreground">
          No campus results found.
        </p>
      )}
    </div>
  );
}

function PageContent({ page }: { page: PageId }) {
  switch (page) {
    case "overview":
      return <Overview />;
    case "my-day":
      return <MyDay />;
    case "timetable":
      return <Timetable />;
    case "subjects":
      return <SubjectsDirectory />;
    case "notices":
      return <NoticeIntelligence />;
    case "assistant":
      return <Assistant />;
    case "assignments":
      return <AssignmentsPage />;
    case "attendance":
      return <AttendanceWorkspace />;
    case "issues":
      return <IssuesPage />;
    case "events":
      return <EventsPage />;
    case "settings":
      return <SettingsPage />;
    case "admin":
      return <AdminDashboard />;
    default:
      return <Overview />;
  }
}

function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        {eyebrow && (
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-semibold leading-tight tracking-normal sm:text-[28px]">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

function SectionTitle({
  title,
  detail,
  action,
}: {
  title: string;
  detail?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
      </div>
      {action}
    </div>
  );
}

function MetricCard({
  label,
  value,
  change,
  icon: Icon,
  tone,
  helper,
}: {
  label: string;
  value: string;
  change: string;
  icon: typeof Activity;
  tone: Tone;
  helper: string;
}) {
  return (
    <Card className="rounded-lg border-border/80 bg-card p-4 shadow-none sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
        </div>
        <div
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-md border",
            toneClasses[tone],
          )}
        >
          <Icon className="size-[17px]" strokeWidth={1.9} />
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-2 text-[11px]">
        <span className="flex items-center gap-1 font-medium text-success">
          <ArrowUpRight className="size-3.5" />
          {change}
        </span>
        <span className="truncate text-muted-foreground">{helper}</span>
      </div>
    </Card>
  );
}

/* ==================== OVERVIEW (PRESERVED LAYOUT, LIVE DATA) ==================== */
function Overview() {
  const { profile, student, teacher, role } = useAuth();
  const { data: timetableSlots = [] } = useTimetableSlots();
  const { data: attendanceRecords = [] } = useAttendanceRecords();
  const { data: attendanceSessions = [] } = useAttendanceSessions();
  const { data: assignments = [] } = useAssignments();
  const { data: submissions = [] } = useAssignmentSubmissions();
  const { data: notices = [] } = useNotices();
  const { data: events = [] } = useEvents();
  const { data: notifications = [] } = useNotifications();
  const { data: studentsList = [] } = useStudents(role === "admin");
  const { data: issues = [] } = useCampusIssues();
  const [showAllToday, setShowAllToday] = useState(false);

  const today = todayIsoDate();
  const todayDay = weekdayForDate(today);
  const overviewSectionId = useMemo(
    () => pickPrimarySectionId(timetableSlots, student?.section_id),
    [timetableSlots, student?.section_id],
  );
  const todaySlots = useMemo(
    () =>
      timetableSlots
        .filter((s) => s.day_of_week === todayDay)
        .filter((s) => {
          if (role === "teacher" && teacher) return s.teacher_id === teacher.id;
          return !overviewSectionId || s.section_id === overviewSectionId;
        })
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [timetableSlots, todayDay, role, teacher, overviewSectionId],
  );

  const classSlotsToday = todaySlots.filter((s) => s.slot_kind !== "break");
  const nextClass = classSlotsToday[0];

  const submissionByAssignment = useMemo(
    () => new Map(submissions.map((s) => [s.assignment_id, s.status])),
    [submissions],
  );
  const completedAssignments = assignments.filter(
    (a) => submissionByAssignment.get(a.id) === "Completed",
  ).length;
  const pendingCount = assignments.length - completedAssignments;

  const totalAtt = attendanceRecords.length;
  const presentAtt = attendanceRecords.filter(
    (r) => r.status === "Present" || r.status === "Late",
  ).length;
  const attendancePct = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 1000) / 10 : 0;

  const unreadCount = notifications.filter((n) => n.unread).length;
  const importantNoticesCount = notices.filter((n) => n.priority === "Important").length;

  const weeklyChartData = useMemo(() => {
    const map: Record<string, { attended: number; total: number }> = {};
    for (const day of WEEKDAYS) map[day.slice(0, 3)] = { attended: 0, total: 0 };
    for (const rec of attendanceRecords) {
      const key = weekdayForDate(rec.session_date).slice(0, 3);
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
      };
    });
  }, [attendanceRecords]);

  const firstName = profile?.full_name.split(" ")[0] ?? "Welcome";

  return (
    <>
      <PageHeading
        eyebrow={formatLongDate(today)}
        title={`Good morning, ${firstName}`}
        description={
          role === "student" && student
            ? `Here’s your live academic pulse for ${student.usn} · ${student.departments?.code ?? ""} Section ${student.sections?.name ?? ""}.`
            : role === "teacher" && teacher
              ? `Faculty workspace for ${teacher.employee_code} · ${teacher.departments?.code ?? ""}.`
              : "Live campus operations and academic metrics across AITM."
        }
        action={
          <Link
            to={role === "teacher" ? "/attendance" : "/my-day"}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-input bg-card px-3 text-xs font-medium hover:bg-accent"
          >
            {role === "teacher" ? "Mark attendance" : "Open my day"}
            <ArrowRight className="size-3.5" />
          </Link>
        }
      />

      <div className="mb-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {role === "admin" ? (
          <>
            <MetricCard
              label="Attendance"
              value={`${attendancePct}%`}
              change={`${attendanceSessions.length} sessions`}
              helper="campus-wide average"
              tone="green"
              icon={ClipboardCheck}
            />
            <MetricCard
              label="Active students"
              value={String(studentsList.length).padStart(2, "0")}
              change="Verified USNs"
              helper="enrolled across sections"
              tone="amber"
              icon={GraduationCap}
            />
            <MetricCard
              label="Open issues"
              value={String(issues.filter((i) => i.status !== "Resolved").length).padStart(2, "0")}
              change={`${issues.length} total`}
              helper="campus support tickets"
              tone="indigo"
              icon={Wifi}
            />
          </>
        ) : (
          <>
            <MetricCard
              label="Attendance"
              value={`${attendancePct}%`}
              change={`${presentAtt}/${totalAtt} classes`}
              helper={attendancePct >= 75 ? "above 75% requirement" : "below 75% target"}
              tone="green"
              icon={ClipboardCheck}
            />
            <MetricCard
              label={role === "teacher" ? "Sessions taken" : "Pending work"}
              value={String(role === "teacher" ? attendanceSessions.length : pendingCount).padStart(
                2,
                "0",
              )}
              change={
                role === "teacher"
                  ? `${assignments.length} assignments`
                  : `${completedAssignments} completed`
              }
              helper={role === "teacher" ? "recorded in ERP" : "coursework queue"}
              tone="amber"
              icon={ListChecks}
            />
            <MetricCard
              label="Classes today"
              value={String(classSlotsToday.length).padStart(2, "0")}
              change={nextClass ? `Next at ${formatShortTime(nextClass.start_time)}` : "No classes"}
              helper={nextClass?.room ?? todayDay}
              tone="indigo"
              icon={CalendarDays}
            />
          </>
        )}
        <MetricCard
          label="New updates"
          value={String(unreadCount).padStart(2, "0")}
          change={`${importantNoticesCount} important`}
          helper={notices[0]?.title ?? "all caught up"}
          tone="rose"
          icon={Bell}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(290px,0.9fr)]">
        <section>
          <Card className="rounded-lg border-border/80 bg-card p-4 shadow-none sm:p-5">
            <SectionTitle
              title="Today’s schedule"
              detail={`${todayDay}${student?.sections ? ` · Section ${student.sections.name}` : ""}`}
              action={
                <Link to="/timetable" className="text-xs font-medium text-primary hover:underline">
                  Full timetable <ArrowRight className="ml-1 inline size-3.5" />
                </Link>
              }
            />
            <div className="mt-5 space-y-0">
              {todaySlots.length > 0 ? (
                <>
                  {(showAllToday ? todaySlots : todaySlots.slice(0, 4)).map((item, index) => (
                    <ScheduleRow key={item.id} item={item} current={index === 0} />
                  ))}
                  {todaySlots.length > 4 && (
                    <button
                      type="button"
                      className="ml-[74px] mt-3 text-xs font-medium text-muted-foreground hover:text-primary"
                      onClick={() => setShowAllToday((prev) => !prev)}
                    >
                      {showAllToday
                        ? "Show fewer classes"
                        : `Show ${todaySlots.length - 4} more classes`}
                    </button>
                  )}
                </>
              ) : (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No timetable sessions scheduled for {todayDay}.
                </p>
              )}
            </div>
          </Card>

          <Card className="mt-5 rounded-lg border-border/80 bg-card p-4 shadow-none sm:p-5">
            <SectionTitle
              title="Academic pulse"
              detail="Attendance activity by weekday"
              action={
                <Link to="/attendance" className="text-xs font-medium text-primary hover:underline">
                  View analytics <ArrowRight className="ml-1 inline size-3.5" />
                </Link>
              }
            />
            <div className="grid gap-5 md:grid-cols-[1.3fr_0.7fr]">
              <div className="h-48 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyChartData} margin={{ left: -26, right: 4, top: 8 }}>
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
                      cursor={{ fill: "var(--muted)" }}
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
                      maxBarSize={24}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-col justify-center border-t border-border pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
                <p className="text-xs text-muted-foreground">Assignments completed</p>
                <p className="mt-1 text-2xl font-semibold">
                  {completedAssignments}
                  <span className="text-base font-medium text-muted-foreground">
                    {" "}
                    / {assignments.length}
                  </span>
                </p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-tone-teal"
                    style={{
                      width: `${assignments.length > 0 ? Math.round((completedAssignments / assignments.length) * 100) : 0}%`,
                    }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {pendingCount} pending · synced with Supabase
                </p>
                <Link
                  to="/assignments"
                  className="mt-5 inline-flex items-center gap-1 text-xs font-medium text-primary"
                >
                  Go to assignments <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>
          </Card>
        </section>

        <section className="space-y-5">
          <Card className="rounded-lg border-border/80 bg-card p-4 shadow-none sm:p-5">
            <SectionTitle
              title="Campus updates"
              detail="Latest from around AITM"
              action={
                <Link to="/notices" className="text-xs font-medium text-primary hover:underline">
                  All notices
                </Link>
              }
            />
            <div className="divide-y divide-border">
              {notices.slice(0, 3).map((notice) => (
                <NoticeListRow key={notice.id} notice={notice} />
              ))}
              {notices.length === 0 && (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No notices published yet.
                </p>
              )}
            </div>
          </Card>

          <Card className="rounded-lg border-border/80 bg-card p-4 shadow-none sm:p-5">
            <SectionTitle
              title="Coming up"
              detail="Upcoming campus events"
              action={
                <Link to="/events" className="text-xs font-medium text-primary hover:underline">
                  All events
                </Link>
              }
            />
            <div className="space-y-3">
              {events.slice(0, 2).map((event) => (
                <EventCompact key={event.id} event={event} />
              ))}
              {events.length === 0 && (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No upcoming events.
                </p>
              )}
            </div>
          </Card>

          <div className="flex items-center gap-3 rounded-lg border border-tone-indigo/20 bg-tone-indigo/5 px-4 py-3.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-md bg-tone-indigo/10 text-tone-indigo">
              <Sparkles className="size-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">Need a hand?</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Ask PULSE AI powered by Gemini.
              </p>
            </div>
            <Link to="/assistant" className="text-xs font-semibold text-primary">
              Ask <ArrowRight className="ml-1 inline size-3.5" />
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}

function ScheduleRow({
  item,
  current = false,
}: {
  item: TimetableSlotWithDetails;
  current?: boolean;
}) {
  const tone = normalizeTone(item.tone);
  const start = formatShortTime(item.start_time);
  const end = formatShortTime(item.end_time);

  if (item.slot_kind === "break") {
    return (
      <div className="flex items-center gap-4 py-2">
        <span className="w-12 shrink-0 text-[11px] tabular-nums text-muted-foreground">
          {start}
        </span>
        <div className="flex flex-1 items-center gap-2 border-y border-dashed border-border py-2 text-[11px] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-tone-amber" />
          {item.title_override ?? "Break"}
          <span className="ml-auto">{item.room}</span>
        </div>
      </div>
    );
  }
  return (
    <div className="group relative flex gap-4 py-2.5">
      <div className="w-12 shrink-0 pt-0.5 text-right">
        <p className="text-[11px] font-medium tabular-nums">{start}</p>
        <p className="mt-1 text-[10px] tabular-nums text-muted-foreground">{end}</p>
      </div>
      <div
        className={cn(
          "relative min-w-0 flex-1 rounded-md border px-3.5 py-3",
          toneClasses[tone],
          current && "ring-1 ring-primary/40",
        )}
      >
        {current && (
          <span className="absolute -left-[7px] top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-card bg-primary" />
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold">
              {item.subjects?.name ?? item.title_override ?? "Class"}
            </p>
            <p className="mt-1 truncate text-[10px] opacity-80">
              {item.teachers?.full_name ?? "Faculty"} · {item.room}
            </p>
          </div>
          <Badge
            variant="outline"
            className="border-current/20 bg-card/60 px-2 py-0.5 text-[9px] font-medium"
          >
            {item.subjects?.code ?? item.slot_kind}
          </Badge>
        </div>
      </div>
    </div>
  );
}

function NoticeListRow({ notice }: { notice: NoticeRow }) {
  return (
    <div className="flex gap-3 py-3.5 first:pt-1 last:pb-1">
      <div
        className={cn(
          "mt-0.5 grid size-8 shrink-0 place-items-center rounded-md border",
          notice.priority === "Important" ? toneClasses.rose : toneClasses.blue,
        )}
      >
        <FileText className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="min-w-0 flex-1 truncate text-xs font-semibold">{notice.title}</p>
          {notice.priority === "Important" && (
            <span className="size-1.5 rounded-full bg-tone-rose" />
          )}
        </div>
        <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-muted-foreground">
          {notice.summary}
        </p>
        <p className="mt-2 text-[10px] text-muted-foreground">
          {notice.category} · {notice.published_date}
        </p>
      </div>
    </div>
  );
}

function EventCompact({ event }: { event: EventRow }) {
  const tone = normalizeTone(event.tone);
  return (
    <Link
      to="/events"
      className="flex items-center gap-3 rounded-md border border-border/80 p-2.5 hover:bg-accent/50"
    >
      <div
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-md border",
          toneClasses[tone],
        )}
      >
        <CalendarDays className="size-[18px]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold">{event.title}</p>
        <p className="mt-1 text-[10px] text-muted-foreground">
          {event.event_date} · {event.venue}
        </p>
      </div>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

/* ==================== MY DAY ==================== */
function MyDay() {
  const { role, teacher } = useAuth();
  const { data: timetableSlots = [] } = useTimetableSlots();
  const { data: assignments = [] } = useAssignments();
  const { data: notices = [] } = useNotices();
  const [date, setDate] = useState(todayIsoDate);
  const selectedDay = weekdayForDate(date);
  const { student } = useAuth();
  const myDaySectionId = useMemo(
    () => pickPrimarySectionId(timetableSlots, student?.section_id),
    [timetableSlots, student?.section_id],
  );

  const daySlots = useMemo(
    () =>
      timetableSlots
        .filter((s) => s.day_of_week === selectedDay)
        .filter((s) => {
          if (role === "teacher" && teacher) return s.teacher_id === teacher.id;
          return !myDaySectionId || s.section_id === myDaySectionId;
        })
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [timetableSlots, selectedDay, role, teacher, myDaySectionId],
  );

  const shiftDate = (offset: number) => {
    const parsed = new Date(`${date}T12:00:00`);
    parsed.setDate(parsed.getDate() + offset);
    setDate(parsed.toISOString().slice(0, 10));
  };

  return (
    <>
      <PageHeading
        eyebrow="Your personal schedule"
        title="Make today yours"
        description="Your classes, focus time, and deadlines synced from Supabase."
        action={
          <div className="flex items-center gap-1 rounded-md border border-input bg-card p-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label="Previous day"
              onClick={() => shiftDate(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.currentTarget.value)}
              className="h-8 w-[145px] border-0 bg-transparent px-1 text-xs shadow-none"
            />
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label="Next day"
              onClick={() => shiftDate(1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.7fr)]">
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="text-xs font-semibold">{formatLongDate(date)}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Live timetable schedule for {selectedDay}.
              </p>
            </div>
            <Badge variant="outline" className="text-[10px]">
              {daySlots.filter((s) => s.slot_kind !== "break").length} classes ·{" "}
              {assignments.length} assignments
            </Badge>
          </div>
          <div className="relative space-y-2 before:absolute before:bottom-4 before:left-[57px] before:top-4 before:w-px before:bg-border">
            {daySlots.map((item, index) => (
              <div
                key={item.id}
                className="relative grid grid-cols-[44px_26px_minmax(0,1fr)] items-start gap-2"
              >
                <span className="pt-4 text-right text-[10px] font-medium tabular-nums text-muted-foreground">
                  {formatShortTime(item.start_time)}
                </span>
                <div className="relative z-10 mt-[17px] grid size-3 place-items-center rounded-full border-2 border-background bg-primary">
                  <span className="size-1 rounded-full bg-primary-foreground" />
                </div>
                {item.slot_kind === "break" ? (
                  <div className="border-b border-dashed border-border px-2 py-4 text-xs text-muted-foreground">
                    {item.title_override ?? "Break"}
                    <span className="float-right text-[10px]">{item.room}</span>
                  </div>
                ) : (
                  <Card
                    className={cn(
                      "my-1 rounded-lg border p-3.5 shadow-none",
                      toneClasses[normalizeTone(item.tone)],
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold">{item.subjects?.name ?? "Class"}</p>
                        <p className="mt-1 text-[10px] opacity-80">
                          {item.teachers?.full_name ?? "Faculty"} · {item.room}
                        </p>
                      </div>
                      <span className="text-[10px] font-medium tabular-nums">
                        {formatShortTime(item.start_time)}–{formatShortTime(item.end_time)}
                      </span>
                    </div>
                    {index === 0 && (
                      <p className="mt-3 flex items-center gap-1.5 text-[10px] font-semibold text-tone-indigo">
                        <Clock3 className="size-3.5" />
                        First class of the day
                      </p>
                    )}
                  </Card>
                )}
              </div>
            ))}
            {daySlots.length === 0 && (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No classes scheduled on {selectedDay}.
              </p>
            )}
          </div>
        </section>
        <aside className="space-y-5">
          <Card className="rounded-lg border-border/80 p-4 shadow-none">
            <SectionTitle title="A few reminders" detail="Live deadlines & notices" />
            <div className="space-y-3">
              {assignments.slice(0, 2).map((a) => (
                <Reminder
                  key={a.id}
                  icon={AlertCircle}
                  tone="amber"
                  title={a.title}
                  text={`${a.subjects?.code ?? ""} · Due ${a.due_date}`}
                />
              ))}
              {notices.slice(0, 2).map((n) => (
                <Reminder
                  key={n.id}
                  icon={FileText}
                  tone="rose"
                  title={n.title}
                  text={n.action_required || n.published_date}
                />
              ))}
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}

function Reminder({
  icon: Icon,
  tone,
  title,
  text,
}: {
  icon: typeof Activity;
  tone: Tone;
  title: string;
  text: string;
}) {
  return (
    <div className="flex gap-2.5">
      <div
        className={cn(
          "mt-0.5 grid size-7 shrink-0 place-items-center rounded-md",
          toneClasses[tone],
        )}
      >
        <Icon className="size-3.5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium">{title}</p>
        <p className="mt-1 text-[10px] text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}

/* ==================== TIMETABLE ==================== */
const OFFICIAL_CSE_COLS = [
  {
    start: "10:00",
    end: "10:50",
    top: "10:00 AM",
    bottom: "10:50 AM",
    isBreak: false,
    breakText: "",
  },
  {
    start: "10:50",
    end: "11:40",
    top: "10:50 AM",
    bottom: "11:40 AM",
    isBreak: false,
    breakText: "",
  },
  {
    start: "11:40",
    end: "11:55",
    top: "11:40 AM",
    bottom: "11:55 AM",
    isBreak: true,
    breakText: "TEA BREAK",
  },
  {
    start: "11:55",
    end: "12:45",
    top: "11:55 AM",
    bottom: "12:45 PM",
    isBreak: false,
    breakText: "",
  },
  {
    start: "12:45",
    end: "13:35",
    top: "12:45 PM",
    bottom: "1:35 PM",
    isBreak: false,
    breakText: "",
  },
  {
    start: "13:35",
    end: "14:30",
    top: "1:35 PM",
    bottom: "2:30 PM",
    isBreak: true,
    breakText: "LUNCH BREAK",
  },
  {
    start: "14:30",
    end: "15:30",
    top: "2:30 PM",
    bottom: "3:30 PM",
    isBreak: false,
    breakText: "",
  },
  {
    start: "15:30",
    end: "16:30",
    top: "3:30 PM",
    bottom: "4:30 PM",
    isBreak: false,
    breakText: "",
  },
  {
    start: "16:30",
    end: "17:15",
    top: "4:30 PM",
    bottom: "5:15 PM",
    isBreak: false,
    breakText: "",
  },
] as const;

function Timetable() {
  const { role, student, teacher } = useAuth();
  const queryClient = useQueryClient();
  const { data: slots = [], isLoading } = useTimetableSlots();
  const { data: sections = [] } = useSections();
  const { data: subjects = [] } = useSubjects();
  const { data: teachers = [] } = useTeachers();

  const [mode, setMode] = useState<"week" | "day">("week");
  const manualModeRef = useRef(false);
  const [day, setDay] = useState<Weekday>("Monday");
  const [sectionId, setSectionId] = useState<string>("");
  const [subjectFilter, setSubjectFilter] = useState("All subjects");
  const [facultyFilter, setFacultyFilter] = useState("All faculty");
  const [editItem, setEditItem] = useState<TimetableSlotWithDetails | null>(null);
  const [editRoom, setEditRoom] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");

  useEffect(() => {
    setDay(weekdayForDate(todayIsoDate()));
    if (!manualModeRef.current && typeof window !== "undefined" && window.innerWidth < 768) {
      setMode("day");
    }
  }, []);

  // Prioritize sections with active schedules, placing Sem 3 Section C (Official CSE Timetable) first
  const sectionOptions = useMemo(() => {
    const withSlots = new Map<
      string,
      { id: string; label: string; semNumber: number; secName: string; defaultRoom: string | null }
    >();
    for (const sec of sections) {
      const hasSlots = slots.some((s) => s.section_id === sec.id);
      if (!hasSlots && sec.semesters?.number !== 3) continue;
      const semNum = sec.semesters?.number ?? 0;
      withSlots.set(sec.id, {
        id: sec.id,
        label:
          semNum === 3 && sec.name === "C"
            ? "CSE · Sem 3 · Section C (w.e.f 24/07/2026)"
            : `${sec.departments?.code ?? "CSE"} · Sem ${semNum} · Section ${sec.name}`,
        semNumber: semNum,
        secName: sec.name,
        defaultRoom: sec.default_room,
      });
    }
    return Array.from(withSlots.values()).sort((a, b) => {
      if (a.semNumber === 3 && a.secName === "C") return -1;
      if (b.semNumber === 3 && b.secName === "C") return 1;
      return a.semNumber - b.semNumber || a.secName.localeCompare(b.secName);
    });
  }, [sections, slots]);

  const effectiveSectionId = useMemo(() => {
    if (sectionId && sectionOptions.some((o) => o.id === sectionId)) return sectionId;
    const officialOpt = sectionOptions.find((o) => o.semNumber === 3 && o.secName === "C");
    if (officialOpt) return officialOpt.id;
    if (student?.section_id && sectionOptions.some((o) => o.id === student.section_id)) {
      return student.section_id;
    }
    return sectionOptions[0]?.id ?? "";
  }, [sectionId, sectionOptions, student?.section_id]);

  const activeSectionMeta = useMemo(
    () => sectionOptions.find((o) => o.id === effectiveSectionId) ?? null,
    [sectionOptions, effectiveSectionId],
  );

  const scopedSlots = useMemo(() => {
    if (role === "teacher" && teacher) {
      const teacherSlots = slots.filter((s) => s.teacher_id === teacher.id);
      if (teacherSlots.length > 0 && !sectionId) return teacherSlots;
    }
    if (effectiveSectionId) {
      return slots.filter((s) => s.section_id === effectiveSectionId);
    }
    return slots;
  }, [slots, role, teacher, sectionId, effectiveSectionId]);

  const filtered = (items: TimetableSlotWithDetails[]) =>
    items.filter(
      (item) =>
        (subjectFilter === "All subjects" || item.subjects?.name === subjectFilter) &&
        (facultyFilter === "All faculty" || item.teachers?.full_name === facultyFilter),
    );

  const isOfficialCseGrid = useMemo(
    () =>
      scopedSlots.some(
        (s) => formatShortTime(s.start_time) === "10:00" || formatShortTime(s.end_time) === "17:15",
      ),
    [scopedSlots],
  );

  const legacyTimeSlots = useMemo(() => {
    const times = Array.from(new Set(scopedSlots.map((s) => formatShortTime(s.start_time)))).sort();
    return times.length ? times : ["10:00", "10:50", "11:55", "12:45", "14:30", "15:30"];
  }, [scopedSlots]);

  const semesterSubjects = useMemo(() => {
    const targetSem = activeSectionMeta?.semNumber;
    const matching = targetSem
      ? subjects.filter((s) => s.semesters?.number === targetSem)
      : subjects;
    return matching.length ? matching : subjects;
  }, [subjects, activeSectionMeta?.semNumber]);

  const openEdit = (item: TimetableSlotWithDetails) => {
    if (role !== "admin") return;
    setEditItem(item);
    setEditRoom(item.room);
    setEditStart(formatShortTime(item.start_time));
    setEditEnd(formatShortTime(item.end_time));
  };

  const saveEdit = async () => {
    if (!editItem) return;
    const { error } = await supabase
      .from("timetable_slots")
      .update({ room: editRoom.trim(), start_time: editStart, end_time: editEnd })
      .eq("id", editItem.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["erp", "timetable"] });
    toast.success("Timetable slot updated.");
    setEditItem(null);
  };

  if (isLoading) {
    return (
      <div className="grid min-h-64 place-items-center">
        <LoaderCircle className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <PageHeading
        eyebrow={
          activeSectionMeta
            ? `${activeSectionMeta.label} · ${activeSectionMeta.defaultRoom ?? "Lecture Hall No.: 14"}`
            : "Department of Computer Science & Engineering"
        }
        title="CSE Timetable"
        description="Official Angadi Institute of Technology and Management schedule loaded live from Supabase."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                manualModeRef.current = true;
                setMode(mode === "week" ? "day" : "week");
              }}
            >
              <CalendarDays className="size-4" />
              {mode === "week" ? "Mobile / Day view" : "Matrix view"}
            </Button>
          </div>
        }
      />

      <Card className="mb-5 rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">
              Suresh Angadi Education Foundation&apos;s · AITM Belagavi
            </p>
            <h2 className="mt-1 text-sm font-semibold sm:text-base">
              Department of Computer Science &amp; Engineering
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {activeSectionMeta?.semNumber === 3
                ? "III Semester BE (ODD Semester · Aug 2026 – Dec 2026) · Section C · Lecture Hall No.: 14 · w.e.f: 24/07/2026"
                : `${activeSectionMeta?.label ?? "Active Class Schedule"} · ${activeSectionMeta?.defaultRoom ?? "AITM Block"}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className="gap-1.5 text-[10px]">
              <span className="size-1.5 rounded-full bg-success" />
              {scopedSlots.length} synced slots
            </Badge>
          </div>
        </div>
      </Card>

      <div className="mb-4 grid gap-2 sm:flex sm:flex-wrap sm:items-center">
        {sectionOptions.length > 0 && (
          <select
            aria-label="Select semester and section"
            value={effectiveSectionId}
            onChange={(e) => setSectionId(e.currentTarget.value)}
            className="h-9 w-full rounded-md border border-input bg-card px-3 text-xs font-medium sm:w-auto sm:min-w-[260px]"
          >
            {sectionOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Filter by subject"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.currentTarget.value)}
          className="h-9 w-full rounded-md border border-input bg-card px-3 text-xs sm:w-auto sm:min-w-[160px]"
        >
          <option>All subjects</option>
          {semesterSubjects.map((item) => (
            <option key={item.id}>{item.name}</option>
          ))}
        </select>
        <select
          aria-label="Filter by faculty"
          value={facultyFilter}
          onChange={(e) => setFacultyFilter(e.currentTarget.value)}
          className="h-9 w-full rounded-md border border-input bg-card px-3 text-xs sm:w-auto sm:min-w-[160px]"
        >
          <option>All faculty</option>
          {teachers.map((item) => (
            <option key={item.id}>{item.full_name}</option>
          ))}
        </select>
      </div>

      <div className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto border-b border-border pb-2">
        {WEEKDAYS.map((item) => {
          const activeDay = day === item && mode === "day";
          return (
            <Button
              key={item}
              variant={activeDay ? "default" : "ghost"}
              size="sm"
              onClick={() => {
                manualModeRef.current = true;
                setDay(item);
                setMode("day");
              }}
              className={cn(
                "h-9 shrink-0 rounded-full px-4 text-xs",
                !activeDay && "text-muted-foreground",
              )}
            >
              {item.slice(0, 3)}
            </Button>
          );
        })}
      </div>

      {mode === "day" ? (
        <div className="space-y-2.5">
          {filtered(scopedSlots.filter((s) => s.day_of_week === day))
            .sort((a, b) => a.start_time.localeCompare(b.start_time))
            .map((item) => {
              const displayTitle = item.title_override ?? item.subjects?.name ?? "Class";
              const isBreak = item.slot_kind === "break";
              return (
                <Card key={item.id} className="rounded-xl p-3.5 sm:p-4">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-4">
                    <div className="flex items-center justify-between sm:block sm:w-36 sm:shrink-0">
                      <p className="text-xs font-semibold tabular-nums text-foreground">
                        {formatTime12(item.start_time)} – {formatTime12(item.end_time)}
                      </p>
                      <Badge variant="outline" className="mt-0 text-[9px] uppercase sm:mt-1">
                        {isBreak
                          ? "Break"
                          : item.slot_kind === "lab"
                            ? "Lab / Batches"
                            : (item.subjects?.code ?? "Class")}
                      </Badge>
                    </div>
                    <div
                      className={cn(
                        "min-w-0 flex-1 rounded-lg border px-3.5 py-2.5",
                        toneClasses[normalizeTone(item.tone)],
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold leading-snug">{displayTitle}</p>
                          {!isBreak &&
                            item.subjects?.name &&
                            item.title_override &&
                            item.title_override !== item.subjects.name && (
                              <p className="mt-0.5 text-[11px] opacity-85">{item.subjects.name}</p>
                            )}
                          <p className="mt-1 text-[11px] opacity-80">
                            {isBreak
                              ? item.room
                              : `${item.teachers?.full_name ?? "CS Faculty"} · ${item.room}`}
                          </p>
                        </div>
                        {role === "admin" && !isBreak && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 shrink-0"
                            aria-label="Edit timetable slot"
                            onClick={() => openEdit(item)}
                          >
                            <Settings2 className="size-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          {filtered(scopedSlots.filter((s) => s.day_of_week === day)).length === 0 && (
            <EmptyState
              title={`No classes matching filters on ${day}`}
              detail="Try clearing your subject/faculty filter or select another weekday."
            />
          )}
        </div>
      ) : isOfficialCseGrid ? (
        <Card className="overflow-x-auto rounded-xl p-0">
          <table className="w-full min-w-[940px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="w-20 border-r border-border px-2 py-3 text-left">Day / Time</th>
                {OFFICIAL_CSE_COLS.map((col) => (
                  <th
                    key={col.start}
                    className="border-r border-border px-1.5 py-2.5 last:border-r-0"
                  >
                    <div>{col.top}</div>
                    <div className="text-[9px] font-normal lowercase opacity-75">to</div>
                    <div>{col.bottom}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {WEEKDAYS.map((weekday, rowIdx) => {
                const dayList = filtered(scopedSlots.filter((s) => s.day_of_week === weekday));
                const cells: React.ReactNode[] = [];
                let c = 0;

                while (c < OFFICIAL_CSE_COLS.length) {
                  const col = OFFICIAL_CSE_COLS[c]!;
                  if (col.isBreak) {
                    if (rowIdx === 0) {
                      cells.push(
                        <td
                          key={`brk-${col.start}`}
                          rowSpan={WEEKDAYS.length}
                          className="w-12 border-r border-border bg-tone-amber/10 px-1 py-3 text-center align-middle"
                        >
                          <span className="inline-block [writing-mode:vertical-rl] rotate-180 text-[10px] font-semibold tracking-[0.2em] text-tone-amber">
                            {col.breakText}
                          </span>
                        </td>,
                      );
                    }
                    c += 1;
                    continue;
                  }

                  const slot = dayList.find((s) => formatShortTime(s.start_time) === col.start);
                  if (!slot) {
                    cells.push(
                      <td
                        key={`${weekday}-${col.start}-empty`}
                        className="border-r border-border/70 p-1.5 last:border-r-0"
                      />,
                    );
                    c += 1;
                    continue;
                  }

                  const slotEnd = formatShortTime(slot.end_time);
                  let span = 1;
                  while (
                    c + span < OFFICIAL_CSE_COLS.length &&
                    !OFFICIAL_CSE_COLS[c + span]!.isBreak &&
                    OFFICIAL_CSE_COLS[c + span]!.end <= slotEnd
                  ) {
                    span += 1;
                  }

                  const title = slot.title_override ?? slot.subjects?.name ?? "Class";
                  cells.push(
                    <td
                      key={slot.id}
                      colSpan={span}
                      className="border-r border-border/70 p-1.5 align-top last:border-r-0"
                    >
                      <button
                        type="button"
                        onClick={() => openEdit(slot)}
                        className={cn(
                          "flex min-h-[70px] w-full flex-col justify-between rounded-lg border p-2 text-left transition-shadow hover:shadow-sm",
                          toneClasses[normalizeTone(slot.tone)],
                          role === "admin" ? "cursor-pointer" : "cursor-default",
                        )}
                      >
                        <div>
                          <p className="text-[11px] font-semibold leading-tight">{title}</p>
                          {slot.subjects?.code && (
                            <p className="mt-0.5 font-mono text-[9px] opacity-80">
                              {slot.subjects.code}
                            </p>
                          )}
                        </div>
                        <p className="mt-1.5 truncate text-[9px] opacity-80">{slot.room}</p>
                      </button>
                    </td>,
                  );
                  c += span;
                }

                return (
                  <tr key={weekday} className="min-h-[82px]">
                    <th className="border-r border-border bg-muted/25 px-2.5 py-3 text-xs font-bold uppercase tracking-wider text-foreground">
                      {weekday.slice(0, 3)}
                    </th>
                    {cells}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-[82px_repeat(6,minmax(0,1fr))] border-b border-border bg-muted/50">
              <div className="p-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Time
              </div>
              {WEEKDAYS.map((item) => (
                <div
                  key={item}
                  className="border-l border-border p-3 text-center text-[11px] font-semibold"
                >
                  {item.slice(0, 3)}
                </div>
              ))}
            </div>
            {legacyTimeSlots.map((time) => (
              <div
                key={time}
                className="grid min-h-[84px] grid-cols-[82px_repeat(6,minmax(0,1fr))] border-b border-border last:border-0"
              >
                <div className="px-3 py-3 text-[10px] tabular-nums text-muted-foreground">
                  {time}
                </div>
                {WEEKDAYS.map((weekday) => {
                  const item = filtered(scopedSlots).find(
                    (slot) =>
                      slot.day_of_week === weekday && formatShortTime(slot.start_time) === time,
                  );
                  return (
                    <div key={weekday} className="border-l border-border p-1.5">
                      {item ? (
                        <button
                          type="button"
                          className={cn(
                            "h-full min-h-[68px] w-full rounded-md border p-2 text-left transition-shadow hover:shadow-sm",
                            toneClasses[normalizeTone(item.tone)],
                          )}
                          onClick={() => openEdit(item)}
                        >
                          <p className="line-clamp-2 text-[10px] font-semibold">
                            {item.title_override ?? item.subjects?.name ?? "Break"}
                          </p>
                          <p className="mt-1 truncate text-[9px] opacity-75">{item.room}</p>
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Official Course Legend, Batches, and Authority Directory */}
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.85fr)]">
        <Card className="rounded-xl p-4 sm:p-5">
          <SectionTitle
            title="Subjects & assigned faculty"
            detail={`${activeSectionMeta?.semNumber ? `Semester ${activeSectionMeta.semNumber}` : "CSE"} · ${semesterSubjects.length} courses`}
          />
          <div className="space-y-2.5 sm:hidden">
            {semesterSubjects.map((sub, idx) => (
              <div key={sub.id} className="rounded-lg border border-border/70 bg-background/50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-primary">
                    {idx + 1}. {sub.code}
                  </span>
                  <Badge variant="outline" className="text-[9px]">
                    {sub.credits} cr
                  </Badge>
                </div>
                <p className="mt-1 text-xs font-semibold">{sub.name}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{sub.description}</p>
              </div>
            ))}
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left">
              <thead className="border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Sl</th>
                  <th className="py-2 pr-3">Sub. Code</th>
                  <th className="py-2 pr-3">Subject Name</th>
                  <th className="py-2">Faculty &amp; Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 text-xs">
                {semesterSubjects.map((sub, idx) => (
                  <tr key={sub.id}>
                    <td className="py-2.5 pr-3 tabular-nums text-muted-foreground">{idx + 1}</td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-primary">{sub.code}</td>
                    <td className="py-2.5 pr-3 font-medium">{sub.name}</td>
                    <td className="py-2.5 text-muted-foreground">{sub.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="rounded-xl p-4 sm:p-5">
            <SectionTitle title="Batches & lab rooms" detail="Section C · CSE" />
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg border border-border/70 bg-background/50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Batch C1
                </p>
                <p className="mt-1 font-semibold">Roll No. 1 – 30</p>
              </div>
              <div className="rounded-lg border border-border/70 bg-background/50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Batch C2
                </p>
                <p className="mt-1 font-semibold">Roll No. 31 onwards</p>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Classroom: <strong>Lecture Hall No.: 14</strong> · Labs: <strong>CCP1 / CCP2</strong>{" "}
              &amp; <strong>CCF1 / CCF2</strong>
            </p>
          </Card>

          <Card className="rounded-xl p-4 sm:p-5">
            <SectionTitle title="Higher authority details" detail="CSE · AITM Belagavi" />
            <div className="divide-y divide-border/70 text-xs">
              {[
                { roleLabel: "Class Teacher", name: "Prof. Avanti Patil", phone: "8073455204" },
                { roleLabel: "HOD (CSE)", name: "Dr. D.S. Kulkarni", phone: "8805039367" },
                { roleLabel: "Dean Academics", name: "Dr. Dhanashree K", phone: "8805039367" },
              ].map((auth) => (
                <div
                  key={auth.roleLabel}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {auth.roleLabel}
                    </p>
                    <p className="mt-0.5 font-medium">{auth.name}</p>
                  </div>
                  <a
                    href={`tel:${auth.phone}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background/60 px-2.5 py-1 text-[11px] font-medium text-primary hover:bg-accent"
                  >
                    <Phone className="size-3" />
                    {auth.phone}
                  </a>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Dialog open={Boolean(editItem)} onOpenChange={(open) => !open && setEditItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit timetable entry</DialogTitle>
            <DialogDescription>
              {editItem?.title_override ?? editItem?.subjects?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                type="time"
                value={editStart}
                onChange={(e) => setEditStart(e.currentTarget.value)}
              />
              <Input
                type="time"
                value={editEnd}
                onChange={(e) => setEditEnd(e.currentTarget.value)}
              />
            </div>
            <Input
              value={editRoom}
              onChange={(e) => setEditRoom(e.currentTarget.value)}
              placeholder="Classroom"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditItem(null)}>
              Cancel
            </Button>
            <Button onClick={() => void saveEdit()}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ==================== SUBJECTS & FACULTY ==================== */
function SubjectsDirectory() {
  const { student } = useAuth();
  const { data: subjects = [] } = useSubjects();
  const { data: teachers = [] } = useTeachers();
  const { data: assignments = [] } = useTeacherAssignments();
  const { data: attendanceRecords = [] } = useAttendanceRecords();

  const [tab, setTab] = useState<"subjects" | "faculty">("subjects");
  const [search, setSearch] = useState("");

  const teacherForSubject = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of assignments) {
      if (a.teachers?.full_name) map.set(a.subject_id, a.teachers.full_name);
    }
    return map;
  }, [assignments]);

  const attendanceForSubject = useMemo(() => {
    const counts = new Map<string, { attended: number; total: number }>();
    for (const rec of attendanceRecords) {
      const c = counts.get(rec.subject_id) ?? { attended: 0, total: 0 };
      c.total++;
      if (rec.status === "Present" || rec.status === "Late") c.attended++;
      counts.set(rec.subject_id, c);
    }
    return counts;
  }, [attendanceRecords]);

  const filteredSubjects = subjects.filter((item) => {
    const facName = teacherForSubject.get(item.id) ?? "";
    return `${item.name} ${item.code} ${facName}`.toLowerCase().includes(search.toLowerCase());
  });

  const filteredFaculty = teachers.filter((person) =>
    `${person.full_name} ${person.departments?.name ?? ""} ${person.designation}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <>
      <PageHeading
        eyebrow={
          student
            ? `${student.semesters?.name ?? ""} · ${student.departments?.code ?? ""}`
            : "Academic directory"
        }
        title="Your learning network"
        description="Find your subjects, live subject attendance, and campus faculty."
      />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border">
        <div className="flex gap-1">
          {(["subjects", "faculty"] as const).map((value) => (
            <Button
              key={value}
              variant="ghost"
              className={cn(
                "rounded-none border-b-2 border-transparent px-3 text-xs",
                tab === value ? "border-primary text-primary" : "text-muted-foreground",
              )}
              onClick={() => setTab(value)}
            >
              {value === "subjects" ? "Subjects" : "Faculty"}
            </Button>
          ))}
        </div>
        <div className="relative w-full max-w-[280px] pb-2">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            aria-label="Search subjects and faculty"
            placeholder="Search names, codes…"
            className="h-9 pl-9"
          />
        </div>
      </div>

      {tab === "subjects" ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredSubjects.map((subject) => {
            const facName = teacherForSubject.get(subject.id) ?? "Assigned Faculty";
            const att = attendanceForSubject.get(subject.id);
            const pct = att && att.total > 0 ? Math.round((att.attended / att.total) * 100) : null;
            return (
              <Card key={subject.id} className="rounded-lg border-border/80 p-4 shadow-none">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-md border",
                      toneClasses[normalizeTone(subject.tone)],
                    )}
                  >
                    <BookOpen className="size-4" />
                  </div>
                  <Badge variant="outline" className="text-[9px]">
                    {subject.credits} credits
                  </Badge>
                </div>
                <div className="mt-4">
                  <p className="text-sm font-semibold">{subject.name}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {subject.code} · {subject.semesters?.name ?? ""}
                  </p>
                  <p className="mt-3 min-h-10 text-[11px] leading-5 text-muted-foreground">
                    {subject.description}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                  <div className="min-w-0">
                    <p className="text-[10px] text-muted-foreground">Faculty</p>
                    <p className="mt-0.5 truncate text-xs font-medium">{facName}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-muted-foreground">Attendance</p>
                    <p className="mt-0.5 text-xs font-semibold">{pct !== null ? `${pct}%` : "—"}</p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {filteredFaculty.map((person) => (
            <div key={person.id} className="flex flex-wrap items-center gap-3 py-4">
              <div className="grid size-11 shrink-0 place-items-center rounded-full bg-tone-indigo/10 text-sm font-semibold text-tone-indigo">
                {initialsFor(person.full_name)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{person.full_name}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {person.designation} · {person.departments?.name ?? ""} ({person.employee_code})
                </p>
              </div>
              <div className="min-w-0 text-right">
                <a
                  className="text-xs font-medium text-primary hover:underline"
                  href={`mailto:${person.email}`}
                >
                  {person.email}
                </a>
                {person.office && (
                  <p className="mt-1 text-[10px] text-muted-foreground">Office · {person.office}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ==================== NOTICES + AI NOTICE INTELLIGENCE ==================== */
function NoticeIntelligence() {
  const { session, role, user } = useAuth();
  const queryClient = useQueryClient();
  const { data: notices = [], isLoading } = useNotices();

  const [noticeText, setNoticeText] = useState("");
  const [fileName, setFileName] = useState("");
  const [category, setCategory] = useState("Academic");
  const [analyzing, setAnalyzing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<{
    title: string;
    category: string;
    priority: "Important" | "Standard";
    summary: string;
    action_required: string;
    key_date: string | null;
    audience_suggestion: string;
  } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const analyze = async () => {
    if (!session?.access_token) return;
    if (noticeText.trim().length < 8) {
      toast.error("Paste notice text (or upload a .txt notice) to analyze.");
      return;
    }
    setAnalyzing(true);
    setAiError(null);
    try {
      const res = await invokeGeminiAssistant<{
        analysis: {
          title: string;
          category: string;
          priority: "Important" | "Standard";
          summary: string;
          action_required: string;
          key_date: string | null;
          audience_suggestion: string;
        };
      }>(session.access_token, {
        mode: "analyze_notice",
        noticeText: noticeText.trim(),
        category,
      });
      setAnalysis(res.analysis);
      toast.success("Gemini notice summary ready.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to analyze notice.";
      setAiError(msg);
      toast.error(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const acceptFile = (file?: File) => {
    if (!file) return;
    setFileName(file.name);
    if (file.type.startsWith("text/") || file.name.endsWith(".txt") || file.name.endsWith(".md")) {
      void file.text().then(setNoticeText);
    } else {
      toast.message("Paste the text content from this file below for Gemini analysis.");
    }
  };

  const publishAnalyzedNotice = async () => {
    if (!analysis || !user) return;
    setPublishing(true);
    try {
      const { error } = await supabase.from("notices").insert({
        title: analysis.title.slice(0, 140),
        category: analysis.category || category,
        priority: analysis.priority === "Important" ? "Important" : "Standard",
        audience_scope: "all",
        audience_label: analysis.audience_suggestion || "All students",
        summary: analysis.summary,
        action_required: analysis.action_required || "",
        published_date: todayIsoDate(),
        created_by: user.id,
      });
      if (error) throw new Error(error.message);
      await queryClient.invalidateQueries({ queryKey: ["erp"] });
      toast.success("Notice published to campus feed.");
      setAnalysis(null);
      setNoticeText("");
      setFileName("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not publish notice.");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="Notice intelligence · Gemini AI"
        title="Make every notice actionable"
        description="Browse official campus notices or summarize notice text with Google Gemini."
        action={
          <Badge variant="outline" className="gap-1.5 text-[10px]">
            <span className="size-1.5 rounded-full bg-success" />
            Live notices ({notices.length})
          </Badge>
        }
      />
      <div className="grid gap-7 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
        <section>
          <Card className="rounded-lg border-border/80 p-5 shadow-none sm:p-6">
            <SectionTitle
              title="Analyze a campus notice"
              detail="Paste text or upload a .txt circular"
            />
            <div
              className="mt-4 grid min-h-36 cursor-pointer place-items-center rounded-md border border-dashed border-border bg-muted/30 px-4 py-5 text-center transition-colors hover:bg-muted/50"
              onClick={() => fileInput.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") fileInput.current?.click();
              }}
            >
              <input
                ref={fileInput}
                type="file"
                accept=".txt,.md,text/plain"
                className="hidden"
                onChange={(e) => acceptFile(e.currentTarget.files?.item(0) ?? undefined)}
              />
              <div>
                <div className="mx-auto grid size-10 place-items-center rounded-md bg-primary/10 text-primary">
                  <Upload className="size-[18px]" />
                </div>
                <p className="mt-3 text-xs font-semibold">Drop a text notice here, or browse</p>
                {fileName && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-background px-2.5 py-1 text-[10px] font-medium">
                    <FileText className="size-3.5 text-primary" />
                    {fileName}
                  </p>
                )}
              </div>
            </div>
            <div className="my-4 flex items-center gap-3 text-[10px] text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              OR PASTE THE NOTICE
              <span className="h-px flex-1 bg-border" />
            </div>
            <Textarea
              value={noticeText}
              onChange={(e) => setNoticeText(e.currentTarget.value)}
              placeholder="Paste the notice text here…"
              className="min-h-28 resize-y text-xs leading-5"
            />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <select
                aria-label="Notice category"
                value={category}
                onChange={(e) => setCategory(e.currentTarget.value)}
                className="h-9 rounded-md border border-input bg-card px-3 text-xs"
              >
                <option>Academic</option>
                <option>Examinations</option>
                <option>Campus</option>
                <option>Student services</option>
                <option>Events</option>
              </select>
              <Button disabled={analyzing} onClick={() => void analyze()}>
                {analyzing ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {analyzing ? "Analyzing…" : "Analyze with Gemini"}
              </Button>
            </div>
            {aiError && (
              <div className="mt-3 rounded-md border border-tone-amber/30 bg-tone-amber/10 p-3 text-xs text-tone-amber">
                {aiError}
              </div>
            )}
          </Card>
        </section>

        <section>
          <SectionTitle
            title={analysis ? "Gemini analysis" : "Official notices"}
            detail={
              analysis ? "Extracted summary & action items" : `${notices.length} published notices`
            }
          />
          {analysis ? (
            <Card className="rounded-lg border-border/80 p-5 shadow-none">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge variant="outline" className="mb-2 text-[9px]">
                    {analysis.category}
                  </Badge>
                  <h2 className="text-sm font-semibold">{analysis.title}</h2>
                </div>
                <Badge
                  className={analysis.priority === "Important" ? "bg-tone-rose text-white" : ""}
                >
                  {analysis.priority}
                </Badge>
              </div>
              <p className="mt-4 text-xs leading-5 text-muted-foreground">{analysis.summary}</p>
              <div className="mt-5 border-t border-border pt-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Suggested next step
                </p>
                <p className="mt-2 flex gap-2 text-xs leading-5">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" />
                  {analysis.action_required}
                </p>
              </div>
              {analysis.key_date && (
                <div className="mt-4 flex items-center gap-2 border-t border-border pt-4 text-[10px] text-muted-foreground">
                  <CalendarDays className="size-3.5" />
                  Key date: {analysis.key_date}
                </div>
              )}
              <div className="mt-5 flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setAnalysis(null)}>
                  Back to notices
                </Button>
                {(role === "admin" || role === "teacher") && (
                  <Button
                    className="flex-1"
                    disabled={publishing}
                    onClick={() => void publishAnalyzedNotice()}
                  >
                    {publishing ? "Publishing…" : "Publish notice"}
                  </Button>
                )}
              </div>
            </Card>
          ) : isLoading ? (
            <LoaderCircle className="mx-auto my-8 size-5 animate-spin text-primary" />
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {notices.map((notice) => (
                <div key={notice.id} className="py-4 first:pt-1">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[9px]">
                        {notice.category}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">
                        {notice.audience_label}
                      </span>
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      {notice.published_date}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-semibold">{notice.title}</p>
                  <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                    {notice.summary}
                  </p>
                  {notice.action_required && (
                    <p className="mt-1.5 text-[10px] font-medium text-primary">
                      Next step: {notice.action_required}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

/* ==================== PULSE AI (GEMINI EDGE FUNCTION) ==================== */
interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

function Assistant() {
  const { session, profile, role } = useAuth();
  const initialGreeting = `Hi ${profile?.full_name.split(" ")[0] ?? "there"} — I’m PULSE AI, powered by Google Gemini with access only to your permitted ${role ?? "campus"} data. How can I help?`;

  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "hello", role: "assistant", content: initialGreeting },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [missingKeyBanner, setMissingKeyBanner] = useState<string | null>(null);
  const messagesEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, typing]);

  const suggestions =
    role === "teacher"
      ? [
          "What classes am I scheduled to teach this week?",
          "Summarize my recent attendance sessions",
          "Summarize the latest campus notices",
          "What campus events are coming up?",
        ]
      : role === "admin"
        ? [
            "Give me an administrative snapshot of the campus",
            "Which campus issues are still unresolved?",
            "Summarize recent important notices",
            "List upcoming events and registration counts",
          ]
        : [
            "What is my timetable today?",
            "Explain my current attendance breakdown",
            "Summarize the latest notices for my section",
            "What assignments and events are coming up?",
          ];

  const send = async (text = input) => {
    const trimmed = text.trim();
    if (!trimmed || typing || !session?.access_token) return;

    const userMessage: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: trimmed };
    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setInput("");
    setTyping(true);
    setMissingKeyBanner(null);

    try {
      const res = await invokeGeminiAssistant<{ reply: string }>(session.access_token, {
        mode: "chat",
        question: trimmed,
        messages: nextHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
      });
      setMessages((items) => [
        ...items,
        { id: `a-${Date.now()}`, role: "assistant", content: res.reply },
      ]);
    } catch (err) {
      const errObj = err as Error & { code?: string };
      if (errObj.code === "MISSING_AI_KEY") {
        setMissingKeyBanner(errObj.message);
      }
      setMessages((items) => [
        ...items,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: errObj.message || "Unable to reach PULSE AI right now.",
        },
      ]);
      toast.error(errObj.message);
    } finally {
      setTyping(false);
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="PULSE AI · Google Gemini via Supabase Edge Function"
        title="Ask PULSE AI"
        description="Permission-aware campus assistance grounded in your real timetable, attendance, notices, and events."
        action={
          <Badge variant="outline" className="gap-1.5 text-[10px]">
            <span className="size-1.5 rounded-full bg-success" />
            Gemini connected
          </Badge>
        }
      />

      {missingKeyBanner && (
        <div className="mb-4 flex items-start gap-2 rounded-md border border-tone-amber/30 bg-tone-amber/10 p-3 text-xs text-tone-amber">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{missingKeyBanner}</span>
        </div>
      )}

      <div className="grid min-h-[calc(100dvh-13rem)] overflow-hidden rounded-lg border border-border bg-card lg:min-h-[580px] lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside
          className={cn(
            "border-b border-border bg-muted/30 p-4 lg:border-b-0 lg:border-r",
            !historyOpen && "hidden lg:block",
          )}
        >
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => {
              setMessages([
                { id: `welcome-${Date.now()}`, role: "assistant", content: initialGreeting },
              ]);
              toast.message("New conversation started.");
            }}
          >
            <Plus className="size-4" />
            New conversation
          </Button>
          <p className="mb-2 mt-6 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Quick prompts
          </p>
          {suggestions.map((title) => (
            <button
              key={title}
              type="button"
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
              onClick={() => void send(title)}
            >
              <MessageCircle className="size-3.5 shrink-0" />
              <span className="truncate">{title}</span>
            </button>
          ))}
        </aside>

        <section className="flex min-w-0 flex-col">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">
                <Sparkles className="size-4" />
              </div>
              <div>
                <p className="text-xs font-semibold">PULSE AI</p>
                <p className="text-[10px] text-muted-foreground capitalize">
                  {role} scope · RLS protected
                </p>
              </div>
            </div>
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="size-8 lg:hidden"
                aria-label="Show prompts"
                onClick={() => setHistoryOpen(!historyOpen)}
              >
                <Menu className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label="Clear conversation"
                onClick={() =>
                  setMessages([
                    { id: `welcome-${Date.now()}`, role: "assistant", content: initialGreeting },
                  ])
                }
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex max-w-[90%] gap-2.5",
                  message.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto",
                )}
              >
                <div
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full",
                    message.role === "user"
                      ? "bg-tone-teal/15 text-tone-teal"
                      : "bg-primary/10 text-primary",
                  )}
                >
                  {message.role === "user" ? (
                    <span className="text-[9px] font-bold">{initialsFor(profile?.full_name)}</span>
                  ) : (
                    <Sparkles className="size-3.5" />
                  )}
                </div>
                <div
                  className={cn(
                    "rounded-lg px-3.5 py-3 text-xs leading-5 whitespace-pre-wrap",
                    message.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-background",
                  )}
                >
                  <p>{message.content}</p>
                  {message.role === "assistant" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-2 mt-2 h-7 px-2 text-[10px] text-muted-foreground"
                      onClick={() =>
                        void navigator.clipboard
                          ?.writeText(message.content)
                          .then(() => toast.success("Response copied."))
                      }
                    >
                      <Copy className="size-3" />
                      Copy
                    </Button>
                  )}
                </div>
              </div>
            ))}
            {typing && (
              <div className="flex items-center gap-2.5">
                <div className="grid size-7 place-items-center rounded-full bg-primary/10 text-primary">
                  <Sparkles className="size-3.5" />
                </div>
                <div className="flex gap-1 rounded-lg border border-border bg-background px-3.5 py-3">
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </div>
              </div>
            )}
            <div ref={messagesEnd} />
          </div>

          {messages.length <= 1 && (
            <div className="flex flex-wrap gap-2 px-4 pb-3 sm:px-6">
              {suggestions.map((question) => (
                <Button
                  key={question}
                  variant="outline"
                  size="sm"
                  className="h-auto whitespace-normal px-2.5 py-1.5 text-left text-[10px]"
                  onClick={() => void send(question)}
                >
                  {question}
                </Button>
              ))}
            </div>
          )}

          <div className="border-t border-border p-3 sm:p-4">
            <div className="flex items-end gap-2 rounded-md border border-input bg-background p-2">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                placeholder="Ask anything about your classes, attendance, notices, or events…"
                rows={1}
                className="max-h-28 min-h-9 resize-none border-0 px-2 py-2 shadow-none focus-visible:ring-0"
              />
              <Button
                size="icon"
                className="size-9 shrink-0"
                aria-label="Send message"
                disabled={!input.trim() || typing}
                onClick={() => void send()}
              >
                <Send className="size-4" />
              </Button>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

/* ==================== ASSIGNMENTS ==================== */
function AssignmentsPage() {
  const { role, student, teacher, user } = useAuth();
  const queryClient = useQueryClient();
  const { data: assignments = [] } = useAssignments();
  const { data: submissions = [] } = useAssignmentSubmissions();
  const { data: teacherAssignments = [] } = useTeacherAssignments();

  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState<AssignmentWithDetails | null>(null);
  const [submitting, setSubmitting] = useState<AssignmentWithDetails | null>(null);
  const [submissionNote, setSubmissionNote] = useState("");
  const [submissionFile, setSubmissionFile] = useState("");

  // Teacher create assignment dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newDue, setNewDue] = useState("2026-12-18");
  const [newPriority, setNewPriority] = useState<"High" | "Medium" | "Low">("Medium");
  const [newTaId, setNewTaId] = useState("");

  const submissionMap = useMemo(
    () => new Map(submissions.map((s) => [s.assignment_id, s])),
    [submissions],
  );

  const statusOf = (item: AssignmentWithDetails): "Pending" | "Completed" | "Overdue" => {
    const sub = submissionMap.get(item.id);
    if (sub?.status === "Completed") return "Completed";
    if (item.due_date < todayIsoDate()) return "Overdue";
    return "Pending";
  };

  const filtered = assignments.filter((item) => filter === "All" || statusOf(item) === filter);

  const saveSubmission = async (item: AssignmentWithDetails, note = "", fileName = "") => {
    if (!student) {
      toast.error("Only students can submit coursework.");
      return;
    }
    const { error } = await supabase.from("assignment_submissions").upsert(
      {
        assignment_id: item.id,
        student_id: student.id,
        status: "Completed",
        notes: note.trim() || null,
        file_name: fileName || null,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: "assignment_id,student_id" },
    );
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["erp"] });
    toast.success("Assignment submitted.");
    setSelected(null);
    setSubmitting(null);
    setSubmissionNote("");
    setSubmissionFile("");
  };

  const createAssignment = async () => {
    const ta = teacherAssignments.find((t) => t.id === newTaId) ?? teacherAssignments[0];
    if (!teacher || !user || !ta || !newTitle.trim()) {
      toast.error("Fill in assignment title and select a subject.");
      return;
    }
    const { error } = await supabase.from("assignments").insert({
      title: newTitle.trim(),
      subject_id: ta.subject_id,
      section_id: ta.section_id,
      teacher_id: teacher.id,
      due_date: newDue,
      priority: newPriority,
      description: newDesc.trim(),
      created_by: user.id,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["erp"] });
    toast.success("Assignment published.");
    setCreateOpen(false);
    setNewTitle("");
    setNewDesc("");
  };

  return (
    <>
      <PageHeading
        eyebrow="Your coursework"
        title="Assignments, in focus"
        description="Live coursework deadlines and submissions stored in Supabase."
        action={
          <div className="flex gap-2">
            {role === "teacher" && teacherAssignments.length > 0 && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" />
                New assignment
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setFilter(filter === "All" ? "Pending" : "All")}
            >
              <Filter className="size-4" />
              {filter === "All" ? "Focus on pending" : "Show everything"}
            </Button>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <SmallStat label="Total assignments" value={String(assignments.length)} icon={ListChecks} />
        <SmallStat
          label="Pending"
          value={String(assignments.filter((a) => statusOf(a) === "Pending").length)}
          icon={Clock3}
          tone="amber"
        />
        <SmallStat
          label="Completed"
          value={String(assignments.filter((a) => statusOf(a) === "Completed").length)}
          icon={CheckCheck}
          tone="green"
        />
        <SmallStat
          label="Overdue"
          value={String(assignments.filter((a) => statusOf(a) === "Overdue").length)}
          icon={AlertCircle}
          tone="rose"
        />
      </div>

      <div className="mb-4 flex flex-wrap gap-1 border-b border-border">
        {["All", "Pending", "Completed", "Overdue"].map((item) => (
          <Button
            key={item}
            variant="ghost"
            size="sm"
            onClick={() => setFilter(item)}
            className={cn(
              "rounded-none border-b-2 border-transparent px-3 text-xs",
              filter === item ? "border-primary text-primary" : "text-muted-foreground",
            )}
          >
            {item}
            <span className="ml-1 text-[10px] opacity-70">
              {item === "All"
                ? assignments.length
                : assignments.filter((a) => statusOf(a) === item).length}
            </span>
          </Button>
        ))}
      </div>

      {filtered.length ? (
        <div className="divide-y divide-border border-y border-border">
          {filtered.map((item) => {
            const status = statusOf(item);
            return (
              <div
                key={item.id}
                className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_130px_110px] sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={cn(
                      "mt-0.5 grid size-9 shrink-0 place-items-center rounded-md border",
                      status === "Completed"
                        ? toneClasses.green
                        : status === "Overdue"
                          ? toneClasses.rose
                          : toneClasses.indigo,
                    )}
                  >
                    {status === "Completed" ? (
                      <Check className="size-4" />
                    ) : (
                      <FileText className="size-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold">{item.title}</p>
                      <Badge
                        variant="outline"
                        className={cn(
                          "px-1.5 py-0 text-[9px]",
                          item.priority === "High" && "border-tone-rose/30 text-tone-rose",
                        )}
                      >
                        {item.priority} priority
                      </Badge>
                    </div>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {item.subjects?.name ?? "Subject"} · {item.teachers?.full_name ?? "Faculty"}
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">Due {item.due_date}</p>
                  </div>
                </div>
                <StatusBadge status={status} />
                <div className="flex gap-1 sm:justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-[10px]"
                    onClick={() => setSelected(item)}
                  >
                    Details
                  </Button>
                  {role === "student" && status !== "Completed" && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-[10px]"
                      onClick={() => setSubmitting(item)}
                    >
                      Submit
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="Nothing in this view"
          detail="Try another status filter to see more assignments."
        />
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.title}</DialogTitle>
            <DialogDescription>
              {selected?.subjects?.name} · {selected?.teachers?.full_name}
            </DialogDescription>
          </DialogHeader>
          <p className="text-xs leading-6 text-muted-foreground">{selected?.description}</p>
          <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5 text-xs">
            <span>Due {selected?.due_date}</span>
            {selected && <StatusBadge status={statusOf(selected)} />}
          </div>
          <DialogFooter>
            {role === "student" && selected && statusOf(selected) !== "Completed" && (
              <Button onClick={() => void saveSubmission(selected)}>
                <Check className="size-4" />
                Mark complete
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(submitting)} onOpenChange={(open) => !open && setSubmitting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit assignment</DialogTitle>
            <DialogDescription>{submitting?.title}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              type="file"
              aria-label="Choose assignment file"
              onChange={(e) => setSubmissionFile(e.currentTarget.files?.item(0)?.name ?? "")}
            />
            <Textarea
              value={submissionNote}
              onChange={(e) => setSubmissionNote(e.currentTarget.value)}
              placeholder="Add a note for your faculty…"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubmitting(null)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                submitting && void saveSubmission(submitting, submissionNote, submissionFile)
              }
            >
              Submit work
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish assignment</DialogTitle>
            <DialogDescription>Assigned students will receive a notification.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <select
              value={newTaId || teacherAssignments[0]?.id || ""}
              onChange={(e) => setNewTaId(e.currentTarget.value)}
              className="h-9 w-full rounded-md border border-input bg-card px-2 text-xs"
            >
              {teacherAssignments.map((ta) => (
                <option key={ta.id} value={ta.id}>
                  {ta.subjects?.code} · {ta.subjects?.name} — Sec {ta.sections?.name}
                </option>
              ))}
            </select>
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.currentTarget.value)}
              placeholder="Assignment title"
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                type="date"
                value={newDue}
                onChange={(e) => setNewDue(e.currentTarget.value)}
              />
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.currentTarget.value as "High" | "Medium" | "Low")}
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              >
                <option>High</option>
                <option>Medium</option>
                <option>Low</option>
              </select>
            </div>
            <Textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.currentTarget.value)}
              placeholder="Instructions…"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void createAssignment()}>Create assignment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function SmallStat({
  label,
  value,
  icon: Icon,
  tone = "indigo",
}: {
  label: string;
  value: string;
  icon: typeof Activity;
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

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    Pending: "border-tone-amber/30 bg-tone-amber/10 text-tone-amber",
    Completed: "border-tone-green/30 bg-tone-green/10 text-tone-green",
    Overdue: "border-tone-rose/30 bg-tone-rose/10 text-tone-rose",
    Submitted: "border-tone-blue/30 bg-tone-blue/10 text-tone-blue",
    "Under Review": "border-tone-amber/30 bg-tone-amber/10 text-tone-amber",
    "In Progress": "border-tone-indigo/30 bg-tone-indigo/10 text-tone-indigo",
    Resolved: "border-tone-green/30 bg-tone-green/10 text-tone-green",
  };
  return (
    <Badge variant="outline" className={cn("w-fit text-[9px]", styles[status] ?? "")}>
      {status}
    </Badge>
  );
}

/* ==================== CAMPUS ISSUES ==================== */
function IssuesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: issues = [] } = useCampusIssues();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<CampusIssueRow | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Wi-Fi connectivity");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"High" | "Medium" | "Low">("Medium");
  const [saving, setSaving] = useState(false);

  const createIssue = async () => {
    if (!user) return;
    if (!title.trim() || !location.trim() || description.trim().length < 6) {
      toast.error("Add a title, location, and description.");
      return;
    }
    setSaving(true);
    try {
      const ticketCode = `PUL-${Math.floor(2410 + Math.random() * 5000)}`;
      const { data, error } = await supabase
        .from("campus_issues")
        .insert({
          ticket_code: ticketCode,
          title: title.trim(),
          category,
          location: location.trim(),
          priority,
          status: "Submitted",
          description: description.trim(),
          reported_by: user.id,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      await queryClient.invalidateQueries({ queryKey: ["erp"] });
      setSelected(data);
      setDialogOpen(false);
      setTitle("");
      setLocation("");
      setDescription("");
      toast.success(`Report ${ticketCode} submitted.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit issue.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="Community care · Campus support"
        title="Make campus better, together"
        description="Report a campus issue, follow its status, and receive updates when resolved."
        action={
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="size-4" />
            Report an issue
          </Button>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SmallStat label="Reports" value={String(issues.length)} icon={FileText} />
        <SmallStat
          label="In progress"
          value={String(issues.filter((i) => i.status === "In Progress").length)}
          icon={LoaderCircle}
          tone="blue"
        />
        <SmallStat
          label="Under review"
          value={String(issues.filter((i) => i.status === "Under Review").length)}
          icon={Clock3}
          tone="amber"
        />
        <SmallStat
          label="Resolved"
          value={String(issues.filter((i) => i.status === "Resolved").length)}
          icon={CheckCheck}
          tone="green"
        />
      </div>

      <section>
        <SectionTitle title="Submitted reports" detail="Live status from campus operations" />
        <div className="divide-y divide-border border-y border-border">
          {issues.map((issue) => (
            <div
              key={issue.id}
              className="grid gap-3 py-4 md:grid-cols-[minmax(0,1fr)_130px_100px] md:items-center"
            >
              <div className="flex min-w-0 gap-3">
                <div
                  className={cn(
                    "mt-0.5 grid size-9 shrink-0 place-items-center rounded-md border",
                    issue.status === "Resolved"
                      ? toneClasses.green
                      : issue.status === "In Progress"
                        ? toneClasses.indigo
                        : toneClasses.amber,
                  )}
                >
                  <Wifi className="size-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold">{issue.title}</p>
                    <Badge variant="outline" className="text-[9px]">
                      {issue.ticket_code}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {issue.category} · {issue.location}
                  </p>
                  <p className="mt-1 line-clamp-1 text-[10px] text-muted-foreground">
                    {issue.description}
                  </p>
                </div>
              </div>
              <StatusBadge status={issue.status} />
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-[10px]"
                onClick={() => setSelected(issue)}
              >
                Track report
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Report a campus issue</DialogTitle>
            <DialogDescription>Submitted directly to campus administration.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={title}
              onChange={(e) => setTitle(e.currentTarget.value)}
              placeholder="Issue title"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.currentTarget.value)}
                className="h-9 rounded-md border border-input bg-card px-3 text-xs"
              >
                <option>Water supply</option>
                <option>Classroom maintenance</option>
                <option>Electrical</option>
                <option>Washroom cleanliness</option>
                <option>Wi-Fi connectivity</option>
                <option>Library</option>
                <option>Other</option>
              </select>
              <select
                value={priority}
                onChange={(e) => setPriority(e.currentTarget.value as "High" | "Medium" | "Low")}
                className="h-9 rounded-md border border-input bg-card px-3 text-xs"
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </div>
            <Input
              value={location}
              onChange={(e) => setLocation(e.currentTarget.value)}
              placeholder="Location e.g. Block B · Level 2"
            />
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.currentTarget.value)}
              placeholder="What’s happening?"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button disabled={saving} onClick={() => void createIssue()}>
              {saving ? "Submitting…" : "Submit report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.title}</DialogTitle>
            <DialogDescription>
              {selected?.ticket_code} · {selected?.category} · {selected?.location}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-xs leading-5 text-muted-foreground">{selected?.description}</p>
            <div className="space-y-3">
              {["Submitted", "Under Review", "In Progress", "Resolved"].map((step, index) => {
                const statuses = ["Submitted", "Under Review", "In Progress", "Resolved"];
                const currentIndex = statuses.indexOf(selected?.status ?? "Submitted");
                const complete = index <= currentIndex;
                return (
                  <div key={step} className="flex items-center gap-3">
                    <div
                      className={cn(
                        "grid size-6 place-items-center rounded-full border",
                        complete
                          ? "border-success bg-success text-success-foreground"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      {complete ? (
                        <Check className="size-3" />
                      ) : (
                        <span className="text-[9px]">{index + 1}</span>
                      )}
                    </div>
                    <p
                      className={cn("text-xs", complete ? "font-medium" : "text-muted-foreground")}
                    >
                      {step}
                    </p>
                    {index === currentIndex && (
                      <span className="ml-auto text-[10px] text-muted-foreground">Current</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ==================== EVENTS ==================== */
function EventsPage() {
  const { user, student } = useAuth();
  const queryClient = useQueryClient();
  const { data: events = [] } = useEvents();
  const { data: registeredIds = [] } = useEventRegistrations();

  const [filter, setFilter] = useState("All events");
  const [selected, setSelected] = useState<EventRow | null>(null);
  const [toggling, setToggling] = useState(false);

  const categories = ["All events", ...new Set(events.map((item) => item.category))];
  const filtered = events.filter((item) => filter === "All events" || item.category === filter);

  const toggleRegister = async (event: EventRow) => {
    if (!user) return;
    setToggling(true);
    try {
      if (registeredIds.includes(event.id)) {
        const { error } = await supabase
          .from("event_registrations")
          .delete()
          .eq("event_id", event.id)
          .eq("user_id", user.id);
        if (error) throw new Error(error.message);
        toast.message(`Registration cancelled for ${event.title}.`);
      } else {
        const { error } = await supabase.from("event_registrations").insert({
          event_id: event.id,
          user_id: user.id,
          student_id: student?.id ?? null,
        });
        if (error) throw new Error(error.message);
        toast.success(`Registration confirmed for ${event.title}.`);
      }
      await queryClient.invalidateQueries({ queryKey: ["erp"] });
      setSelected(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update registration.");
    } finally {
      setToggling(false);
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="Campus life · Live registrations"
        title="Campus events"
        description="Discover workshops, hackathons, and college activities."
        action={
          <Button variant="outline" size="sm" onClick={() => setFilter("All events")}>
            <CalendarDays className="size-4" />
            {filter === "All events" ? "All categories" : "Clear filter"}
          </Button>
        }
      />

      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-border">
        {categories.map((category) => (
          <Button
            key={category}
            variant="ghost"
            size="sm"
            onClick={() => setFilter(category)}
            className={cn(
              "shrink-0 rounded-none border-b-2 border-transparent px-3 text-xs",
              filter === category ? "border-primary text-primary" : "text-muted-foreground",
            )}
          >
            {category}
          </Button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((event) => {
          const tone = normalizeTone(event.tone);
          const isRegistered = registeredIds.includes(event.id);
          return (
            <Card
              key={event.id}
              className="overflow-hidden rounded-lg border-border/80 shadow-none"
            >
              <div
                className={cn(
                  "relative flex h-32 items-center justify-between overflow-hidden px-5",
                  `bg-tone-${tone}/10`,
                )}
              >
                <div
                  className={cn(
                    "relative z-10 grid size-12 place-items-center rounded-md border bg-card/75",
                    toneClasses[tone],
                  )}
                >
                  <CalendarDays className="size-6" />
                </div>
                <div className="relative z-10 text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    {event.category}
                  </p>
                  <p className="mt-1 text-xs font-semibold">{event.event_date}</p>
                </div>
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold">{event.title}</h2>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {event.time_label} · {event.venue}
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0 gap-1 text-[9px]">
                    <Users className="size-3" />
                    {event.attendees_count}
                  </Badge>
                </div>
                <p className="mt-3 line-clamp-2 min-h-10 text-[11px] leading-5 text-muted-foreground">
                  {event.description}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                  <span className="truncate text-[10px] text-muted-foreground">
                    {isRegistered ? "Registered" : event.organizer}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-[10px]"
                    onClick={() => setSelected(event)}
                  >
                    Details
                    <ArrowRight className="size-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.title}</DialogTitle>
            <DialogDescription>
              {selected?.category} · {selected?.event_date} · {selected?.time_label}
            </DialogDescription>
          </DialogHeader>
          <div
            className={cn(
              "rounded-md border p-3 text-xs",
              toneClasses[normalizeTone(selected?.tone)],
            )}
          >
            <p className="font-medium">{selected?.venue}</p>
            <p className="mt-1 opacity-80">Organised by {selected?.organizer}</p>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">{selected?.description}</p>
          <div className="rounded-md bg-muted/50 px-3 py-2 text-[11px] text-muted-foreground">
            {selected?.registration_details}
          </div>
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>{selected?.attendees_count ?? 0} registered</span>
            <span>
              {selected?.max_capacity ? `Capacity ${selected.max_capacity}` : "Open capacity"}
            </span>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>
              Close
            </Button>
            <Button disabled={toggling} onClick={() => selected && void toggleRegister(selected)}>
              {selected && registeredIds.includes(selected.id)
                ? "Cancel registration"
                : "Register for event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ==================== SETTINGS (PRESERVED UI + REAL PROFILE SYNC) ==================== */
function SettingsPage() {
  const { profile, student, teacher, role, theme, setTheme, updatePreferences, signOut } =
    useAuth();
  const [name, setName] = useState(profile?.full_name ?? "");
  const [emailNotices, setEmailNotices] = useState(profile?.pref_notices ?? true);
  const [assignmentReminders, setAssignmentReminders] = useState(profile?.pref_assignments ?? true);
  const [eventUpdates, setEventUpdates] = useState(profile?.pref_events ?? false);
  const [language, setLanguage] = useState(profile?.language ?? "English");
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setName(profile.full_name);
    setEmailNotices(profile.pref_notices);
    setAssignmentReminders(profile.pref_assignments);
    setEventUpdates(profile.pref_events);
    setLanguage(profile.language);
  }, [profile]);

  const saveName = async () => {
    if (name.trim().length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }
    setSavingProfile(true);
    try {
      await updatePreferences({ full_name: name.trim() });
      toast.success("Profile updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const togglePref = async (
    key: "pref_notices" | "pref_assignments" | "pref_events",
    val: boolean,
  ) => {
    if (key === "pref_notices") setEmailNotices(val);
    if (key === "pref_assignments") setAssignmentReminders(val);
    if (key === "pref_events") setEventUpdates(val);
    try {
      await updatePreferences({ [key]: val });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save preference.");
    }
  };

  const changePassword = async () => {
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      toast.error(error.message);
      return;
    }
    setNewPassword("");
    toast.success("Password updated.");
  };

  const cohortDetail =
    role === "student" && student
      ? `AITM · ${student.departments?.code ?? ""} · Section ${student.sections?.name ?? ""} · ${student.semesters?.name ?? ""} · USN ${student.usn}`
      : role === "teacher" && teacher
        ? `AITM · ${teacher.departments?.name ?? ""} · ${teacher.designation} · ID ${teacher.employee_code}`
        : "AITM · System Administrator";

  return (
    <>
      <PageHeading
        eyebrow="Your space"
        title="Settings"
        description="A few thoughtful choices to make campus feel more like yours."
      />
      <div className="max-w-3xl divide-y divide-border border-y border-border">
        <section className="grid gap-4 py-6 sm:grid-cols-[180px_minmax(0,1fr)]">
          <div>
            <h2 className="text-xs font-semibold">Profile</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">Account details</p>
          </div>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1.5 text-[10px] font-medium text-muted-foreground">
                Full name
                <div className="flex gap-2">
                  <Input
                    value={name}
                    onChange={(e) => setName(e.currentTarget.value)}
                    className="h-9 text-xs text-foreground"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 text-xs"
                    disabled={savingProfile}
                    onClick={() => void saveName()}
                  >
                    Save
                  </Button>
                </div>
              </label>
              <label className="space-y-1.5 text-[10px] font-medium text-muted-foreground">
                College email
                <Input
                  value={profile?.email ?? ""}
                  readOnly
                  className="h-9 text-xs text-foreground"
                />
              </label>
            </div>
            <p className="text-[10px] text-muted-foreground">{cohortDetail}</p>
          </div>
        </section>

        <section className="grid gap-4 py-6 sm:grid-cols-[180px_minmax(0,1fr)]">
          <div>
            <h2 className="text-xs font-semibold">Appearance</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">Choose a comfortable theme</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant={theme === "light" ? "default" : "outline"}
              size="sm"
              onClick={() => void setTheme("light")}
            >
              <Sun className="size-4" />
              Light
            </Button>
            <Button
              variant={theme === "dark" ? "default" : "outline"}
              size="sm"
              onClick={() => void setTheme("dark")}
            >
              <Moon className="size-4" />
              Dark
            </Button>
          </div>
        </section>

        <section className="grid gap-4 py-6 sm:grid-cols-[180px_minmax(0,1fr)]">
          <div>
            <h2 className="text-xs font-semibold">Notifications</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">Pick what you hear about</p>
          </div>
          <div className="space-y-1">
            <PreferenceRow
              title="Campus notices"
              text="Important changes from your college"
              checked={emailNotices}
              onCheckedChange={(v) => void togglePref("pref_notices", v)}
            />
            <PreferenceRow
              title="Assignment reminders"
              text="Deadlines and submission updates"
              checked={assignmentReminders}
              onCheckedChange={(v) => void togglePref("pref_assignments", v)}
            />
            <PreferenceRow
              title="Event updates"
              text="New events and registration reminders"
              checked={eventUpdates}
              onCheckedChange={(v) => void togglePref("pref_events", v)}
            />
          </div>
        </section>

        <section className="grid gap-4 py-6 sm:grid-cols-[180px_minmax(0,1fr)]">
          <div>
            <h2 className="text-xs font-semibold">Language</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">Display preference</p>
          </div>
          <select
            value={language}
            onChange={(e) => {
              const next = e.currentTarget.value;
              setLanguage(next);
              void updatePreferences({ language: next }).then(() =>
                toast.success("Language saved."),
              );
            }}
            aria-label="Language preference"
            className="h-9 w-full max-w-[220px] rounded-md border border-input bg-card px-3 text-xs"
          >
            <option>English</option>
            <option>Hindi</option>
            <option>Kannada</option>
          </select>
        </section>

        <section className="grid gap-4 py-6 sm:grid-cols-[180px_minmax(0,1fr)]">
          <div>
            <h2 className="text-xs font-semibold">Account &amp; security</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">Supabase Auth session</p>
          </div>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium capitalize">{role} access</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Role verified via Supabase Row-Level Security.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => void signOut()}>
                <LogOut className="size-4" />
                Sign out
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.currentTarget.value)}
                placeholder="New password (min 6 chars)"
                className="h-9 max-w-xs text-xs"
              />
              <Button
                variant="outline"
                size="sm"
                className="h-9 text-xs"
                onClick={() => void changePassword()}
              >
                Update password
              </Button>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

function PreferenceRow({
  title,
  text,
  checked,
  onCheckedChange,
}: {
  title: string;
  text: string;
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md px-2 py-3">
      <div>
        <p className="text-xs font-medium">{title}</p>
        <p className="mt-1 text-[10px] text-muted-foreground">{text}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} aria-label={title} />
    </div>
  );
}

/* ==================== NOTIFICATION CENTER ==================== */
function NotificationCenter({
  open,
  onOpenChange,
  notifications,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  notifications: NotificationView[];
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const markRead = async (id: string) => {
    if (!user) return;
    await supabase.from("notification_reads").upsert({ notification_id: id, user_id: user.id });
    await queryClient.invalidateQueries({ queryKey: ["erp", "notifications"] });
  };

  const markAllRead = async () => {
    if (!user) return;
    const unread = notifications.filter((n) => n.unread);
    if (unread.length === 0) return;
    await supabase
      .from("notification_reads")
      .upsert(unread.map((n) => ({ notification_id: n.id, user_id: user.id })));
    await queryClient.invalidateQueries({ queryKey: ["erp", "notifications"] });
    toast.success("All notifications marked as read.");
  };

  const iconFor = (type: NotificationView["type"]) =>
    type === "notice"
      ? FileText
      : type === "assignment"
        ? ListChecks
        : type === "event"
          ? CalendarDays
          : type === "attendance"
            ? ClipboardCheck
            : Wifi;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Notifications</DialogTitle>
          <DialogDescription>Campus updates, deadlines, and reminders.</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-[10px]"
            onClick={() => void markAllRead()}
          >
            Mark all as read
          </Button>
        </div>
        <div className="divide-y divide-border">
          {notifications.length ? (
            notifications.map((item) => {
              const Icon = iconFor(item.type);
              return (
                <div
                  key={item.id}
                  className={cn("flex gap-3 py-3", item.unread && "bg-primary/[0.03]")}
                >
                  <div
                    className={cn(
                      "mt-0.5 grid size-8 shrink-0 place-items-center rounded-md",
                      item.type === "notice"
                        ? toneClasses.rose
                        : item.type === "event"
                          ? toneClasses.indigo
                          : item.type === "assignment"
                            ? toneClasses.amber
                            : toneClasses.teal,
                    )}
                  >
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold">{item.title}</p>
                    <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                      {item.description}
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {formatRelativeTime(item.created_at)}
                    </p>
                  </div>
                  {item.unread ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 shrink-0"
                      aria-label={`Mark ${item.title} as read`}
                      onClick={() => void markRead(item.id)}
                    >
                      <Check className="size-4" />
                    </Button>
                  ) : (
                    <span className="mt-3 size-1.5 shrink-0 rounded-full bg-border" />
                  )}
                </div>
              );
            })
          ) : (
            <EmptyState
              title="You're all caught up"
              detail="New campus updates will show up here."
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="grid min-h-48 place-items-center text-center">
      <div>
        <div className="mx-auto grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
          <FileText className="size-5" />
        </div>
        <p className="mt-3 text-xs font-semibold">{title}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}
