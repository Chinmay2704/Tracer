"use client";

import { createContext, useContext, useEffect, useReducer, useRef } from "react";
import { incidentManagementReducer, initialIncidentManagementState } from "@/lib/incident-management/reducer";
import { readManagedIncidents, writeManagedIncidents } from "@/lib/incident-management/storage";
import { buildIncidentActivities, buildManagedIncident } from "@/lib/incident-management/factory";
import type { IncidentCandidate } from "@/lib/incident-detection/types";
import type { ParsedLog } from "@/lib/log-parser";
import type { IncidentManagementState } from "@/lib/incident-management/reducer";
import type { CreateIncidentResult, ManagedIncident, ManagedIncidentChanges } from "@/lib/incident-management/types";

type IncidentManagementContextValue = IncidentManagementState & {
  createIncident: (candidate: IncidentCandidate, sourceLogs: readonly ParsedLog[]) => CreateIncidentResult;
  updateIncident: (incidentId: string, changes: ManagedIncidentChanges) => void;
};

const IncidentManagementContext = createContext<IncidentManagementContextValue | null>(null);

function createManagementId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") return globalThis.crypto.randomUUID();
  return `incident-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function IncidentManagementProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(incidentManagementReducer, initialIncidentManagementState);
  const createdByCandidate = useRef(new Map<string, ManagedIncident>());

  useEffect(() => {
    const restored = readManagedIncidents();
    createdByCandidate.current = new Map(restored.incidents.map((incident) => [incident.candidateId, incident]));
    dispatch({ type: "hydrate", incidents: restored.incidents, warning: restored.warning });
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    const timeout = window.setTimeout(() => {
      const result = writeManagedIncidents(state.incidents);
      dispatch({ type: "persistence-warning", warning: result.warning });
    }, 200);
    return () => window.clearTimeout(timeout);
  }, [state.hydrated, state.incidents]);

  function createIncident(candidate: IncidentCandidate, sourceLogs: readonly ParsedLog[]): CreateIncidentResult {
    if (!state.hydrated) return { status: "not-ready" };
    const existing = state.incidents.find((incident) => incident.candidateId === candidate.id)
      ?? createdByCandidate.current.get(candidate.id);
    if (existing) return { status: "duplicate", incident: existing };

    const incident = buildManagedIncident(candidate, sourceLogs, createManagementId(), new Date().toISOString());

    createdByCandidate.current.set(candidate.id, incident);
    dispatch({ type: "create", incident });
    return { status: "created", incident };
  }

  function updateIncident(incidentId: string, changes: ManagedIncidentChanges) {
    const incident = state.incidents.find((item) => item.id === incidentId);
    if (!incident) return;
    const updatedAt = new Date().toISOString();
    const activities = buildIncidentActivities(incident, changes, updatedAt, createManagementId);
    if (activities.length === 0) return;
    dispatch({ type: "update", incidentId, changes, activities, updatedAt });
  }

  return (
    <IncidentManagementContext.Provider value={{ ...state, createIncident, updateIncident }}>
      {children}
    </IncidentManagementContext.Provider>
  );
}

export function useIncidentManagement() {
  const context = useContext(IncidentManagementContext);
  if (!context) throw new Error("useIncidentManagement must be used inside IncidentManagementProvider.");
  return context;
}
