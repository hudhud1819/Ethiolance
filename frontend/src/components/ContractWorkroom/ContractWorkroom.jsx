import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, BriefcaseBusiness, CalendarDays, Check, CircleDollarSign, Clock3, FileText, Loader2, MessageCircle, Plus, RefreshCw, ShieldCheck, Upload, Wallet, X, Activity } from "lucide-react";
import { apiRequest } from "../../services/api";
import Messages from "../../pages/sections/Messages";
import "./ContractWorkroom.css";

const tabs = ["Overview", "Messages", "Files", "Milestones", "Payments", "Contract details", "Activity"];
const tabIcons = { Overview: BriefcaseBusiness, Messages: MessageCircle, Files: FileText, Milestones: Clock3, Payments: CircleDollarSign, "Contract details": ShieldCheck, Activity };
const formatDate = (value) => value ? new Date(value).toLocaleDateString("en-ET", { year: "numeric", month: "short", day: "numeric" }) : "Not set";
const money = (value) => `ETB ${Number(value || 0).toLocaleString()}`;
const label = (value = "") => value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function ContractWorkroom({ contractId, onBack }) {
  const [contract, setContract] = useState(null);
  const [activeTab, setActiveTab] = useState("Overview");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitModal, setSubmitModal] = useState(null);
  const [submissionText, setSubmissionText] = useState("");
  const [revisionModal, setRevisionModal] = useState(null);
  const [revisionText, setRevisionText] = useState("");
  const [milestoneModal, setMilestoneModal] = useState(false);
  const [milestoneForm, setMilestoneForm] = useState({ title: "", amount: "", dueDate: "" });
  const [paymentNotice, setPaymentNotice] = useState("");
  const [currentUser, setCurrentUser] = useState({});

  useEffect(() => {
    for (const storage of [localStorage, sessionStorage]) {
      try {
        const user = JSON.parse(storage.getItem("ethioLanceUser") || "null");
        if (user) { setCurrentUser(user); break; }
      } catch { /* check next storage */ }
    }
  }, []);

  const loadContract = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiRequest(`/contracts/${contractId}`);
      setContract(data.contract);
      setError("");
    } catch (loadError) {
      if (!silent) setError(loadError.message || "Unable to load this contract workroom.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [contractId]);

  useEffect(() => { loadContract(); }, [loadContract]);

  const isClient = Number(currentUser.id || currentUser.userId) === contract?.clientId;
  const isFreelancer = Number(currentUser.id || currentUser.userId) === contract?.freelancerId;
  const milestones = contract?.milestones || [];
  const submissions = contract?.workSubmissions || [];
  const payments = useMemo(() => [
    ...(contract?.payment ? [contract.payment] : []),
    ...milestones.map((milestone) => milestone.payment).filter(Boolean),
  ], [contract, milestones]);
  const paidAmount = payments.filter((payment) => payment.status === "COMPLETED").reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const progress = contract?.paymentStructure === "MILESTONE" && milestones.length
    ? Math.round(milestones.filter((item) => ["APPROVED", "PAID"].includes(item.status)).length / milestones.length * 100)
    : contract?.status === "COMPLETED" ? 100 : contract?.status === "ACTIVE" ? 10 : 0;
  const job = contract?.proposal?.job;
  const conversationFilter = useMemo(() => contract && job ? {
    jobId: job.id,
    clientId: contract.clientId,
    freelancerId: contract.freelancerId,
  } : null, [contract, job]);

  const runAction = async (action, successMessage) => {
    setWorking(true); setError(""); setSuccess("");
    try {
      await action();
      setSuccess(successMessage);
      await loadContract(true);
    } catch (actionError) {
      setError(actionError.message || "That action could not be completed.");
    } finally { setWorking(false); }
  };

  const startMilestone = (milestone) => runAction(
    () => apiRequest(`/milestones/${milestone.id}/start`, { method: "PUT" }),
    "Milestone marked as in progress."
  );

  const submitWork = async (event) => {
    event.preventDefault();
    if (!submitModal || !submissionText.trim()) return;
    await runAction(async () => {
      await apiRequest(`/submissions/${contract.id}`, {
        method: "POST",
        body: JSON.stringify({ description: submissionText.trim(), attachments: [], milestoneId: submitModal.id || undefined }),
      });
      setSubmissionText(""); setSubmitModal(null);
    }, "Work submitted for client review.");
  };

  const reviewSubmission = async (event, approve) => {
    event.preventDefault();
    if (!revisionModal) return;
    await runAction(async () => {
      const path = approve ? `/submissions/${revisionModal.id}/approve` : `/submissions/${revisionModal.id}/revision`;
      await apiRequest(path, { method: "PUT", ...(approve ? {} : { body: JSON.stringify({ feedback: revisionText.trim() }) }) });
      setRevisionText(""); setRevisionModal(null);
    }, approve ? "Work approved." : "Revision requested and sent to the freelancer.");
  };

  const addMilestone = async (event) => {
    event.preventDefault();
    await runAction(async () => {
      await apiRequest(`/milestones/${contract.id}`, { method: "POST", body: JSON.stringify(milestoneForm) });
      setMilestoneForm({ title: "", amount: "", dueDate: "" }); setMilestoneModal(false);
    }, "Milestone added to the contract.");
  };

  const initiatePayment = async (target, id) => {
    await runAction(async () => {
      const data = await apiRequest(target === "contract" ? `/payments/contract/${id}` : `/payments/milestone/${id}`, { method: "POST" });
      if (!data.checkoutUrl) throw new Error("Payment checkout is not available right now.");
      setPaymentNotice("Opening secure payment checkout…");
      window.location.assign(data.checkoutUrl);
    }, "Payment checkout is ready.");
  };

  if (loading) return <main className="contract-workroom-loading"><Loader2 className="spin" size={28} /><span>Opening your Workroom…</span></main>;
  if (!contract) return <main className="contract-workroom-page"><button className="workroom-back" onClick={onBack}><ArrowLeft size={16} /> Back to contracts</button><p className="workroom-error">{error || "Contract not found."}</p></main>;

  const recentActivity = [
    { label: "Contract created", date: contract.createdAt, icon: BriefcaseBusiness },
    ...(contract.startDate ? [{ label: "Contract started", date: contract.startDate, icon: Check }] : []),
    ...milestones.map((item) => ({ label: `Milestone ${label(item.status).toLowerCase()}: ${item.title}`, date: item.updatedAt, icon: Clock3 })),
    ...submissions.map((item) => ({ label: `Work ${label(item.status).toLowerCase()}`, date: item.submittedAt, icon: Upload })),
    ...payments.filter((item) => item.status === "COMPLETED").map((item) => ({ label: `Payment completed · ${money(item.amount)}`, date: item.updatedAt, icon: Wallet })),
  ].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  const submissionFor = (milestoneId) => submissions.filter((item) => item.milestoneId === milestoneId).sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt))[0];

  return <main className="contract-workroom-page">
    <header className="workroom-topbar"><button type="button" className="workroom-back" onClick={onBack}><ArrowLeft size={16} /> My Contracts</button><button type="button" className="workroom-refresh" onClick={() => loadContract()} disabled={loading}><RefreshCw size={16} /> Refresh</button></header>
    <section className="workroom-hero"><div className="workroom-hero-icon"><BriefcaseBusiness size={22} /></div><div className="workroom-hero-copy"><span>CONTRACT WORKROOM · #{contract.id}</span><h1>{job?.title || "Project workroom"}</h1><p>{contract.paymentStructure === "SINGLE" ? "Fixed price" : "Milestone based"} project <i>·</i> {label(contract.status)}</p></div><span className={`workroom-status ${String(contract.status).toLowerCase()}`}>{label(contract.status)}</span></section>
    {(error || success) && <div className={error ? "workroom-error" : "workroom-success"} role={error ? "alert" : "status"}>{error || success}<button type="button" onClick={() => { setError(""); setSuccess(""); }} aria-label="Dismiss"><X size={15} /></button></div>}
    <nav className="workroom-tabs" aria-label="Workroom sections" role="tablist">{tabs.map((tab) => { const Icon = tabIcons[tab]; return <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} className={activeTab === tab ? "active" : ""} onClick={() => setActiveTab(tab)}><Icon size={15} />{tab}</button>; })}</nav>

    {activeTab === "Overview" && <div className="workroom-content">
      <section className="workroom-overview-grid"><article className="workroom-panel workroom-project-panel"><div className="workroom-panel-heading"><div><span>PROJECT OVERVIEW</span><h2>{job?.title || "Project"}</h2></div><ShieldCheck size={20} /></div><p className="workroom-description">{job?.description || "No project description was provided."}</p><div className="workroom-participants"><div><span>CLIENT</span><strong>{contract.client?.firstName} {contract.client?.lastName}</strong></div><div><span>FREELANCER</span><strong>{contract.freelancer?.firstName} {contract.freelancer?.lastName}</strong></div></div></article>
        <article className="workroom-panel workroom-budget-panel"><span>CONTRACT BUDGET</span><strong>{money(contract.totalAmount)}</strong><small>{contract.paymentStructure === "SINGLE" ? "Single payment" : "Milestone payments"}</small><div className="workroom-budget-progress"><div><span>Project progress</span><strong>{progress}%</strong></div><i><b style={{ width: `${progress}%` }} /></i></div><div className="workroom-overview-dates"><span><CalendarDays size={15} /> Started {formatDate(contract.startDate)}</span><span><Clock3 size={15} /> Due {formatDate(contract.dueDate || job?.deadline)}</span></div></article></section>
      <section className="workroom-panel workroom-milestone-preview"><div className="workroom-panel-heading"><div><span>PROJECT STAGES</span><h2>Milestone progress</h2></div><button type="button" className="workroom-text-action" onClick={() => setActiveTab("Milestones")}>View all <ArrowLeft size={14} /></button></div>{milestones.length ? <div className="workroom-progress-list">{milestones.slice(0, 3).map((item, index) => <div className="workroom-progress-row" key={item.id}><span className={`workroom-step ${["APPROVED", "PAID"].includes(item.status) ? "done" : ""}`}>{["APPROVED", "PAID"].includes(item.status) ? <Check size={14} /> : index + 1}</span><div><strong>{item.title}</strong><small>{label(item.status)} · {money(item.amount)}</small></div><span>{formatDate(item.dueDate)}</span></div>)}</div> : <p className="workroom-muted">No milestones are attached to this contract.</p>}</section>
      <section className="workroom-panel workroom-recent-panel"><div className="workroom-panel-heading"><div><span>PROJECT HISTORY</span><h2>Recent activity</h2></div><button type="button" className="workroom-text-action" onClick={() => setActiveTab("Activity")}>See activity</button></div>{recentActivity.slice(0, 4).map((item, index) => <div className="workroom-activity-row" key={`${item.label}-${index}`}><item.icon size={16} /><span>{item.label}</span><time>{formatDate(item.date)}</time></div>)}</section>
    </div>}

    {activeTab === "Contract details" && <section className="workroom-panel workroom-details-panel"><div className="workroom-panel-heading"><div><span>SHARED AGREEMENT</span><h2>Contract details</h2></div><FileText size={20} /></div><div className="workroom-detail-grid"><div><span>Contract ID</span><strong>#{contract.id}</strong></div><div><span>Project</span><strong>{job?.title || "Project"}</strong></div><div><span>Contract type</span><strong>{contract.paymentStructure === "SINGLE" ? "Fixed price · Single payment" : "Fixed price · Milestone payments"}</strong></div><div><span>Agreed amount</span><strong>{money(contract.totalAmount)}</strong></div><div><span>Start date</span><strong>{formatDate(contract.startDate)}</strong></div><div><span>Expected completion</span><strong>{formatDate(contract.dueDate || job?.deadline)}</strong></div><div><span>Client</span><strong>{contract.client?.firstName} {contract.client?.lastName}</strong></div><div><span>Freelancer</span><strong>{contract.freelancer?.firstName} {contract.freelancer?.lastName}</strong></div><div><span>Status</span><strong>{label(contract.status)}</strong></div></div><div className="workroom-agreement-note"><ShieldCheck size={17} /><p>These details reflect the current contract record. Agreed terms should be changed only through an explicit agreement between both parties.</p></div>{job?.description && <div className="workroom-terms"><h3>Project scope</h3><p>{job.description}</p></div>}</section>}

    {activeTab === "Messages" && <Messages contractFilter={conversationFilter} />}

    {activeTab === "Files" && <section className="workroom-panel"><div className="workroom-panel-heading"><div><span>SHARED PROJECT FILES</span><h2>Files</h2></div><FileText size={20} /></div><p className="workroom-muted">Project attachments and submitted deliverables are listed here. Files shared in chat are separate from official milestone submissions.</p>{(job?.attachments || []).map((url, index) => <a className="workroom-file-row" key={`job-${index}`} href={url} target="_blank" rel="noreferrer"><FileText size={17} /><span>Project attachment {index + 1}</span><small>Project brief</small></a>)}{submissions.flatMap((item) => (item.attachments || []).map((url, index) => <a className="workroom-file-row" key={`${item.id}-${index}`} href={url} target="_blank" rel="noreferrer"><FileText size={17} /><span>Deliverable · {item.milestoneId ? milestones.find((m) => m.id === item.milestoneId)?.title || "Milestone" : "Final work"}</span><small>{formatDate(item.submittedAt)}</small></a>))}{!job?.attachments?.length && !submissions.some((item) => item.attachments?.length) && <div className="workroom-blank-state"><FileText size={24} /><strong>No project files yet</strong><p>Files attached to the project or official submissions will appear here.</p></div>}</section>}

    {activeTab === "Milestones" && <section className="workroom-panel"><div className="workroom-panel-heading"><div><span>DELIVERABLES AND REVIEWS</span><h2>{contract.paymentStructure === "SINGLE" ? "Final delivery" : "Milestones"}</h2></div>{isClient && contract.status === "ACTIVE" && contract.paymentStructure === "MILESTONE" && <button type="button" className="workroom-primary-button" onClick={() => setMilestoneModal(true)}><Plus size={16} /> Add milestone</button>}</div>{contract.paymentStructure === "SINGLE" ? (() => { const submission = submissionFor(null); return <article className="workroom-milestone-card"><div className="workroom-milestone-card-top"><div><span className="workroom-milestone-index">FIXED-PRICE DELIVERY</span><h3>Project completion</h3></div><span className={`workroom-status ${String(submission?.status || contract.status).toLowerCase()}`}>{label(submission?.status || contract.status)}</span></div><div className="workroom-milestone-meta"><span><Wallet size={15} /> {money(contract.totalAmount)}</span><span><CalendarDays size={15} /> Due {formatDate(contract.dueDate || job?.deadline)}</span></div>{submission && <div className="workroom-submission"><div><strong>Latest submission</strong><span>{label(submission.status)} · {formatDate(submission.submittedAt)}</span></div><p>{submission.description}</p>{submission.feedback && <p className="workroom-feedback"><b>Revision feedback:</b> {submission.feedback}</p>}{(submission.attachments || []).map((url, index) => <a key={index} href={url} target="_blank" rel="noreferrer">View attachment {index + 1}</a>)}{isClient && submission.status === "SUBMITTED" && <div className="workroom-action-row"><button type="button" className="workroom-primary-button" onClick={() => runAction(() => apiRequest(`/submissions/${submission.id}/approve`, { method: "PUT" }), "Work approved. Contract marked complete.")} disabled={working}><Check size={15} /> Approve work</button><button type="button" className="workroom-secondary-button" onClick={() => { setRevisionModal(submission); setRevisionText(""); }}>Request revision</button></div>}</div>}{isFreelancer && contract.status === "ACTIVE" && (!submission || submission.status === "REVISION_REQUESTED") && <div className="workroom-action-row"><button type="button" className="workroom-primary-button" onClick={() => { setSubmitModal({ id: null, title: "final delivery" }); setSubmissionText(""); }}><Upload size={15} /> Submit final work</button></div>}</article>; })() : milestones.length ? <div className="workroom-milestone-list">{milestones.map((item) => { const latestSubmission = submissionFor(item.id); return <article className="workroom-milestone-card" key={item.id}><div className="workroom-milestone-card-top"><div><span className="workroom-milestone-index">MILESTONE</span><h3>{item.title}</h3></div><span className={`workroom-status ${String(item.status).toLowerCase()}`}>{label(item.status)}</span></div><div className="workroom-milestone-meta"><span><Wallet size={15} /> {money(item.amount)}</span><span><CalendarDays size={15} /> Due {formatDate(item.dueDate)}</span></div>{latestSubmission && <div className="workroom-submission"><div><strong>Latest submission</strong><span>{label(latestSubmission.status)} · {formatDate(latestSubmission.submittedAt)}</span></div><p>{latestSubmission.description}</p>{latestSubmission.feedback && <p className="workroom-feedback"><b>Revision feedback:</b> {latestSubmission.feedback}</p>}{(latestSubmission.attachments || []).map((url, index) => <a key={index} href={url} target="_blank" rel="noreferrer">View attachment {index + 1}</a>)}{isClient && latestSubmission.status === "SUBMITTED" && <div className="workroom-action-row"><button type="button" className="workroom-primary-button" onClick={() => runAction(() => apiRequest(`/submissions/${latestSubmission.id}/approve`, { method: "PUT" }), "Submission approved.")} disabled={working}><Check size={15} /> Approve work</button><button type="button" className="workroom-secondary-button" onClick={() => { setRevisionModal(latestSubmission); setRevisionText(""); }}>Request revision</button></div>}</div>}{isFreelancer && contract.status === "ACTIVE" && <div className="workroom-action-row">{item.status === "PENDING" && <button type="button" className="workroom-secondary-button" onClick={() => startMilestone(item)} disabled={working}>Start milestone</button>}{["IN_PROGRESS", "DELIVERED"].includes(item.status) && (!latestSubmission || latestSubmission.status === "REVISION_REQUESTED") && <button type="button" className="workroom-primary-button" onClick={() => { setSubmitModal(item); setSubmissionText(""); }}><Upload size={15} /> Submit work</button>}{latestSubmission?.status === "REVISION_REQUESTED" && <span className="workroom-inline-hint">A revision is requested. Submit an updated version when ready.</span>}</div>}</article>; })}</div> : <div className="workroom-blank-state"><Clock3 size={24} /><strong>No milestones defined</strong><p>The contract has no milestone schedule.</p></div>}</section>}

    {activeTab === "Payments" && <section className="workroom-panel"><div className="workroom-panel-heading"><div><span>PAYMENT RECORDS</span><h2>Payments</h2></div><CircleDollarSign size={20} /></div><div className="workroom-payment-summary"><div><span>Total contract</span><strong>{money(contract.totalAmount)}</strong></div><div><span>Paid</span><strong>{money(paidAmount)}</strong></div><div><span>Remaining</span><strong>{money(Math.max(0, Number(contract.totalAmount || 0) - paidAmount))}</strong></div></div>{contract.paymentStructure === "SINGLE" && <div className="workroom-payment-record"><span>Single payment</span><strong className={`workroom-payment-status ${contract.payment?.status?.toLowerCase() || "unpaid"}`}>{label(contract.payment?.status || "UNPAID")}</strong><span>{contract.payment ? money(contract.payment.amount) : money(contract.totalAmount)}</span>{isClient && contract.status === "COMPLETED" && contract.payment?.status !== "COMPLETED" && <button type="button" className="workroom-primary-button" onClick={() => initiatePayment("contract", contract.id)} disabled={working}>Pay securely</button>}</div>}{contract.paymentStructure === "MILESTONE" && milestones.map((item) => <div className="workroom-payment-record" key={item.id}><span>{item.title}</span><strong className={`workroom-payment-status ${(item.payment?.status || item.status).toLowerCase()}`}>{label(item.payment?.status || item.status)}</strong><span>{money(item.amount)}</span>{isClient && item.status === "APPROVED" && item.payment?.status !== "COMPLETED" && <button type="button" className="workroom-primary-button" onClick={() => initiatePayment("milestone", item.id)} disabled={working}>Pay milestone</button>}</div>)}<p className="workroom-muted workroom-payment-footnote">Payment is counted as complete only after the payment provider confirms the transaction.</p>{paymentNotice && <p role="status">{paymentNotice}</p>}</section>}

    {activeTab === "Activity" && <section className="workroom-panel"><div className="workroom-panel-heading"><div><span>CHRONOLOGICAL PROJECT HISTORY</span><h2>Activity</h2></div><Clock3 size={20} /></div>{recentActivity.map((item, index) => <div className="workroom-activity-row full" key={`${item.label}-${index}`}><item.icon size={17} /><span>{item.label}</span><time>{formatDate(item.date)}</time></div>)}</section>}

    {submitModal && <div className="workroom-modal-overlay" onClick={() => setSubmitModal(null)}><form className="workroom-modal" onSubmit={submitWork} onClick={(event) => event.stopPropagation()}><button type="button" className="workroom-modal-close" onClick={() => setSubmitModal(null)} aria-label="Close"><X size={18} /></button><span>OFFICIAL DELIVERABLE</span><h2>Submit {submitModal.title || "completed work"}</h2><p>This submission will be sent to the client for review. Files shared in messages do not count as official submissions.</p><label>Delivery notes<textarea value={submissionText} onChange={(event) => setSubmissionText(event.target.value)} required rows={5} placeholder="Describe the work you completed and any important notes…" /></label><button className="workroom-primary-button" type="submit" disabled={working || !submissionText.trim()}><Upload size={15} /> Submit for review</button></form></div>}
    {revisionModal && <div className="workroom-modal-overlay" onClick={() => setRevisionModal(null)}><form className="workroom-modal" onSubmit={(event) => reviewSubmission(event, false)} onClick={(event) => event.stopPropagation()}><button type="button" className="workroom-modal-close" onClick={() => setRevisionModal(null)} aria-label="Close"><X size={18} /></button><span>CLIENT REVIEW</span><h2>Request a revision</h2><p>Give clear feedback so the freelancer knows what needs to change.</p><label>Revision notes<textarea value={revisionText} onChange={(event) => setRevisionText(event.target.value)} required rows={5} placeholder="Describe the changes you need…" /></label><button className="workroom-primary-button" type="submit" disabled={working || !revisionText.trim()}>Send revision request</button></form></div>}
    {milestoneModal && <div className="workroom-modal-overlay" onClick={() => setMilestoneModal(false)}><form className="workroom-modal" onSubmit={addMilestone} onClick={(event) => event.stopPropagation()}><button type="button" className="workroom-modal-close" onClick={() => setMilestoneModal(false)} aria-label="Close"><X size={18} /></button><span>AGREED PROJECT STAGE</span><h2>Add a milestone</h2><label>Milestone title<input required value={milestoneForm.title} onChange={(event) => setMilestoneForm((value) => ({ ...value, title: event.target.value }))} /></label><div className="workroom-modal-fields"><label>Amount (ETB)<input type="number" min="1" step="0.01" required value={milestoneForm.amount} onChange={(event) => setMilestoneForm((value) => ({ ...value, amount: event.target.value }))} /></label><label>Due date<input type="date" required value={milestoneForm.dueDate} onChange={(event) => setMilestoneForm((value) => ({ ...value, dueDate: event.target.value }))} /></label></div><button className="workroom-primary-button" type="submit" disabled={working}><Plus size={15} /> Add milestone</button></form></div>}
  </main>;
}
