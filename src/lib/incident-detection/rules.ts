import type { IncidentDetectionOptions } from "./types.ts";

export const DEFAULT_INCIDENT_DETECTION_OPTIONS: Readonly<IncidentDetectionOptions> = Object.freeze({
  windowMs: 5 * 60 * 1_000,
  minOccurrences: 2,
});

/** Normalizes case and whitespace while preserving meaningful message content. */
export function normalizeErrorMessage(message: string): string {
  return message.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Services are matched case-insensitively; an empty value remains ungroupable. */
export function normalizeServiceName(service: string): string {
  return service.normalize("NFKC").trim().toLowerCase();
}
