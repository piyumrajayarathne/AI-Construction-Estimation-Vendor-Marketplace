import { Activity, ArrowUpRight, Boxes, FileText, FolderKanban, Settings2, Shield, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";

const links = [
  { label: "Dashboard", icon: Boxes, active: true },
  { label: "Users", icon: Users },
  { label: "Projects", icon: FolderKanban },
  { label: "Documents", icon: FileText },
  { label: "Vendors", icon: Shield },
  { label: "Marketplace", icon: Boxes },
  { label: "Activity / Logs", icon: Activity },
  { label: "Settings", icon: Settings2 },
];

const summaries = [
  { label: "Registered users", icon: Users },
  { label: "Active projects", icon: FolderKanban },
  { label: "Documents", icon: FileText },
  { label: "Marketplace vendors", icon: Shield },
];

export function AdminHomePage() {
  return (
    <div className="min-h-svh bg-[#F3F0E9] lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="bg-[#354348] px-4 py-5 text-white lg:min-h-svh">
        <BrandMark inverse className="px-2" />
        <p className="mb-3 mt-9 px-3 text-[11px] font-bold uppercase tracking-[0.18em] text-white/40">Administration</p>
        <nav aria-label="Admin navigation" className="grid grid-cols-2 gap-1 lg:grid-cols-1">
          {links.map(({ label, icon: Icon, active }) => <a key={label} href={label === "Marketplace" ? "/marketplace" : "#admin-sections"} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${active ? "bg-white/12 text-white" : "text-white/65 hover:bg-white/8 hover:text-white"}`}><Icon className="h-4 w-4" />{label}</a>)}
        </nav>
        <Link to="/admin/login" className="mt-8 inline-flex rounded-xl border border-white/15 px-3 py-2 text-sm text-white/75 hover:bg-white/10">Log out</Link>
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-[72px] items-center justify-between border-b border-line bg-white px-5 sm:px-8">
          <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">AURABUILD / Admin</p><h1 className="font-display text-xl font-semibold text-ink">Dashboard overview</h1></div>
          <span className="rounded-full bg-[#ECEBE6] px-3 py-1.5 text-xs font-semibold text-area-admin">Preview UI</span>
        </header>
        <main className="mx-auto max-w-7xl p-5 sm:p-8">
          <div className="mb-6 rounded-2xl border border-information/20 bg-[#EDF1EC] p-4 text-sm leading-6 text-ink">Admin management APIs are not connected. This dashboard shows interface structure and empty states; no production metrics or records are displayed.</div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {summaries.map(({ label, icon: Icon }) => <article key={label} className="rounded-2xl border border-line bg-white p-5 shadow-card"><div className="flex items-center justify-between"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#ECEBE6] text-area-admin"><Icon className="h-5 w-5" /></span><ArrowUpRight className="h-4 w-4 text-subtle" /></div><p className="mt-5 text-sm text-muted">{label}</p><p className="mt-1 font-display text-2xl font-semibold text-ink">—</p><p className="mt-1 text-xs text-subtle">Awaiting data connection</p></article>)}
          </div>
          <div id="admin-sections" className="mt-6 grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
            <section className="rounded-2xl border border-line bg-white p-5 sm:p-6"><div className="flex items-center justify-between"><div><h2 className="font-display text-lg font-semibold text-ink">Management sections</h2><p className="mt-1 text-sm text-muted">Available areas for future admin workflows</p></div><Settings2 className="h-5 w-5 text-muted" /></div><div className="mt-5 grid gap-3 sm:grid-cols-2">{links.slice(1).map(({ label, icon: Icon }) => <div key={label} className="flex items-center gap-3 rounded-xl border border-line bg-[#F9F7F2] p-4"><Icon className="h-4 w-4 text-area-admin" /><div><p className="text-sm font-semibold text-ink">{label}</p><p className="text-xs text-muted">Not connected yet</p></div></div>)}</div></section>
            <div className="space-y-5">
              <section className="rounded-2xl border border-line bg-white p-5"><h2 className="font-display text-lg font-semibold text-ink">Recent activity</h2><div className="mt-4 rounded-xl bg-[#F7F5EF] px-4 py-6 text-center"><Activity className="mx-auto h-5 w-5 text-subtle" /><p className="mt-2 text-sm font-medium text-ink">No activity to show</p><p className="mt-1 text-xs text-muted">Activity feed will appear when connected.</p></div></section>
              <section className="rounded-2xl border border-line bg-white p-5"><h2 className="font-display text-lg font-semibold text-ink">System status</h2><div className="mt-4 flex items-center justify-between border-b border-line py-3 text-sm"><span className="text-muted">Admin services</span><span className="text-xs font-semibold text-muted">Not connected</span></div><div className="flex items-center justify-between py-3 text-sm"><span className="text-muted">Marketplace</span><span className="text-xs font-semibold text-muted">Preview only</span></div></section>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}