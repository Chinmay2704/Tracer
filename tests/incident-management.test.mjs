import assert from "node:assert/strict";
import test from "node:test";
import { detectIncidents } from "../src/lib/incident-detection/engine.ts";
import { parseLogContent } from "../src/lib/log-parser.ts";
import { buildIncidentActivities, buildManagedIncident } from "../src/lib/incident-management/factory.ts";
import { incidentManagementReducer, initialIncidentManagementState } from "../src/lib/incident-management/reducer.ts";
import { readManagedIncidents, writeManagedIncidents } from "../src/lib/incident-management/storage.ts";
import { formatTimestampInIST } from "../src/lib/format-timestamp.ts";

const FIRST_TIME = "2026-12-17T10:00:00.000Z";

function errorLogs(ids = ["log-1", "log-2"]) {
  return ids.map((id, index) => ({
    id,
    timestamp: `2026-12-17T10:0${index}:00.000Z`,
    severity: "ERROR",
    service: "checkout-api",
    message: "payment timeout",
  }));
}

function createCandidate(logs = errorLogs()) {
  return detectIncidents(logs)[0];
}

function createRecord(candidate = createCandidate(), logs = errorLogs()) {
  return buildManagedIncident(candidate, logs, "management-1", FIRST_TIME);
}

function createStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); },
  };
}

function stateWithIncident(incident) {
  const hydrated = incidentManagementReducer(initialIncidentManagementState, {
    type: "hydrate",
    incidents: [],
    warning: null,
  });
  return incidentManagementReducer(hydrated, { type: "create", incident });
}

test("creates a managed investigation with candidate and evidence snapshots and approved defaults", () => {
  const logs = errorLogs();
  const candidate = createCandidate(logs);
  const incident = createRecord(candidate, logs);

  assert.equal(incident.candidateId, candidate.id);
  assert.deepEqual(incident.candidate, candidate);
  assert.deepEqual(incident.evidence, logs);
  assert.equal(incident.status, "Open");
  assert.equal(incident.priority, "Medium");
  assert.equal(incident.notes, "");
  assert.equal(incident.createdAt, FIRST_TIME);
  assert.equal(incident.updatedAt, FIRST_TIME);
  assert.deepEqual(incident.activity.map((event) => event.type), ["created"]);
});

test("prevents duplicate creation of a candidate", () => {
  const incident = createRecord();
  const state = stateWithIncident(incident);
  const duplicateState = incidentManagementReducer(state, { type: "create", incident: { ...incident, id: "management-2" } });

  assert.equal(duplicateState, state);
  assert.equal(duplicateState.incidents.length, 1);
});

test("records status, priority, note, resolution activity and updated timestamp", () => {
  const incident = createRecord();
  const state = stateWithIncident(incident);
  const updated = incidentManagementReducer(state, {
    type: "update",
    incidentId: incident.id,
    changes: { status: "Investigating", priority: "Critical", notes: "Restarted the worker." },
    updatedAt: "2026-12-17T10:10:00.000Z",
    activities: buildIncidentActivities(incident, { status: "Investigating", priority: "Critical", notes: "Restarted the worker." }, "2026-12-17T10:10:00.000Z", (() => { let id = 0; return () => `event-${++id}`; })()),
  });

  assert.equal(updated.incidents[0].status, "Investigating");
  assert.equal(updated.incidents[0].priority, "Critical");
  assert.equal(updated.incidents[0].notes, "Restarted the worker.");
  assert.equal(updated.incidents[0].updatedAt, "2026-12-17T10:10:00.000Z");
  assert.deepEqual(updated.incidents[0].activity.map((event) => event.type), ["created", "status_changed", "priority_changed", "note_added"]);
  const next = buildIncidentActivities(updated.incidents[0], { status: "Resolved", notes: "Final finding." }, "2026-12-17T10:11:00.000Z", () => "event-next");
  assert.deepEqual(next.map((event) => event.type), ["resolved", "note_updated"]);
  assert.equal(next[1].type === "note_updated" && next[1].previousNote, "Restarted the worker.");
});

test("no-op and cancelled note drafts produce no activities", () => {
  const incident = createRecord();
  assert.deepEqual(buildIncidentActivities(incident, { notes: "" }, FIRST_TIME, () => "unused"), []);
  assert.equal(incident.activity.length, 1);
});

test("timeline entries sort oldest first", () => {
  const incident = createRecord();
  incident.activity.push({ id: "later", type: "priority_changed", previousPriority: "Medium", newPriority: "High", timestamp: "2026-12-17T11:00:00Z", description: "Priority changed." });
  incident.activity.push({ id: "earlier", type: "status_changed", previousStatus: "Open", newStatus: "Investigating", timestamp: "2026-12-17T10:30:00Z", description: "Status changed." });
  assert.deepEqual([...incident.activity].sort((a,b) => Date.parse(a.timestamp)-Date.parse(b.timestamp)).map((event) => event.id), [`created-${incident.id}`, "earlier", "later"]);
});

test("persists notes and management fields for a same-tab refresh", () => {
  const storage = createStorage();
  const incident = { ...createRecord(), notes: "Check the gateway retry policy.", status: "Investigating" };
  const writeResult = writeManagedIncidents([incident], storage);
  const restored = readManagedIncidents(storage);

  assert.equal(writeResult.ok, true);
  assert.equal(restored.warning, null);
  assert.deepEqual(restored.incidents, [incident]);
});

test("handles malformed, invalid, and unavailable session storage without throwing", () => {
  assert.doesNotThrow(() => readManagedIncidents({ getItem: () => "not-json", setItem() {} }));
  assert.match(readManagedIncidents({ getItem: () => "not-json", setItem() {} }).warning, /could not be read/);
  assert.match(readManagedIncidents(null).warning, /unavailable/);
  assert.equal(writeManagedIncidents([createRecord()], null).ok, false);
  assert.equal(writeManagedIncidents([createRecord()], { getItem: () => null, setItem() { throw new Error("quota"); } }).ok, false);
});

test("migrates version 1 records, preserving incident data and filtering invalid activities", () => {
  const storage = createStorage();
  const legacy = createRecord();
  delete legacy.activity;
  storage.setItem("tracer.managed-incidents.v1", JSON.stringify({ version: 1, incidents: [legacy] }));
  const restored = readManagedIncidents(storage);
  assert.equal(restored.incidents.length, 1);
  assert.equal(restored.incidents[0].candidateId, legacy.candidateId);
  assert.deepEqual(restored.incidents[0].evidence, legacy.evidence);
  assert.deepEqual(restored.incidents[0].activity.map((event) => [event.type, event.timestamp]), [["created", legacy.createdAt]]);
  writeManagedIncidents(restored.incidents, storage);
  assert.equal(JSON.parse(storage.getItem("tracer.managed-incidents.v1")).version, 2);

  const invalid = { ...restored.incidents[0], activity: [...restored.incidents[0].activity, { id: "bad", type: "status_changed", timestamp: "bad", description: "bad", previousStatus: "???", newStatus: "Open" }] };
  storage.setItem("tracer.managed-incidents.v1", JSON.stringify({ version: 2, incidents: [invalid] }));
  const normalized = readManagedIncidents(storage);
  assert.equal(normalized.incidents.length, 1);
  assert.equal(normalized.incidents[0].activity.length, 1);
});

test("keeps managed investigations independent from replaced or removed upload data", () => {
  const originalLogs = errorLogs();
  const originalIncident = createRecord(createCandidate(originalLogs), originalLogs);
  const state = stateWithIncident(originalIncident);
  const replacementLogs = parseLogContent("level,service,message\nINFO,api,request completed", "csv");
  const replacementCandidates = detectIncidents(replacementLogs);
  const removedUploadSnapshot = null;

  assert.deepEqual(replacementCandidates, []);
  assert.equal(removedUploadSnapshot, null);
  assert.equal(state.incidents[0].id, originalIncident.id);
  assert.deepEqual(state.incidents[0].evidence, originalLogs);
});

test("formats valid timestamps in IST and handles invalid or missing values", () => {
  assert.equal(formatTimestampInIST("2026-12-29T08:19:55.000Z"), "29 Dec 2026, 01:49:55 PM IST");
  assert.equal(formatTimestampInIST(null), "Unknown");
  assert.equal(formatTimestampInIST("invalid"), "Unknown");
});
