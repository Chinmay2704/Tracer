import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ChevronDown,
  CircleHelp,
  LayoutDashboard,
  MoreHorizontal,
  Search,
  Settings2,
  Sparkles,
  TriangleAlert,
  Workflow,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type NavigationItem = {
  label: string;
  icon: LucideIcon;
  href: string;
  active?: boolean;
  badge?: string;
};

export function TracerSidebar({ activePage }: { activePage: "overview" | "logs" | "incidents" }) {
  const navigation: NavigationItem[] = [
    { label: "Overview", icon: LayoutDashboard, href: "/", active: activePage === "overview" },
    { label: "Investigations", icon: TriangleAlert, href: "/incidents", active: activePage === "incidents" },
    { label: "Log Explorer", icon: Search, href: "/logs", active: activePage === "logs" },
    { label: "Service Map", icon: Workflow, href: "#" },
    { label: "AI Analysis", icon: Sparkles, href: "#" },
  ];

  return (
    <>
      <aside className="sidebar flex w-[252px] shrink-0 flex-col border-r border-white/[0.07] px-4 py-6">
        <Link className="flex items-center gap-3 px-1" href="/" aria-label="Tracer overview">
          <span className="brand-mark"><Activity size={19} strokeWidth={2.5} /></span>
          <span className="text-[17px] font-semibold tracking-[-0.04em] text-white">tracer<span className="text-cyan-400">.</span></span>
        </Link>
        <button type="button" className="workspace-switch mt-8 flex w-full items-center gap-3 rounded-lg border border-white/[0.08] bg-white/[0.025] p-3 text-left transition hover:bg-white/[0.05]">
          <span className="workspace-avatar">A</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-[12px] font-medium text-slate-200">Acme Engineering</span><span className="mt-0.5 block text-[10px] text-slate-500">Free workspace</span></span>
          <ChevronDown size={14} className="text-slate-500" />
        </button>
        <p className="eyebrow mb-2 mt-9 px-3">WORKSPACE</p>
        <nav className="flex flex-col gap-1" aria-label="Main navigation">
          {navigation.map(({ label, icon: Icon, href, active, badge }) => (
            <Link key={label} href={href} className={`nav-link ${active ? "nav-link-active" : ""}`} aria-current={active ? "page" : undefined}>
              <Icon size={17} strokeWidth={1.8} /><span className="flex-1">{label}</span>
              {badge && <span className="nav-badge">{badge}</span>}
            </Link>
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
          <Link href="/logs" className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-cyan-300 hover:text-cyan-200">Get started <ArrowRight size={12} /></Link>
        </div>
        <button type="button" className="mt-5 flex items-center gap-3 rounded-lg p-2 text-left hover:bg-white/[0.04]">
          <span className="profile-avatar">CP</span><span className="min-w-0 flex-1"><span className="block text-[11px] font-medium text-slate-200">Chinmay Patil</span><span className="mt-0.5 block text-[10px] text-slate-500">Admin</span></span><MoreHorizontal size={17} className="text-slate-500" />
        </button>
      </aside>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navigation.map(({ label, icon: Icon, href, active }) => <Link key={label} href={href} className={active ? "mobile-nav-active" : ""}><Icon size={17} /><span>{label === "Investigations" ? "Incidents" : label === "Log Explorer" ? "Logs" : label === "Service Map" ? "Services" : label === "AI Analysis" ? "AI" : label}</span></Link>)}
      </nav>
    </>
  );
}
