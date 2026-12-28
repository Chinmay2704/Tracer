import type { Metadata } from "next";
import { IncidentListView } from "@/components/incident-management";

export const metadata: Metadata = {
  title: "Investigations — Tracer",
  description: "Manage detected incidents and track investigation progress in Tracer.",
};

export default function IncidentsPage() {
  return <IncidentListView />;
}
