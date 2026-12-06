import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/admin")({
  component: () => <PulseApp page="admin" />,
  head: () => ({
    meta: [
      { title: "Admin Dashboard | PULSE-AITM" },
      {
        name: "description",
        content:
          "Manage students, faculty, academics, attendance, notices, events, and complaints in PULSE-AITM.",
      },
      { property: "og:title", content: "Admin Dashboard | PULSE-AITM" },
      { property: "og:description", content: "PULSE-AITM College ERP operations workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
