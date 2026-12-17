import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  ChevronDown,
  CircleHelp,
  Clock3,
  Command,
  Cpu,
  Database,
  FileUp,
  GitBranch,
  LayoutDashboard,
  MoreHorizontal,
  Search,
  Server,
  Settings2,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Workflow,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Incident = {
  id: string;
  title: string;
  service: string;
  status: "Investigating" | "Monitoring" | "Resolved";
  severity: "Critical" | "High" | "Medium";
  updated: string;
  initials: string;
  color: string;
};

const navigation: { label: string; icon: LucideIcon; active?: boolean; badge?: string }[] = [
  { label: "Overview", icon: LayoutDashboard, active: true },
  { label: "Investigations", icon: TriangleAlert, badge: "3" },
  { label: "Log Explorer", icon: Search },
  { label: "Service Map", icon: Workflow },
  { label: "AI Analysis", icon: Sparkles },
];

const incidents: Incident[] = [
  { id: "INC-2481", title: "Elevated checkout latency", service: "checkout-api", status: "Investigating", severity: "Critical", updated: "4 min ago", initials: "CH", color: "violet" },
  { id: "INC-2479", title: "Payment webhook delivery failures", service: "payment-worker", status: "Investigating", severity: "High", updated: "18 min ago", initials: "MK", color: "blue" },
  { id: "INC-2476", title: "Database connection pool saturation", service: "users-service", status: "Monitoring", severity: "High", updated: "42 min ago", initials: "AL", color: "teal" },
  { id: "INC-2472", title: "Unexpected 5xx spike in EU region", service: "edge-gateway", status: "Resolved", severity: "Medium", updated: "2 hr ago", initials: "JD", color: "amber" },
];

function Brand() {
  return (
    <a className="flex items-center gap-3 px-1" href="#overview" aria-label="Tracer overview">
      <span className="brand-mark"><Activity size={19} strokeWidth={2.5} /></span>
      <span className="text-[17px] font-semibold tracking-[-0.04em] text-white">tracer<span className="text-cyan-400">.</span></span>
    </a>
  );
}

function Sidebar() {
  return (
    <aside className="sidebar flex w-[252px] shrink-0 flex-col border-r border-white/[0.07] px-4 py-6">
      <Brand />
      <button className="workspace-switch mt-8 flex w-full items-center gap-3 rounded-lg border border-white/[0.08] bg-white/[0.025] p-3 text-left transition hover:bg-white/[0.05]">
        <span className="workspace-avatar">A</span>
        <span className="min-w-0 flex-1"><span className="block truncate text-[12px] font-medium text-slate-200">Acme Engineering</span><span className="mt-0.5 block text-[10px] text-slate-500">Free workspace</span></span>
        <ChevronDown size={14} className="text-slate-500" />
      </button>
      <p className="eyebrow mb-2 mt-9 px-3">WORKSPACE</p>
      <nav className="flex flex-col gap-1" aria-label="Main navigation">
        {navigation.map(({ label, icon: Icon, active, badge }) => (
          <a key={label} href="#" className={`nav-link ${active ? "nav-link-active" : ""}`} aria-current={active ? "page" : undefined}>
            <Icon size={17} strokeWidth={1.8} /><span className="flex-1">{label}</span>
            {badge && <span className="nav-badge">{badge}</span>}
          </a>
        ))}
      </nav>
      <p className="eyebrow mb-2 mt-9 px-3">PREFERENCES</p>
      <nav className="flex flex-col gap-1" aria-label="Preferences">
        <a href="#" className="nav-link"><Settings2 size={17} strokeWidth={1.8} /><span>Settings</span></a>
        <a href="#" className="nav-link"><CircleHelp size={17} strokeWidth={1.8} /><span>Help &amp; docs</span></a>
      </nav>
      <div className="mt-auto rounded-xl border border-cyan-400/10 bg-cyan-400/[0.035] p-4">
        <div className="mb-2 flex items-center gap-2 text-cyan-300"><Sparkles size={15} /><span className="text-[11px] font-semibold">Tracer AI</span></div>
        <p className="text-[11px] leading-[1.65] text-slate-400">Connect your logs to uncover the signals behind every incident.</p>
        <a href="#upload" className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-cyan-300 hover:text-cyan-200">Get started <ArrowRight size={12} /></a>
      </div>
      <button className="mt-5 flex items-center gap-3 rounded-lg p-2 text-left hover:bg-white/[0.04]">
        <span className="profile-avatar">CP</span><span className="min-w-0 flex-1"><span className="block text-[11px] font-medium text-slate-200">Chinmay Patil</span><span className="mt-0.5 block text-[10px] text-slate-500">Admin</span></span><MoreHorizontal size={17} className="text-slate-500" />
      </button>
    </aside>
  );
}

function Topbar() {
  return (
    <header className="topbar flex h-[68px] items-center justify-between border-b border-white/[0.07] px-5 sm:px-8 lg:px-10">
      <div className="flex items-center gap-3"><span className="mobile-brand"><Brand /></span><span className="hidden h-4 w-px bg-white/10 sm:block" /><span className="text-[12px] text-slate-400">Workspace <span className="mx-1 text-slate-600">/</span> <span className="text-slate-200">Overview</span></span></div>
      <div className="flex items-center gap-2 sm:gap-3">
        <label className="top-search hidden items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 sm:flex"><Search size={14} className="text-slate-500" /><input aria-label="Search Tracer" placeholder="Search anything..." /><kbd><Command size={10} /> K</kbd></label>
        <button className="icon-button" aria-label="Notifications"><Bell size={17} /><i /></button>
        <span className="profile-avatar top-profile">CP</span>
      </div>
    </header>
  );
}

function StatCard({ title, value, change, positive, icon: Icon, tone, detail }: { title: string; value: string; change: string; positive?: boolean; icon: LucideIcon; tone: string; detail: string }) {
  return (
    <article className="stat-card rounded-xl border border-white/[0.07] bg-[#101722] p-5">
      <div className="flex items-start justify-between"><span className="text-[12px] font-medium text-slate-400">{title}</span><span className={`stat-icon ${tone}`}><Icon size={16} strokeWidth={1.8} /></span></div>
      <div className="mt-5 flex items-end justify-between gap-2"><span className="text-[30px] font-semibold leading-none tracking-[-0.05em] text-slate-100">{value}</span><span className={`stat-change ${positive ? "change-good" : "change-warn"}`}>{positive ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}{change}</span></div>
      <p className="mt-2.5 text-[10px] text-slate-500">{detail}</p>
    </article>
  );
}

function StatusBadge({ status }: { status: Incident["status"] }) {
  return <span className={`status-badge status-${status.toLowerCase()}`}><span />{status}</span>;
}

function Severity({ severity }: { severity: Incident["severity"] }) {
  return <span className={`severity severity-${severity.toLowerCase()}`}><i />{severity}</span>;
}

function RecentInvestigations() {
  return (
    <section className="panel overflow-hidden rounded-xl border border-white/[0.07] bg-[#101722]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-[17px] sm:px-6">
        <div><h2 className="text-[13px] font-semibold text-slate-100">Recent investigations</h2><p className="mt-1 text-[10px] text-slate-500">A live view of your latest incidents</p></div>
        <a href="#investigations" className="inline-flex items-center gap-1.5 text-[10px] font-medium text-slate-400 transition hover:text-cyan-300">View all <ArrowRight size={13} /></a>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left">
        <thead><tr className="table-head"><th>INCIDENT</th><th>SERVICE</th><th>SEVERITY</th><th>STATUS</th><th>UPDATED</th><th /></tr></thead>
        <tbody>{incidents.map((incident) => <tr key={incident.id} className="incident-row">
          <td><div className="flex items-center gap-3"><span className={`incident-avatar avatar-${incident.color}`}>{incident.initials}</span><span><span className="block text-[11px] font-medium text-slate-200">{incident.title}</span><span className="mt-1 block font-mono text-[9px] text-slate-500">{incident.id}</span></span></div></td>
          <td><span className="service-name"><span className="service-dot" />{incident.service}</span></td><td><Severity severity={incident.severity} /></td><td><StatusBadge status={incident.status} /></td><td className="text-[10px] text-slate-500">{incident.updated}</td><td><button className="row-more" aria-label={`More options for ${incident.id}`}><MoreHorizontal size={16} /></button></td>
        </tr>)}</tbody>
      </table></div>
      <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-3 sm:px-6"><span className="text-[10px] text-slate-500">Showing <span className="text-slate-300">4</span> of <span className="text-slate-300">24</span> incidents</span><div className="flex gap-1"><button className="page-arrow" aria-label="Previous page">‹</button><button className="page-arrow" aria-label="Next page">›</button></div></div>
    </section>
  );
}

function UploadLogsPanel() {
  return (
    <section id="upload" className="upload-panel relative flex flex-col justify-between overflow-hidden rounded-xl border border-cyan-400/[0.13] bg-[#101923] p-5 sm:flex-row sm:items-center sm:px-6">
      <div className="upload-glow" />
      <div className="relative z-[1] flex items-start gap-4"><span className="upload-icon"><FileUp size={19} /></span><div><h2 className="text-[12px] font-semibold text-slate-100">Start a new investigation</h2><p className="mt-1.5 max-w-[440px] text-[10px] leading-5 text-slate-400">Bring your application logs together and give your team the context to find the root cause faster.</p><div className="mt-3 flex flex-wrap gap-2"><span className="format-tag">JSON</span><span className="format-tag">CSV</span><span className="format-tag">TXT</span><span className="flex items-center gap-1 text-[9px] text-slate-500"><ShieldCheck size={11} /> Your data stays private</span></div></div></div>
      <button type="button" className="upload-button relative z-[1] mt-5 inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-lg bg-cyan-400 px-4 py-2.5 text-[10px] font-semibold text-[#08141c] transition hover:bg-cyan-300 sm:mt-0 sm:self-center"><FileUp size={14} /> Upload logs <ArrowRight size={13} /></button>
    </section>
  );
}

export default function Home() {
  return (
    <div id="overview" className="app-shell min-h-screen text-slate-100">
      <Sidebar />
      <div className="main-column min-w-0 flex-1"><Topbar />
        <main className="dashboard-content mx-auto w-full max-w-[1440px] px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
            <div><div className="mb-2 flex items-center gap-2"><span className="live-dot" /><span className="eyebrow">THURSDAY, DECEMBER 17, 2026</span></div><h1 className="text-[25px] font-semibold tracking-[-0.045em] text-white sm:text-[28px]">Good morning, Chinmay <span className="wave">✳</span></h1><p className="mt-2 text-[11px] text-slate-400">Here&apos;s what&apos;s happening across your services today.</p></div>
            <button type="button" className="date-button"><Clock3 size={13} /> Last 24 hours <ChevronDown size={13} /></button>
          </div>

          <section aria-label="System health" className="health-banner mb-5 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-emerald-400/[0.12] bg-emerald-400/[0.035] px-4 py-3.5 sm:px-5">
            <span className="health-icon"><ShieldCheck size={16} /></span><span className="text-[11px] font-semibold text-slate-100">All systems operational</span><span className="hidden h-4 w-px bg-white/10 sm:block"/><span className="flex items-center gap-2 text-[10px] text-slate-400"><span className="health-dot"/>API <span className="text-slate-500">99.98%</span></span><span className="flex items-center gap-2 text-[10px] text-slate-400"><span className="health-dot"/>Workers <span className="text-slate-500">99.95%</span></span><span className="flex items-center gap-2 text-[10px] text-slate-400"><span className="health-dot"/>Database <span className="text-slate-500">Healthy</span></span><a href="#services" className="ml-auto inline-flex items-center gap-1 text-[10px] text-emerald-300 hover:text-emerald-200">View status <ArrowRight size={12} /></a>
          </section>

          <section className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Incident metrics">
            <StatCard title="Total incidents" value="24" change="12.5%" icon={TriangleAlert} tone="tone-amber" detail="vs. 21 in the previous period" />
            <StatCard title="Active investigations" value="3" change="2 new" icon={Activity} tone="tone-cyan" detail="1 critical · 2 high priority" />
            <StatCard title="Resolved incidents" value="21" change="8.2%" positive icon={ShieldCheck} tone="tone-green" detail="87.5% resolution rate" />
            <StatCard title="Mean time to resolve" value="18m" change="4.3%" positive icon={Clock3} tone="tone-violet" detail="Down from 18m 48s" />
          </section>

          <div className="mb-3 flex items-center justify-between"><div><h2 className="text-[13px] font-semibold text-slate-100">Investigations</h2><p className="mt-1 text-[10px] text-slate-500">Track and triage incidents across your services.</p></div><button className="filter-button"><Settings2 size={13} /> Filters</button></div>
          <RecentInvestigations />

          <div className="mt-5"><UploadLogsPanel /></div>

          <section className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="mini-card"><span className="mini-icon mini-blue"><Server size={15} /></span><div className="min-w-0 flex-1"><p className="text-[10px] text-slate-400">Services monitored</p><p className="mt-1 text-[14px] font-semibold text-slate-100">12 <span className="text-[10px] font-normal text-slate-500">services</span></p></div><span className="mini-trend">+2 this week</span></div>
            <div className="mini-card"><span className="mini-icon mini-purple"><GitBranch size={15} /></span><div className="min-w-0 flex-1"><p className="text-[10px] text-slate-400">Dependencies mapped</p><p className="mt-1 text-[14px] font-semibold text-slate-100">38 <span className="text-[10px] font-normal text-slate-500">connections</span></p></div><span className="mini-trend">View map <ArrowRight size={11} /></span></div>
            <div className="mini-card"><span className="mini-icon mini-orange"><Database size={15} /></span><div className="min-w-0 flex-1"><p className="text-[10px] text-slate-400">Log volume today</p><p className="mt-1 text-[14px] font-semibold text-slate-100">2.4 <span className="text-[10px] font-normal text-slate-500">GB</span></p></div><span className="mini-trend"><ArrowDownRight size={11} /> 6.1%</span></div>
          </section>
          <footer className="mt-8 flex items-center justify-between border-t border-white/[0.06] pt-4"><span className="text-[9px] text-slate-600">Tracer <span className="mx-1">·</span> Incident intelligence for modern teams</span><span className="flex items-center gap-1 text-[9px] text-slate-600"><Cpu size={11} /> All systems nominal</span></footer>
        </main>
      </div>
      <div className="mobile-nav">{navigation.slice(0, 5).map(({ label, icon: Icon, active }) => <a key={label} href="#" className={active ? "mobile-nav-active" : ""}><Icon size={17} /><span>{label === "Investigations" ? "Incidents" : label === "Log Explorer" ? "Logs" : label === "Service Map" ? "Services" : label === "AI Analysis" ? "AI" : label}</span></a>)}</div>
    </div>
  );
}
