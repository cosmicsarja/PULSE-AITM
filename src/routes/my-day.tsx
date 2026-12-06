import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/my-day")({
  component: () => <PulseApp page="my-day" />,
  head: () => ({
    meta: [
      { title: "My Day | PULSE-AITM" },
      {
        name: "description",
        content: "See your campus classes, focus time, and deadlines for the day.",
      },
      { property: "og:title", content: "My Day | PULSE-AITM" },
      { property: "og:description", content: "Your personal campus schedule and reminders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
