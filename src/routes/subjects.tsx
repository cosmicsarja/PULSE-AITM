import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/subjects")({
  component: () => <PulseApp page="subjects" />,
  head: () => ({
    meta: [
      { title: "Subjects & Faculty | PULSE-AITM" },
      {
        name: "description",
        content: "Search subjects, faculty, course details, and contact information in PULSE-AITM.",
      },
      { property: "og:title", content: "Subjects & Faculty | PULSE-AITM" },
      { property: "og:description", content: "The people and subjects behind your semester." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
