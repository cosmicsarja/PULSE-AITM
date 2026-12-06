import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterContextProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-context", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth-context")>("@/lib/auth-context");
  const mockAuth = {
    session: { access_token: "test-token", user: { id: "u1" } },
    user: { id: "u1", email: "desaishiva24@gmail.com" },
    profile: {
      id: "u1",
      role: "admin" as const,
      full_name: "Shivaprasad Desai",
      email: "desaishiva24@gmail.com",
      phone: null,
      language: "English",
      theme: "light",
      pref_notices: true,
      pref_assignments: true,
      pref_events: false,
      is_active: true,
      created_at: "2026-01-01",
      updated_at: "2026-01-01",
    },
    student: null,
    teacher: null,
    role: "admin" as const,
    loading: false,
    theme: "light" as const,
    setTheme: async () => {},
    signInWithIdentifier: async () => {},
    signUpStudent: async () => ({ usn: "2AG25CS001", email: "a@b.com" }),
    fetchSignupCatalog: async () => ({ departments: [], semesters: [], sections: [] }),
    signOut: async () => {},
    refreshProfile: async () => {},
    updatePreferences: async () => {},
  };
  return {
    ...actual,
    AuthProvider: ({ children }: { children: React.ReactNode }) => children,
    useAuth: () => mockAuth,
  };
});

import { PulseApp, type PageId } from "@/components/pulse-app";
import { routeTree } from "@/routeTree.gen";

const PAGES: PageId[] = [
  "overview",
  "my-day",
  "timetable",
  "subjects",
  "notices",
  "assistant",
  "attendance",
  "assignments",
  "issues",
  "events",
  "admin",
  "settings",
];

describe("Authenticated PULSE-AITM views", () => {
  it("renders all 12 workspace views and centered nav without React context errors", async () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const router = createRouter({
      routeTree,
      context: { queryClient },
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });

    for (const page of PAGES) {
      const { container, unmount } = render(
        <QueryClientProvider client={queryClient}>
          <RouterContextProvider router={router}>
            <PulseApp page={page} />
          </RouterContextProvider>
        </QueryClientProvider>,
      );

      await waitFor(() => {
        expect(container.textContent).toContain("PULSE-");
      });
      unmount();
    }
  });
});
