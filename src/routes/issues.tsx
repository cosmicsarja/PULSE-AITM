import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/issues")({
  component: () => <PulseApp page="issues" />,
  head: () => ({
    meta: [
      { title: "Campus Issues | PULSE-AITM" },
      {
        name: "description",
        content:
          "Report campus issues and track status updates from submission to resolution in PULSE-AITM.",
      },
      { property: "og:title", content: "Campus Issues | PULSE-AITM" },
      { property: "og:description", content: "Help improve campus, together." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
