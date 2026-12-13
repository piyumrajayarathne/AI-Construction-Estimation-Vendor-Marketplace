import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Boxes, FileText, FolderKanban, LayoutDashboard, LogOut, Search, Shield, Store, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { ErrorAlert } from "../components/ErrorAlert";
import { PageSpinner } from "../components/LoadingState";
import { BrandMark } from "../components/BrandMark";
import { ThemeToggle } from "../components/ThemeProvider";

import { useAuth } from "../hooks/useAuth";
import { getAdminActivity, getAdminSummary, getCustomers, getDocuments, getProjects, getVendors, setCustomerActive, setVendorStatus } from "../services/admin";
import type { AdminAudit, AdminDocument, AdminProject, AdminSummary, User } from "../types";
import { getErrorMessage } from "../utils/errors";

type Section = "overview" | "customers" | "vendors" | "projects" | "documents" | "marketplace" | "activity";
const navItems: { id: Section; label: string; icon: typeof Boxes }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard }, { id: "customers", label: "Customers", icon: Users },
  { id: "vendors", label: "Vendors", icon: Shield }, { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "documents", label: "Documents", icon: FileText }, { id: "marketplace", label: "Marketplace", icon: Store },
  { id: "activity", label: "Activity / audit", icon: Activity },
];

function dateLabel(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "—" : date.toLocaleString();
}

function LoadingOrError({ loading, error }: { loading: boolean; error: unknown }) {
  if (loading) return <PageSpinner label="Loading admin data" />;
  if (error) return <ErrorAlert title="Could not load admin data" message={getErrorMessage(error, "Please retry the request.")} />;
  return null;
}

function DataTable({ headers, children }: { headers: string[]; children: ReactNode }) {
  return <div className="overflow-x-auto rounded-2xl border border-line bg-white"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-[#F7F5EF] text-xs uppercase tracking-wide text-muted"><tr>{headers.map((header) => <th key={header} className="px-4 py-3 font-semibold">{header}</th>)}</tr></thead><tbody className="divide-y divide-line">{children}</tbody></table></div>;
}

function EmptyRows({ columns, message }: { columns: number; message: string }) {
  return <tr><td colSpan={columns} className="px-4 py-12 text-center text-sm text-muted">{message}</td></tr>;
}

function Overview({ summary, loading, error }: { summary?: AdminSummary; loading: boolean; error: unknown }) {
  if (loading) return <PageSpinner label="Loading dashboard" />;
  if (error) return <ErrorAlert title="Dashboard data unavailable" message={getErrorMessage(error, "Please retry the request.")} />;
  const metrics = [["Registered customers", summary?.customers ?? 0, Users], ["Registered vendors", summary?.vendors ?? 0, Shield], ["Pending approvals", summary?.pending_vendors ?? 0, Boxes], ["Projects", summary?.projects ?? 0, FolderKanban], ["Uploaded documents", summary?.documents ?? 0, FileText]] as const;
  return <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{metrics.map(([label, value, Icon]) => <article key={label} className="rounded-2xl border border-line bg-white p-5 shadow-card"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#ECEBE6] text-area-admin"><Icon className="h-5 w-5" /></span><p className="mt-4 text-sm text-muted">{label}</p><p className="mt-1 font-display text-3xl font-semibold text-ink">{value.toLocaleString()}</p></article>)}<article className="rounded-2xl border border-line bg-white p-5 shadow-card"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#ECEBE6] text-area-admin"><Store className="h-5 w-5" /></span><p className="mt-4 text-sm text-muted">Marketplace listings</p><p className="mt-1 font-display text-2xl font-semibold text-ink">Not connected</p><p className="mt-1 text-xs text-muted">{summary?.marketplace.message}</p></article></div>
    <section className="mt-6 rounded-2xl border border-line bg-white p-5 sm:p-6"><h2 className="font-display text-lg font-semibold">Recent platform activity</h2>{summary?.recent_activity.length ? <ul className="mt-4 divide-y divide-line">{summary.recent_activity.map((item) => <li key={`${item.kind}-${item.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="text-sm font-medium">{item.message}</p><p className="text-xs text-muted">{item.actor || "System"} · {item.kind}</p></div><time className="text-xs text-muted">{dateLabel(item.created_at)}</time></li>)}</ul> : <p className="mt-4 rounded-xl bg-[#F7F5EF] p-6 text-center text-sm text-muted">No platform activity has been recorded yet.</p>}</section></>;
}

export function AdminHomePage() {
  const [section, setSection] = useState<Section>("overview");
  const [search, setSearch] = useState("");
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const summaryQuery = useQuery({ queryKey: ["admin", "summary"], queryFn: getAdminSummary, enabled: true });
  const listQuery = useQuery({
    queryKey: ["admin", section, search],
    queryFn: async (): Promise<unknown[]> => {
      if (section === "customers") return getCustomers(search);
      if (section === "vendors") return getVendors(search);
      if (section === "projects") return getProjects(search);
      if (section === "documents") return getDocuments(search);
      return getAdminActivity();
    },
    enabled: ["customers", "vendors", "projects", "documents", "activity"].includes(section),
  });
  const actionMutation = useMutation({
    mutationFn: async (action: { kind: "customer"; user: User; active: boolean } | { kind: "vendor"; user: User; status: "approved" | "rejected" | "suspended" }) => action.kind === "customer" ? setCustomerActive(action.user.id, action.active) : setVendorStatus(action.user.id, action.status),
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ["admin"] }), queryClient.invalidateQueries({ queryKey: ["auth", "me"] })]); },
  });
  const title = navItems.find((item) => item.id === section)?.label ?? "Admin";
  const records = listQuery.data;
  const rows = useMemo<unknown[]>(() => Array.isArray(records) ? records : [], [records]);
  function signOut() { logout(); navigate("/admin/login", { replace: true }); }
  function changeVendor(account: User, status: "approved" | "rejected" | "suspended") {
    const verb = status === "approved" ? "approve" : status === "rejected" ? "reject" : "suspend";
    if (window.confirm(`Are you sure you want to ${verb} ${account.full_name}?`)) actionMutation.mutate({ kind: "vendor", user: account, status });
  }
  function changeCustomer(account: User) {
    const active = !account.is_active;
    if (window.confirm(`${active ? "Reactivate" : "Suspend"} ${account.full_name}'s account?`)) actionMutation.mutate({ kind: "customer", user: account, active });
  }

  return <div className="construction-wall min-h-svh lg:grid lg:grid-cols-[240px_1fr]">
    <aside className="bg-[#354348] px-4 py-5 text-white lg:min-h-svh"><BrandMark inverse className="px-2" /><p className="mb-3 mt-8 px-3 text-[11px] font-bold uppercase tracking-[0.18em] text-white/45">Administration</p><nav aria-label="Admin navigation" className="grid grid-cols-2 gap-1 lg:grid-cols-1">{navItems.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => { setSection(id); setSearch(""); }} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium ${section === id ? "bg-white/12 text-white" : "text-white/65 hover:bg-white/8 hover:text-white"}`}><Icon className="h-4 w-4" />{label}</button>)}</nav>
      <div className="mt-7 border-t border-white/10 pt-4"><p className="truncate px-3 text-sm font-semibold">{user?.full_name}</p><p className="truncate px-3 text-xs text-white/55">{user?.email}</p><Button variant="ghost" size="sm" className="mt-3 w-full justify-start text-white/75 hover:bg-white/10 hover:text-white" onClick={signOut}><LogOut className="h-4 w-4" />Sign out</Button></div></aside>
    <div className="min-w-0"><header className="flex min-h-[72px] items-center justify-between gap-3 border-b border-line bg-white px-5 sm:px-8"><div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">AURABUILD / Admin</p><h1 className="font-display text-xl font-semibold text-ink">{title}</h1></div><div className="flex items-center gap-3">{section !== "overview" && section !== "marketplace" ? <label className="relative block shrink"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${title.toLowerCase()}`} className="h-10 w-36 rounded-xl border border-line bg-white pl-9 pr-3 text-sm outline-none focus:border-area-admin sm:w-64" /></label> : <span className="hidden rounded-full bg-[#ECEBE6] px-3 py-1.5 text-xs font-semibold text-area-admin sm:inline-flex">Admin workspace</span>}<ThemeToggle /></div></header>
  return <div className="min-h-svh bg-[#F3F0E9] lg:grid lg:grid-cols-[240px_1fr]">
    <aside className="bg-[#354348] px-4 py-5 text-white lg:min-h-svh"><BrandMark inverse className="px-2" /><p className="mb-3 mt-8 px-3 text-[11px] font-bold uppercase tracking-[0.18em] text-white/45">Administration</p><nav aria-label="Admin navigation" className="grid grid-cols-2 gap-1 lg:grid-cols-1">{navItems.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => { setSection(id); setSearch(""); }} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium ${section === id ? "bg-white/12 text-white" : "text-white/65 hover:bg-white/8 hover:text-white"}`}><Icon className="h-4 w-4" />{label}</button>)}</nav>
      <div className="mt-7 border-t border-white/10 pt-4"><p className="truncate px-3 text-sm font-semibold">{user?.full_name}</p><p className="truncate px-3 text-xs text-white/55">{user?.email}</p><Button variant="ghost" size="sm" className="mt-3 w-full justify-start text-white/75 hover:bg-white/10 hover:text-white" onClick={signOut}><LogOut className="h-4 w-4" />Sign out</Button></div></aside>
    <div className="min-w-0"><header className="flex min-h-[72px] items-center justify-between gap-3 border-b border-line bg-white px-5 sm:px-8"><div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">AURABUILD / Admin</p><h1 className="font-display text-xl font-semibold text-ink">{title}</h1></div>{section !== "overview" && section !== "marketplace" ? <label className="relative block shrink"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${title.toLowerCase()}`} className="h-10 w-36 rounded-xl border border-line bg-white pl-9 pr-3 text-sm outline-none focus:border-area-admin sm:w-64" /></label> : <span className="rounded-full bg-[#ECEBE6] px-3 py-1.5 text-xs font-semibold text-area-admin">Admin workspace</span>}</header>
      <main className="mx-auto max-w-7xl p-5 sm:p-8">{actionMutation.error ? <div className="mb-4"><ErrorAlert title="Action failed" message={getErrorMessage(actionMutation.error, "The account status could not be changed.")} /></div> : actionMutation.isSuccess ? <p role="status" className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900">The account status was updated and recorded.</p> : null}
        {section === "overview" ? <Overview summary={summaryQuery.data} loading={summaryQuery.isLoading} error={summaryQuery.error} /> : null}
        {section === "customers" ? <><LoadingOrError loading={listQuery.isLoading} error={listQuery.error} />{!listQuery.isLoading && !listQuery.error ? <DataTable headers={["Customer", "Email", "Status", "Joined", "Action"]}>{(rows as User[]).length ? (rows as User[]).map((item) => <tr key={item.id}><td className="px-4 py-3 font-medium">{item.full_name}</td><td className="px-4 py-3">{item.email}</td><td className="px-4 py-3">{item.is_active ? "Active" : "Suspended"}</td><td className="px-4 py-3">{dateLabel(item.created_at)}</td><td className="px-4 py-3"><Button size="sm" variant={item.is_active ? "danger" : "secondary"} loading={actionMutation.isPending} onClick={() => changeCustomer(item)}>{item.is_active ? "Suspend" : "Reactivate"}</Button></td></tr>) : <EmptyRows columns={5} message="No customers match this search." />}</DataTable> : null}</> : null}
        {section === "vendors" ? <><p className="mb-3 text-sm text-muted">Vendor verification files are not available in the current backend model. Approval status is stored and auditable.</p><LoadingOrError loading={listQuery.isLoading} error={listQuery.error} />{!listQuery.isLoading && !listQuery.error ? <DataTable headers={["Vendor", "Email", "Status", "Projects", "Review actions"]}>{(rows as (User & { project_count: number })[]).length ? (rows as (User & { project_count: number })[]).map((item) => <tr key={item.id}><td className="px-4 py-3 font-medium">{item.full_name}</td><td className="px-4 py-3">{item.email}</td><td className="px-4 py-3">{item.vendor_status ?? "pending"}{!item.is_active ? " · inactive" : ""}</td><td className="px-4 py-3">{item.project_count}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-2">{item.vendor_status !== "approved" ? <Button size="sm" loading={actionMutation.isPending} onClick={() => changeVendor(item, "approved")}>Approve</Button> : null}{item.vendor_status !== "rejected" ? <Button size="sm" variant="secondary" loading={actionMutation.isPending} onClick={() => changeVendor(item, "rejected")}>Reject</Button> : null}<Button size="sm" variant={item.vendor_status === "suspended" ? "secondary" : "danger"} loading={actionMutation.isPending} onClick={() => changeVendor(item, item.vendor_status === "suspended" ? "approved" : "suspended")}>{item.vendor_status === "suspended" ? "Reactivate" : "Suspend"}</Button></div></td></tr>) : <EmptyRows columns={5} message="No vendors match this search." />}</DataTable> : null}</> : null}
        {section === "projects" ? <><LoadingOrError loading={listQuery.isLoading} error={listQuery.error} />{!listQuery.isLoading && !listQuery.error ? <DataTable headers={["Project", "Status", "Owner", "Documents", "Created"]}>{(rows as AdminProject[]).length ? (rows as AdminProject[]).map((item) => <tr key={item.id}><td className="px-4 py-3 font-medium">{item.name}</td><td className="px-4 py-3">{item.status}</td><td className="px-4 py-3">{item.owner_name}<div className="text-xs text-muted">{item.owner_email}</div></td><td className="px-4 py-3">{item.document_count}</td><td className="px-4 py-3">{dateLabel(item.created_at)}</td></tr>) : <EmptyRows columns={5} message="No projects found." />}</DataTable> : null}</> : null}
        {section === "documents" ? <><p className="mb-3 text-sm text-muted">This view exposes document metadata and processing status only; file contents remain behind owner scoped document APIs.</p><LoadingOrError loading={listQuery.isLoading} error={listQuery.error} />{!listQuery.isLoading && !listQuery.error ? <DataTable headers={["File", "Project / owner", "Kind", "Processing", "Verification", "Uploaded"]}>{(rows as AdminDocument[]).length ? (rows as AdminDocument[]).map((item) => <tr key={item.id}><td className="px-4 py-3 font-medium">{item.file_name}{item.error_message ? <div className="max-w-56 truncate text-xs text-red-700" title={item.error_message}>{item.error_message}</div> : null}</td><td className="px-4 py-3">{item.project_name}<div className="text-xs text-muted">{item.owner_email}</div></td><td className="px-4 py-3">{item.document_kind}</td><td className="px-4 py-3">{item.status}</td><td className="px-4 py-3">{item.verification_status}</td><td className="px-4 py-3">{dateLabel(item.uploaded_at)}</td></tr>) : <EmptyRows columns={6} message="No documents found." />}</DataTable> : null}</> : null}
        {section === "marketplace" ? <section className="rounded-2xl border border-line bg-white p-6"><div className="flex items-center gap-3"><Store className="h-5 w-5 text-area-admin" /><h2 className="font-display text-lg font-semibold">Marketplace moderation</h2></div><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Marketplace listing moderation is unavailable in this workspace.</p><p className="mt-4 rounded-xl bg-[#F7F5EF] p-4 text-sm font-medium">Marketplace listings unavailable</p></section> : null}
        {section === "marketplace" ? <section className="rounded-2xl border border-line bg-white p-6"><div className="flex items-center gap-3"><Store className="h-5 w-5 text-area-admin" /><h2 className="font-display text-lg font-semibold">Marketplace moderation</h2></div><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">The current project checkout does not include the shared marketplace listing API or listing model. Moderation controls will appear when that API contract is integrated; this page does not invent listing counts or records.</p><p className="mt-4 rounded-xl bg-[#F7F5EF] p-4 text-sm font-medium">Listings: unavailable · API not connected</p></section> : null}
        {section === "activity" ? <><LoadingOrError loading={listQuery.isLoading} error={listQuery.error} />{!listQuery.isLoading && !listQuery.error ? <DataTable headers={["Time", "Admin", "Action", "Record", "Details"]}>{(rows as AdminAudit[]).length ? (rows as AdminAudit[]).map((item) => <tr key={item.id}><td className="px-4 py-3">{dateLabel(item.created_at)}</td><td className="px-4 py-3">{item.admin_email}</td><td className="px-4 py-3">{item.action.replaceAll("_", " ")}</td><td className="px-4 py-3">{item.target_type} · {item.target_id}</td><td className="px-4 py-3">{JSON.stringify(item.details ?? {})}</td></tr>) : <EmptyRows columns={5} message="No admin actions have been recorded." />}</DataTable> : null}</> : null}
      </main></div>
  </div>;
}
