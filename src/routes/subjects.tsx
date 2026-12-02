import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/subjects")({
  component: () => <PulseApp page="subjects" />,
  head: () => ({ meta: [
    { title: "Subjects & Faculty | PULSE 2.0" },
    { name: "description", content: "Search Semester 6 subjects, faculty, course details, and contact information." },
    { property: "og:title", content: "Subjects & Faculty | PULSE 2.0" },
    { property: "og:description", content: "The people and subjects behind your semester." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});