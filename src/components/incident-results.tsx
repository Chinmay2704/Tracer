"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, CircleAlert, Clock3, FileText, Plus, ShieldCheck } from "lucide-react";
import type { IncidentCandidate } from "@/lib/incident-detection/types";
import type { ManagedIncident } from "@/lib/incident-management/types";
import type { CreateIncidentResult } from "@/lib/incident-management/types";
import { formatTimestampInIST } from "@/lib/format-timestamp";

function IncidentCard({
  incident,
  managedIncident,
  ready,
  onCreate,
}: {
  incident: IncidentCandidate;
  managedIncident?: ManagedIncident;
  ready: boolean;
  onCreate: (candidate: IncidentCandidate) => CreateIncidentResult;
}) {
  const [feedback, setFeedback] = useState("");

  function createInvestigation() {
    const result = onCreate(incident);
    if (result.status === "created") setFeedback("Investigation created and saved in this tab.");
    else if (result.status === "duplicate") setFeedback("This candidate is already in your investigations.");
    else setFeedback("Investigations are still restoring. Try again in a moment.");
  }

  return (
    <article className="detected-incident">
      <details className="detected-incident-details">
        <summary className="detected-incident-summary">
          <span className="incident-expand-icon"><ChevronDown size={15} /></span>
          <span className="incident-result-severity"><span />{incident.severity}</span>
          <span className="detected-incident-main">
            <span className="detected-incident-message" title={incident.message}>{incident.message}</span>
            <span className="detected-incident-service">{incident.service || "Unknown service"}</span>
          </span>
          <span className="incident-occurrence"><strong>{incident.occurrenceCount}</strong><span>{incident.occurrenceCount === 1 ? "occurrence" : "occurrences"}</span></span>
          <span className="incident-time-range">
            <Clock3 size={12} />
            <span>
              <span>{formatTimestampInIST(incident.firstSeen)} · First occurrence</span>
              <span>{formatTimestampInIST(incident.lastSeen)} · Last occurrence</span>
            </span>
          </span>
        </summary>
        <div className="incident-evidence">
          <div className="incident-evidence-heading"><FileText size={13} /><span>Supporting log evidence</span><span className="incident-evidence-count">{incident.evidence.length}</span></div>
          {incident.evidence.map((evidence) => (
            <div className="incident-evidence-row" key={`${incident.id}-${evidence.logId}`}>
              <span className="evidence-log-id">{evidence.logId}</span>
              <span className="evidence-timestamp">{formatTimestampInIST(evidence.timestamp)}</span>
            </div>
          ))}
        </div>
      </details>
      <div className="candidate-action-row">
        {managedIncident ? (
          <Link href={`/incidents/${managedIncident.id}`} className="candidate-view-link"><Check size={12} /> View investigation <ArrowRight size={12} /></Link>
        ) : (
          <button type="button" className="candidate-create-button" onClick={createInvestigation} disabled={!ready}><Plus size={13} /> Create investigation</button>
        )}
        {feedback && <span className="candidate-create-feedback" role="status">{feedback}</span>}
      </div>
    </article>
  );
}

export function IncidentResults({
  incidents,
  managedIncidents,
  ready,
  onCreate,
}: {
  incidents: readonly IncidentCandidate[];
  managedIncidents: readonly ManagedIncident[];
  ready: boolean;
  onCreate: (candidate: IncidentCandidate) => CreateIncidentResult;
}) {
  return (
    <section className="incident-results-panel" aria-labelledby="incident-results-heading">
      <div className="incident-results-header">
        <div>
          <div className="incident-results-title"><span className="incident-results-icon"><CircleAlert size={15} /></span><h2 id="incident-results-heading">Detected incidents</h2><span className="incident-results-count">{incidents.length.toLocaleString()}</span></div>
          <p>{incidents.length === 1 ? "Potential incident found in this file." : `${incidents.length.toLocaleString()} potential incidents found in this file.`}</p>
        </div>
        {incidents.length > 0 && <span className="incident-detection-note"><ShieldCheck size={12} /> Rule-based detection</span>}
      </div>
      {incidents.length > 0 ? (
        <div className="detected-incident-list">
          {incidents.map((incident) => <IncidentCard key={incident.id} incident={incident} managedIncident={managedIncidents.find((managed) => managed.candidateId === incident.id)} ready={ready} onCreate={onCreate} />)}
        </div>
      ) : (
        <div className="incident-no-results"><span><ShieldCheck size={16} /></span><div><strong>No incidents detected</strong><p>No ERROR logs were found in the currently loaded file.</p></div></div>
      )}
    </section>
  );
}
