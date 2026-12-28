import type { ParsedLog } from "../log-parser.ts";
import type { IncidentCandidate } from "../incident-detection/types.ts";
import type { ManagedIncident } from "./types.ts";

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
  };
}
