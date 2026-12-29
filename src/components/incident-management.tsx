"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CircleAlert, Clock3, FileText, Search, ShieldCheck } from "lucide-react";
import { TracerSidebar } from "@/components/tracer-sidebar";
import { useIncidentManagement } from "@/components/incident-management-provider";
import type { IncidentPriority, IncidentStatus, ManagedIncident } from "@/lib/incident-management/types";

const STATUSES: IncidentStatus[] = ["Open", "Investigating", "Resolved"];
const PRIORITIES: IncidentPriority[] = ["Critical", "High", "Medium", "Low"];

function formatTimestamp(value: string | null): string {
  return value ? value.replace("T", " ").replace(/\.\d+Z$/, " UTC").replace(/Z$/, " UTC") : "Unknown";
}

function StorageWarning({ warning }: { warning: string | null }) {
  if (!warning) return null;
  return <div className="incident-storage-warning" role="status"><CircleAlert size={14} /><span>{warning}</span></div>;
}

function IncidentTopbar({ current, incidentId }: { current: "list" | "detail"; incidentId?: string }) {
  return (
    <header className="topbar incident-topbar flex h-[68px] items-center justify-between border-b border-white/[0.07] px-5 sm:px-8 lg:px-10">
      <div className="flex items-center gap-3">
        <span className="mobile-brand"><Link className="flex items-center gap-2" href="/"><span className="brand-mark"><CircleAlert size={15} /></span><span className="text-[15px] font-semibold tracking-[-0.04em] text-white">tracer<span className="text-cyan-400">.</span></span></Link></span>
        <span className="hidden h-4 w-px bg-white/10 sm:block" />
        <span className="text-[12px] text-slate-400"><Link href="/" className="transition hover:text-slate-200">Overview</Link><span className="mx-1 text-slate-600">/</span>{current === "detail" && <><Link href="/incidents" className="transition hover:text-slate-200">Investigations</Link><span className="mx-1 text-slate-600">/</span></>}<span className="text-slate-200">{current === "list" ? "Investigations" : incidentId}</span></span>
      </div>
      {current === "detail" ? <Link href="/incidents" className="incident-back-link"><ArrowLeft size={14} /> All investigations</Link> : <Link href="/logs" className="incident-back-link"><Search size={14} /> Log Explorer</Link>}
    </header>
  );
}

function StatusBadge({ status }: { status: IncidentStatus }) {
  return <span className={`management-status management-status-${status.toLowerCase()}`}>{status}</span>;
}

function PriorityBadge({ priority }: { priority: IncidentPriority }) {
  return <span className={`management-priority priority-${priority.toLowerCase()}`}><span />{priority}</span>;
}

function InvestigationNotes({ notes, onSave }: { notes: string; onSave: (notes: string) => void }) {
  const [draft, setDraft] = useState(notes);
  const dirty = draft !== notes;
  return <section className="incident-detail-card incident-notes-card"><div className="incident-detail-card-heading"><div><h2>Investigation notes</h2><p>Save a note to add it to the activity history.</p></div><FileText size={14} className="text-slate-500" /></div><textarea aria-label="Investigation notes" placeholder="Add findings, actions taken, or follow-up details…" value={draft} onChange={(event) => setDraft(event.target.value)} /><div className="incident-note-actions"><button type="button" disabled={!dirty} onClick={() => { onSave(draft); }}>Save notes</button><button type="button" disabled={!dirty} onClick={() => setDraft(notes)}>Cancel</button></div></section>;
}

function ActivityTimeline({ activity }: { activity: ManagedIncident["activity"] }) {
  const ordered = [...activity].sort((first, second) => Date.parse(first.timestamp) - Date.parse(second.timestamp));
  return <section className="incident-detail-card incident-timeline"><div className="incident-detail-card-heading"><div><h2>Activity timeline</h2><p>Chronological investigation history</p></div><span className="incident-evidence-count">{ordered.length}</span></div><ol>{ordered.map((event) => <li key={event.id} className={`timeline-event timeline-${event.type}`}><span className="timeline-marker" /><div><div className="timeline-event-heading"><strong>{event.description}</strong><time dateTime={event.timestamp}>{formatTimestamp(event.timestamp)}</time></div>{event.type === "note_added" && <p className="timeline-note">{event.note || "(Empty note)"}</p>}{event.type === "note_updated" && <div className="timeline-note-change"><p><span>Previous</span>{event.previousNote || "(Empty note)"}</p><p><span>Updated</span>{event.note || "(Empty note)"}</p></div>}</div></li>)}</ol></section>;
}

function IncidentListItem({ incident }: { incident: ManagedIncident }) {
  return (
    <Link href={`/incidents/${incident.id}`} className="incident-list-item">
      <span className="incident-list-indicator"><CircleAlert size={16} /></span>
      <span className="incident-list-copy">
        <span className="incident-list-title">{incident.candidate.message}</span>
        <span className="incident-list-meta"><span>{incident.candidate.service || "Unknown service"}</span><span>·</span><span>{incident.candidate.occurrenceCount} {incident.candidate.occurrenceCount === 1 ? "occurrence" : "occurrences"}</span><span>·</span><span>Created {formatTimestamp(incident.createdAt)}</span></span>
      </span>
      <span className="incident-list-tags"><PriorityBadge priority={incident.priority} /><StatusBadge status={incident.status} /></span>
      <ArrowRight size={15} className="incident-list-arrow" />
    </Link>
  );
}

export function IncidentListView() {
  const { incidents, hydrated, persistenceWarning } = useIncidentManagement();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | "All statuses">("All statuses");
  const [priorityFilter, setPriorityFilter] = useState<IncidentPriority | "All priorities">("All priorities");

  const filteredIncidents = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return incidents.filter((incident) => {
      const matchesQuery = !needle || [incident.candidate.message, incident.candidate.service, incident.notes].some((value) => value.toLowerCase().includes(needle));
      return matchesQuery
        && (statusFilter === "All statuses" || incident.status === statusFilter)
        && (priorityFilter === "All priorities" || incident.priority === priorityFilter);
    }).sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));
  }, [incidents, priorityFilter, query, statusFilter]);

  return (
    <div className="app-shell min-h-screen text-slate-100">
      <TracerSidebar activePage="incidents" />
      <main className="main-column min-w-0 flex-1">
        <IncidentTopbar current="list" />
        <div className="incident-management-content mx-auto w-full max-w-[1440px] px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div><div className="mb-2 flex items-center gap-2"><span className="incident-heading-icon"><ShieldCheck size={14} /></span><span className="eyebrow">INCIDENT MANAGEMENT</span></div><h1 className="text-[26px] font-semibold tracking-[-0.045em] text-white sm:text-[29px]">Investigations</h1><p className="mt-2 text-[11px] text-slate-400">Manage detected incidents, track progress, and keep investigation notes together.</p></div>
            <Link href="/logs" className="incident-create-link"><Search size={13} /> Explore logs</Link>
          </div>
          <StorageWarning warning={persistenceWarning} />
          {!hydrated ? <div className="incident-management-loading"><span className="loading-dot" /> Restoring investigations from this tab…</div> : (
            <>
              <div className="incident-list-toolbar">
                <label className="incident-search"><Search size={14} /><input aria-label="Search investigations" placeholder="Search service, message, or notes…" value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")}>×</button>}</label>
                <label className="incident-select-wrap"><span>Status</span><select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}><option>All statuses</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
                <label className="incident-select-wrap"><span>Priority</span><select aria-label="Filter by priority" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value as typeof priorityFilter)}><option>All priorities</option>{PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}</select></label>
              </div>
              <section className="incident-list-panel" aria-label="Managed investigations">
                <div className="incident-list-panel-header"><div><h2>All investigations</h2><p>{filteredIncidents.length} {filteredIncidents.length === 1 ? "investigation" : "investigations"}</p></div><span className="incident-list-total">{incidents.length.toLocaleString()} total</span></div>
                {!incidents.length ? <div className="incident-management-empty"><span><ShieldCheck size={18} /></span><h3>No investigations yet</h3><p>Upload logs and create an investigation from a detected incident candidate.</p><Link href="/logs" className="incident-create-link"><Search size={13} /> Open Log Explorer</Link></div> : filteredIncidents.length === 0 ? <div className="incident-management-empty"><span><Search size={17} /></span><h3>No matching investigations</h3><p>Try changing your search or filters.</p><button type="button" className="incident-clear-button" onClick={() => { setQuery(""); setStatusFilter("All statuses"); setPriorityFilter("All priorities"); }}>Clear filters</button></div> : <div className="incident-list">{filteredIncidents.map((incident) => <IncidentListItem key={incident.id} incident={incident} />)}</div>}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export function IncidentDetailView({ incidentId }: { incidentId: string }) {
  const { incidents, hydrated, persistenceWarning, updateIncident } = useIncidentManagement();
  const incident = incidents.find((item) => item.id === incidentId);

  return (
    <div className="app-shell min-h-screen text-slate-100">
      <TracerSidebar activePage="incidents" />
      <main className="main-column min-w-0 flex-1">
        <IncidentTopbar current="detail" incidentId={incidentId} />
        <div className="incident-management-content mx-auto w-full max-w-[1440px] px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
          <StorageWarning warning={persistenceWarning} />
          {!hydrated ? <div className="incident-management-loading"><span className="loading-dot" /> Restoring investigation…</div> : !incident ? (
            <section className="incident-management-empty incident-not-found"><span><CircleAlert size={18} /></span><h1>Investigation not found</h1><p>This investigation may have been removed or is unavailable in this browser tab.</p><Link href="/incidents" className="incident-create-link"><ArrowLeft size={13} /> Back to investigations</Link></section>
          ) : (
            <>
              <div className="incident-detail-heading">
                <div><Link href="/incidents" className="incident-detail-return"><ArrowLeft size={12} /> Investigations</Link><div className="mt-3 flex flex-wrap items-center gap-2"><PriorityBadge priority={incident.priority} /><StatusBadge status={incident.status} /><span className="incident-detail-id">{incident.id}</span></div><h1 className="mt-3 text-[23px] font-semibold tracking-[-0.04em] text-white sm:text-[27px]">{incident.candidate.message}</h1><p className="mt-2 text-[11px] text-slate-400">{incident.candidate.service || "Unknown service"} <span className="mx-1 text-slate-600">·</span> Created {formatTimestamp(incident.createdAt)}</p></div>
              </div>
              <div className="incident-detail-grid">
                <div className="incident-detail-main">
                  <section className="incident-detail-card"><div className="incident-detail-card-heading"><div><h2>Detection summary</h2><p>Original rule-based candidate snapshot</p></div><span className="incident-result-severity"><span />{incident.candidate.severity}</span></div><div className="incident-summary-grid"><div><span>Occurrences</span><strong>{incident.candidate.occurrenceCount.toLocaleString()}</strong></div><div><span>Detection rule</span><strong>{incident.candidate.ruleId === "repeated-error" ? "Repeated error" : "Error log"}</strong></div><div><span>First occurrence</span><strong>{formatTimestamp(incident.candidate.firstSeen)}</strong></div><div><span>Last occurrence</span><strong>{formatTimestamp(incident.candidate.lastSeen)}</strong></div></div><div className="candidate-id-line"><span>Candidate reference</span><code>{incident.candidateId}</code></div></section>
                  <section className="incident-detail-card"><div className="incident-detail-card-heading"><div><h2>Supporting log evidence</h2><p>Evidence snapshot captured when this investigation was created</p></div><span className="incident-evidence-count">{incident.evidence.length}</span></div>{incident.evidence.length > 0 ? <div className="incident-detail-evidence">{incident.evidence.map((log) => <article key={`${log.id}-${log.timestamp}`}><div className="incident-evidence-line"><code>{log.id}</code><span>{formatTimestamp(log.timestamp)}</span></div><div className="incident-evidence-meta"><span className={`log-severity severity-${log.severity.toLowerCase()}`}><span />{log.severity}</span><span>{log.service || "Unknown service"}</span></div><p>{log.message}</p></article>)}</div> : <div className="incident-evidence-empty">No parsed log entries were available for this candidate.</div>}</section>
                  <ActivityTimeline activity={incident.activity} />
                </div>
                <aside className="incident-detail-sidebar">
                  <section className="incident-detail-card incident-controls-card"><div className="incident-detail-card-heading"><div><h2>Investigation</h2><p>Update the current triage state</p></div></div><label className="incident-field"><span>Status</span><select aria-label="Incident status" value={incident.status} onChange={(event) => updateIncident(incident.id, { status: event.target.value as IncidentStatus })}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label><label className="incident-field"><span>Priority</span><select aria-label="Incident priority" value={incident.priority} onChange={(event) => updateIncident(incident.id, { priority: event.target.value as IncidentPriority })}>{PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}</select></label><div className="incident-updated-at"><Clock3 size={12} /> Last updated {formatTimestamp(incident.updatedAt)}</div></section>
                  <InvestigationNotes key={`${incident.id}-${incident.createdAt}`} notes={incident.notes} onSave={(notes) => updateIncident(incident.id, { notes })} />
                </aside>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
