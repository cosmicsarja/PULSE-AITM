import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/settings")({
  component: () => <PulseApp page="settings" />,
  head: () => ({
    meta: [
      { title: "Settings | PULSE-AITM" },
      {
        name: "description",
        content:
          "Manage your PULSE-AITM profile, appearance, notifications, and language preferences.",
      },
      { property: "og:title", content: "Settings | PULSE-AITM" },
      { property: "og:description", content: "Your campus workspace, your preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
