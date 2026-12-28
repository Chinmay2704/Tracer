import type { Metadata } from "next";
import { Suspense } from "react";
import { IncidentDetailView } from "@/components/incident-management";

export const metadata: Metadata = {
  title: "Investigation detail — Tracer",
  description: "Review detection details, supporting logs, and investigation notes.",
};

async function IncidentDetailContent({ params }: { params: Promise<{ incidentId: string }> }) {
  const { incidentId } = await params;
  return <IncidentDetailView incidentId={incidentId} />;
}

export default function IncidentDetailPage({ params }: { params: Promise<{ incidentId: string }> }) {
  return (
    <Suspense fallback={<main className="incident-management-loading"><span className="loading-dot" /> Loading investigation…</main>}>
      <IncidentDetailContent params={params} />
    </Suspense>
  );
}
