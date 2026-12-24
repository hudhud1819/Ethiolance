
import { useMemo, useState, useEffect, useCallback } from "react";
import {
  FileText,
  Clock3,
  CheckCircle2,
  XCircle,
  Search,
  CalendarDays,
  Wallet,
  BriefcaseBusiness,
  Eye,
  ArrowUpRight,
  Inbox,
  RefreshCw,
  X,
} from "lucide-react";

import "./MyProposals.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");

function getAuthToken() {
  return localStorage.getItem("ethioLanceToken") ||
    sessionStorage.getItem("ethioLanceToken");
}

async function readResponse(response) {
  const text = await response.text();
  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }

  return data;
}

// Normalize proposal data
function normalizeProposal(proposal) {
  const job = proposal.job || {};
  const client = job.client || proposal.client || {};

  return {
    ...proposal,

    id:
      proposal.id ||
      `${proposal.jobId || job.id}-${proposal.createdAt || ""}`,

    jobId: proposal.jobId || job.id,

    jobTitle:
      proposal.jobTitle ||
      job.title ||
      "Untitled Job",

    clientName:
      proposal.clientName ||
      [client.firstName, client.lastName]
        .filter(Boolean)
        .join(" ") ||
      client.name ||
      "Client",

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

    status:
      (proposal.status || "PENDING").toUpperCase(),

    createdAt:
      proposal.createdAt ||
      new Date().toISOString(),
  };
}

function MyProposals() {
  const [proposals, setProposals] = useState([]);
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load proposals from the backend for the signed-in freelancer.
  const loadProposals = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = getAuthToken();
      if (!token) throw new Error("Please log in to view your proposals.");

      const response = await fetch(`${API_BASE_URL}/api/proposals/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readResponse(response);
      setProposals(
        (Array.isArray(data.proposals) ? data.proposals : []).map(normalizeProposal)
      );
    } catch (error) {
      console.error("Error loading proposals:", error);
      setProposals([]);
      setError(error.message || "Unable to load your proposals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProposals();
  }, [loadProposals]);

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

  // Search and filter
  const filteredProposals = useMemo(() => {
    return proposals.filter((proposal) => {
      const matchesFilter =
        activeFilter === "ALL" ||
        proposal.status === activeFilter;

      const search = searchTerm.trim().toLowerCase();

      const matchesSearch =
        proposal.jobTitle.toLowerCase().includes(search) ||
        proposal.clientName.toLowerCase().includes(search);

      return matchesFilter && matchesSearch;
    });
  }, [proposals, activeFilter, searchTerm]);

  // Date formatting
  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
      return "Date unavailable";
    }

    return parsed.toLocaleDateString("en-ET", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // Delivery time formatting
  const formatDeliveryTime = (time) => {
    if (!time) return "Not specified";

    const days = Number(time);

    return Number.isFinite(days)
      ? `${days} ${days === 1 ? "day" : "days"}`
      : String(time);
  };

  // Status styling
  const getStatusClass = (status) => {
    switch (status) {
      case "ACCEPTED":
        return "accepted";

      case "REJECTED":
        return "rejected";

      default:
        return "pending";
    }
  };

  return (
    <main className="ethio-myproposals-page">

      {/* HEADER */}
      <section className="ethio-myproposals-header">
        <div>
        

          <h1>My Proposals</h1>

        
        </div>

        <div className="ethio-myproposals-header-icon">
          <FileText size={32} />
        </div>
      </section>

      {/* STATISTICS */}
      <section className="ethio-myproposals-stats">
        <StatCard
          label="Total Proposals"
          value={stats.total}
          icon={<FileText />}
          type="total"
        />

        <StatCard
          label="Pending"
          value={stats.pending}
          icon={<Clock3 />}
          type="pending"
        />

        <StatCard
          label="Accepted"
          value={stats.accepted}
          icon={<CheckCircle2 />}
          type="accepted"
        />

        <StatCard
          label="Rejected"
          value={stats.rejected}
          icon={<XCircle />}
          type="rejected"
        />
      </section>

      {/* PROPOSALS CONTENT */}
      <section className="ethio-myproposals-content">

        <div className="ethio-myproposals-toolbar">
          <div>
            <h2>Your Applications</h2>
          
          </div>

          <div className="ethio-myproposals-search">
            <Search size={19} />

            <input
              type="text"
              placeholder="Search jobs or clients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {/* FILTERS */}
        <div className="ethio-myproposals-filters">
          {["ALL", "PENDING", "ACCEPTED", "REJECTED"].map(
            (filter) => (
              <button
                key={filter}
                className={
                  activeFilter === filter ? "active" : ""
                }
                onClick={() => setActiveFilter(filter)}
              >
                <span>{filter === "ALL" ? "All Proposals" : filter.charAt(0) + filter.slice(1).toLowerCase()}</span>
                <small className="ethio-myproposals-filter-count">
                  {filter === "ALL" ? stats.total : stats[filter.toLowerCase()]}
                </small>
              </button>
            )
          )}
        </div>

        {error && <p role="alert" className="ethio-myproposals-error">{error}</p>}

        {/* LOADING */}
        {loading ? (
          <div className="ethio-myproposals-empty">
            <RefreshCw
              size={30}
              className="animate-spin"
            />

            <h3>Loading proposals...</h3>
          </div>
        ) : filteredProposals.length > 0 ? (

          /* PROPOSAL LIST */
          <div className="ethio-myproposals-list">
            {filteredProposals.map((proposal) => (
              <article
                className="ethio-myproposals-card"
                key={proposal.id}
              >
                <div className="ethio-myproposals-card-top">
                  <div className="ethio-myproposals-job-icon">
                    <BriefcaseBusiness size={23} />
                  </div>

                  <div className="ethio-myproposals-card-title">
                    <h3>{proposal.jobTitle}</h3>
                    <p className="ethio-myproposals-client">Client: {proposal.clientName}</p>
                  </div>

                  <span
                    className={`ethio-myproposals-status ${getStatusClass(
                      proposal.status
                    )}`}
                  >
                    {proposal.status}
                  </span>
                </div>

                <div className="ethio-myproposals-details">
                  <div>
                    <small>Your bid</small>
                    <strong><Wallet size={16} /> ETB {proposal.bidAmount.toLocaleString()}</strong>
                  </div>

                  <div>
                    <small>Delivery estimate</small>
                    <strong><Clock3 size={16} /> {formatDeliveryTime(proposal.deliveryTime)}</strong>
                  </div>

                  <div>
                    <small>Submitted</small>
                    <strong><CalendarDays size={16} /> {formatDate(proposal.createdAt)}</strong>
                  </div>
                </div>

                <div className="ethio-myproposals-card-footer">
                  <button
                    className="ethio-myproposals-view-btn"
                    onClick={() =>
                      setSelectedProposal(proposal)
                    }
                  >
                    <Eye size={17} />
                    View details
                  </button>

                  <ArrowUpRight size={19} />
                </div>
              </article>
            ))}
          </div>

        ) : (

          /* EMPTY STATE */
          <div className="ethio-myproposals-empty">
            <div className="ethio-myproposals-empty-icon">
              <Inbox size={38} />
            </div>

            <h3>No proposals found</h3>

            <p>
              {searchTerm || activeFilter !== "ALL"
                ? "Try changing your search or filter."
                : "You haven't submitted any proposals yet. Explore available jobs and send your first proposal."}
            </p>

            <button
              type="button"
              onClick={loadProposals}
              className="ethio-myproposals-view-btn"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>
        )}
      </section>

      {/* PROPOSAL DETAILS MODAL */}
      {selectedProposal && (
        <div
          className="ethio-myproposals-modal-overlay"
          onClick={() => setSelectedProposal(null)}
        >
          <section
            className="ethio-myproposals-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ethio-myproposals-modal-header">
              <div>
                <span>PROPOSAL DETAILS</span>

                <h2>{selectedProposal.jobTitle}</h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedProposal(null)}
                aria-label="Close proposal details"
              >
                <X size={21} />
              </button>
            </div>

            <div className="ethio-myproposals-modal-body">
              <div className="ethio-myproposals-modal-info">
                <span>Client</span>
                <strong>
                  {selectedProposal.clientName}
                </strong>
              </div>

              <div className="ethio-myproposals-modal-info">
                <span>Your Bid</span>

                <strong>
                  ETB {selectedProposal.bidAmount.toLocaleString()}
                </strong>
              </div>

              <div className="ethio-myproposals-modal-info">
                <span>Delivery Time</span>

                <strong>
                  {formatDeliveryTime(
                    selectedProposal.deliveryTime
                  )}
                </strong>
              </div>

              <div className="ethio-myproposals-modal-info">
                <span>Submission Date</span>

                <strong>
                  {formatDate(selectedProposal.createdAt)}
                </strong>
              </div>

              <div className="ethio-myproposals-modal-info">
                <span>Status</span>

                <strong
                  className={getStatusClass(
                    selectedProposal.status
                  )}
                >
                  {selectedProposal.status}
                </strong>
              </div>

              <div className="ethio-myproposals-cover-letter">
                <h3>Your Cover Letter</h3>

                <p>
                  {selectedProposal.coverLetter ||
                    "No cover letter available."}
                </p>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function StatCard({ label, value, icon, type }) {
  return (
    <div className={`ethio-myproposals-stat-card ${type}`}>
      <div className="ethio-myproposals-stat-icon">
        {icon}
      </div>

      <div>
        <span>{label}</span>
        <h2>{value}</h2>
      </div>
    </div>
  );
}

export default MyProposals;
