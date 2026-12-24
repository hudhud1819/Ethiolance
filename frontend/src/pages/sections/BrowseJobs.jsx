
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  BriefcaseBusiness,
  CalendarDays,
  Wallet,
  Loader2,
  RefreshCw,
  X,
  Send,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  SlidersHorizontal,
  MapPin,
  Globe,
  Paperclip,
  Tag,
  Building2,
  FileText,
  ChevronDown,
  Filter,
  ExternalLink,
} from "lucide-react";

import "./BrowseJobs.css";
import PublicProfileModal from "../../components/PublicProfileModal/PublicProfileModal";
import ProfileAvatar from "../../components/ProfileAvatar/ProfileAvatar";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");

const JOBS_ENDPOINT = `${API_BASE_URL}/api/jobs`;
const PROPOSALS_ENDPOINT = `${API_BASE_URL}/api/proposals`;

const INITIAL_PROPOSAL = {
  coverLetter: "",
  bidAmount: "",
  deliveryTime: "",
};

export default function BrowseJobs() {
  const [jobs, setJobs] = useState([]);

  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [contractFilter, setContractFilter] = useState("all");

  const [selectedJob, setSelectedJob] = useState(null);
  const [profileUserId, setProfileUserId] = useState(null);
  const [proposalJob, setProposalJob] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [proposalError, setProposalError] = useState("");
  const [proposalSuccess, setProposalSuccess] = useState("");

  const [proposalData, setProposalData] = useState(INITIAL_PROPOSAL);

  // --------------------------------------------------
  // AUTHENTICATION
  // --------------------------------------------------

  const getToken = () =>
    localStorage.getItem("ethioLanceToken") ||
    sessionStorage.getItem("ethioLanceToken");

  const getCurrentUser = () => {
    try {
      return (
        JSON.parse(localStorage.getItem("ethioLanceUser") || "null") ||
        JSON.parse(sessionStorage.getItem("ethioLanceUser") || "null")
      );
    } catch {
      return null;
    }
  };

  // --------------------------------------------------
  // API HELPERS
  // --------------------------------------------------

  const parseResponse = async (response) => {
    const text = await response.text();

    try {
      return text ? JSON.parse(text) : {};
    } catch {
      throw new Error(
        "The server returned an invalid response. Please try again."
      );
    }
  };

  // --------------------------------------------------
  // FORMATTING HELPERS
  // --------------------------------------------------

  const formatDate = (date) => {
    if (!date) return "Not specified";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
      return "Not specified";
    }

    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatMoney = (amount) => {
    const value = Number(amount);

    if (!Number.isFinite(value)) return "0";

    return value.toLocaleString("en-US", {
      maximumFractionDigits: 2,
    });
  };

  const getJobBudget = (job) => {
    if (job.contractType === "HOURLY") {
      return {
        label: "Hourly rate",
        value: `ETB ${formatMoney(job.hourlyMinRate)} – ${formatMoney(
          job.hourlyMaxRate
        )} / hr`,
        sortValue: Number(job.hourlyMinRate || 0),
      };
    }

    return {
      
      value: `ETB ${formatMoney(job.fixedBudget)}`,
      sortValue: Number(job.fixedBudget || 0),
    };
  };

  const getContractLabel = (job) =>
    job.contractType === "HOURLY" ? "Hourly" : "Fixed Price";

  const getCategoryName = (job) =>
    job.category?.name || "Uncategorized";

  const getJobClient = (job) => {
    const client = job.client || {};
    const profile = client.clientProfile || job.clientProfile || {};

    const companyName =
      profile.companyName ||
      job.companyName ||
      [client.firstName, client.lastName].filter(Boolean).join(" ") ||
      client.name ||
      "Client";

    const initials = companyName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();

    return {
      userId: client.id || job.clientId,
      companyName,
      description: profile.bio || profile.description || "",
      profileImageUrl: profile.profileImageUrl || "",
      location: profile.location || "",
      website: profile.website || "",
      initials: initials || "C",
    };
  };

  // --------------------------------------------------
  // FETCH JOBS
  // --------------------------------------------------

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = getToken();

      if (!token) {
        throw new Error("Please log in to browse available projects.");
      }

      const response = await fetch(JOBS_ENDPOINT, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Unable to load available jobs.");
      }

      const availableJobs = Array.isArray(data)
        ? data
        : Array.isArray(data.jobs)
          ? data.jobs
          : [];

      setJobs(
        availableJobs.filter((job) => job.status === "OPEN")
      );
    } catch (err) {
      console.error("Fetch jobs error:", err);
      setJobs([]);
      setError(err.message || "Something went wrong while loading jobs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  // --------------------------------------------------
  // FILTER OPTIONS
  // --------------------------------------------------

  const categories = useMemo(() => {
    return [
      ...new Set(
        jobs
          .map((job) => getCategoryName(job))
          .filter((category) => category !== "Uncategorized")
      ),
    ].sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  // --------------------------------------------------
  // SEARCH, FILTER AND SORT
  // --------------------------------------------------

  const filteredJobs = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return jobs
      .filter((job) => {
        const client = getJobClient(job);

        const matchesSearch =
          !searchText ||
          job.title?.toLowerCase().includes(searchText) ||
          job.description?.toLowerCase().includes(searchText) ||
          getCategoryName(job).toLowerCase().includes(searchText) ||
          client.companyName.toLowerCase().includes(searchText) ||
          job.requiredSkills?.some((skill) =>
            skill.toLowerCase().includes(searchText)
          );

        const matchesCategory =
          categoryFilter === "all" ||
          getCategoryName(job) === categoryFilter;

        const matchesContract =
          contractFilter === "all" ||
          job.contractType === contractFilter;

        return matchesSearch && matchesCategory && matchesContract;
      })
      .sort((first, second) => {
        if (sortBy === "budget-high") {
          return (
            getJobBudget(second).sortValue -
            getJobBudget(first).sortValue
          );
        }

        if (sortBy === "budget-low") {
          return (
            getJobBudget(first).sortValue -
            getJobBudget(second).sortValue
          );
        }

        return (
          new Date(second.createdAt || 0) -
          new Date(first.createdAt || 0)
        );
      });
  }, [jobs, search, sortBy, categoryFilter, contractFilter]);

  // --------------------------------------------------
  // PROPOSAL FORM
  // --------------------------------------------------

  const openProposalForm = (job) => {
    const user = getCurrentUser();

    if (user?.role !== "FREELANCER") {
      setProposalError(
        "Only registered freelancers can submit proposals."
      );
      return;
    }

    setSelectedJob(null);
    setProposalJob(job);

    setProposalData({
      ...INITIAL_PROPOSAL,
      bidAmount: String(
        job.contractType === "HOURLY"
          ? job.hourlyMinRate || ""
          : job.fixedBudget || ""
      ),
    });

    setProposalError("");
    setProposalSuccess("");
  };

  const closeProposalForm = () => {
    if (submitting) return;

    setProposalJob(null);
    setProposalData(INITIAL_PROPOSAL);
    setProposalError("");
    setProposalSuccess("");
  };

  const handleProposalChange = (event) => {
    const { name, value } = event.target;

    setProposalData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // --------------------------------------------------
  // SUBMIT PROPOSAL
  // --------------------------------------------------

  const handleProposalSubmit = async (event) => {
    event.preventDefault();

    setProposalError("");
    setProposalSuccess("");

    if (!proposalJob) return;

    const token = getToken();
    const user = getCurrentUser();

    if (!token) {
      setProposalError("Your session has expired. Please log in again.");
      return;
    }

    if (user?.role !== "FREELANCER") {
      setProposalError("Only freelancers can submit proposals.");
      return;
    }

    const coverLetter = proposalData.coverLetter.trim();
    const bidAmount = Number(proposalData.bidAmount);
    const deliveryTime = Number(proposalData.deliveryTime);

    if (coverLetter.length < 20) {
      setProposalError(
        "Your cover letter must contain at least 20 characters."
      );
      return;
    }

    if (!Number.isFinite(bidAmount) || bidAmount <= 0) {
      setProposalError("Please enter a valid proposed amount.");
      return;
    }

    if (!Number.isInteger(deliveryTime) || deliveryTime <= 0) {
      setProposalError("Please enter a valid delivery time in days.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(
        `${PROPOSALS_ENDPOINT}/${proposalJob.id}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            coverLetter,
            bidAmount,
            deliveryTime,
          }),
        }
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to submit your proposal."
        );
      }

      setProposalSuccess(
        data.message || "Your proposal has been submitted successfully."
      );

      window.setTimeout(() => {
        setProposalJob(null);
        setProposalData(INITIAL_PROPOSAL);
        setProposalSuccess("");
      }, 2200);
    } catch (err) {
      console.error("Proposal submission error:", err);

      setProposalError(
        err.message || "Something went wrong while submitting your proposal."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <section className="browse-jobs-page">

      {/* PAGE HEADER */}
      <header className="browse-jobs-header">
        <div>
          
          <h2>Find your next project</h2>

        
        </div>

        <button
          type="button"
          className="browse-jobs-refresh"
          onClick={fetchJobs}
          disabled={loading}
        >
          <RefreshCw
            size={16}
            className={loading ? "browse-jobs-spinner" : ""}
          />
          Refresh
        </button>
      </header>

      {/* SEARCH AND FILTERS */}
      <div className="browse-jobs-toolbar">

        <div className="browse-jobs-search">
          <Search size={19} />

          <input
            type="search"
            placeholder="Search projects, skills or clients..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search projects"
          />

          {search && (
            <button
              type="button"
              className="browse-search-clear"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <X size={17} />
            </button>
          )}
        </div>

        <div className="browse-jobs-filters">

          <label className="browse-jobs-filter">
            <Filter size={15} />

            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>

              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <ChevronDown size={14} />
          </label>

          <label className="browse-jobs-filter">
            <BriefcaseBusiness size={15} />

            <select
              value={contractFilter}
              onChange={(event) => setContractFilter(event.target.value)}
              aria-label="Filter by contract type"
            >
              <option value="all">All contract types</option>
              <option value="FIXED_PRICE">Fixed Price</option>
              <option value="HOURLY">Hourly</option>
            </select>

            <ChevronDown size={14} />
          </label>

          <label className="browse-jobs-sort">
            <SlidersHorizontal size={15} />

            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              aria-label="Sort projects"
            >
              <option value="newest">Newest</option>
              <option value="budget-high">Highest budget</option>
              <option value="budget-low">Lowest budget</option>
            </select>

            <ChevronDown size={14} />
          </label>
        </div>
      </div>

      {/* RESULTS COUNT */}
      {!loading && !error && (
        <div className="browse-jobs-results">
          <span>
            <strong>{filteredJobs.length}</strong>{" "}
            {filteredJobs.length === 1 ? "project" : "projects"} available
          </span>

          {(search || categoryFilter !== "all" || contractFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategoryFilter("all");
                setContractFilter("all");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* LOADING */}
      {loading && (
        <div className="browse-jobs-state">
          <Loader2 size={38} className="browse-jobs-spinner" />
          <h3>Finding opportunities</h3>
          <p>We're loading the latest available projects.</p>
        </div>
      )}

      {/* ERROR */}
      {!loading && error && (
        <div className="browse-jobs-state">
          <AlertCircle size={38} />

          <h3>Unable to load projects</h3>
          <p>{error}</p>

          <button type="button" onClick={fetchJobs}>
            <RefreshCw size={15} />
            Try again
          </button>
        </div>
      )}

      {/* JOB LIST */}
      {!loading && !error && (
        <div className="browse-jobs-list">
          {filteredJobs.length > 0 ? (
            filteredJobs.map((job) => {
              const client = getJobClient(job);
              const budget = getJobBudget(job);

              return (
                <article className="browse-job-card" key={job.id}>

                  <div className="browse-job-main">

                    {/* CLIENT */}
                    <div className="browse-job-poster">
                      <button type="button" className="browse-job-poster-avatar profile-trigger" onClick={() => setProfileUserId(client.userId)} aria-label={`View ${client.companyName} profile`}>
                        <ProfileAvatar userId={client.userId} name={client.companyName} imageUrl={client.profileImageUrl} />
                      </button>

                      <div>
                        <span>Posted by</span>
                        <strong>{client.companyName}</strong>
                      </div>
                    </div>

                    {/* TITLE */}
                    <div className="browse-job-top">
                      <div className="browse-job-icon">
                        <BriefcaseBusiness size={21} />
                      </div>

                      <div className="browse-job-heading">
                        <div className="browse-job-title-row">
                          <h3>{job.title}</h3>

                          <span className="browse-job-status">
                            <span className="browse-status-dot" />
                            Open
                          </span>
                        </div>

                        <span className="browse-job-id">
                          Project #{job.id}
                        </span>
                      </div>
                    </div>

                    {/* DESCRIPTION */}
                    <p className="browse-job-description">
                      {job.description?.length > 230
                        ? `${job.description.slice(0, 230)}...`
                        : job.description}
                    </p>

                    {/* PROJECT DETAILS */}
                    <div className="browse-job-meta">
                      <span>
                        <CalendarDays size={15} />
                        Posted {formatDate(job.createdAt)}
                      </span>

                      <span>
                        <Clock size={15} />
                        Due {formatDate(job.deadline)}
                      </span>

                      <span>
                        {job.isRemote ? (
                          <>
                            <Globe size={15} />
                            Remote
                          </>
                        ) : (
                          <>
                            <MapPin size={15} />
                            {job.location || "Location not specified"}
                          </>
                        )}
                      </span>

                      <span>
                        <BriefcaseBusiness size={15} />
                        {getContractLabel(job)}
                      </span>
                    </div>

                    {/* CATEGORY */}
                    <div className="browse-job-extra">
                      <span className="browse-job-category">
                        <Tag size={13} />
                        {getCategoryName(job)}
                      </span>

                      {job.requiredSkills?.length > 0 && (
                        <div className="browse-job-skills">
                          {job.requiredSkills.slice(0, 6).map((skill, index) => (
                            <span key={`${skill}-${index}`}>
                              {skill}
                            </span>
                          ))}

                          {job.requiredSkills.length > 6 && (
                            <span>
                              +{job.requiredSkills.length - 6} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* BUDGET AND ACTION */}
                  <aside className="browse-job-side">
                    <span className="browse-job-budget-label">
                      {budget.label}
                    </span>

                    <strong className="browse-job-budget">
                      {budget.value}
                    </strong>

                    <button
                      type="button"
                      className="browse-job-view"
                      onClick={() => setSelectedJob(job)}
                    >
                      View details
                      <ArrowUpRight size={16} />
                    </button>
                  </aside>
                </article>
              );
            })
          ) : (
            <div className="browse-jobs-state browse-empty-state">
              <BriefcaseBusiness size={42} />

              <h3>No matching projects</h3>

              <p>
                {search || categoryFilter !== "all" || contractFilter !== "all"
                  ? "Try adjusting your search or filters to find more opportunities."
                  : "There are currently no open projects. Please check again later."}
              </p>

              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategoryFilter("all");
                  setContractFilter("all");
                }}
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* JOB DETAILS MODAL */}
      {selectedJob && (
        <div
          className="browse-job-modal-overlay"
          onClick={() => setSelectedJob(null)}
        >
          <div
            className="browse-job-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="browse-job-detail-title"
          >

            {/* CLIENT INFORMATION */}
            {(() => {
              const client = getJobClient(selectedJob);

              return (
                <section className="browse-job-client">
                  <button type="button" className="browse-job-client-avatar profile-trigger" onClick={() => { setSelectedJob(null); setProfileUserId(client.userId); }} aria-label={`View ${client.companyName} profile`}>
                    <ProfileAvatar userId={client.userId} name={client.companyName} imageUrl={client.profileImageUrl} />
                  </button>

                  <div className="browse-job-client-info">
                    <span className="browse-job-client-label">
                      PROJECT POSTED BY
                    </span>

                    <h3>{client.companyName}</h3>

                    {(client.location ||
                      /^https?:\/\//i.test(client.website)) && (
                      <div className="browse-job-client-meta">
                        {client.location && (
                          <span>
                            <MapPin size={13} />
                            {client.location}
                          </span>
                        )}

                        {/^https?:\/\//i.test(client.website) && (
                          <a
                            href={client.website}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <Globe size={13} />
                            Website
                            <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    )}

                    <p>
                      {client.description ||
                        "No additional client information is available."}
                    </p>
                  </div>
                </section>
              );
            })()}

            {/* MODAL HEADER */}
            <div className="browse-job-modal-header">
              <div>
                <span>PROJECT DETAILS</span>
                <h2 id="browse-job-detail-title">
                  {selectedJob.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                aria-label="Close project details"
              >
                <X size={21} />
              </button>
            </div>

            {/* BUDGET */}
            {(() => {
              const budget = getJobBudget(selectedJob);

              return (
                <div className="browse-job-modal-budget">
                  <div className="browse-budget-icon">
                    <Wallet size={21} />
                  </div>

                  <div>
                    <span>{budget.label}</span>
                    <strong>{budget.value}</strong>
                  </div>

                  <span className="browse-job-status">
                    Open
                  </span>
                </div>
              );
            })()}

            {/* DESCRIPTION */}
            <div className="browse-job-modal-description">
              <h3>
                <FileText size={17} />
                Project Description
              </h3>

              <p>{selectedJob.description}</p>
            </div>

            {/* PROJECT INFORMATION */}
            <div className="browse-job-modal-extra">
              <h3>Project Information</h3>

              <div className="browse-job-information-grid">
                <p>
                  <Tag size={15} />
                  <span>Category</span>
                  <strong>{getCategoryName(selectedJob)}</strong>
                </p>

                <p>
                  <CalendarDays size={15} />
                  <span>Deadline</span>
                  <strong>{formatDate(selectedJob.deadline)}</strong>
                </p>

                <p>
                  <CalendarDays size={15} />
                  <span>Posted</span>
                  <strong>{formatDate(selectedJob.createdAt)}</strong>
                </p>
              </div>

              {/* SKILLS */}
              {selectedJob.requiredSkills?.length > 0 && (
                <>
                  <h3>Required Skills</h3>

                  <div className="browse-job-skills">
                    {selectedJob.requiredSkills.map((skill, index) => (
                      <span key={`${skill}-${index}`}>
                        {skill}
                      </span>
                    ))}
                  </div>
                </>
              )}

              {/* ATTACHMENTS */}
              {selectedJob.attachments?.length > 0 && (
                <>
                  <h3>Project Attachments</h3>

                  <div className="browse-job-attachments">
                    {selectedJob.attachments.map((url, index) => (
                      <a
                        key={`${url}-${index}`}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Paperclip size={15} />
                        Attachment {index + 1}
                        <ExternalLink size={13} />
                      </a>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* ACTIONS */}
            <button
              type="button"
              className="browse-job-apply-button"
              onClick={() => openProposalForm(selectedJob)}
            >
              <Send size={17} />
              Submit a Proposal
            </button>

            <button
              type="button"
              className="browse-job-modal-close"
              onClick={() => setSelectedJob(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* PROPOSAL MODAL */}
      {proposalJob && (
        <div
          className="browse-job-modal-overlay"
          onClick={closeProposalForm}
        >
          <div
            className="browse-job-modal browse-proposal-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="browse-proposal-title"
          >

            <div className="browse-job-modal-header">
              <div>
                <span>FREELANCER APPLICATION</span>

                <h2 id="browse-proposal-title">
                  Submit your proposal
                </h2>

                <p>{proposalJob.title}</p>
              </div>

              <button
                type="button"
                onClick={closeProposalForm}
                disabled={submitting}
                aria-label="Close proposal form"
              >
                <X size={21} />
              </button>
            </div>

            {/* CLIENT BUDGET */}
            <div className="browse-proposal-budget-info">
              <span>Client's {getJobBudget(proposalJob).label}</span>

              <strong>{getJobBudget(proposalJob).value}</strong>
            </div>

            {/* PROPOSAL FORM */}
            <form onSubmit={handleProposalSubmit}>
              <div className="browse-proposal-field">
                <label htmlFor="coverLetter">
                  Cover Letter
                </label>

                <textarea
                  id="coverLetter"
                  name="coverLetter"
                  value={proposalData.coverLetter}
                  onChange={handleProposalChange}
                  placeholder="Introduce yourself, explain your relevant experience, and describe how you would approach this project..."
                  rows={6}
                  minLength={20}
                  maxLength={3000}
                  required
                  disabled={submitting}
                />

                <small>
                  {proposalData.coverLetter.trim().length} / 20 minimum characters
                </small>
              </div>

              <div className="browse-proposal-grid">
                <div className="browse-proposal-field">
                  <label htmlFor="bidAmount">
                    {proposalJob.contractType === "HOURLY"
                      ? "Your Hourly Rate (ETB)"
                      : "Your Proposed Bid (ETB)"}
                  </label>

                  <input
                    id="bidAmount"
                    name="bidAmount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={proposalData.bidAmount}
                    onChange={handleProposalChange}
                    placeholder="Enter your price"
                    required
                    disabled={submitting}
                  />
                </div>

                <div className="browse-proposal-field">
                  <label htmlFor="deliveryTime">
                    Delivery Time (Days)
                  </label>

                  <div className="browse-proposal-input-icon">
                    <Clock size={17} />

                    <input
                      id="deliveryTime"
                      name="deliveryTime"
                      type="number"
                      min="1"
                      step="1"
                      value={proposalData.deliveryTime}
                      onChange={handleProposalChange}
                      placeholder="e.g. 7"
                      required
                      disabled={submitting}
                    />
                  </div>
                </div>
              </div>

              {proposalError && (
                <div className="browse-proposal-error" role="alert">
                  <AlertCircle size={17} />
                  {proposalError}
                </div>
              )}

              {proposalSuccess && (
                <div className="browse-proposal-success" role="status">
                  <CheckCircle2 size={18} />
                  {proposalSuccess}
                </div>
              )}

              <button
                type="submit"
                className="browse-job-apply-button"
                disabled={submitting || !!proposalSuccess}
              >
                {submitting ? (
                  <>
                    <Loader2
                      size={18}
                      className="browse-jobs-spinner"
                    />
                    Submitting...
                  </>
                ) : proposalSuccess ? (
                  <>
                    <CheckCircle2 size={18} />
                    Submitted successfully
                  </>
                ) : (
                  <>
                    <Send size={17} />
                    Submit Proposal
                  </>
                )}
              </button>

              <button
                type="button"
                className="browse-job-modal-close"
                onClick={closeProposalForm}
                disabled={submitting}
              >
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}
      {profileUserId && <PublicProfileModal userId={profileUserId} onClose={() => setProfileUserId(null)} />}
    </section>
  );
}
