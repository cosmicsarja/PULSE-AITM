import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/timetable")({
  component: () => <PulseApp page="timetable" />,
  head: () => ({ meta: [
    { title: "Timetable | PULSE 2.0" },
    { name: "description", content: "View and edit the AITM CSE Section C demo timetable." },
    { property: "og:title", content: "Timetable | PULSE 2.0" },
    { property: "og:description", content: "Weekly and daily class schedules for your campus." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});