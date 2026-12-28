import type { ParsedLog, LogSeverity } from "../log-parser.ts";
import type { IncidentCandidate } from "../incident-detection/types.ts";
import type { ManagedIncident } from "./types.ts";

const STORAGE_KEY = "tracer.managed-incidents.v1";
const STORAGE_VERSION = 1;

export type IncidentStorage = Pick<Storage, "getItem" | "setItem">;
export type IncidentStorageRead = { incidents: ManagedIncident[]; warning: string | null };
export type IncidentStorageWrite = { ok: boolean; warning: string | null };

function browserStorage(): IncidentStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isSeverity(value: unknown): value is LogSeverity {
  return value === "ERROR" || value === "WARN" || value === "INFO" || value === "DEBUG" || value === "UNKNOWN";
}

function isCandidate(value: unknown): value is IncidentCandidate {
  if (!isRecord(value)) return false;
  const validRule = value.ruleId === "error-log" || value.ruleId === "repeated-error";
  return typeof value.id === "string"
    && validRule
    && value.severity === "ERROR"
    && typeof value.service === "string"
    && typeof value.message === "string"
    && typeof value.occurrenceCount === "number"
    && Number.isInteger(value.occurrenceCount)
    && value.occurrenceCount > 0
    && isNullableString(value.firstSeen)
    && isNullableString(value.lastSeen)
    && Array.isArray(value.evidence)
    && value.evidence.every((item) => isRecord(item)
      && typeof item.logId === "string"
      && isNullableString(item.timestamp));
}

function isParsedLog(value: unknown): value is ParsedLog {
  return isRecord(value)
    && typeof value.id === "string"
    && isNullableString(value.timestamp)
    && isSeverity(value.severity)
    && typeof value.service === "string"
    && typeof value.message === "string";
}

function isManagedIncident(value: unknown): value is ManagedIncident {
  if (!isRecord(value) || !isCandidate(value.candidate)) return false;
  const validStatus = value.status === "Open" || value.status === "Investigating" || value.status === "Resolved";
  const validPriority = value.priority === "Critical" || value.priority === "High" || value.priority === "Medium" || value.priority === "Low";
  return typeof value.id === "string"
    && value.id.length > 0
    && typeof value.candidateId === "string"
    && value.candidateId === value.candidate.id
    && validStatus
    && validPriority
    && typeof value.notes === "string"
    && typeof value.createdAt === "string"
    && Number.isFinite(Date.parse(value.createdAt))
    && typeof value.updatedAt === "string"
    && Number.isFinite(Date.parse(value.updatedAt))
    && Array.isArray(value.evidence)
    && value.evidence.every(isParsedLog);
}

export function readManagedIncidents(storage: IncidentStorage | null = browserStorage()): IncidentStorageRead {
  if (!storage) {
    return { incidents: [], warning: "Session storage is unavailable. Investigations will remain in memory until you leave this page." };
  }

  try {
    const serialized = storage.getItem(STORAGE_KEY);
    if (serialized === null) return { incidents: [], warning: null };
    const parsed: unknown = JSON.parse(serialized);
    if (!isRecord(parsed) || parsed.version !== STORAGE_VERSION || !Array.isArray(parsed.incidents)) {
      return { incidents: [], warning: "Saved investigations could not be recognized. A fresh session has started." };
    }

    const incidents: ManagedIncident[] = [];
    const ids = new Set<string>();
    const candidateIds = new Set<string>();
    let skipped = 0;
    for (const item of parsed.incidents) {
      if (!isManagedIncident(item) || ids.has(item.id) || candidateIds.has(item.candidateId)) {
        skipped += 1;
        continue;
      }
      incidents.push(item);
      ids.add(item.id);
      candidateIds.add(item.candidateId);
    }

    return {
      incidents,
      warning: skipped > 0 ? `${skipped} invalid or duplicate saved investigation(s) were skipped.` : null,
    };
  } catch {
    return { incidents: [], warning: "Saved investigations could not be read. You can continue with a fresh session." };
  }
}

export function writeManagedIncidents(
  incidents: readonly ManagedIncident[],
  storage: IncidentStorage | null = browserStorage(),
): IncidentStorageWrite {
  if (!storage) {
    return { ok: false, warning: "Session storage is unavailable. Changes will not survive a page refresh." };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, incidents }));
    return { ok: true, warning: null };
  } catch {
    return { ok: false, warning: "Could not save investigations in this tab. Session storage may be full or unavailable." };
  }
}

