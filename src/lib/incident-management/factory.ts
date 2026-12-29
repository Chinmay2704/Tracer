import type { ParsedLog } from "../log-parser.ts";
import type { IncidentCandidate } from "../incident-detection/types.ts";
import type { IncidentActivity, ManagedIncident, ManagedIncidentChanges } from "./types.ts";

export function buildManagedIncident(
  candidate: IncidentCandidate,
  sourceLogs: readonly ParsedLog[],
  id: string,
  now: string,
): ManagedIncident {
  const logsById = new Map(sourceLogs.map((log) => [log.id, log]));
  const evidence = candidate.evidence
    .map(({ logId }) => logsById.get(logId))
    .filter((log): log is ParsedLog => log !== undefined)
    .map((log) => ({ ...log }));

  return {
    id,
    candidateId: candidate.id,
    candidate: { ...candidate, evidence: candidate.evidence.map((item) => ({ ...item })) },
    evidence,
    status: "Open",
    priority: "Medium",
    notes: "",
    createdAt: now,
    updatedAt: now,
    activity: [{ id: `created-${id}`, type: "created", timestamp: now, description: "Investigation created from a detected incident." }],
  };
}

export function buildIncidentActivities(
  incident: ManagedIncident,
  changes: ManagedIncidentChanges,
  timestamp: string,
  createId: () => string,
): IncidentActivity[] {
  const events: IncidentActivity[] = [];
  const add = <T extends IncidentActivity>(event: Omit<Extract<IncidentActivity, { type: T["type"] }>, "id" | "timestamp">) => events.push({ ...event, id: createId(), timestamp } as unknown as T);

  if (changes.status !== undefined && changes.status !== incident.status) {
    if (changes.status === "Resolved") add<Extract<IncidentActivity, { type: "resolved" }>>({ type: "resolved", previousStatus: incident.status, newStatus: "Resolved", description: `Investigation resolved (status changed from ${incident.status}).` });
    else add<Extract<IncidentActivity, { type: "status_changed" }>>({ type: "status_changed", previousStatus: incident.status, newStatus: changes.status, description: `Status changed from ${incident.status} to ${changes.status}.` });
  }
  if (changes.priority !== undefined && changes.priority !== incident.priority) {
    add<Extract<IncidentActivity, { type: "priority_changed" }>>({ type: "priority_changed", previousPriority: incident.priority, newPriority: changes.priority, description: `Priority changed from ${incident.priority} to ${changes.priority}.` });
  }
  if (changes.notes !== undefined && changes.notes !== incident.notes) {
    if (!incident.notes) add<Extract<IncidentActivity, { type: "note_added" }>>({ type: "note_added", note: changes.notes, description: "Investigation notes added." });
    else add<Extract<IncidentActivity, { type: "note_updated" }>>({ type: "note_updated", previousNote: incident.notes, note: changes.notes, description: "Investigation notes updated." });
  }
  return events;
}
