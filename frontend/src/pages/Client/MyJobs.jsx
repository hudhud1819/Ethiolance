
import { useEffect, useState } from "react";

import {
  PlusCircle,
  CalendarDays,
  Users,
  Eye,
  BriefcaseBusiness,
  Loader2,
  RefreshCw,
  Pencil,
  X,
  Save,
  MapPin,
  Clock,
  Tag,
  FileText,
  Globe,
} from "lucide-react";

import "./MyJobs.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/+$/, "");

const JOBS_ENDPOINT = `${API_BASE_URL}/api/jobs`;
const CATEGORIES_ENDPOINT = `${JOBS_ENDPOINT}/categories`;

function getToken() {
  return (
    localStorage.getItem("ethioLanceToken") ||
    sessionStorage.getItem("ethioLanceToken")
  );
}

async function readResponse(response) {
  const text = await response.text();

  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error("Invalid server response. Please check your API.");
  }
}

function getProposalCount(job) {
  return Number(
    job._count?.proposals ??
      job.proposalsCount ??
      (Array.isArray(job.proposals)
        ? job.proposals.length
        : job.proposals) ??
      0
  );
}

function getJobBudget(job) {
  const budget = job.budget ?? job.fixedBudget;

  if (budget === null || budget === undefined || budget === "") {
    return null;
  }

  const amount = Number(budget);

  return Number.isFinite(amount) ? amount : null;
}

function formatBudget(job) {
  if (job.contractType === "HOURLY") {
    const min = job.hourlyMinRate;
    const max = job.hourlyMaxRate;

    if (min != null && max != null) {
      return `${Number(min).toLocaleString()} - ${Number(max).toLocaleString()} ETB/hr`;
    }

    return "Hourly";
  }

  const budget = getJobBudget(job);

  return budget === null
    ? "Budget not specified"
    : `${budget.toLocaleString()} ETB`;
}

function formatDate(date) {
  if (!date) return "Not specified";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Date unavailable";
  }

  return parsedDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatStatus(status) {
  if (!status) return "UNKNOWN";
  return status.replaceAll("_", " ");
}

function getSkills(skills) {
  if (Array.isArray(skills)) return skills;

  if (typeof skills === "string") {
    return skills
      .split(/,|\n/)
      .map((skill) => skill.trim())
      .filter(Boolean);
  }

  return [];
}

function getAttachments(attachments) {
  if (Array.isArray(attachments)) return attachments;

  if (typeof attachments === "string") {
    return attachments
      .split(/\n/)
      .map((url) => url.trim())
      .filter(Boolean);
  }

  return [];
}

// Convert a server date into a value suitable for datetime-local.
function toDateTimeLocal(date) {
  if (!date) return "";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "";

  const localDate = new Date(
    parsed.getTime() - parsed.getTimezoneOffset() * 60000
  );

  return localDate.toISOString().slice(0, 16);
}

// Convert datetime-local into an ISO date for the backend.
function toISOString(date) {
  if (!date) return "";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "";

  return parsed.toISOString();
}

function createEditData(job) {
  return {
    title: job.title || "",
    description: job.description || "",
    contractType: job.contractType || "FIXED_PRICE",
    fixedBudget: job.fixedBudget ?? job.budget ?? "",
    hourlyMinRate: job.hourlyMinRate ?? "",
    hourlyMaxRate: job.hourlyMaxRate ?? "",
    deadline: toDateTimeLocal(job.deadline),
    requiredSkills: getSkills(job.requiredSkills).join(", "),
    attachments: getAttachments(job.attachments).join("\n"),
    categoryId: job.categoryId ?? job.category?.id ?? "",
    location: job.location || "",
    isRemote: Boolean(job.isRemote),
  };
}

export default function MyJobs({ changePage }) {
  const [jobs, setJobs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filter, setFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modal state
  const [selectedJob, setSelectedJob] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Complete edit form
  const [editData, setEditData] = useState({
    title: "",
    description: "",
    contractType: "FIXED_PRICE",
    fixedBudget: "",
    hourlyMinRate: "",
    hourlyMaxRate: "",
    deadline: "",
    requiredSkills: "",
    attachments: "",
    categoryId: "",
    location: "",
    isRemote: false,
  });

  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [modalSuccess, setModalSuccess] = useState("");

  // =====================================
  // FETCH CLIENT JOBS
  // =====================================

  const fetchMyJobs = async () => {
    setLoading(true);
    setError("");

    try {
      const token = getToken();

      const savedUser =
        localStorage.getItem("ethioLanceUser") ||
        sessionStorage.getItem("ethioLanceUser");

      if (!token) {
        throw new Error("Authentication required. Please log in again.");
      }

      if (!savedUser) {
        throw new Error("User information not found. Please log in again.");
      }

      let user;

      try {
        user = JSON.parse(savedUser);
      } catch {
        throw new Error("Invalid user information. Please log in again.");
      }

      const currentUserId = user.id ?? user.userId ?? user.user?.id;

      if (currentUserId == null) {
        throw new Error("Could not identify the logged-in client.");
      }

      const response = await fetch(JOBS_ENDPOINT, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch jobs.");
      }

      const allJobs = Array.isArray(data)
        ? data
        : data.jobs || [];

      const myJobs = allJobs.filter(
        (job) => Number(job.clientId) === Number(currentUserId)
      );

      setJobs(myJobs);
    } catch (err) {
      console.error("My Jobs Error:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  // =====================================
  // FETCH JOB CATEGORIES
  // =====================================

  const fetchCategories = async () => {
    const token = getToken();

    if (!token) {
      throw new Error("Your session has expired. Please log in again.");
    }

    const response = await fetch(CATEGORIES_ENDPOINT, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await readResponse(response);

    if (!response.ok) {
      throw new Error(data.message || "Unable to load job categories.");
    }

    const categoryList = Array.isArray(data)
      ? data
      : data.categories || [];

    setCategories(categoryList);

    return categoryList;
  };

  useEffect(() => {
    fetchMyJobs();
  }, []);

  // =====================================
  // OPEN JOB DETAILS
  // =====================================

  const openJob = async (job, editImmediately = false) => {
    setIsModalOpen(true);
    setDetailLoading(true);

    setSelectedJob(job);
    setIsEditing(false);

    setModalError("");
    setModalSuccess("");

    try {
      const token = getToken();

      if (!token) {
        throw new Error("Your session has expired. Please log in again.");
      }

      const [response] = await Promise.all([
        fetch(`${JOBS_ENDPOINT}/${job.id}`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
        fetchCategories(),
      ]);

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Unable to load job details.");
      }

      const fullJob = data.job || data;

      setSelectedJob(fullJob);
      setEditData(createEditData(fullJob));

      if (editImmediately && fullJob.status === "OPEN") {
        setIsEditing(true);
      } else if (editImmediately) {
        setModalError("Only open jobs can be edited.");
      }
    } catch (err) {
      console.error("Open job error:", err);
      setModalError(err.message || "Unable to load job details.");
    } finally {
      setDetailLoading(false);
    }
  };

  // =====================================
  // CLOSE MODAL
  // =====================================

  const closeModal = () => {
    if (saving) return;

    setIsModalOpen(false);
    setSelectedJob(null);
    setIsEditing(false);

    setModalError("");
    setModalSuccess("");
  };

  // =====================================
  // EDIT INPUT HANDLER
  // =====================================

  const handleEditChange = (e) => {
    const { name, value, type, checked } = e.target;

    setEditData((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // =====================================
  // VALIDATE EDIT FORM
  // =====================================

  const validateEditData = () => {
    if (!editData.title.trim()) {
      return "Job title is required.";
    }

    if (!editData.description.trim()) {
      return "Project description is required.";
    }

    if (!editData.categoryId) {
      return "Please select a job category.";
    }

    if (!editData.deadline) {
      return "Please select a project deadline.";
    }

    const deadline = new Date(editData.deadline);

    if (
      Number.isNaN(deadline.getTime()) ||
      deadline <= new Date()
    ) {
      return "The deadline must be a future date.";
    }

    if (!editData.isRemote && !editData.location.trim()) {
      return "Please enter the job location or select Remote.";
    }

    if (editData.contractType === "FIXED_PRICE") {
      const budget = Number(editData.fixedBudget);

      if (!editData.fixedBudget || !Number.isFinite(budget) || budget <= 0) {
        return "Please enter a valid fixed budget.";
      }
    }

    if (editData.contractType === "HOURLY") {
      const min = Number(editData.hourlyMinRate);
      const max = Number(editData.hourlyMaxRate);

      if (
        !editData.hourlyMinRate ||
        !editData.hourlyMaxRate ||
        !Number.isFinite(min) ||
        !Number.isFinite(max) ||
        min <= 0 ||
        max <= 0
      ) {
        return "Please enter valid minimum and maximum hourly rates.";
      }

      if (max < min) {
        return "Maximum hourly rate cannot be lower than minimum rate.";
      }
    }

    const attachments = editData.attachments
      .split(/\n/)
      .map((url) => url.trim())
      .filter(Boolean);

    for (const attachment of attachments) {
      try {
        const parsedUrl = new URL(attachment);

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          return "Attachments must use HTTP or HTTPS URLs.";
        }
      } catch {
        return `Invalid attachment URL: ${attachment}`;
      }
    }

    return "";
  };

  // =====================================
  // UPDATE JOB
  // =====================================

  const handleUpdateJob = async (e) => {
    e.preventDefault();

    if (!selectedJob || saving) return;

    setModalError("");
    setModalSuccess("");

    const token = getToken();

    if (!token) {
      setModalError("Your session has expired. Please log in again.");
      return;
    }

    if (selectedJob.status !== "OPEN") {
      setModalError("Only open jobs can be edited.");
      return;
    }

    const validationError = validateEditData();

    if (validationError) {
      setModalError(validationError);
      return;
    }

    const skillsArray = editData.requiredSkills
      .split(/,|\n/)
      .map((skill) => skill.trim())
      .filter(Boolean);

    const attachmentsArray = editData.attachments
      .split(/\n/)
      .map((url) => url.trim())
      .filter(Boolean);

    const jobPayload = {
      title: editData.title.trim(),
      description: editData.description.trim(),
      contractType: editData.contractType,
      deadline: toISOString(editData.deadline),
      requiredSkills: skillsArray,
      attachments: attachmentsArray,
      categoryId: Number(editData.categoryId),
      isRemote: editData.isRemote,

      ...(editData.isRemote
        ? {}
        : { location: editData.location.trim() }),

      ...(editData.contractType === "FIXED_PRICE"
        ? {
            fixedBudget: Number(editData.fixedBudget),
            hourlyMinRate: null,
            hourlyMaxRate: null,
          }
        : {
            fixedBudget: null,
            hourlyMinRate: Number(editData.hourlyMinRate),
            hourlyMaxRate: Number(editData.hourlyMaxRate),
          }),
    };

    try {
      setSaving(true);

      const response = await fetch(
        `${JOBS_ENDPOINT}/${selectedJob.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(jobPayload),
        }
      );

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Failed to update the job.");
      }

      const updatedJob = {
        ...selectedJob,
        ...jobPayload,
        ...(data.job || {}),
      };

      setSelectedJob(updatedJob);

      setJobs((previousJobs) =>
        previousJobs.map((job) =>
          Number(job.id) === Number(selectedJob.id)
            ? { ...job, ...updatedJob }
            : job
        )
      );

      setEditData(createEditData(updatedJob));
      setIsEditing(false);

      setModalSuccess(
        data.message || "Job updated successfully."
      );
    } catch (err) {
      console.error("Update job error:", err);
      setModalError(err.message || "Unable to update job.");
    } finally {
      setSaving(false);
    }
  };

  // =====================================
  // STATISTICS AND FILTERS
  // =====================================

  const filteredJobs =
    filter === "ALL"
      ? jobs
      : jobs.filter((job) => job.status === filter);

  const totalJobs = jobs.length;

  const openJobs = jobs.filter(
    (job) => job.status === "OPEN"
  ).length;

  const totalProposals = jobs.reduce(
    (total, job) => total + getProposalCount(job),
    0
  );

  const skills = getSkills(selectedJob?.requiredSkills);

  // =====================================
  // RENDER
  // =====================================

  return (
    <div className="ethio-my-jobs">

      {/* PAGE HEADING */}

      <div className="ethio-my-jobs-heading">
        <div>
          <h1>My Jobs</h1>
          
        </div>

        <button
          type="button"
          className="ethio-my-jobs-add"
          onClick={() => changePage?.("Post a Job")}
        >
          <PlusCircle size={18} />
          Post a Job
        </button>
      </div>

      {/* STATISTICS */}

      <div className="ethio-my-jobs-stats">
        <div className="ethio-my-jobs-stat">
          <BriefcaseBusiness size={22} />
          <div>
            <span>Total Jobs</span>
            <h3>{totalJobs}</h3>
          </div>
        </div>

        <div className="ethio-my-jobs-stat">
          <Eye size={22} />
          <div>
            <span>Open Jobs</span>
            <h3>{openJobs}</h3>
          </div>
        </div>

        <div className="ethio-my-jobs-stat">
          <Users size={22} />
          <div>
            <span>Total Proposals</span>
            <h3>{totalProposals}</h3>
          </div>
        </div>
      </div>

      {/* JOB LIST HEADER */}

      <div className="ethio-my-jobs-list-header">
        <div>
          <h2>Your Posted Jobs</h2>
         
        </div>

        <div className="ethio-my-jobs-controls">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="ALL">All Jobs</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <button
            type="button"
            onClick={fetchMyJobs}
            disabled={loading}
            title="Refresh jobs"
          >
            <RefreshCw
              size={17}
              className={loading ? "ethio-refresh-spin" : ""}
            />
          </button>
        </div>
      </div>

      {/* LOADING */}

      {loading && (
        <div className="ethio-my-jobs-empty">
          <Loader2 size={35} className="spin" />
          <h3>Loading your jobs...</h3>
          <p>Please wait while we fetch your jobs.</p>
        </div>
      )}

      {/* ERROR */}

      {!loading && error && (
        <div className="ethio-my-jobs-empty">
          <BriefcaseBusiness size={42} />
          <h3>Unable to load jobs</h3>
          <p>{error}</p>

          <button type="button" onClick={fetchMyJobs}>
            Try Again
          </button>
        </div>
      )}

      {/* JOB LIST */}

      {!loading && !error && (
        <div className="ethio-my-jobs-list">
          {filteredJobs.length > 0 ? (
            filteredJobs.map((job) => {
              const proposalCount = getProposalCount(job);

              return (
                <div
                  className="ethio-my-job-card"
                  key={job.id}
                >
                  <div className="ethio-my-job-main">
                    <div className="ethio-my-job-icon">
                      <BriefcaseBusiness size={22} />
                    </div>

                    <div className="ethio-my-job-info">
                      <h3>{job.title}</h3>

                      <span className="ethio-my-job-description">
                        {job.description?.length > 120
                          ? `${job.description.slice(0, 120)}...`
                          : job.description}
                      </span>

                      <div className="ethio-my-job-meta">
                        <span>
                          <CalendarDays size={15} />
                          {formatDate(job.createdAt)}
                        </span>

                        <span>
                          <Users size={15} />
                          {proposalCount} Proposals
                        </span>

                        {job.isRemote && (
                          <span>
                            <Globe size={15} />
                            Remote
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="ethio-my-job-details">
                    <strong>{formatBudget(job)}</strong>

                    <span
                      className={`ethio-job-status ${
                        job.status?.toLowerCase()
                      }`}
                    >
                      {formatStatus(job.status)}
                    </span>
                  </div>

                  <div className="ethio-my-job-actions">
                    <button
                      type="button"
                      className="ethio-job-view-btn"
                      onClick={() => openJob(job)}
                    >
                      <Eye size={16} />
                      View
                    </button>

                    <button
                      type="button"
                      className="ethio-job-edit-btn"
                      onClick={() => openJob(job, true)}
                      disabled={job.status !== "OPEN"}
                      title={
                        job.status !== "OPEN"
                          ? "Only open jobs can be edited"
                          : "Edit job"
                      }
                    >
                      <Pencil size={16} />
                      Edit
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="ethio-my-jobs-empty">
              <BriefcaseBusiness size={42} />

              <h3>No jobs found</h3>

              <p>
                {filter === "ALL"
                  ? "You haven't posted any jobs yet."
                  : "There are no jobs in this category."}
              </p>

              {filter === "ALL" && (
                <button
                  type="button"
                  onClick={() => changePage?.("Post a Job")}
                >
                  <PlusCircle size={17} />
                  Post Your First Job
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* JOB DETAILS / EDIT MODAL */}

      {isModalOpen && (
        <div
          className="ethio-job-modal-overlay"
          onClick={closeModal}
        >
          <div
            className="ethio-job-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ethio-job-modal-title"
            onClick={(e) => e.stopPropagation()}
          >

            {/* MODAL HEADER */}

            <div className="ethio-job-modal-header">
              <div>
                <span className="ethio-job-modal-eyebrow">
                  {isEditing ? "EDIT PROJECT" : "JOB INFORMATION"}
                </span>

                <h2 id="ethio-job-modal-title">
                  {isEditing ? "Update Job" : "Job Details"}
                </h2>
              </div>

              <button
                type="button"
                className="ethio-job-modal-close"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close"
              >
                <X size={21} />
              </button>
            </div>

            <div className="ethio-job-modal-body">
              {detailLoading ? (
                <div className="ethio-job-modal-loading">
                  <Loader2 size={32} className="spin" />
                  <p>Loading job information...</p>
                </div>
              ) : (
                <>
                  {modalError && (
                    <div
                      className="ethio-job-modal-error"
                      role="alert"
                    >
                      {modalError}
                    </div>
                  )}

                  {modalSuccess && (
                    <div
                      className="ethio-job-modal-success"
                      role="status"
                    >
                      {modalSuccess}
                    </div>
                  )}

                  {selectedJob &&
                    (isEditing ? (
                      /* COMPLETE EDIT FORM */

                      <form
                        className="ethio-job-edit-form"
                        onSubmit={handleUpdateJob}
                      >
                        <div className="ethio-job-edit-field">
                          <label htmlFor="edit-job-title">
                            Job Title
                          </label>

                          <input
                            id="edit-job-title"
                            type="text"
                            name="title"
                            value={editData.title}
                            onChange={handleEditChange}
                            maxLength={150}
                            required
                            disabled={saving}
                          />
                        </div>

                        <div className="ethio-job-edit-field">
                          <label htmlFor="edit-job-description">
                            Project Description
                          </label>

                          <textarea
                            id="edit-job-description"
                            name="description"
                            value={editData.description}
                            onChange={handleEditChange}
                            rows={7}
                            required
                            disabled={saving}
                          />
                        </div>

                        <div className="ethio-job-edit-field">
                          <label htmlFor="edit-job-category">
                            Job Category
                          </label>

                          <select
                            id="edit-job-category"
                            name="categoryId"
                            value={editData.categoryId}
                            onChange={handleEditChange}
                            required
                            disabled={saving}
                          >
                            <option value="">
                              Select a category
                            </option>

                            {categories.map((category) => (
                              <option
                                key={category.id}
                                value={category.id}
                              >
                                {category.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="ethio-job-edit-field">
                          <label htmlFor="edit-job-contract">
                            Contract Type
                          </label>

                          <select
                            id="edit-job-contract"
                            name="contractType"
                            value={editData.contractType}
                            onChange={handleEditChange}
                            disabled={saving}
                          >
                            <option value="FIXED_PRICE">
                              Fixed Price
                            </option>

                            <option value="HOURLY">
                              Hourly
                            </option>
                          </select>
                        </div>

                        {editData.contractType === "FIXED_PRICE" ? (
                          <div className="ethio-job-edit-field">
                            <label htmlFor="edit-job-fixed-budget">
                              Fixed Budget (ETB)
                            </label>

                            <input
                              id="edit-job-fixed-budget"
                              type="number"
                              name="fixedBudget"
                              value={editData.fixedBudget}
                              onChange={handleEditChange}
                              min="0.01"
                              step="0.01"
                              placeholder="Enter project budget"
                              required
                              disabled={saving}
                            />
                          </div>
                        ) : (
                          <div className="ethio-job-edit-grid">
                            <div className="ethio-job-edit-field">
                              <label htmlFor="edit-job-hourly-min">
                                Minimum Hourly Rate (ETB)
                              </label>

                              <input
                                id="edit-job-hourly-min"
                                type="number"
                                name="hourlyMinRate"
                                value={editData.hourlyMinRate}
                                onChange={handleEditChange}
                                min="0.01"
                                step="0.01"
                                placeholder="Minimum rate"
                                required
                                disabled={saving}
                              />
                            </div>

                            <div className="ethio-job-edit-field">
                              <label htmlFor="edit-job-hourly-max">
                                Maximum Hourly Rate (ETB)
                              </label>

                              <input
                                id="edit-job-hourly-max"
                                type="number"
                                name="hourlyMaxRate"
                                value={editData.hourlyMaxRate}
                                onChange={handleEditChange}
                                min="0.01"
                                step="0.01"
                                placeholder="Maximum rate"
                                required
                                disabled={saving}
                              />
                            </div>
                          </div>
                        )}

                        <div className="ethio-job-edit-field">
                          <label htmlFor="edit-job-deadline">
                            Project Deadline
                          </label>

                          <input
                            id="edit-job-deadline"
                            type="datetime-local"
                            name="deadline"
                            value={editData.deadline}
                            onChange={handleEditChange}
                            required
                            disabled={saving}
                          />
                        </div>

                        <div className="ethio-job-edit-field">
                          <label htmlFor="edit-job-skills">
                            Required Skills
                          </label>

                          <textarea
                            id="edit-job-skills"
                            name="requiredSkills"
                            value={editData.requiredSkills}
                            onChange={handleEditChange}
                            rows={3}
                            placeholder="React, Node.js, PostgreSQL"
                            disabled={saving}
                          />

                          <small>
                            Separate skills with commas or new lines.
                          </small>
                        </div>

                        <div className="ethio-job-edit-field">
                          <label htmlFor="edit-job-attachments">
                            Attachments
                          </label>

                          <textarea
                            id="edit-job-attachments"
                            name="attachments"
                            value={editData.attachments}
                            onChange={handleEditChange}
                            rows={3}
                            placeholder={"https://example.com/file.pdf\nhttps://example.com/design.png"}
                            disabled={saving}
                          />

                          <small>
                            Enter attachment URLs, one URL per line.
                            Only HTTP and HTTPS links are accepted.
                          </small>
                        </div>

                        <div className="ethio-job-edit-field">
                          <label className="ethio-job-remote-option">
                            <input
                              type="checkbox"
                              name="isRemote"
                              checked={editData.isRemote}
                              onChange={handleEditChange}
                              disabled={saving}
                            />

                            <Globe size={17} />
                            This is a remote job
                          </label>
                        </div>

                        {!editData.isRemote && (
                          <div className="ethio-job-edit-field">
                            <label htmlFor="edit-job-location">
                              Job Location
                            </label>

                            <input
                              id="edit-job-location"
                              type="text"
                              name="location"
                              value={editData.location}
                              onChange={handleEditChange}
                              placeholder="Enter city or work location"
                              required
                              disabled={saving}
                            />
                          </div>
                        )}

                        <div className="ethio-job-edit-actions">
                          <button
                            type="button"
                            className="ethio-job-cancel-btn"
                            onClick={() => {
                              setIsEditing(false);
                              setEditData(createEditData(selectedJob));
                              setModalError("");
                              setModalSuccess("");
                            }}
                            disabled={saving}
                          >
                            Cancel
                          </button>

                          <button
                            type="submit"
                            className="ethio-job-save-btn"
                            disabled={saving}
                          >
                            {saving ? (
                              <>
                                <Loader2 size={17} className="spin" />
                                Saving...
                              </>
                            ) : (
                              <>
                                <Save size={17} />
                                Save Changes
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    ) : (
                      /* JOB DETAILS */

                      <div className="ethio-job-details-view">
                        <div className="ethio-job-details-title">
                          <div className="ethio-job-details-icon">
                            <BriefcaseBusiness size={25} />
                          </div>

                          <div>
                            <h3>{selectedJob.title}</h3>

                            <span
                              className={`ethio-job-status ${
                                selectedJob.status?.toLowerCase()
                              }`}
                            >
                              {formatStatus(selectedJob.status)}
                            </span>
                          </div>
                        </div>

                        <div className="ethio-job-details-grid">
                          <div className="ethio-job-detail-item">
                            <Tag size={17} />
                            <div>
                              <span>Category</span>
                              <strong>
                                {selectedJob.category?.name ||
                                  categories.find(
                                    (category) =>
                                      Number(category.id) ===
                                      Number(selectedJob.categoryId)
                                  )?.name ||
                                  "Not specified"}
                              </strong>
                            </div>
                          </div>

                          <div className="ethio-job-detail-item">
                            <BriefcaseBusiness size={17} />
                            <div>
                              <span>Budget</span>
                              <strong>{formatBudget(selectedJob)}</strong>
                            </div>
                          </div>

                          <div className="ethio-job-detail-item">
                            <CalendarDays size={17} />
                            <div>
                              <span>Posted Date</span>
                              <strong>
                                {formatDate(selectedJob.createdAt)}
                              </strong>
                            </div>
                          </div>

                          <div className="ethio-job-detail-item">
                            <Clock size={17} />
                            <div>
                              <span>Deadline</span>
                              <strong>
                                {formatDate(selectedJob.deadline)}
                              </strong>
                            </div>
                          </div>

                          <div className="ethio-job-detail-item">
                            <Users size={17} />
                            <div>
                              <span>Proposals</span>
                              <strong>
                                {getProposalCount(selectedJob)}
                              </strong>
                            </div>
                          </div>

                        </div>

                        <div className="ethio-job-details-section">
                          <h4>
                            <FileText size={17} />
                            Project Description
                          </h4>

                          <p className="ethio-job-full-description">
                            {selectedJob.description ||
                              "No description provided."}
                          </p>
                        </div>

                        {skills.length > 0 && (
                          <div className="ethio-job-details-section">
                            <h4>Required Skills</h4>

                            <div className="ethio-job-skills">
                              {skills.map((skill, index) => (
                                <span key={`${skill}-${index}`}>
                                  {skill}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {getAttachments(selectedJob.attachments).length >
                          0 && (
                          <div className="ethio-job-details-section">
                            <h4>Attachments</h4>

                            <div className="ethio-job-attachments">
                              {getAttachments(
                                selectedJob.attachments
                              ).map((url, index) => (
                                <a
                                  key={`${url}-${index}`}
                                  href={url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  Attachment {index + 1}
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="ethio-job-details-actions">
                          <button
                            type="button"
                            className="ethio-job-close-btn"
                            onClick={closeModal}
                          >
                            Close
                          </button>

                          {selectedJob.status === "OPEN" && (
                            <button
                              type="button"
                              className="ethio-job-save-btn"
                              onClick={() => {
                                setEditData(createEditData(selectedJob));
                                setIsEditing(true);
                                setModalError("");
                                setModalSuccess("");
                              }}
                            >
                              <Pencil size={17} />
                              Edit Job
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
