import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, LoaderCircle, LockKeyhole, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth-context";
import type { UserRole } from "@/lib/erp-types";
import { cn } from "@/lib/utils";

type AuthMode = "signin" | "signup";

export function LoginScreen({ onAuthenticated }: { onAuthenticated?: () => void }) {
  const { signInWithIdentifier, signUpStudent, fetchSignupCatalog } = useAuth();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [role, setRole] = useState<UserRole>("student");

  // Sign-In state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Student Sign-Up state
  const [departments, setDepartments] = useState<{ id: string; code: string; name: string }[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [fullName, setFullName] = useState("");
  const [usn, setUsn] = useState("");
  const [email, setEmail] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [semesterNumber, setSemesterNumber] = useState("3");
  const [sectionName, setSectionName] = useState("C");
  const [batchYear, setBatchYear] = useState("2025");
  const [phone, setPhone] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  useEffect(() => {
    if (mode !== "signup" || departments.length > 0) return;
    let mounted = true;
    const load = async () => {
      setCatalogLoading(true);
      try {
        const catalog = await fetchSignupCatalog();
        if (!mounted) return;
        setDepartments(catalog.departments);
        const cseDept = catalog.departments.find((d) => d.code === "CSE") ?? catalog.departments[0];
        if (cseDept) {
          setDepartmentId(cseDept.id);
        }
      } catch (err) {
        if (mounted) {
          toast.error(err instanceof Error ? err.message : "Could not load departments.");
        }
      } finally {
        if (mounted) setCatalogLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [mode, departments.length, fetchSignupCatalog]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!identifier.trim() || !password) {
      setErrorMsg("Enter your credentials to sign in.");
      return;
    }

    setSubmitting(true);
    try {
      await signInWithIdentifier({
        identifier: identifier.trim(),
        password,
        expectedRole: role,
      });
      toast.success("Signed in to PULSE-AITM.");
      onAuthenticated?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sign-in failed.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessBanner(null);

    const cleanUsn = usn.trim().toUpperCase();
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setErrorMsg("Enter your full name.");
      return;
    }
    if (!/^[A-Z0-9]{5,24}$/.test(cleanUsn)) {
      setErrorMsg("USN must be 5–24 letters and numbers (example: 2AG25CS001).");
      return;
    }
    if (!cleanEmail.includes("@") || !cleanEmail.includes(".")) {
      setErrorMsg("Enter a valid college email address.");
      return;
    }
    if (!departmentId) {
      setErrorMsg("Select your department.");
      return;
    }
    if (signupPassword.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }
    if (signupPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await signUpStudent({
        usn: cleanUsn,
        full_name: cleanName,
        email: cleanEmail,
        password: signupPassword,
        department_id: departmentId,
        semester_number: Number(semesterNumber) || 6,
        section_name: sectionName.trim().toUpperCase() || "A",
        batch_year: Number(batchYear) || 2025,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      });

      toast.success(`Student account ${created.usn} saved! You can now sign in.`);
      setMode("signin");
      setRole("student");
      setIdentifier(created.usn);
      setPassword("");
      setSignupPassword("");
      setConfirmPassword("");
      setSuccessBanner(
        `Registration saved in Supabase for USN ${created.usn}. Enter your password below to sign in.`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Registration failed.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const identifierLabel =
    role === "student"
      ? "Student USN or email"
      : role === "teacher"
        ? "Faculty ID or email"
        : "Administrator email";
  const identifierPlaceholder =
    role === "student"
      ? "e.g. 2AG25CS001"
      : role === "teacher"
        ? "e.g. FAC001 or priya.nair@aitm.edu.in"
        : "admin@aitm.edu.in";

  return (
    <div className="min-h-screen bg-transparent text-foreground lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden border-r border-border/60 bg-gradient-to-br from-primary via-primary to-tone-blue/90 p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="pointer-events-none absolute -right-28 -top-16 size-[420px] rounded-full bg-tone-amber/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 size-[360px] rounded-full bg-tone-blue/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 top-20 size-[420px] rounded-full border border-primary-foreground/15" />
        <div className="pointer-events-none absolute -right-8 top-36 size-[290px] rounded-full border border-primary-foreground/15" />
        <div className="relative z-10 flex h-[72px] items-center gap-3">
          <img
            src="/pulse-aitm-logo.png"
            alt="PULSE-AITM CS Logo"
            className="size-10 rounded-xl border border-primary-foreground/30 object-cover shadow-md"
          />
          <div>
            <p className="text-[15px] font-bold leading-tight">
              PULSE-<span className="font-medium opacity-85">AITM</span>
            </p>
            <p className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.14em] opacity-75">
              Dept. of CSE · Belagavi
            </p>
          </div>
        </div>
        <div className="relative z-10 max-w-xl">
          <img
            src="/pulse-aitm-logo.png"
            alt="PULSE-AITM Emblem"
            className="mb-6 size-16 rounded-2xl border border-primary-foreground/30 object-cover shadow-xl"
          />
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Computer Science,
            <br />
            in rhythm.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-primary-foreground/80">
            Dedicated ERP portal for AITM&apos;s Department of Computer Science &amp;
            Engineering—live timetables, USN attendance, and role-scoped AI.
          </p>
          <div className="mt-10 flex flex-wrap gap-2">
            {["CSE Only Portal", "USN Sign Up", "Live Attendance", "Role-Scoped AI"].map((item) => (
              <span
                key={item}
                className="rounded-lg border border-primary-foreground/25 bg-primary-foreground/10 px-3 py-1.5 text-xs shadow-sm backdrop-blur-sm"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
        <p className="relative z-10 text-xs text-primary-foreground/70">
          PULSE-AITM · Dept. of Computer Science &amp; Engineering · Secured by Supabase Auth &amp;
          RLS
        </p>
      </section>

      <section className="flex min-h-dvh items-center justify-center px-3.5 py-5 sm:px-8 sm:py-8">
        <div className="pulse-glass-card w-full max-w-md rounded-2xl p-5 sm:p-8">
          <div className="mb-7 flex items-center gap-3 lg:hidden">
            <img
              src="/pulse-aitm-logo.png"
              alt="PULSE-AITM CS Logo"
              className="size-10 rounded-xl border border-border object-cover shadow-sm"
            />
            <div>
              <p className="text-sm font-bold leading-tight">
                PULSE-<span className="text-primary">AITM</span>
              </p>
              <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Dept. of CSE · Belagavi
              </p>
            </div>
          </div>

          <Badge
            variant="outline"
            className="mb-4 gap-1.5 border-tone-indigo/20 bg-tone-indigo/5 text-tone-indigo"
          >
            {mode === "signin" ? (
              <LockKeyhole className="size-3" />
            ) : (
              <UserPlus className="size-3" />
            )}
            {mode === "signin" ? "CSE Department Sign-In" : "CSE Student Registration"}
          </Badge>

          <div className="mb-5 grid grid-cols-2 rounded-md border border-border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setErrorMsg(null);
              }}
              className={cn(
                "rounded px-3 py-1.5 text-xs font-medium transition-colors",
                mode === "signin"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setRole("student");
                setErrorMsg(null);
                setSuccessBanner(null);
              }}
              className={cn(
                "rounded px-3 py-1.5 text-xs font-medium transition-colors",
                mode === "signup"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Student Sign Up
            </button>
          </div>

          {mode === "signin" ? (
            <>
              <h2 className="text-2xl font-semibold">Welcome back</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Sign in with your verified{" "}
                {role === "student" ? "Student USN" : role === "teacher" ? "Faculty" : "Admin"}{" "}
                credentials.
              </p>

              {successBanner && (
                <div className="mt-4 flex items-start gap-2 rounded-md border border-success/30 bg-success/10 px-3 py-2.5 text-xs text-success">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                  <span>{successBanner}</span>
                </div>
              )}

              <form className="mt-6 space-y-4" onSubmit={(e) => void handleSignIn(e)}>
                <div className="pt-1">
                  <p className="mb-2 text-[11px] font-medium text-muted-foreground">Account role</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "student", label: "Student" },
                        { id: "teacher", label: "Teacher" },
                        { id: "admin", label: "Admin" },
                      ] as const
                    ).map((item) => (
                      <Button
                        key={item.id}
                        type="button"
                        variant={role === item.id ? "default" : "outline"}
                        className="h-9 text-xs"
                        onClick={() => {
                          setRole(item.id);
                          setErrorMsg(null);
                        }}
                      >
                        {item.label}
                      </Button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1.5 text-xs font-medium">
                  {identifierLabel}
                  <Input
                    type={role === "admin" ? "email" : "text"}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.currentTarget.value)}
                    placeholder={identifierPlaceholder}
                    autoComplete="username"
                    required
                    className="h-10"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-medium">
                  Password
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.currentTarget.value)}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      required
                      className="h-10 pr-16"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      type="button"
                      className="absolute right-1 top-1 h-8 px-2 text-[10px] text-muted-foreground"
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </Button>
                  </div>
                </label>

                {errorMsg && (
                  <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {errorMsg}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-muted-foreground">
                    Protected session via Supabase Auth
                  </span>
                  <Button
                    variant="link"
                    type="button"
                    className="h-auto p-0 text-[11px]"
                    onClick={() =>
                      toast.message(
                        "Contact your college ERP administrator to reset your password.",
                      )
                    }
                  >
                    Forgot password?
                  </Button>
                </div>

                <Button type="submit" disabled={submitting} className="mt-2 h-10 w-full">
                  {submitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
                  {submitting ? "Signing in…" : "Sign in to PULSE-AITM"}
                  {!submitting && <ArrowRight className="size-4" />}
                </Button>
              </form>

              {role === "student" && (
                <div className="mt-5 rounded-md border border-border bg-muted/30 px-3.5 py-3 text-center text-xs text-muted-foreground">
                  New student without an account?{" "}
                  <button
                    type="button"
                    className="font-semibold text-primary hover:underline"
                    onClick={() => {
                      setMode("signup");
                      setErrorMsg(null);
                    }}
                  >
                    Sign up with your USN first
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <h2 className="text-2xl font-semibold">Create student account</h2>
              <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                Register your USN and academic details in Supabase, then sign in right away.
              </p>

              <form className="mt-5 space-y-3" onSubmit={(e) => void handleSignUp(e)}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-xs font-medium">
                    Full name
                    <Input
                      value={fullName}
                      onChange={(e) => setFullName(e.currentTarget.value)}
                      placeholder="Your full name"
                      required
                      className="h-9"
                    />
                  </label>
                  <label className="block space-y-1 text-xs font-medium">
                    Unique USN
                    <Input
                      value={usn}
                      onChange={(e) => setUsn(e.currentTarget.value.toUpperCase())}
                      placeholder="e.g. 2AG25CS010"
                      required
                      className="h-9 font-mono uppercase"
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-xs font-medium">
                  College email
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.currentTarget.value)}
                    placeholder="you@aitm.edu.in"
                    autoComplete="email"
                    required
                    className="h-9"
                  />
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <label className="block space-y-1 text-xs font-medium">
                    Department
                    <select
                      value={departmentId}
                      disabled={catalogLoading || departments.length <= 1}
                      onChange={(e) => setDepartmentId(e.currentTarget.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                    >
                      {departments.length === 0 ? (
                        <option value="">Loading…</option>
                      ) : (
                        departments
                          .filter((d) => d.code === "CSE")
                          .map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.code} (CS)
                            </option>
                          ))
                      )}
                    </select>
                  </label>

                  <label className="block space-y-1 text-xs font-medium">
                    Semester
                    <select
                      value={semesterNumber}
                      onChange={(e) => setSemesterNumber(e.currentTarget.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                        <option key={n} value={String(n)}>
                          Sem {n}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1 text-xs font-medium">
                    Section
                    <select
                      value={sectionName}
                      onChange={(e) => setSectionName(e.currentTarget.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                    >
                      {["A", "B", "C", "D"].map((sec) => (
                        <option key={sec} value={sec}>
                          Sec {sec}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-xs font-medium">
                    Batch year
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={2000}
                      max={2100}
                      value={batchYear}
                      onChange={(e) => setBatchYear(e.currentTarget.value)}
                      className="h-9"
                    />
                  </label>
                  <label className="block space-y-1 text-xs font-medium">
                    Phone (optional)
                    <Input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.currentTarget.value)}
                      placeholder="+91 9876543210"
                      className="h-9"
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-xs font-medium">
                    Password
                    <div className="relative">
                      <Input
                        type={showSignupPassword ? "text" : "password"}
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.currentTarget.value)}
                        placeholder="Min 6 characters"
                        autoComplete="new-password"
                        required
                        className="h-9 pr-12"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        type="button"
                        className="absolute right-0.5 top-0.5 h-8 px-2 text-[10px] text-muted-foreground"
                        onClick={() => setShowSignupPassword((prev) => !prev)}
                      >
                        {showSignupPassword ? "Hide" : "Show"}
                      </Button>
                    </div>
                  </label>
                  <label className="block space-y-1 text-xs font-medium">
                    Confirm password
                    <Input
                      type={showSignupPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.currentTarget.value)}
                      placeholder="Re-enter password"
                      autoComplete="new-password"
                      required
                      className="h-9"
                    />
                  </label>
                </div>

                {errorMsg && (
                  <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {errorMsg}
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={submitting || catalogLoading}
                  className="mt-1 h-10 w-full"
                >
                  {submitting ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <UserPlus className="size-4" />
                  )}
                  {submitting ? "Creating account…" : "Create Student Account"}
                </Button>
              </form>

              <p className="mt-4 text-center text-[11px] text-muted-foreground">
                Already registered?{" "}
                <button
                  type="button"
                  className="font-semibold text-primary hover:underline"
                  onClick={() => {
                    setMode("signin");
                    setErrorMsg(null);
                  }}
                >
                  Sign in here
                </button>
              </p>
            </>
          )}

          <p className="mt-6 text-center text-[10px] leading-5 text-muted-foreground">
            Strict Row-Level Security active · Students only see their own attendance and academic
            records.
          </p>
        </div>
      </section>
    </div>
  );
}
