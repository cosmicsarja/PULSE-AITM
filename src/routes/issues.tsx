import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/issues")({
  component: () => <PulseApp page="issues" />,
  head: () => ({ meta: [
    { title: "Campus Issues | PULSE 2.0" },
    { name: "description", content: "Report campus issues and follow demo status updates from submission to resolution." },
    { property: "og:title", content: "Campus Issues | PULSE 2.0" },
    { property: "og:description", content: "Help improve campus, together." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});