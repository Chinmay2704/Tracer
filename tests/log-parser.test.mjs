import assert from "node:assert/strict";
import test from "node:test";
import { filterLogs, parseLogContent, sortLogsByTimestamp } from "../src/lib/log-parser.ts";

test("normalizes JSON log fields and severity aliases", () => {
  const logs = parseLogContent(JSON.stringify([
    { time: "2026-12-17T10:00:00Z", level: "fatal", service_name: "checkout-api", msg: "payment failed" },
    { timestamp: 1_797_510_000, severity: "warning", application: "worker", message: "retry queued" },
    { event: "plain event" },
  ]), "json");

  assert.equal(logs[0].severity, "ERROR");
  assert.equal(logs[0].service, "checkout-api");
  assert.equal(logs[0].message, "payment failed");
  assert.equal(logs[1].severity, "WARN");
  assert.equal(logs[1].service, "worker");
  assert.equal(logs[2].severity, "UNKNOWN");
  assert.equal(logs[2].message, "plain event");
});

test("rejects malformed JSON and non-array JSON", () => {
  assert.throws(() => parseLogContent("[{broken]", "json"), /Could not parse JSON/);
  assert.throws(() => parseLogContent('{"message":"single object"}', "json"), /must be an array/);
});

test("parses CSV headers, quoted commas, and quoted newlines", () => {
  const logs = parseLogContent('timestamp,level,service,message\r\n2026-12-17T10:00:00Z,ERROR,api,"request failed, retrying"\r\n2026-12-17T10:01:00Z,INFO,worker,"started\ncleanly"', "csv");
  assert.equal(logs.length, 2);
  assert.equal(logs[0].message, "request failed, retrying");
  assert.equal(logs[1].message, "started\ncleanly");
});

test("reports malformed CSV quoting and column counts", () => {
  assert.throws(() => parseLogContent('message\n"unfinished', "csv"), /quoted field was not closed/);
  assert.throws(() => parseLogContent('message\n"closed"junk', "csv"), /unexpected text after a quoted field/);
  assert.throws(() => parseLogContent("service,message\napi,failed,extra", "csv"), /expected 2/);
});

test("parses TXT heuristically and keeps unstructured lines", () => {
  const logs = parseLogContent([
    "2026-12-17T10:00:00Z ERROR service=checkout-api payment provider timed out",
    "2026-12-17T10:01:00Z [WARN] [queue-worker] retry scheduled",
    "some text without structured fields",
  ].join("\n"), "txt");
  assert.equal(logs[0].timestamp, "2026-12-17T10:00:00Z");
  assert.equal(logs[0].severity, "ERROR");
  assert.equal(logs[0].service, "checkout-api");
  assert.equal(logs[0].message, "payment provider timed out");
  assert.equal(logs[1].severity, "WARN");
  assert.equal(logs[1].service, "queue-worker");
  assert.equal(logs[1].message, "retry scheduled");
  assert.equal(logs[2].severity, "UNKNOWN");
  assert.equal(logs[2].message, "some text without structured fields");
});

test("rejects empty files", () => {
  assert.throws(() => parseLogContent("\n \t", "txt"), /file is empty/);
  assert.throws(() => parseLogContent("", "csv"), /file is empty/);
});

test("searches message or service and filters by multiple severities", () => {
  const logs = parseLogContent(JSON.stringify([
    { timestamp: "2026-12-17T10:00:00Z", level: "ERROR", service: "checkout", message: "provider timeout" },
    { timestamp: "2026-12-17T10:01:00Z", level: "WARN", service: "queue", message: "retrying payment" },
    { timestamp: "2026-12-17T10:02:00Z", level: "INFO", service: "checkout", message: "request complete" },
  ]), "json");

  assert.equal(filterLogs(logs, { query: "checkout", severities: [] }).length, 2);
  assert.equal(filterLogs(logs, { query: "payment", severities: ["WARN"] }).length, 1);
  assert.equal(filterLogs(logs, { query: "checkout", severities: ["ERROR"] })[0].message, "provider timeout");
});

test("sorts timestamps in either direction and leaves missing timestamps last", () => {
  const logs = parseLogContent(JSON.stringify([
    { timestamp: "2026-12-17T10:01:00Z", message: "later" },
    { message: "unknown time" },
    { timestamp: "2026-12-17T10:00:00Z", message: "earlier" },
  ]), "json");

  assert.deepEqual(sortLogsByTimestamp(logs, true).map((log) => log.message), ["earlier", "later", "unknown time"]);
  assert.deepEqual(sortLogsByTimestamp(logs, false).map((log) => log.message), ["later", "earlier", "unknown time"]);
});
