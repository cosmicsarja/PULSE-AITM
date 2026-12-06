import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/assistant")({
  component: () => <PulseApp page="assistant" />,
  head: () => ({
    meta: [
      { title: "PULSE AI | PULSE-AITM" },
      {
        name: "description",
        content:
          "Ask the PULSE-AITM campus assistant about schedules, assignments, notices, faculty, and events.",
      },
      { property: "og:title", content: "PULSE AI | PULSE-AITM" },
      { property: "og:description", content: "Your campus companion powered by Google Gemini." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
