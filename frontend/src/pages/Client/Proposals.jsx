import { useEffect, useState, useCallback, useMemo } from "react";

import {
  FileText,
  Eye,
  CheckCircle,
  Clock,
  Filter,
  BriefcaseBusiness,
  Loader2,
  Plus,
  RefreshCw,
  X,
  Trash2,
  AlertCircle,
  MessageCircle,
} from "lucide-react";

import "./Proposals.css";
import PublicProfileModal from "../../components/PublicProfileModal/PublicProfileModal";
import ProfileAvatar from "../../components/ProfileAvatar/ProfileAvatar";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");

const TOKEN_KEY = "ethioLanceToken";

function getAuthToken() {
  return (
    localStorage.getItem(TOKEN_KEY) ||
    sessionStorage.getItem(TOKEN_KEY)
  );
}

function getClientUserId() {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      const user = JSON.parse(storage.getItem("ethioLanceUser") || "null");
      if (user?.id || user?.userId) return user.id || user.userId;
    } catch {
      // Check the other storage area.
    }
  }

  return "anonymous";
}

function getCurrentUserId() {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      const user = JSON.parse(storage.getItem("ethioLanceUser") || "null");
      if (user?.id || user?.userId) return user.id || user.userId;
    } catch {
      // Try the other storage location.
    }
  }

  return null;
}

function getDefaultDueDate(days = 1) {
  const date = new Date();
  date.setDate(date.getDate() + Math.max(1, Number(days) || 1));
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Read API responses safely
async function readResponse(response) {
  const text = await response.text();

  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(
      data.message || `Request failed with status ${response.status}`
    );
  }

  return data;
}

// Extract arrays from different API response structures
function extractArray(data, key) {
  if (Array.isArray(data)) return data;

  if (Array.isArray(data?.[key])) return data[key];

  if (Array.isArray(data?.data?.[key])) return data.data[key];

  return [];
}

// Get freelancer name
function getFreelancerName(proposal) {
  const freelancer =
    proposal.freelancer ||
    proposal.user ||
    proposal.applicant ||
    {};

  const user = freelancer.user || {};

  const firstName =
    freelancer.firstName || user.firstName || "";

  const lastName =
    freelancer.lastName || user.lastName || "";

  const fullName = `${firstName} ${lastName}`.trim();

  return (
    fullName ||
    freelancer.name ||
    freelancer.fullName ||
    user.name ||
    "Freelancer"
  );
}

// Normalize proposal information
function normalizeProposal(proposal, job) {
  return {
    ...proposal,

    id: proposal.id,

    jobId: proposal.jobId ?? job.id,

    freelancer: getFreelancerName(proposal),

    title:
      proposal.job?.title ||
      job.title ||
      "Untitled Job",

    bidAmount: Number(
      proposal.bidAmount ??
      proposal.proposedBudget ??
      0
    ),

    deliveryTime:
      proposal.deliveryTime ??
      proposal.deliveryDays ??
      "",

    coverLetter:
      proposal.coverLetter || "",

    status: String(
      proposal.status || "PENDING"
    ).toUpperCase(),

    date:
      proposal.createdAt ||
      proposal.submittedAt ||
      null,
  };
}

export default function Proposals({ changePage }) {
  const [proposals, setProposals] = useState([]);
  const [filter, setFilter] = useState("ALL");
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [contractProposal, setContractProposal] = useState(null);
  const [contractForm, setContractForm] = useState({
    paymentStructure: "SINGLE",
    totalAmount: "",
    dueDate: "",
    milestones: [],
  });
  const [contractError, setContractError] = useState("");

  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState(null);
  const [messagingId, setMessagingId] = useState(null);
  const [profileUserId, setProfileUserId] = useState(null);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  // Fetch proposals using existing backend endpoints
  const fetchProposals = useCallback(async () => {
    setLoading(true);
    setError("");
    setActionMessage("");

    try {
      const token = getAuthToken();

      if (!token) {
        throw new Error(
          "Authentication required. Please log in again."
        );
      }

      // STEP 1: Fetch jobs
      const jobsResponse = await fetch(
        `${API_BASE_URL}/api/jobs`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      const jobsData = await readResponse(jobsResponse);

      const jobs = extractArray(jobsData, "jobs");
      const currentClientId = getClientUserId();
      const clientJobs = jobs.filter(
        (job) => String(job.client?.id) === String(currentClientId)
      );

      if (clientJobs.length === 0) {
        setProposals([]);
        return;
      }

      // STEP 2: Request proposals for each job.
      // The backend checks whether the logged-in client owns each job.
      // A 403 for another client's job should not stop other requests.
      const results = await Promise.allSettled(
        clientJobs.map(async (job) => {
          if (!job.id) return [];

          const response = await fetch(
            `${API_BASE_URL}/api/proposals/job/${job.id}`,
            {
              method: "GET",
              headers: {
                Authorization: `Bearer ${token}`,
                Accept: "application/json",
              },
            }
          );

          const data = await readResponse(response);

          const jobProposals = extractArray(
            data,
            "proposals"
          );

          return jobProposals.map((proposal) =>
            normalizeProposal(proposal, job)
          );
        })
      );

      // STEP 3: Combine successful requests
      const allProposals = [];

      const requestErrors = [];

      results.forEach((result) => {
        if (result.status === "fulfilled") {
          allProposals.push(...result.value);
        } else {
          requestErrors.push(result.reason);
          console.error(
            "Individual proposal request failed:",
            result.reason
          );
        }
      });

      // STEP 4: Remove duplicate proposals
      const uniqueProposals = Array.from(
        new Map(
          allProposals
            .filter((proposal) => proposal.id != null)
            .map((proposal) => [
              String(proposal.id),
              proposal,
            ])
        ).values()
      );

      // STEP 5: Sort newest first
      uniqueProposals.sort(
        (a, b) =>
          new Date(b.date || 0).getTime() -
          new Date(a.date || 0).getTime()
      );

      setProposals(uniqueProposals);

      // Show an error only if every request failed
      if (
        results.length > 0 &&
        requestErrors.length === results.length
      ) {
        throw requestErrors[0];
      }

    } catch (err) {
      console.error("Fetch Proposals Error:", err);

      setError(
        err.message || "Unable to fetch proposals."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProposals();
  }, [fetchProposals]);

  const handleAcceptProposal = (proposal) => {
    const dueDate = getDefaultDueDate(proposal.deliveryTime);
    const bidAmount = String(proposal.bidAmount || "");
    setSelectedProposal(null);
    setContractProposal(proposal);
    setContractError("");
    setContractForm({
      paymentStructure: "SINGLE",
      totalAmount: bidAmount,
      dueDate,
      milestones: [{ title: "Project delivery", amount: bidAmount, dueDate }],
    });
  };

  const handleMessageFreelancer = async (proposal) => {
    const token = getAuthToken();
    if (!token) { setError("Please log in again to message this freelancer."); return; }
    setMessagingId(proposal.id);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/messages/conversations`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ freelancerId: Number(proposal.freelancerId), jobId: Number(proposal.jobId) }),
      });
      await readResponse(response);
      changePage?.("Messages");
    } catch (messageError) {
      setError(messageError.message || "Unable to start this conversation.");
    } finally {
      setMessagingId(null);
    }
  };

  const updateMilestone = (index, field, value) => {
    setContractForm((previous) => ({
      ...previous,
      milestones: previous.milestones.map((milestone, milestoneIndex) =>
        milestoneIndex === index ? { ...milestone, [field]: value } : milestone
      ),
    }));
  };

  const submitContractOffer = async (event) => {
    event.preventDefault();
    if (!contractProposal) return;

    const token = getAuthToken();
    if (!token) {
      setContractError("Authentication required. Please log in again.");
      return;
    }

    const isMilestone = contractForm.paymentStructure === "MILESTONE";
    const totalAmount = isMilestone
      ? contractForm.milestones.reduce((sum, milestone) => sum + Number(milestone.amount || 0), 0)
      : Number(contractForm.totalAmount);

    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      setContractError("Enter a valid contract amount greater than zero.");
      return;
    }

    if (isMilestone && Math.abs(totalAmount - Number(contractProposal.bidAmount)) > 0.01) {
      setContractError("Milestone amounts must add up to the freelancer's proposed bid.");
      return;
    }

    let requestTerms;
    if (isMilestone) {
      if (!contractForm.milestones.length || contractForm.milestones.some((milestone) =>
        !milestone.title.trim() ||
        !Number.isFinite(Number(milestone.amount)) ||
        Number(milestone.amount) <= 0 ||
        !milestone.dueDate ||
        Number.isNaN(new Date(milestone.dueDate).getTime())
      )) {
        setContractError("Each milestone needs a title, positive amount, and due date.");
        return;
      }

      requestTerms = {
        paymentStructure: "MILESTONE",
        totalAmount,
        milestones: contractForm.milestones.map((milestone) => ({
          title: milestone.title.trim(),
          amount: Number(milestone.amount),
          dueDate: new Date(`${milestone.dueDate}T23:59:59`).toISOString(),
        })),
      };
    } else {
      if (!contractForm.dueDate || Number.isNaN(new Date(contractForm.dueDate).getTime())) {
        setContractError("Choose a valid final delivery date.");
        return;
      }

      requestTerms = {
        paymentStructure: "SINGLE",
        totalAmount,
        dueDate: new Date(`${contractForm.dueDate}T23:59:59`).toISOString(),
      };
    }

    setAcceptingId(contractProposal.id);
    setContractError("");
    setError("");
    setActionMessage("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/proposals/${contractProposal.id}/accept`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestTerms),
        }
      );

      const data = await readResponse(response);
      const createdContract = data.data?.contract;

      if (createdContract?.id) {
        const storageKey = `ethioLanceContracts:${getCurrentUserId()}`;
        let savedContracts = [];
        try {
          const stored = JSON.parse(localStorage.getItem(storageKey) || "[]");
          savedContracts = Array.isArray(stored) ? stored : [];
        } catch {
          savedContracts = [];
        }

        localStorage.setItem(storageKey, JSON.stringify([
          {
            ...createdContract,
            jobId: contractProposal.jobId,
            jobTitle: contractProposal.title,
            freelancerName: contractProposal.freelancer,
            deliveryTime: contractProposal.deliveryTime,
          },
          ...savedContracts.filter((item) => String(item.id) !== String(createdContract.id)),
        ]));
      }

      setSelectedProposal(null);
      setContractProposal(null);
      await fetchProposals();
      setActionMessage(data.message || "Contract offer sent successfully.");
    } catch (err) {
      console.error("Create contract offer error:", err);
      setContractError(err.message || "Failed to send the contract offer.");
    } finally {
      setAcceptingId(null);
    }
  };

  // Filter proposals
  const filteredProposals = useMemo(() => {
    return filter === "ALL"
      ? proposals
      : proposals.filter(
          (proposal) => proposal.status === filter
        );
  }, [proposals, filter]);

  // Statistics
  const stats = useMemo(
    () => ({
      total: proposals.length,

      pending: proposals.filter(
        (p) => p.status === "PENDING"
      ).length,

      accepted: proposals.filter(
        (p) => p.status === "ACCEPTED"
      ).length,

      rejected: proposals.filter(
        (p) => p.status === "REJECTED"
      ).length,
    }),
    [proposals]
  );

  // Date formatting
  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
      return "Date unavailable";
    }

    return parsed.toLocaleDateString("en-ET", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  // Status formatting
  const formatStatus = (status) => {
    if (!status) return "Unknown";

    return (
      status.charAt(0) +
      status.slice(1).toLowerCase()
    );
  };

  return (
    <div className="ethio-proposals">

      {/* PAGE HEADING */}
      <div className="ethio-proposals-heading">
        <div>
          <h1>Proposals</h1>

          
        </div>

        <button
          type="button"
          onClick={fetchProposals}
          disabled={loading}
          title="Refresh proposals"
        >
          <RefreshCw
            size={18}
            className={loading ? "spin" : ""}
          />
        </button>
      </div>

      {/* SUCCESS MESSAGE */}
      {actionMessage && (
        <div className="ethio-proposals-success">
          <CheckCircle size={18} />
          {actionMessage}
        </div>
      )}

      {/* ERROR MESSAGE */}
      {error && (
        <div className="ethio-proposals-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* STATISTICS */}
      <div className="ethio-proposals-stats">

        <div className="ethio-proposal-stat">
          <FileText size={23} />
          <div>
            <span>Total Proposals</span>
            <h3>{stats.total}</h3>
          </div>
        </div>

        <div className="ethio-proposal-stat">
          <Clock size={23} />
          <div>
            <span>Pending</span>
            <h3>{stats.pending}</h3>
          </div>
        </div>

        <div className="ethio-proposal-stat">
          <CheckCircle size={23} />
          <div>
            <span>Accepted</span>
            <h3>{stats.accepted}</h3>
          </div>
        </div>

        <div className="ethio-proposal-stat">
          <FileText size={23} />
          <div>
            <span>Rejected</span>
            <h3>{stats.rejected}</h3>
          </div>
        </div>

      </div>

      {/* PROPOSAL LIST HEADER */}
      <div className="ethio-proposals-list-heading">
        <h2>Received Proposals</h2>

        <div className="ethio-proposals-filter">
          <Filter size={17} />

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="ALL">All Proposals</option>
            <option value="PENDING">Pending</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      {/* LOADING */}
      {loading && (
        <div className="ethio-proposals-empty">
          <Loader2 size={35} className="spin" />
          <h3>Loading proposals...</h3>
          <p>Fetching proposals submitted to your jobs.</p>
        </div>
      )}

      {/* ERROR STATE */}
      {!loading && error && proposals.length === 0 && (
        <div className="ethio-proposals-empty">
          <AlertCircle size={42} />

          <h3>Unable to load proposals</h3>

          <p>{error}</p>

          <button
            type="button"
            onClick={fetchProposals}
          >
            <RefreshCw size={16} />
            Try Again
          </button>
        </div>
      )}

      {/* PROPOSAL LIST */}
      {!loading && !error && (
        <div className="ethio-proposals-list">

          {filteredProposals.length > 0 ? (
            filteredProposals.map((proposal) => (
              <div
                className="ethio-proposal-card"
                key={proposal.id}
              >

                {/* FREELANCER */}
                <div className="ethio-proposal-top">

                  <div className="ethio-proposal-freelancer">
                    <button type="button" className="ethio-proposal-avatar profile-trigger" onClick={() => setProfileUserId(proposal.freelancerId)} aria-label={`View ${proposal.freelancer}'s profile`}>
                      <ProfileAvatar userId={proposal.freelancerId} name={proposal.freelancer} imageUrl={proposal.freelancerProfileImageUrl || proposal.freelancerProfile?.profileImageUrl} />
                    </button>

                    <div>
                      <h3>{proposal.freelancer}</h3>
                      <span>Freelancer</span>
                    </div>
                  </div>

                  <span
                    className={`ethio-proposal-status ${proposal.status.toLowerCase()}`}
                  >
                    {formatStatus(proposal.status)}
                  </span>

                </div>

                {/* JOB */}
                <div className="ethio-proposal-job">
                  <BriefcaseBusiness size={17} />
                  <span>{proposal.title}</span>
                </div>

                {/* DETAILS */}
                <div className="ethio-proposal-details">

                  <div>
                    <span>Proposed Budget</span>
                    <strong>
                      {proposal.bidAmount.toLocaleString()} ETB
                    </strong>
                  </div>

                  <div>
                    <span>Delivery Time</span>
                    <strong>
                      {proposal.deliveryTime
                        ? `${proposal.deliveryTime} days`
                        : "Not specified"}
                    </strong>
                  </div>

                  <div>
                    <span>Submitted</span>
                    <strong>
                      {formatDate(proposal.date)}
                    </strong>
                  </div>

                </div>

                {/* ACTIONS */}
                <div className="ethio-proposal-actions">

                  <button
                    type="button"
                    className="ethio-proposal-view"
                    onClick={() =>
                      setSelectedProposal(proposal)
                    }
                  >
                    <Eye size={16} />
                    View Proposal
                  </button>

                  <button
                    type="button"
                    className="ethio-proposal-view"
                    onClick={() => handleMessageFreelancer(proposal)}
                    disabled={messagingId !== null}
                  >
                    {String(messagingId) === String(proposal.id) ? <Loader2 size={16} className="spin" /> : <MessageCircle size={16} />}
                    Message freelancer
                  </button>

                  {["PENDING", "SHORTLISTED"].includes(proposal.status) && (
                    <button
                      type="button"
                      className="ethio-proposal-accept"
                      onClick={() =>
                        handleAcceptProposal(proposal)
                      }
                      disabled={acceptingId !== null}
                    >
                      {String(acceptingId) === String(proposal.id) ? (
                        <Loader2
                          size={16}
                          className="spin"
                        />
                      ) : (
                        <CheckCircle size={16} />
                      )}

                      {String(acceptingId) === String(proposal.id)
                        ? "Accepting..."
                        : "Create contract offer"}
                    </button>
                  )}

                </div>

              </div>
            ))
          ) : (
            <div className="ethio-proposals-empty">
              <FileText size={42} />

              <h3>No proposals found</h3>

              <p>
                {filter === "ALL"
                  ? "No freelancers have submitted proposals for your jobs yet."
                  : `There are no ${filter.toLowerCase()} proposals.`}
              </p>

              <button
                type="button"
                onClick={() => changePage?.("My Jobs")}
              >
                View My Jobs
              </button>
            </div>
          )}

        </div>
      )}

      {/* CONTRACT OFFER FORM */}
      {contractProposal && (
        <div
          className="ethio-proposal-modal-overlay"
          onClick={() => !acceptingId && setContractProposal(null)}
        >
          <form
            className="ethio-proposal-modal ethio-contract-offer-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="contract-offer-title"
            onClick={(event) => event.stopPropagation()}
            onSubmit={submitContractOffer}
          >
            <button
              type="button"
              className="ethio-proposal-modal-close"
              onClick={() => setContractProposal(null)}
              disabled={acceptingId !== null}
              aria-label="Close contract form"
            >
              <X size={20} />
            </button>

            <h2 id="contract-offer-title">Prepare contract offer</h2>
            <p className="ethio-contract-offer-summary">
              {contractProposal.title} · {contractProposal.freelancer}
            </p>

            <label className="ethio-contract-field">
              Payment structure
              <select
                value={contractForm.paymentStructure}
                onChange={(event) => setContractForm((previous) => ({
                  ...previous,
                  paymentStructure: event.target.value,
                }))}
                disabled={acceptingId !== null}
              >
                <option value="SINGLE">Single payment</option>
                <option value="MILESTONE">Milestone payments</option>
              </select>
            </label>

            {contractForm.paymentStructure === "SINGLE" ? (
              <div className="ethio-contract-form-grid">
                <label className="ethio-contract-field">
                  Total contract amount (ETB)
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={contractForm.totalAmount}
                    readOnly
                    required
                    disabled={acceptingId !== null}
                  />
                  <small>Set from the freelancer’s proposal so both sides see the same amount.</small>
                </label>
                <label className="ethio-contract-field">
                  Final delivery date
                  <input
                    type="date"
                    value={contractForm.dueDate}
                    onChange={(event) => setContractForm((previous) => ({
                      ...previous,
                      dueDate: event.target.value,
                    }))}
                    required
                    disabled={acceptingId !== null}
                  />
                </label>
              </div>
            ) : (
              <>
                <div className="ethio-contract-milestones-heading">
                  <strong>Milestones</strong>
                  <span>
                    ETB {contractForm.milestones.reduce((sum, item) => sum + Number(item.amount || 0), 0).toLocaleString()} / {contractProposal.bidAmount.toLocaleString()}
                  </span>
                </div>
                <p className="ethio-contract-total-note">Milestone amounts must add up to the freelancer’s proposed bid.</p>

                {contractForm.milestones.map((milestone, index) => (
                  <div className="ethio-contract-milestone" key={`milestone-${index}`}>
                    <label className="ethio-contract-field">
                      Milestone title
                      <input
                        type="text"
                        value={milestone.title}
                        onChange={(event) => updateMilestone(index, "title", event.target.value)}
                        required
                        disabled={acceptingId !== null}
                      />
                    </label>
                    <label className="ethio-contract-field">
                      Amount (ETB)
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={milestone.amount}
                        onChange={(event) => updateMilestone(index, "amount", event.target.value)}
                        required
                        disabled={acceptingId !== null}
                      />
                    </label>
                    <label className="ethio-contract-field">
                      Due date
                      <input
                        type="date"
                        value={milestone.dueDate}
                        onChange={(event) => updateMilestone(index, "dueDate", event.target.value)}
                        required
                        disabled={acceptingId !== null}
                      />
                    </label>
                    <button
                      type="button"
                      className="ethio-contract-remove-milestone"
                      onClick={() => setContractForm((previous) => ({
                        ...previous,
                        milestones: previous.milestones.filter((_, itemIndex) => itemIndex !== index),
                      }))}
                      disabled={acceptingId !== null || contractForm.milestones.length === 1}
                      aria-label={`Remove milestone ${index + 1}`}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  className="ethio-contract-add-milestone"
                  onClick={() => setContractForm((previous) => ({
                    ...previous,
                    milestones: [...previous.milestones, {
                      title: "",
                      amount: "",
                      dueDate: getDefaultDueDate(contractProposal.deliveryTime),
                    }],
                  }))}
                  disabled={acceptingId !== null}
                >
                  <Plus size={16} /> Add milestone
                </button>
              </>
            )}

            {contractError && <p className="ethio-contract-form-error" role="alert">{contractError}</p>}

            <div className="ethio-contract-form-actions">
              <button
                type="button"
                className="ethio-proposal-modal-done"
                onClick={() => setContractProposal(null)}
                disabled={acceptingId !== null}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ethio-proposal-accept"
                disabled={acceptingId !== null}
              >
                {acceptingId !== null ? <Loader2 size={16} className="spin" /> : <CheckCircle size={16} />}
                {acceptingId !== null ? "Sending offer…" : "Send contract offer"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PROPOSAL DETAILS MODAL */}
      {selectedProposal && (
        <div
          className="ethio-proposal-modal-overlay"
          onClick={() => setSelectedProposal(null)}
        >
          <div
            className="ethio-proposal-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <button
              type="button"
              className="ethio-proposal-modal-close"
              onClick={() => setSelectedProposal(null)}
            >
              <X size={20} />
            </button>

            <h2>Proposal Details</h2>

            <h3>{selectedProposal.freelancer}</h3>

            <p>
              <strong>Job:</strong>{" "}
              {selectedProposal.title}
            </p>

            <p>
              <strong>Bid:</strong>{" "}
              {selectedProposal.bidAmount.toLocaleString()} ETB
            </p>

            <p>
              <strong>Delivery:</strong>{" "}
              {selectedProposal.deliveryTime
                ? `${selectedProposal.deliveryTime} days`
                : "Not specified"}
            </p>

            <p>
              <strong>Submitted:</strong>{" "}
              {formatDate(selectedProposal.date)}
            </p>

            <p>
              <strong>Status:</strong>{" "}
              {formatStatus(selectedProposal.status)}
            </p>

            <div className="ethio-proposal-cover-letter">
              <strong>Cover Letter</strong>
              <p>
                {selectedProposal.coverLetter ||
                  "No cover letter provided."}
              </p>
            </div>

            {["PENDING", "SHORTLISTED"].includes(selectedProposal.status) && (
              <button
                type="button"
                className="ethio-proposal-accept"
                onClick={() =>
                  handleAcceptProposal(selectedProposal)
                }
                disabled={acceptingId !== null}
              >
                <CheckCircle size={16} />

                {String(acceptingId) === String(selectedProposal.id)
                  ? "Accepting..."
                  : "Prepare contract offer"}
              </button>
            )}

            <button
              type="button"
              className="ethio-proposal-modal-done"
              onClick={() => setSelectedProposal(null)}
            >
              Close
            </button>

          </div>
        </div>
      )}

      {profileUserId && <PublicProfileModal userId={profileUserId} onClose={() => setProfileUserId(null)} />}

    </div>
  );
}
