import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/events")({
  component: () => <PulseApp page="events" />,
  head: () => ({
    meta: [
      { title: "Campus Events | PULSE-AITM" },
      {
        name: "description",
        content:
          "Discover and register for campus workshops, hackathons, and student events in PULSE-AITM.",
      },
      { property: "og:title", content: "Campus Events | PULSE-AITM" },
      { property: "og:description", content: "Find your next campus moment." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
