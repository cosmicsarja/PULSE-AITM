import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/assignments")({
  component: () => <PulseApp page="assignments" />,
  head: () => ({ meta: [
    { title: "Assignments | PULSE 2.0" },
    { name: "description", content: "Track pending, completed, and overdue coursework in your campus workspace." },
    { property: "og:title", content: "Assignments | PULSE 2.0" },
    { property: "og:description", content: "Keep deadlines and coursework in focus." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});