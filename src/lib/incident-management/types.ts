import type { ParsedLog } from "../log-parser.ts";
import type { IncidentCandidate } from "../incident-detection/types.ts";

export type IncidentStatus = "Open" | "Investigating" | "Resolved";
export type IncidentPriority = "Critical" | "High" | "Medium" | "Low";

export type ManagedIncident = {
  id: string;
  candidateId: IncidentCandidate["id"];
  candidate: IncidentCandidate;
  evidence: ParsedLog[];
  status: IncidentStatus;
  priority: IncidentPriority;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type ManagedIncidentChanges = Partial<Pick<ManagedIncident, "status" | "priority" | "notes">>;

export type CreateIncidentResult =
  | { status: "created"; incident: ManagedIncident }
  | { status: "duplicate"; incident: ManagedIncident }
  | { status: "not-ready" };
