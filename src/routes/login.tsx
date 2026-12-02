import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/login")({
  component: () => <PulseApp page="login" />,
  head: () => ({ meta: [
    { title: "Welcome to PULSE 2.0" },
    { name: "description", content: "Choose a student, faculty, or admin demo profile to explore PULSE 2.0." },
    { property: "og:title", content: "Welcome to PULSE 2.0" },
    { property: "og:description", content: "Your Campus. Connected. Intelligent." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});