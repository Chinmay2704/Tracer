import type { ParsedLog } from "../log-parser.ts";

export type IncidentDetectionRuleId = "error-log" | "repeated-error";

export type IncidentEvidence = {
  logId: ParsedLog["id"];
  timestamp: ParsedLog["timestamp"];
};

export type IncidentCandidate = {
  id: string;
  ruleId: IncidentDetectionRuleId;
  severity: "ERROR";
  service: string;
  message: string;
  occurrenceCount: number;
  firstSeen: string | null;
  lastSeen: string | null;
  evidence: IncidentEvidence[];
};

export type IncidentDetectionOptions = {
  windowMs: number;
  minOccurrences: number;
};

export type IncidentDetectionConfig = Partial<IncidentDetectionOptions>;
