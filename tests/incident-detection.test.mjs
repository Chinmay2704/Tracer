import assert from "node:assert/strict";
import test from "node:test";
import { detectIncidents } from "../src/lib/incident-detection/engine.ts";
import { parseLogContent } from "../src/lib/log-parser.ts";

function log(id, overrides = {}) {
  return {
    id,
    timestamp: "2026-12-17T10:00:00.000Z",
    severity: "ERROR",
    service: "checkout-api",
    message: "payment provider timeout",
    ...overrides,
  };
}

test("detects a single ERROR log as an individual candidate", () => {
  const [candidate] = detectIncidents([log("log-1")]);

  assert.equal(candidate.ruleId, "error-log");
  assert.equal(candidate.severity, "ERROR");
  assert.equal(candidate.service, "checkout-api");
  assert.equal(candidate.message, "payment provider timeout");
  assert.equal(candidate.occurrenceCount, 1);
  assert.equal(candidate.firstSeen, "2026-12-17T10:00:00.000Z");
  assert.deepEqual(candidate.evidence, [{ logId: "log-1", timestamp: "2026-12-17T10:00:00.000Z" }]);
  assert.match(candidate.id, /^inc-[a-f0-9]{16}$/);
});

test("groups repeated errors from the same service and normalized message", () => {
  const candidates = detectIncidents([
    log("log-2", { timestamp: "2026-12-17T10:02:00.000Z", message: " PAYMENT   PROVIDER TIMEOUT " }),
    log("log-1", { timestamp: "2026-12-17T10:00:00.000Z" }),
  ]);

  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].ruleId, "repeated-error");
  assert.equal(candidates[0].occurrenceCount, 2);
  assert.equal(candidates[0].firstSeen, "2026-12-17T10:00:00.000Z");
  assert.equal(candidates[0].lastSeen, "2026-12-17T10:02:00.000Z");
  assert.deepEqual(candidates[0].evidence.map(({ logId }) => logId), ["log-1", "log-2"]);
});

test("keeps different services and different messages separate", () => {
  const candidates = detectIncidents([
    log("log-1"),
    log("log-2", { service: "billing-api" }),
    log("log-3", { message: "database connection refused" }),
  ]);

  assert.equal(candidates.length, 3);
  assert.deepEqual(candidates.map(({ occurrenceCount }) => occurrenceCount), [1, 1, 1]);
});

test("keeps matching errors outside the time window in separate candidates", () => {
  const candidates = detectIncidents([
    log("log-1", { timestamp: "2026-12-17T10:00:00.000Z" }),
    log("log-2", { timestamp: "2026-12-17T10:00:02.000Z" }),
  ], { windowMs: 1_000 });

  assert.equal(candidates.length, 2);
  assert.ok(candidates.every(({ ruleId }) => ruleId === "error-log"));
});

test("groups only when the configurable minimum occurrence threshold is met", () => {
  const twoErrors = [
    log("log-1", { timestamp: "2026-12-17T10:00:00.000Z" }),
    log("log-2", { timestamp: "2026-12-17T10:00:01.000Z" }),
  ];
  const belowThreshold = detectIncidents(twoErrors, { minOccurrences: 3 });
  const atThreshold = detectIncidents([
    ...twoErrors,
    log("log-3", { timestamp: "2026-12-17T10:00:02.000Z" }),
  ], { minOccurrences: 3 });

  assert.equal(belowThreshold.length, 2);
  assert.ok(belowThreshold.every(({ ruleId }) => ruleId === "error-log"));
  assert.equal(atThreshold.length, 1);
  assert.equal(atThreshold[0].ruleId, "repeated-error");
  assert.equal(atThreshold[0].occurrenceCount, 3);
});

test("does not group errors when timestamps are missing or invalid", () => {
  const candidates = detectIncidents([
    log("log-1", { timestamp: null }),
    log("log-2", { timestamp: null }),
    log("log-3", { timestamp: "not-a-timestamp" }),
  ]);

  assert.equal(candidates.length, 3);
  assert.ok(candidates.every(({ ruleId }) => ruleId === "error-log"));
  assert.equal(candidates.find(({ evidence }) => evidence[0].logId === "log-1").firstSeen, null);
});

test("returns no candidates for empty input", () => {
  assert.deepEqual(detectIncidents([]), []);
});

test("does not detect INFO or WARN logs as error candidates", () => {
  const candidates = detectIncidents([
    log("log-info", { severity: "INFO" }),
    log("log-warn", { severity: "WARN" }),
  ]);

  assert.deepEqual(candidates, []);
});

test("generates deterministic candidate IDs regardless of input order", () => {
  const errors = [
    log("log-2", { timestamp: "2026-12-17T10:00:02.000Z" }),
    log("log-1", { timestamp: "2026-12-17T10:00:01.000Z" }),
  ];

  assert.equal(detectIncidents(errors)[0].id, detectIncidents([...errors].reverse())[0].id);
});

test("rejects invalid detection configuration", () => {
  assert.throws(() => detectIncidents([], { windowMs: -1 }), /windowMs/);
  assert.throws(() => detectIncidents([], { minOccurrences: 0 }), /minOccurrences/);
});

test("replaces the prior parsed-file analysis with results from the current file", () => {
  function analyze(content, format) {
    const logs = parseLogContent(content, format);
    return { logs, incidents: detectIncidents(logs) };
  }

  let currentAnalysis = analyze(JSON.stringify([
    log("old-1", { timestamp: "2026-12-17T10:00:00.000Z" }),
    log("old-2", { timestamp: "2026-12-17T10:01:00.000Z" }),
  ]), "json");
  assert.equal(currentAnalysis.incidents.length, 1);
  assert.equal(currentAnalysis.incidents[0].occurrenceCount, 2);

  currentAnalysis = analyze("level,service,message\nINFO,api,request completed", "csv");
  assert.equal(currentAnalysis.logs.length, 1);
  assert.deepEqual(currentAnalysis.incidents, []);
  assert.ok(currentAnalysis.incidents.every((incident) => !incident.evidence.some(({ logId }) => logId.startsWith("old-"))));
});
