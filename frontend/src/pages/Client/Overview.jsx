import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, BriefcaseBusiness, CheckCircle2, Clock, FileText, Loader2, MessageSquare, PlusCircle, RefreshCw, Users, Wallet, ChevronRight } from "lucide-react";
import { apiRequest } from "../../services/api";
import PublicProfileModal from "../../components/PublicProfileModal/PublicProfileModal";
import ProfileAvatar from "../../components/ProfileAvatar/ProfileAvatar";
import "./Overview.css";

function getClientId() {
  for (const storage of [localStorage, sessionStorage]) {
    try { const user = JSON.parse(storage.getItem("ethioLanceUser") || "null"); if (user?.id || user?.userId) return user.id || user.userId; }
    catch { /* check the other storage */ }
  }
  return null;
}

function getClientName() {
  for (const storage of [localStorage, sessionStorage]) {
    try { const user = JSON.parse(storage.getItem("ethioLanceUser") || "null"); if (user) return user.firstName || user.name?.split(" ")[0] || ""; }
    catch { /* check the other storage */ }
  }
  return "";
}

function getStoredContracts() {
  try {
    const value = JSON.parse(localStorage.getItem(`ethioLanceContracts:${getClientId()}`) || "[]");
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}

function money(value) { return `ETB ${Number(value || 0).toLocaleString()}`; }
function dateLabel(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleDateString("en-ET", { month: "short", day: "numeric" }); }

export default function Overview({ changePage }) {
  const [profileUserId, setProfileUserId] = useState(null);
  const [dashboard, setDashboard] = useState({ jobs: [], proposals: [], contracts: [], notifications: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [jobsResult, notificationsResult] = await Promise.allSettled([
        apiRequest("/jobs"), apiRequest("/notifications?limit=50"),
      ]);
      if (jobsResult.status === "rejected" && notificationsResult.status === "rejected") throw jobsResult.reason;
      const userId = getClientId();
      const jobs = jobsResult.status === "fulfilled" ? (jobsResult.value.jobs || []).filter((job) => Number(job.clientId) === Number(userId)) : [];
      const notifications = notificationsResult.status === "fulfilled" ? notificationsResult.value.notifications || [] : [];
      const savedContracts = getStoredContracts();
      const contractIds = [...new Set([
        ...savedContracts.map((item) => item.id),
        ...notifications.filter((item) => item.relatedType === "CONTRACT" && item.relatedId).map((item) => item.relatedId),
      ].filter(Boolean).map(Number))];
      const contractResults = await Promise.allSettled(contractIds.map(async (id) => (await apiRequest(`/contracts/${id}`)).contract));
      const contracts = contractResults.filter((result) => result.status === "fulfilled").map((result) => result.value);
      const proposalResults = await Promise.allSettled(jobs.slice(0, 15).map(async (job) => {
        const result = await apiRequest(`/proposals/job/${job.id}`);
        return (result.proposals || []).map((proposal) => ({ ...proposal, jobTitle: job.title }));
      }));
      const proposals = proposalResults.filter((result) => result.status === "fulfilled").flatMap((result) => result.value)
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      setDashboard({ jobs, proposals, contracts, notifications });
    } catch (loadError) { setError(loadError?.message || "Unable to load your dashboard data."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const activeCount = dashboard.contracts.filter((item) => item.status === "ACTIVE").length;
  const completedCount = dashboard.contracts.filter((item) => item.status === "COMPLETED").length;
  const spending = dashboard.contracts.reduce((sum, contract) => {
    const paidOnContract = contract.payment?.status === "COMPLETED" ? Number(contract.payment.amount || 0) : 0;
    const paidOnMilestones = (contract.milestones || []).reduce((total, milestone) => total + (milestone.payment?.status === "COMPLETED" ? Number(milestone.payment.amount || 0) : 0), 0);
    return sum + paidOnContract + paidOnMilestones;
  }, 0);
  const stats = [
    { title: "Open Jobs", icon: BriefcaseBusiness, className: "jobs", value: dashboard.jobs.length, detail: "Accepting proposals" },
    { title: "Active Projects", icon: Clock, className: "active", value: activeCount, detail: "Contracts in progress" },
    { title: "Completed Contracts", icon: CheckCircle2, className: "completed", value: completedCount, detail: "Work completed" },
    { title: "Confirmed Spending", icon: Wallet, className: "spending", value: money(spending), detail: "Payments confirmed" },
  ];
  const activities = dashboard.notifications.slice(0, 4);
  const clientName = getClientName();

  return <div className="ethio-overview">
    <section className="ethio-overview-welcome"><div><h1>Welcome back{clientName ? `, ${clientName}` : ""}!</h1><p>Here’s what’s happening with your projects and freelancers.</p></div><div className="ethio-overview-welcome-actions"><button type="button" className="ethio-overview-refresh" onClick={loadDashboard} disabled={loading} aria-label="Refresh dashboard"><RefreshCw size={17} className={loading ? "spin" : ""} /></button><button type="button" className="ethio-overview-post-btn" onClick={() => changePage?.("Post a Job")}><PlusCircle size={18} />Post a New Job</button></div></section>
    {error && <div className="ethio-overview-error" role="alert">{error}<button type="button" onClick={loadDashboard}>Try again</button></div>}
    <section className="ethio-overview-stats">{stats.map((stat) => { const Icon = stat.icon; return <article className="ethio-overview-stat-card" key={stat.title}><div className={`ethio-overview-stat-icon ${stat.className}`}><Icon size={22} /></div><div className="ethio-overview-stat-content"><p>{stat.title}</p><h2>{loading ? "—" : stat.value}</h2><span>{stat.detail}</span></div></article>; })}</section>
    <div className="ethio-overview-main-grid">
      <section className="ethio-overview-panel ethio-overview-jobs"><div className="ethio-overview-panel-header"><div><h2>Recent Jobs</h2><p>Your latest open jobs</p></div><button type="button" onClick={() => changePage?.("My Jobs")} className="ethio-overview-view-all">View all <ArrowUpRight size={15} /></button></div>{loading ? <div className="ethio-overview-loading"><Loader2 className="spin" size={22} /> Loading jobs</div> : dashboard.jobs.length ? <div className="ethio-overview-table-wrapper"><table className="ethio-overview-table"><thead><tr><th>Job</th><th>Budget</th><th>Deadline</th><th>Status</th></tr></thead><tbody>{dashboard.jobs.slice(0, 5).map((job) => <tr key={job.id}><td><span className="ethio-overview-job-title"><strong>{job.title}</strong><span>{job.category?.name || "Project"}</span></span></td><td className="ethio-overview-budget">{money(job.fixedBudget)}</td><td>{dateLabel(job.deadline)}</td><td><span className="ethio-overview-status open">Open</span></td></tr>)}</tbody></table></div> : <div className="ethio-overview-empty-state"><BriefcaseBusiness size={30} /><p>No open jobs yet. Post your first job to get started.</p><button type="button" onClick={() => changePage?.("Post a Job")}>Post a job</button></div>}</section>
      <section className="ethio-overview-panel ethio-overview-proposals"><div className="ethio-overview-panel-header"><div><h2>Recent Proposals</h2><p>Freelancers interested in your open jobs</p></div><button type="button" onClick={() => changePage?.("Proposals")} className="ethio-overview-view-all">View all <ArrowUpRight size={15} /></button></div>{loading ? <div className="ethio-overview-loading"><Loader2 className="spin" size={22} /> Loading proposals</div> : dashboard.proposals.length ? <div className="ethio-overview-proposal-list">{dashboard.proposals.slice(0, 4).map((proposal) => { const person = proposal.freelancer || {}; const name = [person.firstName, person.lastName].filter(Boolean).join(" ") || "Freelancer"; return <article className="ethio-overview-proposal-item" key={proposal.id}><button type="button" className="ethio-overview-freelancer-avatar profile-trigger" onClick={() => setProfileUserId(person.id || proposal.freelancerId)} aria-label={`View ${name}'s profile`}><ProfileAvatar userId={person.id || proposal.freelancerId} name={name} imageUrl={person.profileImageUrl || person.freelancerProfile?.profileImageUrl} /></button><div className="ethio-overview-proposal-info"><strong>{name}</strong><span>{proposal.jobTitle}</span><small>{dateLabel(proposal.createdAt)} · {proposal.deliveryTime} days</small></div><div className="ethio-overview-proposal-amount"><strong>{money(proposal.bidAmount)}</strong><span>{proposal.status.toLowerCase()}</span></div></article>; })}</div> : <div className="ethio-overview-empty-state"><Users size={30} /><p>No proposals received yet.</p></div>}</section>
    </div>
    <div className="ethio-overview-bottom-grid"><section className="ethio-overview-panel ethio-overview-activity"><div className="ethio-overview-panel-header"><div><h2>Recent Activity</h2><p>Your latest account updates</p></div><button type="button" onClick={() => changePage?.("Notifications")} className="ethio-overview-view-all">View all <ArrowUpRight size={15} /></button></div>{activities.length ? <div className="ethio-overview-activity-list">{activities.map((item) => { const Icon = item.type === "NEW_MESSAGE" ? MessageSquare : item.type.includes("PROPOSAL") ? Users : item.type.includes("PAYMENT") ? Wallet : FileText; return <article className="ethio-overview-activity-item" key={item.id}><span className={`ethio-overview-activity-icon ${item.type === "NEW_MESSAGE" ? "message" : item.type.includes("PAYMENT") ? "completed" : ""}`}><Icon size={17} /></span><div className="ethio-overview-activity-info"><strong>{item.title}</strong><p>{item.message}</p><small>{dateLabel(item.createdAt)}</small></div></article>; })}</div> : <div className="ethio-overview-empty-state"><FileText size={30} /><p>No recent activity yet.</p></div>}</section>
      <section className="ethio-overview-panel ethio-overview-quick-actions"><div className="ethio-overview-panel-header"><div><h2>Quick Actions</h2><p>Manage your workspace</p></div></div>{[{ label: "Post a Job", description: "Find the right freelancer", icon: PlusCircle, page: "Post a Job" }, { label: "Manage Jobs", description: "View your open jobs", icon: BriefcaseBusiness, page: "My Jobs" }, { label: "Review Proposals", description: "Compare freelancer applications", icon: Users, page: "Proposals" }, { label: "Open Messages", description: "Continue project conversations", icon: MessageSquare, page: "Messages" }].map(({ label, description, icon: Icon, page }) => <button type="button" className="ethio-overview-action" key={page} onClick={() => changePage?.(page)}><span className="ethio-overview-action-icon"><Icon size={19} /></span><span><strong>{label}</strong><small>{description}</small></span><ChevronRight size={18} /></button>)}</section>
    </div>
    {profileUserId && <PublicProfileModal userId={profileUserId} onClose={() => setProfileUserId(null)} />}
  </div>;
}
