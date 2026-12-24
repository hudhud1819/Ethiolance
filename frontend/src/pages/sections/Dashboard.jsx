import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight, BriefcaseBusiness, ChartNoAxesColumnIncreasing,
  CircleCheckBig, ClipboardList, Loader2, RefreshCw,
  Search, Star, UserRound, Wallet,
} from "lucide-react";
import { apiRequest, readUserData } from "../../services/api";
import "./Dashboard.css";

function getProfileCompletion() {
  const profile = readUserData("ethioLanceProfile", {});
  const values = [profile.name && profile.name !== "Your Name", profile.title && profile.title !== "Add your professional title", profile.location, profile.bio, profile.avatar,
    profile.hourlyRate, profile.skills?.length, profile.experienceHistory?.length,
    profile.educationHistory?.length, profile.portfolio?.length, profile.certifications?.length];
  return Math.round(values.filter(Boolean).length / values.length * 100);
}

function Dashboard({ displayName = "there", onNavigate = () => {}, searchTerm = "" }) {
  const [data, setData] = useState({ jobs: [], proposals: [], contracts: [], totalEarnings: 0, rating: 0, reviews: 0, notifications: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const profileCompletion = getProfileCompletion();

  const loadDashboard = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const user = JSON.parse(localStorage.getItem("ethioLanceUser") || sessionStorage.getItem("ethioLanceUser") || "{}");
      const userId = user.id || user.userId;
      const [jobsResult, proposalsResult, paymentsResult, notificationsResult, reviewsResult] = await Promise.allSettled([
        apiRequest("/jobs"), apiRequest("/proposals/my"), apiRequest("/payments/freelancer"),
        apiRequest("/notifications?limit=50"), userId ? apiRequest(`/reviews/user/${userId}`) : Promise.resolve({}),
      ]);
      const jobs = jobsResult.status === "fulfilled" ? jobsResult.value.jobs || [] : [];
      const proposals = proposalsResult.status === "fulfilled" ? proposalsResult.value.proposals || [] : [];
      const notifications = notificationsResult.status === "fulfilled" ? notificationsResult.value.notifications || [] : [];
      const contractIds = [...new Set(notifications.filter((item) => ["CONTRACT_OFFERED", "CONTRACT_ACCEPTED"].includes(item.type) && item.relatedId).map((item) => item.relatedId))];
      const contracts = (await Promise.allSettled(contractIds.map(async (id) => (await apiRequest(`/contracts/${id}`)).contract)))
        .filter((result) => result.status === "fulfilled").map((result) => result.value);
      const reviews = reviewsResult.status === "fulfilled" ? reviewsResult.value.summary || {} : {};
      setData({
        jobs,
        proposals,
        contracts,
        totalEarnings: paymentsResult.status === "fulfilled" ? Number(paymentsResult.value.totalEarnings || 0) : 0,
        rating: Number(reviews.averageRating || 0),
        reviews: Number(reviews.totalReviews || 0),
        notifications: notificationsResult.status === "fulfilled" ? Number(notificationsResult.value.unreadCount || 0) : 0,
      });
      if ([jobsResult, proposalsResult, paymentsResult].every((result) => result.status === "rejected")) {
        throw new Error("Dashboard data is temporarily unavailable.");
      }
    } catch (loadError) { setError(loadError.message || "Unable to load your dashboard."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const pendingPayments = useMemo(() => data.contracts.reduce((sum, contract) => {
    if (contract.paymentStructure === "SINGLE") {
      return sum + (contract.status === "COMPLETED" && contract.payment?.status !== "COMPLETED" ? Number(contract.totalAmount || 0) : 0);
    }
    return sum + (contract.milestones || []).reduce((milestoneSum, milestone) => milestoneSum + (milestone.status === "APPROVED" && milestone.payment?.status !== "COMPLETED" ? Number(milestone.amount || 0) : 0), 0);
  }, 0), [data.contracts]);
  const filteredJobs = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const proposedJobIds = new Set(data.proposals.map((proposal) => Number(proposal.jobId)));
    return data.jobs.filter((job) => !proposedJobIds.has(Number(job.id)) && (!term || `${job.title} ${job.description} ${(job.requiredSkills || []).join(" ")}`.toLowerCase().includes(term))).slice(0, 3);
  }, [data.jobs, searchTerm]);
  const metricItems = [
    { label: "Active projects", value: data.contracts.filter((item) => item.status === "ACTIVE").length, icon: BriefcaseBusiness, tone: "gold" },
    { label: "Completed contracts", value: data.contracts.filter((item) => item.status === "COMPLETED").length, icon: CircleCheckBig, tone: "green" },
    { label: "Client rating", value: data.reviews ? data.rating.toFixed(1) : "—", icon: Star, tone: "purple", detail: data.reviews ? `${data.reviews} reviews` : "No reviews yet" },
    { label: "Pending proposals", value: data.proposals.filter((item) => ["PENDING", "SHORTLISTED"].includes(item.status)).length, icon: ClipboardList, tone: "blue" },
  ];
  const shortcuts = [
    { label: "Browse jobs", description: "Find your next project", icon: Search, section: "Browse Jobs" },
    { label: "My proposals", description: "Track submitted proposals", icon: ClipboardList, section: "My Proposals" },
    { label: "Complete your profile", description: "Show clients what you do", icon: UserRound, section: "My Profile" },
  ];

  return <div className="freelancer-dashboard-home">
    <header className="freelancer-dashboard-welcome"><div><span className="freelancer-dashboard-eyebrow"></span><h1>Welcome back, {displayName}</h1></div><div className="freelancer-dashboard-header-actions"><button type="button" className="freelancer-dashboard-refresh" onClick={loadDashboard} disabled={loading} aria-label="Refresh dashboard"><RefreshCw size={17} className={loading ? "spin" : ""} /></button><button type="button" className="freelancer-dashboard-primary-action" onClick={() => onNavigate("Browse Jobs")}><Search size={18} /> Find work</button></div></header>
    {error && <div className="freelancer-dashboard-error" role="alert">{error}<button type="button" onClick={loadDashboard}>Try again</button></div>}
    {profileCompletion < 100 && <section className="freelancer-dashboard-profile-strength" aria-label="Profile completion"><span className="freelancer-dashboard-profile-strength-icon"><UserRound size={20} /></span><div className="freelancer-dashboard-profile-strength-content"><div className="freelancer-dashboard-profile-strength-heading"><div><span className="freelancer-dashboard-eyebrow">PROFILE STRENGTH</span><h2>Complete your profile to stand out</h2><p>Add your experience, skills, and work samples to help clients choose you.</p></div><strong>{profileCompletion}%</strong></div><div className="freelancer-dashboard-profile-progress" role="progressbar" aria-label="Profile completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={profileCompletion}><span style={{ width: `${profileCompletion}%` }} /></div></div><button type="button" className="freelancer-dashboard-complete-profile" onClick={() => onNavigate("My Profile")}>Complete profile <ArrowRight size={16} /></button></section>}
    <section className="freelancer-dashboard-overview" aria-label="Account overview"><article className="freelancer-dashboard-balance"><div className="freelancer-dashboard-balance-heading"><span className="freelancer-dashboard-icon gold"><Wallet size={20} /></span><span>Confirmed earnings</span></div><strong>{loading ? "—" : `ETB ${data.totalEarnings.toLocaleString()}`}</strong><button type="button" onClick={() => onNavigate("Earnings & Payments")}>View payment records <ArrowRight size={15} /></button></article><div className="freelancer-dashboard-metrics">{metricItems.map(({ label, value, icon: Icon, tone, detail }) => <article className="freelancer-dashboard-metric" key={label}><span className={`freelancer-dashboard-icon ${tone}`}><Icon size={19} /></span><div><strong>{loading ? "—" : value}</strong><span>{label}</span>{detail && <small>{detail}</small>}</div></article>)}</div></section>
    <div className="freelancer-dashboard-section-heading"><div><h2>Work and earnings</h2></div><button type="button" onClick={() => onNavigate("My Contracts")}>View contracts <ArrowRight size={16} /></button></div>
    <div className="freelancer-dashboard-work-grid"><section className="freelancer-dashboard-card freelancer-dashboard-opportunities"><div className="freelancer-dashboard-card-heading"><div><span className="freelancer-dashboard-icon blue"><BriefcaseBusiness size={19} /></span><div><h2>Recent opportunities</h2></div></div><button type="button" onClick={() => onNavigate("Browse Jobs")} aria-label="Browse all jobs"><ArrowRight size={18} /></button></div>{loading ? <div className="freelancer-dashboard-loading"><Loader2 size={20} className="spin" /> Loading opportunities</div> : filteredJobs.length ? <div className="freelancer-dashboard-opportunity-list">{filteredJobs.map((job) => <article className="freelancer-dashboard-opportunity" key={job.id}><div><strong>{job.title}</strong><span>{job.category?.name || "Open project"} · Deadline {new Date(job.deadline).toLocaleDateString("en-ET", { month: "short", day: "numeric" })}</span></div><b>{job.fixedBudget ? `ETB ${Number(job.fixedBudget).toLocaleString()}` : job.hourlyMinRate ? `ETB ${job.hourlyMinRate}–${job.hourlyMaxRate}/hr` : "Budget open"}</b><button type="button" onClick={() => onNavigate("Browse Jobs")} aria-label={`View ${job.title}`}><ArrowRight size={16} /></button></article>)}</div> : <div className="freelancer-dashboard-empty-state"><span className="freelancer-dashboard-empty-icon"><Search size={22} /></span><h3>{searchTerm ? "No matching opportunities" : "No open jobs right now"}</h3><p>{searchTerm ? "Try a different search term or browse all open jobs." : "Check back soon or review your existing proposals."}</p><button type="button" onClick={() => onNavigate("Browse Jobs")}>Browse jobs <ArrowRight size={16} /></button></div>}</section>
      <div className="freelancer-dashboard-side-stack"><section className="freelancer-dashboard-card freelancer-dashboard-earnings"><div className="freelancer-dashboard-card-heading"><div><span className="freelancer-dashboard-icon green"><ChartNoAxesColumnIncreasing size={19} /></span><div><h2>Awaiting payment</h2>s</div></div><button type="button" onClick={() => onNavigate("Earnings & Payments")} aria-label="View earnings"><ArrowRight size={18} /></button></div><strong className="freelancer-dashboard-earnings-amount">{loading ? "—" : `ETB ${pendingPayments.toLocaleString()}`}</strong><p className="freelancer-dashboard-earnings-note">Payments are counted as received only after confirmation.</p></section>
        <section className="freelancer-dashboard-card freelancer-dashboard-shortcuts"><div className="freelancer-dashboard-card-title"><h2>Quick actions</h2></div><div className="freelancer-dashboard-shortcut-list">{shortcuts.map(({ label, description, icon: Icon, section }) => <button type="button" key={section} onClick={() => onNavigate(section)}><span className="freelancer-dashboard-shortcut-icon"><Icon size={17} /></span><span className="freelancer-dashboard-shortcut-copy"><strong>{label}</strong><small>{description}</small></span><ArrowRight size={15} /></button>)}</div></section>
      </div></div>
    <footer className="freelancer-dashboard-footer"><span>© {new Date().getFullYear()} EthioLance</span><span>Connecting Ethiopian talent with opportunities.</span></footer>
  </div>;
}

export default Dashboard;
