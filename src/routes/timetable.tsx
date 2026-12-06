import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/timetable")({
  component: () => <PulseApp page="timetable" />,
  head: () => ({
    meta: [
      { title: "Timetable | PULSE-AITM" },
      { name: "description", content: "View weekly and daily class schedules in PULSE-AITM." },
      { property: "og:title", content: "Timetable | PULSE-AITM" },
      { property: "og:description", content: "Weekly and daily class schedules for your campus." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
