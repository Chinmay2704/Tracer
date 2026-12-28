import type { ParsedLog } from "../log-parser.ts";
import { DEFAULT_INCIDENT_DETECTION_OPTIONS, normalizeErrorMessage, normalizeServiceName } from "./rules.ts";
import type { IncidentCandidate, IncidentDetectionConfig, IncidentDetectionRuleId } from "./types.ts";

type TimedError = {
  log: ParsedLog;
  timestampMs: number;
};

function parseTimestamp(timestamp: string | null): number | null {
  if (!timestamp) return null;
  const milliseconds = Date.parse(timestamp);
  return Number.isFinite(milliseconds) ? milliseconds : null;
}

function stableHash(value: string): string {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;

  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x5bd1e995);
    second ^= second >>> 13;
  }

  return `${(first >>> 0).toString(16).padStart(8, "0")}${(second >>> 0).toString(16).padStart(8, "0")}`;
}

function makeCandidate(
  ruleId: IncidentDetectionRuleId,
  entries: readonly ParsedLog[],
  serviceKey: string,
  messageKey: string,
): IncidentCandidate {
  const evidence = entries.map(({ id, timestamp }) => ({ logId: id, timestamp }));
  const identity = JSON.stringify({ ruleId, serviceKey, messageKey, evidence });

  return {
    id: `inc-${stableHash(identity)}`,
    ruleId,
    severity: "ERROR",
    service: entries[0].service,
    message: entries[0].message,
    occurrenceCount: entries.length,
    firstSeen: entries[0].timestamp,
    lastSeen: entries[entries.length - 1].timestamp,
    evidence,
  };
}

function compareStrings(first: string, second: string): number {
  return first < second ? -1 : first > second ? 1 : 0;
}

function compareTimedErrors(first: TimedError, second: TimedError): number {
  return first.timestampMs - second.timestampMs
    || compareStrings(first.log.id, second.log.id)
    || compareStrings(first.log.service, second.log.service)
    || compareStrings(first.log.message, second.log.message);
}

function compareCandidates(first: IncidentCandidate, second: IncidentCandidate): number {
  const firstTimestamp = parseTimestamp(first.firstSeen);
  const secondTimestamp = parseTimestamp(second.firstSeen);
  if (firstTimestamp === null && secondTimestamp !== null) return 1;
  if (firstTimestamp !== null && secondTimestamp === null) return -1;
  if (firstTimestamp !== null && secondTimestamp !== null && firstTimestamp !== secondTimestamp) {
    return firstTimestamp - secondTimestamp;
  }
  return compareStrings(first.id, second.id);
}

function validateOptions(windowMs: number, minOccurrences: number): void {
  if (!Number.isFinite(windowMs) || windowMs < 0) {
    throw new RangeError("windowMs must be a finite number greater than or equal to zero.");
  }
  if (!Number.isInteger(minOccurrences) || minOccurrences < 1) {
    throw new RangeError("minOccurrences must be a positive integer.");
  }
}

/**
 * Detects ERROR logs and groups matching entries into time-bounded candidates.
 * Logs without a valid timestamp or grouping key are kept as individual candidates.
 */
export function detectIncidents(
  logs: readonly ParsedLog[],
  config: IncidentDetectionConfig = {},
): IncidentCandidate[] {
  const windowMs = config.windowMs ?? DEFAULT_INCIDENT_DETECTION_OPTIONS.windowMs;
  const minOccurrences = config.minOccurrences ?? DEFAULT_INCIDENT_DETECTION_OPTIONS.minOccurrences;
  validateOptions(windowMs, minOccurrences);

  const candidates: IncidentCandidate[] = [];
  const groups = new Map<string, { serviceKey: string; messageKey: string; errors: TimedError[] }>();

  for (const log of logs) {
    if (log.severity !== "ERROR") continue;

    const timestampMs = parseTimestamp(log.timestamp);
    const serviceKey = normalizeServiceName(log.service);
    const messageKey = normalizeErrorMessage(log.message);
    if (timestampMs === null || !serviceKey || !messageKey) {
      candidates.push(makeCandidate("error-log", [log], serviceKey, messageKey));
      continue;
    }

    const key = JSON.stringify([serviceKey, messageKey]);
    const group = groups.get(key) ?? { serviceKey, messageKey, errors: [] };
    group.errors.push({ log, timestampMs });
    groups.set(key, group);
  }

  for (const { serviceKey, messageKey, errors } of groups.values()) {
    const orderedErrors = [...errors].sort(compareTimedErrors);
    let window: TimedError[] = [];

    function flushWindow() {
      if (window.length >= minOccurrences) {
        candidates.push(makeCandidate("repeated-error", window.map(({ log }) => log), serviceKey, messageKey));
      } else {
        for (const { log } of window) {
          candidates.push(makeCandidate("error-log", [log], serviceKey, messageKey));
        }
      }
      window = [];
    }

    for (const error of orderedErrors) {
      if (window.length > 0 && error.timestampMs - window[0].timestampMs > windowMs) flushWindow();
      window.push(error);
    }
    if (window.length > 0) flushWindow();
  }

  return candidates.sort(compareCandidates);
}
