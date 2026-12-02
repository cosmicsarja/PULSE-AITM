import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/assistant")({
  component: () => <PulseApp page="assistant" />,
  head: () => ({ meta: [
    { title: "PULSE AI | PULSE 2.0" },
    { name: "description", content: "Ask the PULSE campus assistant about schedules, assignments, notices, faculty, and events." },
    { property: "og:title", content: "PULSE AI | PULSE 2.0" },
    { property: "og:description", content: "Your campus companion, with sample responses for this demo." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});