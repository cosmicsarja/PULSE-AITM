import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type {
  ProfileRow,
  StudentWithDetails,
  TeacherWithDetails,
  ThemeMode,
  UserRole,
} from "@/lib/erp-types";

interface SignupCatalog {
  departments: { id: string; code: string; name: string }[];
  semesters: { id: string; number: number; name: string; academic_year: string }[];
  sections: { id: string; name: string; department_id: string; semester_id: string }[];
}

export interface StudentSignupInput {
  usn: string;
  full_name: string;
  email: string;
  password: string;
  department_id: string;
  semester_number: number;
  section_name: string;
  batch_year: number;
  phone?: string;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: ProfileRow | null;
  student: StudentWithDetails | null;
  teacher: TeacherWithDetails | null;
  role: UserRole | null;
  loading: boolean;
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => Promise<void>;
  signInWithIdentifier: (params: {
    identifier: string;
    password: string;
    expectedRole: UserRole;
  }) => Promise<void>;
  signUpStudent: (input: StudentSignupInput) => Promise<{ usn: string; email: string }>;
  fetchSignupCatalog: () => Promise<SignupCatalog>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updatePreferences: (patch: {
    full_name?: string;
    phone?: string | null;
    language?: string;
    theme?: ThemeMode;
    pref_notices?: boolean;
    pref_assignments?: boolean;
    pref_events?: boolean;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const THEME_STORAGE_KEY = "pulse-theme";

function getSupabaseRestConfig() {
  const url =
    (import.meta.env["VITE_SUPABASE_URL"] as string | undefined)?.replace(/\/+$/, "") ?? "";
  const key = (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) ?? "";
  return { url, key };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [student, setStudent] = useState<StudentWithDetails | null>(null);
  const [teacher, setTeacher] = useState<TeacherWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof window === "undefined") return "light";
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", theme === "dark");
    }
  }, [theme]);

  const loadRoleEntities = useCallback(async (activeSession: Session | null) => {
    if (!activeSession?.user) {
      setProfile(null);
      setStudent(null);
      setTeacher(null);
      return;
    }

    const uid = activeSession.user.id;
    const { data: profileData, error: profileErr } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", uid)
      .maybeSingle();

    if (profileErr || !profileData) {
      setProfile(null);
      setStudent(null);
      setTeacher(null);
      return;
    }

    setProfile(profileData);
    if (profileData.theme === "dark" || profileData.theme === "light") {
      setThemeState(profileData.theme);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(THEME_STORAGE_KEY, profileData.theme);
      }
    }

    if (profileData.role === "student") {
      const { data: studentData } = await supabase
        .from("students")
        .select(
          "*, departments(id, code, name), semesters(id, number, name, academic_year), sections(id, name, default_room)",
        )
        .eq("user_id", uid)
        .maybeSingle();
      setStudent((studentData as StudentWithDetails | null) ?? null);
      setTeacher(null);
    } else if (profileData.role === "teacher") {
      const { data: teacherData } = await supabase
        .from("teachers")
        .select("*, departments(id, code, name)")
        .eq("user_id", uid)
        .maybeSingle();
      setTeacher((teacherData as TeacherWithDetails | null) ?? null);
      setStudent(null);
    } else {
      setStudent(null);
      setTeacher(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        setSession(data.session);
        setUser(data.session?.user ?? null);
        await loadRoleEntities(data.session);
      } catch (err) {
        console.error("Failed to initialize auth session:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      void loadRoleEntities(nextSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadRoleEntities]);

  const refreshProfile = useCallback(async () => {
    await loadRoleEntities(session);
  }, [loadRoleEntities, session]);

  const signInWithIdentifier = useCallback(
    async ({
      identifier,
      password,
      expectedRole,
    }: {
      identifier: string;
      password: string;
      expectedRole: UserRole;
    }) => {
      const { url, key } = getSupabaseRestConfig();
      if (!url || !key) {
        throw new Error("Supabase configuration is missing.");
      }

      const response = await fetch(`${url}/functions/v1/auth-login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: key,
        },
        body: JSON.stringify({ identifier, password, expectedRole }),
      });

      const payload = (await response.json()) as {
        error?: string;
        session?: { access_token: string; refresh_token: string };
      };

      if (!response.ok || !payload.session) {
        throw new Error(payload.error ?? "Authentication failed.");
      }

      const { data: setData, error: setErr } = await supabase.auth.setSession({
        access_token: payload.session.access_token,
        refresh_token: payload.session.refresh_token,
      });
      if (setErr || !setData.session) {
        throw new Error(setErr?.message ?? "Failed to persist session.");
      }

      setSession(setData.session);
      setUser(setData.session.user);
      await loadRoleEntities(setData.session);
      queryClient.clear();
    },
    [loadRoleEntities, queryClient],
  );

  const fetchSignupCatalog = useCallback(async (): Promise<SignupCatalog> => {
    const { url, key } = getSupabaseRestConfig();
    if (!url || !key) {
      throw new Error("Supabase configuration is missing.");
    }
    const response = await fetch(`${url}/functions/v1/auth-signup`, {
      method: "GET",
      headers: { apikey: key },
    });
    const payload = (await response.json()) as SignupCatalog & { error?: string };
    if (!response.ok) {
      throw new Error(payload.error ?? "Could not load academic catalog.");
    }
    return payload;
  }, []);

  const signUpStudent = useCallback(async (input: StudentSignupInput) => {
    const { url, key } = getSupabaseRestConfig();
    if (!url || !key) {
      throw new Error("Supabase configuration is missing.");
    }
    const response = await fetch(`${url}/functions/v1/auth-signup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: key,
      },
      body: JSON.stringify(input),
    });
    const payload = (await response.json()) as {
      error?: string;
      student?: { usn: string; email: string };
    };
    if (!response.ok || !payload.student) {
      throw new Error(payload.error ?? "Student registration failed.");
    }
    return payload.student;
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setStudent(null);
    setTeacher(null);
    queryClient.clear();
  }, [queryClient]);

  const updatePreferences = useCallback(
    async (patch: {
      full_name?: string;
      phone?: string | null;
      language?: string;
      theme?: ThemeMode;
      pref_notices?: boolean;
      pref_assignments?: boolean;
      pref_events?: boolean;
    }) => {
      if (!profile) return;
      const { data, error } = await supabase
        .from("profiles")
        .update(patch)
        .eq("id", profile.id)
        .select("*")
        .single();
      if (error) {
        throw new Error(error.message);
      }
      setProfile(data);
    },
    [profile],
  );

  const setTheme = useCallback(
    async (next: ThemeMode) => {
      setThemeState(next);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      }
      if (profile) {
        try {
          await updatePreferences({ theme: next });
        } catch {
          toast.error("Theme applied locally; profile sync failed.");
        }
      }
    },
    [profile, updatePreferences],
  );

  const role = (profile?.role as UserRole | undefined) ?? null;

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        student,
        teacher,
        role,
        loading,
        theme,
        setTheme,
        signInWithIdentifier,
        signUpStudent,
        fetchSignupCatalog,
        signOut,
        refreshProfile,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
