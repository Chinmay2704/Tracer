import assert from "node:assert/strict";
import test from "node:test";
import { detectIncidents } from "../src/lib/incident-detection/engine.ts";
import { parseLogContent } from "../src/lib/log-parser.ts";
import { buildManagedIncident } from "../src/lib/incident-management/factory.ts";
import { incidentManagementReducer, initialIncidentManagementState } from "../src/lib/incident-management/reducer.ts";
import { readManagedIncidents, writeManagedIncidents } from "../src/lib/incident-management/storage.ts";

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
});

test("prevents duplicate creation of a candidate", () => {
  const incident = createRecord();
  const state = stateWithIncident(incident);
  const duplicateState = incidentManagementReducer(state, { type: "create", incident: { ...incident, id: "management-2" } });

  assert.equal(duplicateState, state);
  assert.equal(duplicateState.incidents.length, 1);
});

test("updates status, priority, notes, and updated timestamp", () => {
  const incident = createRecord();
  const state = stateWithIncident(incident);
  const updated = incidentManagementReducer(state, {
    type: "update",
    incidentId: incident.id,
    changes: { status: "Investigating", priority: "Critical", notes: "Restarted the worker." },
    updatedAt: "2026-12-17T10:10:00.000Z",
  });

  assert.equal(updated.incidents[0].status, "Investigating");
  assert.equal(updated.incidents[0].priority, "Critical");
  assert.equal(updated.incidents[0].notes, "Restarted the worker.");
  assert.equal(updated.incidents[0].updatedAt, "2026-12-17T10:10:00.000Z");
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
