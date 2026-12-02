import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/events")({
  component: () => <PulseApp page="events" />,
  head: () => ({ meta: [
    { title: "Campus Events | PULSE 2.0" },
    { name: "description", content: "Discover and register for campus workshops, hackathons, and student events." },
    { property: "og:title", content: "Campus Events | PULSE 2.0" },
    { property: "og:description", content: "Find your next campus moment." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});