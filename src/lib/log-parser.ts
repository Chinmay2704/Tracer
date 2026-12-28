export type LogSeverity = "ERROR" | "WARN" | "INFO" | "DEBUG" | "UNKNOWN";

export type ParsedLog = {
  id: string;
  timestamp: string | null;
  severity: LogSeverity;
  service: string;
  message: string;
};

export type LogFormat = "json" | "csv" | "txt";
export type LogFilters = { query: string; severities: readonly LogSeverity[] };

const FIELD_ALIASES = {
  timestamp: ["timestamp", "time", "datetime", "date", "@timestamp", "ts", "eventtime"],
  severity: ["severity", "level", "loglevel", "log_level", "priority"],
  service: ["service", "servicename", "service_name", "app", "application", "component", "logger"],
  message: ["message", "msg", "text", "event", "description", "log"],
} as const;

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9@]/g, "");
}

function findField(record: Record<string, unknown>, aliases: readonly string[]): unknown {
  const aliasSet = new Set(aliases.map(normalizeKey));
  const key = Object.keys(record).find((candidate) => aliasSet.has(normalizeKey(candidate)));
  return key === undefined ? undefined : record[key];
}

function valueToString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value.trim() || null;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function normalizeTimestamp(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const milliseconds = Math.abs(value) < 100_000_000_000 ? value * 1_000 : value;
    const date = new Date(milliseconds);
    return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
  }
  return valueToString(value);
}

export function normalizeSeverity(value: unknown): LogSeverity {
  const severity = valueToString(value)?.toUpperCase();
  if (!severity) return "UNKNOWN";
  if (["ERROR", "ERR", "FATAL", "CRITICAL", "CRIT", "SEVERE"].includes(severity)) return "ERROR";
  if (["WARN", "WARNING"].includes(severity)) return "WARN";
  if (["INFO", "INFORMATION", "NOTICE"].includes(severity)) return "INFO";
  if (["DEBUG", "TRACE", "VERBOSE"].includes(severity)) return "DEBUG";
  return "UNKNOWN";
}

function toParsedLog(record: Record<string, unknown>, index: number, fallbackMessage?: string): ParsedLog {
  const timestamp = findField(record, FIELD_ALIASES.timestamp);
  const severity = findField(record, FIELD_ALIASES.severity);
  const service = findField(record, FIELD_ALIASES.service);
  const message = findField(record, FIELD_ALIASES.message);

  return {
    id: `log-${index}`,
    timestamp: normalizeTimestamp(timestamp),
    severity: normalizeSeverity(severity),
    service: valueToString(service) ?? "",
    message: valueToString(message) ?? fallbackMessage ?? JSON.stringify(record),
  };
}

function parseJson(text: string): ParsedLog[] {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch (error) {
    const detail = error instanceof Error ? error.message : "invalid JSON";
    throw new Error(`Could not parse JSON: ${detail}`);
  }

  if (!Array.isArray(data)) throw new Error("JSON logs must be an array of log objects.");
  return data.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`JSON entry ${index + 1} must be an object.`);
    }
    return toParsedLog(item as Record<string, unknown>, index);
  });
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let afterQuote = false;
  const source = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
        afterQuote = true;
      } else {
        cell += character;
      }
      continue;
    }

    if (afterQuote && character !== "," && character !== "\n" && character !== "\r") {
      if (/\s/.test(character)) continue;
      throw new Error("Malformed CSV: unexpected text after a quoted field.");
    }

    if (character === '"') {
      if (cell.length > 0) throw new Error("Malformed CSV: a quote appeared in the middle of an unquoted field.");
      quoted = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
      afterQuote = false;
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((field) => field.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
      afterQuote = false;
    } else {
      cell += character;
    }
  }

  if (quoted) throw new Error("Malformed CSV: a quoted field was not closed.");
  row.push(cell);
  if (row.some((field) => field.trim() !== "")) rows.push(row);
  return rows;
}

function parseCsv(text: string): ParsedLog[] {
  const rows = parseCsvRows(text);
  if (rows.length === 0) throw new Error("The CSV file is empty.");
  const headers = rows[0].map((header) => header.trim());
  if (headers.some((header) => !header)) throw new Error("Malformed CSV: every column needs a header.");
  if (new Set(headers.map(normalizeKey)).size !== headers.length) throw new Error("Malformed CSV: column headers must be unique.");

  return rows.slice(1).map((row, index) => {
    if (row.length !== headers.length) {
      throw new Error(`Malformed CSV: row ${index + 2} has ${row.length} columns; expected ${headers.length}.`);
    }
    const record = Object.fromEntries(headers.map((header, column) => [header, row[column]]));
    return toParsedLog(record, index);
  });
}

function parseTextLine(line: string, index: number): ParsedLog {
  const timestampPatterns = [
    /^\s*(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)/,
    /^\s*\[?(\d{2}\/\w{3}\/\d{4}:\d{2}:\d{2}:\d{2} [+-]\d{4})\]?/,
  ];
  let timestamp: string | null = null;
  let remainder = line;
  for (const pattern of timestampPatterns) {
    const match = remainder.match(pattern);
    if (match) {
      timestamp = match[1];
      remainder = remainder.slice(match[0].length).trim();
      break;
    }
  }

  const severityMatch = remainder.match(/\b(error|err|fatal|critical|crit|severe|warn|warning|info|information|notice|debug|trace|verbose)\b/i);
  const severity = normalizeSeverity(severityMatch?.[1]);
  if (severityMatch) remainder = `${remainder.slice(0, severityMatch.index)} ${remainder.slice(severityMatch.index! + severityMatch[0].length)}`.trim();

  const serviceMatch = remainder.match(/(?:\b(?:service|svc|app|component)\s*[=:]\s*|\[)([\w./-]+)(?:\])?/i);
  const service = serviceMatch?.[1] ?? "";
  if (serviceMatch) remainder = `${remainder.slice(0, serviceMatch.index)} ${remainder.slice(serviceMatch.index! + serviceMatch[0].length)}`.trim();

  const message = remainder.replace(/^[\s:[\]{}-]+|[\s]+$/g, "").trim() || line;
  return { id: `log-${index}`, timestamp, severity, service, message };
}

function parseTxt(text: string): ParsedLog[] {
  return text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim() !== "").map(parseTextLine);
}

export function parseLogContent(text: string, format: LogFormat): ParsedLog[] {
  if (text.trim() === "") throw new Error("The selected file is empty.");
  switch (format) {
    case "json": return parseJson(text);
    case "csv": return parseCsv(text);
    case "txt": return parseTxt(text);
  }
}

export function filterLogs(logs: readonly ParsedLog[], filters: LogFilters): ParsedLog[] {
  const needle = filters.query.trim().toLowerCase();
  return logs.filter((log) => {
    const matchesQuery = !needle || log.message.toLowerCase().includes(needle) || log.service.toLowerCase().includes(needle);
    const matchesSeverity = filters.severities.length === 0 || filters.severities.includes(log.severity);
    return matchesQuery && matchesSeverity;
  });
}

export function sortLogsByTimestamp(logs: readonly ParsedLog[], ascending: boolean): ParsedLog[] {
  return [...logs].sort((first, second) => {
    const firstTime = first.timestamp ? Date.parse(first.timestamp) : Number.NaN;
    const secondTime = second.timestamp ? Date.parse(second.timestamp) : Number.NaN;
    const firstValid = Number.isFinite(firstTime);
    const secondValid = Number.isFinite(secondTime);
    if (!firstValid && !secondValid) return 0;
    if (!firstValid) return 1;
    if (!secondValid) return -1;
    return ascending ? firstTime - secondTime : secondTime - firstTime;
  });
}
