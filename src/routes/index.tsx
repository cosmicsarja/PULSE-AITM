import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/")({
  component: () => <PulseApp page="overview" />,
  head: () => ({
    meta: [
      { title: "Campus Overview | PULSE 2.0" },
      { name: "description", content: "Your daily campus overview, classes, assignments, notices, and events in PULSE 2.0." },
      { property: "og:title", content: "Campus Overview | PULSE 2.0" },
      { property: "og:description", content: "Your campus, connected and in rhythm." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
