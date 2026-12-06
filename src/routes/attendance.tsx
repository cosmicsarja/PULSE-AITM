import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/attendance")({
  component: () => <PulseApp page="attendance" />,
  head: () => ({
    meta: [
      { title: "Attendance | PULSE-AITM" },
      {
        name: "description",
        content: "View live weekly, monthly, and subject-wise attendance in PULSE-AITM.",
      },
      { property: "og:title", content: "Attendance | PULSE-AITM" },
      { property: "og:description", content: "Live attendance analytics and session tracking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
