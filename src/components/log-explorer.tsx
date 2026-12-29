"use client";

import {
  ArrowDownUp,
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  FileJson2,
  FileText,
  FileUp,
  LoaderCircle,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { filterLogs, parseLogContent, sortLogsByTimestamp } from "@/lib/log-parser";
import type { LogFormat, LogSeverity, ParsedLog } from "@/lib/log-parser";
import { TracerSidebar } from "@/components/tracer-sidebar";
import { IncidentResults } from "@/components/incident-results";
import { detectIncidents } from "@/lib/incident-detection/engine";
import type { IncidentCandidate } from "@/lib/incident-detection/types";
import { useIncidentManagement } from "@/components/incident-management-provider";
import { formatTimestampInIST } from "@/lib/format-timestamp";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const PAGE_SIZE = 100;
const SEVERITIES: Exclude<LogSeverity, "UNKNOWN">[] = ["ERROR", "WARN", "INFO", "DEBUG"];
const EMPTY_LOGS: ParsedLog[] = [];
const EMPTY_INCIDENTS: IncidentCandidate[] = [];

type ProcessingState = "idle" | "reading" | "parsing" | "complete" | "error";

function getFormat(file: File): LogFormat | null {
  const extension = file.name.split(".").pop()?.toLowerCase();
  return extension === "json" || extension === "csv" || extension === "txt" ? extension : null;
}

function readFile(file: File, onProgress: (progress: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    reader.onerror = () => reject(new Error("The browser could not read this file. Try selecting it again."));
    reader.onabort = () => reject(new Error("File reading was cancelled."));
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.readAsText(file);
  });
}

function formatFileSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function SeverityTag({ severity }: { severity: LogSeverity }) {
  return <span className={`log-severity severity-${severity.toLowerCase()}`}><span />{severity}</span>;
}

function SummaryCard({ title, value, tone, icon: Icon }: { title: string; value: number; tone: string; icon: typeof CircleAlert }) {
  return <article className="log-summary-card"><span className={`log-summary-icon ${tone}`}><Icon size={16} /></span><div><p>{title}</p><strong>{value.toLocaleString()}</strong></div></article>;
}

export function LogExplorer() {
  const inputRef = useRef<HTMLInputElement>(null);
  const processingRequestRef = useRef(0);
  const [file, setFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<{ logs: ParsedLog[]; incidents: IncidentCandidate[] } | null>(null);
  const [state, setState] = useState<ProcessingState>("idle");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedSeverities, setSelectedSeverities] = useState<LogSeverity[]>([]);
  const [ascending, setAscending] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const logs = analysis?.logs ?? EMPTY_LOGS;
  const incidents = analysis?.incidents ?? EMPTY_INCIDENTS;
  const {
    incidents: managedIncidents,
    hydrated: incidentStoreReady,
    persistenceWarning,
    createIncident,
  } = useIncidentManagement();

  async function processFile(candidate: File) {
    const requestId = ++processingRequestRef.current;
    setError("");
    setAnalysis(null);
    setQuery("");
    setSelectedSeverities([]);
    setVisibleCount(PAGE_SIZE);

    const format = getFormat(candidate);
    if (!format) {
      setFile(null);
      setState("error");
      setError("Unsupported file type. Select a .json, .csv, or .txt file.");
      return;
    }
    if (candidate.size === 0) {
      setFile(candidate);
      setState("error");
      setError("This file is empty. Select a file that contains log entries.");
      return;
    }
    if (candidate.size > MAX_FILE_SIZE) {
      setFile(null);
      setState("error");
      setError("This file is larger than the 10 MB limit. Choose a smaller log file.");
      return;
    }

    setFile(candidate);
    setState("reading");
    setProgress(0);
    try {
      const contents = await readFile(candidate, (nextProgress) => {
        if (requestId === processingRequestRef.current) setProgress(nextProgress);
      });
      if (requestId !== processingRequestRef.current) return;
      setState("parsing");
      setProgress(100);
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      if (requestId !== processingRequestRef.current) return;
      const parsed = parseLogContent(contents, format);
      const detected = detectIncidents(parsed);
      if (requestId !== processingRequestRef.current) return;
      setAnalysis({ logs: parsed, incidents: detected });
      setState("complete");
    } catch (reason) {
      if (requestId !== processingRequestRef.current) return;
      setAnalysis(null);
      setState("error");
      setError(reason instanceof Error ? reason.message : "The file could not be processed.");
    }
  }

  function onFileInput(event: ChangeEvent<HTMLInputElement>) {
    const candidate = event.currentTarget.files?.[0];
    if (candidate) void processFile(candidate);
    event.currentTarget.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const candidate = event.dataTransfer.files[0];
    if (candidate) void processFile(candidate);
  }

  function removeFile() {
    processingRequestRef.current += 1;
    setFile(null);
    setAnalysis(null);
    setError("");
    setState("idle");
    setProgress(0);
    setQuery("");
    setSelectedSeverities([]);
    setVisibleCount(PAGE_SIZE);
  }

  function toggleSeverity(severity: LogSeverity) {
    setVisibleCount(PAGE_SIZE);
    setSelectedSeverities((current) => current.includes(severity) ? current.filter((value) => value !== severity) : [...current, severity]);
  }

  const counts = useMemo(() => ({
    total: logs.length,
    errors: logs.filter((log) => log.severity === "ERROR").length,
    warnings: logs.filter((log) => log.severity === "WARN").length,
  }), [logs]);

  const filteredLogs = useMemo(() => {
    return sortLogsByTimestamp(filterLogs(logs, { query, severities: selectedSeverities }), ascending);
  }, [logs, query, selectedSeverities, ascending]);

  const visibleLogs = filteredLogs.slice(0, visibleCount);

  return (
    <div className="app-shell min-h-screen text-slate-100">
      <input ref={inputRef} className="sr-only" type="file" accept=".json,.csv,.txt,application/json,text/csv,text/plain" onChange={onFileInput} aria-label="Choose a log file" />
      <TracerSidebar activePage="logs" />
      <main className="main-column min-w-0 flex-1">
        <header className="topbar flex h-[68px] items-center justify-between border-b border-white/[0.07] px-5 sm:px-8 lg:px-10">
          <div className="flex items-center gap-3"><span className="mobile-brand"><Link className="flex items-center gap-2" href="/"><span className="brand-mark"><Search size={16} /></span><span className="text-[15px] font-semibold tracking-[-0.04em] text-white">tracer<span className="text-cyan-400">.</span></span></Link></span><span className="hidden h-4 w-px bg-white/10 sm:block" /><span className="text-[12px] text-slate-400"><Link href="/" className="transition hover:text-slate-200">Overview</Link><span className="mx-1 text-slate-600">/</span><span className="text-slate-200">Log Explorer</span></span></div>
          <Link href="/" className="logs-back-link"><ArrowLeft size={14} /> <span>Back to overview</span></Link>
        </header>
        <div className="logs-content mx-auto w-full max-w-[1440px] px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
          {persistenceWarning && <div className="incident-storage-warning" role="status"><CircleAlert size={14} /><span>{persistenceWarning}</span></div>}
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div><div className="mb-2 flex items-center gap-2"><span className="logs-heading-icon"><Search size={14} /></span><span className="eyebrow">OBSERVABILITY</span></div><h1 className="text-[26px] font-semibold tracking-[-0.045em] text-white sm:text-[29px]">Log Explorer</h1><p className="mt-2 max-w-[560px] text-[11px] leading-5 text-slate-400">Inspect application logs, filter by severity, and search across services and messages. Files are processed in your browser.</p></div>
            {file && <button type="button" className="logs-remove-button" onClick={removeFile}><Trash2 size={13} /> Remove file</button>}
          </div>

          <section className={`log-dropzone ${dragging ? "log-dropzone-active" : ""} ${file ? "log-dropzone-compact" : ""}`} onDragEnter={(event) => { event.preventDefault(); setDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { if (event.currentTarget === event.target) setDragging(false); }} onDrop={onDrop} aria-label="Log file upload area">
            {file ? <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3"><span className="selected-file-icon">{getFormat(file) === "json" ? <FileJson2 size={18} /> : <FileText size={18} />}</span><div className="min-w-0 flex-1"><p className="truncate text-[11px] font-semibold text-slate-200">{file.name}</p><p className="mt-1 text-[9px] text-slate-500">{formatFileSize(file.size)} <span className="mx-1">·</span> {getFormat(file)?.toUpperCase()}</p></div><div className="flex min-w-[150px] flex-1 items-center gap-2 sm:max-w-[220px]">{state === "reading" || state === "parsing" ? <><LoaderCircle size={14} className="animate-spin text-cyan-300" /><span className="text-[9px] text-cyan-200">{state === "reading" ? `Reading file · ${progress}%` : "Parsing log entries…"}</span></> : state === "complete" ? <><CircleCheck size={14} className="text-emerald-400" /><span className="text-[9px] text-emerald-300">{logs.length.toLocaleString()} entries processed locally</span></> : state === "error" ? <><CircleAlert size={14} className="text-rose-400" /><span className="text-[9px] text-rose-300">Processing failed</span></> : null}</div><button type="button" className="browse-button" onClick={() => inputRef.current?.click()}><Upload size={13} /> Choose another</button></div> : <div className="flex flex-col items-center text-center"><span className="dropzone-icon"><FileUp size={20} /></span><h2 className="mt-3 text-[12px] font-semibold text-slate-200">Drop your log file here</h2><p className="mt-1.5 text-[10px] text-slate-500">or browse a file from your computer</p><button type="button" className="browse-button mt-4" onClick={() => inputRef.current?.click()}>Browse files <ArrowLeft className="rotate-180" size={13} /></button><div className="mt-4 flex flex-wrap items-center justify-center gap-2"><span className="format-tag">JSON</span><span className="format-tag">CSV</span><span className="format-tag">TXT</span><span className="ml-1 text-[9px] text-slate-600">Max file size 10 MB</span></div></div>}
            {(state === "reading" || state === "parsing") && <div className="progress-track"><span style={{ width: `${state === "parsing" ? 100 : progress}%` }} /></div>}
          </section>
          {error && <div role="alert" className="logs-error"><CircleAlert size={15} /><div><p className="font-medium">Could not process this file</p><p className="mt-1 opacity-80">{error}</p></div><button type="button" aria-label="Dismiss error" onClick={() => setError("")}><X size={15} /></button></div>}

          <section className="my-5 grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Log summary">
            <SummaryCard title="Total log entries" value={counts.total} tone="summary-cyan" icon={FileText} />
            <SummaryCard title="Errors" value={counts.errors} tone="summary-rose" icon={CircleAlert} />
            <SummaryCard title="Warnings" value={counts.warnings} tone="summary-amber" icon={ShieldCheck} />
          </section>

          {state === "complete" && <IncidentResults incidents={incidents} managedIncidents={managedIncidents} ready={incidentStoreReady} onCreate={(candidate) => createIncident(candidate, logs)} />}

          <section className="log-table-panel overflow-hidden rounded-xl border border-white/[0.07] bg-[#101722]">
            <div className="flex flex-col gap-4 border-b border-white/[0.06] px-4 py-4 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-[13px] font-semibold text-slate-100">Log entries</h2><p className="mt-1 text-[10px] text-slate-500">{counts.total.toLocaleString()} total entries{file ? ` from ${file.name}` : ""}</p></div><label className="logs-search"><Search size={14} /><input value={query} onChange={(event) => { setQuery(event.target.value); setVisibleCount(PAGE_SIZE); }} placeholder="Search messages or services…" aria-label="Search messages or services" />{query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")}><X size={13} /></button>}</label></div>
              <div className="flex flex-wrap items-center gap-2"><span className="filter-caption">SEVERITY</span><button type="button" aria-pressed={selectedSeverities.length === 0} onClick={() => { setSelectedSeverities([]); setVisibleCount(PAGE_SIZE); }} className={`severity-filter ${selectedSeverities.length === 0 ? "severity-filter-active" : ""}`}>All</button>{SEVERITIES.map((severity) => <button key={severity} type="button" aria-pressed={selectedSeverities.includes(severity)} onClick={() => toggleSeverity(severity)} className={`severity-filter ${selectedSeverities.includes(severity) ? `severity-filter-${severity.toLowerCase()}` : ""}`}><span className={`filter-dot dot-${severity.toLowerCase()}`} />{severity}</button>)}{(query || selectedSeverities.length > 0) && <button type="button" onClick={() => { setQuery(""); setSelectedSeverities([]); setVisibleCount(PAGE_SIZE); }} className="clear-filters">Clear filters</button>}</div>
            </div>
            {state === "reading" || state === "parsing" ? <div className="logs-empty-state"><LoaderCircle className="animate-spin text-cyan-300" size={22} /><h3>Processing your log file</h3><p>{state === "reading" ? "Reading the selected file in your browser…" : "Normalizing entries for the explorer…"}</p></div> : !file ? <div className="logs-empty-state"><span className="empty-state-icon"><FileUp size={19} /></span><h3>No logs loaded yet</h3><p>Choose a JSON, CSV, or TXT file above to inspect its entries.</p><button type="button" className="browse-button mt-4" onClick={() => inputRef.current?.click()}><Upload size={13} /> Select a log file</button></div> : state === "error" ? <div className="logs-empty-state"><span className="empty-state-icon empty-error"><CircleAlert size={19} /></span><h3>Logs are unavailable</h3><p>Fix the file issue above or choose a different file to continue.</p></div> : filteredLogs.length === 0 ? <div className="logs-empty-state"><span className="empty-state-icon"><Search size={19} /></span><h3>{counts.total === 0 ? "No entries found" : "No matching logs"}</h3><p>{counts.total === 0 ? "This file contains no log entries." : "Try another search term or clear the active severity filters."}</p>{(query || selectedSeverities.length > 0) && <button type="button" className="clear-filters clear-empty" onClick={() => { setQuery(""); setSelectedSeverities([]); }}>Clear filters</button>}</div> : <>
              <div className="overflow-x-auto"><table className="logs-table w-full min-w-[760px] text-left"><thead><tr><th><button type="button" className="timestamp-sort" onClick={() => setAscending((value) => !value)}>TIMESTAMP (IST) <ArrowDownUp size={11} className={ascending ? "sort-ascending" : ""} /></button></th><th>SEVERITY</th><th>SERVICE</th><th>MESSAGE</th></tr></thead><tbody>{visibleLogs.map((log) => <tr key={log.id}><td className="log-timestamp">{log.timestamp ? formatTimestampInIST(log.timestamp) : <span className="muted-cell">—</span>}</td><td><SeverityTag severity={log.severity} /></td><td className="log-service">{log.service || <span className="muted-cell">—</span>}</td><td className="log-message" title={log.message}>{log.message}</td></tr>)}</tbody></table></div>
              <div className="logs-table-footer"><span>Showing <strong>{visibleLogs.length.toLocaleString()}</strong> of <strong>{filteredLogs.length.toLocaleString()}</strong> matching entries</span>{visibleCount < filteredLogs.length && <button type="button" className="load-more-button" onClick={() => setVisibleCount((value) => value + PAGE_SIZE)}>Load 100 more</button>}</div>
            </>}
          </section>
          <p className="logs-privacy-note"><ShieldCheck size={12} /> Files are read and processed locally in your browser. Nothing is sent to a server.</p>
        </div>
      </main>
    </div>
  );
}
