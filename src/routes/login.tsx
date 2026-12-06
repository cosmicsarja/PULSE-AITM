import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/login")({
  component: () => <PulseApp page="login" />,
  head: () => ({
    meta: [
      { title: "Welcome to PULSE-AITM" },
      {
        name: "description",
        content: "Sign in or register as a Student, Teacher, or Admin in PULSE-AITM.",
      },
      { property: "og:title", content: "Welcome to PULSE-AITM" },
      { property: "og:description", content: "Your Campus. Connected. Intelligent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
