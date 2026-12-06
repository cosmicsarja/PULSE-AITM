import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/assignments")({
  component: () => <PulseApp page="assignments" />,
  head: () => ({
    meta: [
      { title: "Assignments | PULSE-AITM" },
      {
        name: "description",
        content: "Track pending, completed, and overdue coursework in PULSE-AITM.",
      },
      { property: "og:title", content: "Assignments | PULSE-AITM" },
      { property: "og:description", content: "Keep deadlines and coursework in focus." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
