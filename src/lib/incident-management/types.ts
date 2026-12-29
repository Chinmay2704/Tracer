import type { ParsedLog } from "../log-parser.ts";
import type { IncidentCandidate } from "../incident-detection/types.ts";

export type IncidentStatus = "Open" | "Investigating" | "Resolved";
export type IncidentPriority = "Critical" | "High" | "Medium" | "Low";

type IncidentActivityBase = { id: string; timestamp: string; description: string };
export type IncidentActivity =
  | (IncidentActivityBase & { type: "created" })
  | (IncidentActivityBase & { type: "status_changed"; previousStatus: IncidentStatus; newStatus: IncidentStatus })
  | (IncidentActivityBase & { type: "priority_changed"; previousPriority: IncidentPriority; newPriority: IncidentPriority })
  | (IncidentActivityBase & { type: "resolved"; previousStatus: IncidentStatus; newStatus: "Resolved" })
  | (IncidentActivityBase & { type: "note_added"; note: string })
  | (IncidentActivityBase & { type: "note_updated"; previousNote: string; note: string });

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
  activity: IncidentActivity[];
};

export type ManagedIncidentChanges = Partial<Pick<ManagedIncident, "status" | "priority" | "notes">>;

export type CreateIncidentResult =
  | { status: "created"; incident: ManagedIncident }
  | { status: "duplicate"; incident: ManagedIncident }
  | { status: "not-ready" };
