import { ChevronDown, CircleAlert, Clock3, FileText, ShieldCheck } from "lucide-react";
import type { IncidentCandidate } from "@/lib/incident-detection/types";

function IncidentCard({ incident }: { incident: IncidentCandidate }) {
  return (
    <details className="detected-incident">
      <summary className="detected-incident-summary">
        <span className="incident-expand-icon">
          <ChevronDown size={15} />
        </span>
        <span className="incident-result-severity">
          <span />
          {incident.severity}
        </span>
        <span className="detected-incident-main">
          <span className="detected-incident-message" title={incident.message}>{incident.message}</span>
          <span className="detected-incident-service">{incident.service || "Unknown service"}</span>
        </span>
        <span className="incident-occurrence">
          <strong>{incident.occurrenceCount}</strong>
          <span>{incident.occurrenceCount === 1 ? "occurrence" : "occurrences"}</span>
        </span>
        <span className="incident-time-range">
          <Clock3 size={12} />
          <span>
            <span>{incident.firstSeen ?? "Unknown first occurrence"}</span>
            <span>{incident.lastSeen ?? "Unknown last occurrence"}</span>
          </span>
        </span>
      </summary>
      <div className="incident-evidence">
        <div className="incident-evidence-heading">
          <FileText size={13} />
          <span>Supporting log evidence</span>
          <span className="incident-evidence-count">{incident.evidence.length}</span>
        </div>
        {incident.evidence.map((evidence) => (
          <div className="incident-evidence-row" key={`${incident.id}-${evidence.logId}`}>
            <span className="evidence-log-id">{evidence.logId}</span>
            <span className="evidence-timestamp">{evidence.timestamp ?? "Timestamp unavailable"}</span>
          </div>
        ))}
      </div>
    </details>
  );
}

export function IncidentResults({ incidents }: { incidents: readonly IncidentCandidate[] }) {
  return (
    <section className="incident-results-panel" aria-labelledby="incident-results-heading">
      <div className="incident-results-header">
        <div>
          <div className="incident-results-title">
            <span className="incident-results-icon"><CircleAlert size={15} /></span>
            <h2 id="incident-results-heading">Detected incidents</h2>
            <span className="incident-results-count">{incidents.length.toLocaleString()}</span>
          </div>
          <p>{incidents.length === 1 ? "Potential incident found in this file." : `${incidents.length.toLocaleString()} potential incidents found in this file.`}</p>
        </div>
        {incidents.length > 0 && (
          <span className="incident-detection-note"><ShieldCheck size={12} /> Rule-based detection</span>
        )}
      </div>
      {incidents.length > 0 ? (
        <div className="detected-incident-list">
          {incidents.map((incident) => <IncidentCard key={incident.id} incident={incident} />)}
        </div>
      ) : (
        <div className="incident-no-results">
          <span><ShieldCheck size={16} /></span>
          <div><strong>No incidents detected</strong><p>No ERROR logs were found in the currently loaded file.</p></div>
        </div>
      )}
    </section>
  );
}
