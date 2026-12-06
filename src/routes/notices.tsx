import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/notices")({
  component: () => <PulseApp page="notices" />,
  head: () => ({
    meta: [
      { title: "Notice Intelligence | PULSE-AITM" },
      {
        name: "description",
        content:
          "Organize campus notices and review AI-powered summaries and action items in PULSE-AITM.",
      },
      { property: "og:title", content: "Notice Intelligence | PULSE-AITM" },
      { property: "og:description", content: "Turn campus notices into clear next steps." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
