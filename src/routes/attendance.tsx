import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/attendance")({
  component: () => <PulseApp page="attendance" />,
  head: () => ({ meta: [
    { title: "Attendance Analytics | PULSE 2.0" },
    { name: "description", content: "Explore sample weekly, monthly, and subject-by-subject attendance analytics." },
    { property: "og:title", content: "Attendance Analytics | PULSE 2.0" },
    { property: "og:description", content: "Illustrative attendance trends for your semester." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});