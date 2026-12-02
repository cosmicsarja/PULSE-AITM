import { createFileRoute } from "@tanstack/react-router";
import { PulseApp } from "@/components/pulse-app";

export const Route = createFileRoute("/notices")({
  component: () => <PulseApp page="notices" />,
  head: () => ({ meta: [
    { title: "Notice Intelligence | PULSE 2.0" },
    { name: "description", content: "Organize campus notices and review clearly labelled demo summaries and action items." },
    { property: "og:title", content: "Notice Intelligence | PULSE 2.0" },
    { property: "og:description", content: "Turn campus notices into clear next steps." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});