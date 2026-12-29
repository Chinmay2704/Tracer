import type { IncidentActivity, ManagedIncident, ManagedIncidentChanges } from "./types.ts";

export type IncidentManagementState = {
  incidents: ManagedIncident[];
  hydrated: boolean;
  persistenceWarning: string | null;
};

export type IncidentManagementAction =
  | { type: "hydrate"; incidents: ManagedIncident[]; warning: string | null }
  | { type: "create"; incident: ManagedIncident }
  | { type: "update"; incidentId: string; changes: ManagedIncidentChanges; activities: IncidentActivity[]; updatedAt: string }
  | { type: "persistence-warning"; warning: string | null };

export const initialIncidentManagementState: IncidentManagementState = {
  incidents: [],
  hydrated: false,
  persistenceWarning: null,
};

export function incidentManagementReducer(
  state: IncidentManagementState,
  action: IncidentManagementAction,
): IncidentManagementState {
  switch (action.type) {
    case "hydrate":
      return { incidents: action.incidents, hydrated: true, persistenceWarning: action.warning };

    case "create":
      if (state.incidents.some((incident) => incident.candidateId === action.incident.candidateId)) return state;
      return { ...state, incidents: [action.incident, ...state.incidents] };

    case "update": {
      let changed = false;
      const incidents = state.incidents.map((incident) => {
        if (incident.id !== action.incidentId) return incident;
        const hasChanges = Object.entries(action.changes).some(([key, value]) => (
          incident[key as keyof ManagedIncident] !== value
        )) && action.activities.length > 0;
        if (!hasChanges) return incident;
        changed = true;
        return { ...incident, ...action.changes, activity: [...incident.activity, ...action.activities], updatedAt: action.updatedAt };
      });
      return changed ? { ...state, incidents } : state;
    }

    case "persistence-warning":
      return state.persistenceWarning === action.warning
        ? state
        : { ...state, persistenceWarning: action.warning };
  }
}
