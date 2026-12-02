import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/admin")({
  component: () => <PulseApp page="admin" />,
  head: () => ({ meta: [
    { title: "Admin Dashboard | PULSE 2.0" },
    { name: "description", content: "Manage campus notices, events, complaints, and sample directories in the PULSE admin demo." },
    { property: "og:title", content: "Admin Dashboard | PULSE 2.0" },
    { property: "og:description", content: "A frontend-only campus operations workspace." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});