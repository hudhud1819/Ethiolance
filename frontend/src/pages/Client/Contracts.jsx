import { useCallback, useEffect, useState } from "react";
import { BriefcaseBusiness, CalendarDays, RefreshCw, Wallet } from "lucide-react";
import { ArrowRight } from "lucide-react";
import ContractWorkroom from "../../components/ContractWorkroom/ContractWorkroom";
import "./Contracts.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");

function getToken() {
  return localStorage.getItem("ethioLanceToken") ||
    sessionStorage.getItem("ethioLanceToken");
}

function getUserId() {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      const user = JSON.parse(storage.getItem("ethioLanceUser") || "null");
      if (user?.id || user?.userId) return user.id || user.userId;
    } catch {
      // Check the other storage location.
    }
  }

  return "anonymous";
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

export default function Contracts({ changePage }) {
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [workroomContractId, setWorkroomContractId] = useState(null);

  const loadContracts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = getToken();
      if (!token) throw new Error("Please log in to view your contracts.");

      const storageKey = `ethioLanceContracts:${getUserId()}`;
      let saved = [];
      try {
        const value = JSON.parse(localStorage.getItem(storageKey) || "[]");
        saved = Array.isArray(value) ? value : [];
      } catch {
        saved = [];
      }

      const response = await fetch(
        `${API_BASE_URL}/api/notifications?limit=50`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await readResponse(response);
      const acceptedIds = new Set(
        (data.notifications || [])
          .filter((item) => item.type === "CONTRACT_ACCEPTED")
          .map((item) => String(item.relatedId))
      );

      const nextContracts = await Promise.all(saved.map(async (contract) => {
        let jobIsInProgress = false;

        if (contract.jobId) {
          try {
            const jobResponse = await fetch(
              `${API_BASE_URL}/api/jobs/${contract.jobId}`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            const jobData = await readResponse(jobResponse);
            jobIsInProgress = jobData.job?.status === "IN_PROGRESS";
          } catch {
            // Keep the saved contract status if job details are unavailable.
          }
        }

        return {
          ...contract,
          status:
            jobIsInProgress || acceptedIds.has(String(contract.id))
              ? "ACTIVE"
              : contract.status,
        };
      }));

      localStorage.setItem(storageKey, JSON.stringify(nextContracts));
      setContracts(nextContracts);
    } catch (loadError) {
      setError(loadError.message || "Unable to load contracts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  if (workroomContractId) {
    return <ContractWorkroom contractId={workroomContractId} onBack={() => setWorkroomContractId(null)} />;
  }

  const formatDate = (value) => {
    if (!value) return "Not set";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "Not set"
      : date.toLocaleDateString("en-ET", { year: "numeric", month: "short", day: "numeric" });
  };

  return (
    <div className="ethio-client-contracts">
      <div className="ethio-client-contracts-heading">
        <div>
        
          <h1>My Contracts</h1>
          <p>Manage agreements, project progress, and freelancer collaboration.</p>
        </div>
        <button type="button" onClick={loadContracts} disabled={loading} aria-label="Refresh contracts">
          <RefreshCw size={17} className={loading ? "spin" : ""} />
        </button>
      </div>

      {error && <p className="ethio-client-contracts-error" role="alert">{error}</p>}

      {loading ? (
        <div className="ethio-client-contracts-empty">Loading contracts…</div>
      ) : contracts.length ? (
        <div className="ethio-client-contract-list">
          {contracts.map((contract) => (
            <article className="ethio-client-contract-card" key={contract.id}>
              <div className="ethio-client-contract-card-heading">
                <BriefcaseBusiness size={19} />
                <div>
                  <h2>{contract.jobTitle || "Project contract"}</h2>
                  <p>Freelancer: {contract.freelancerName || "Assigned freelancer"}</p>
                </div>
                <span className={`ethio-client-contract-status ${String(contract.status).toLowerCase()}`}>
                  {contract.status === "ACTIVE" ? "Active" : "Awaiting freelancer"}
                </span>
              </div>
              <div className="ethio-client-contract-details">
                <span><Wallet size={15} /> ETB {Number(contract.totalAmount || 0).toLocaleString()}</span>
                <span><CalendarDays size={15} /> Due {formatDate(contract.dueDate)}</span>
                <span>{contract.paymentStructure === "SINGLE" ? "Single payment" : "Milestone payments"}</span>
              </div>
              {["ACTIVE", "COMPLETED"].includes(contract.status) && (
                <button type="button" className="ethio-client-contract-workroom" onClick={() => setWorkroomContractId(contract.id)}>
                  Open Workroom <ArrowRight size={16} />
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="ethio-client-contracts-empty">
          <h3>No contracts yet</h3>
          <p>When you send an offer by accepting a proposal, it will appear here.</p>
          <button type="button" onClick={() => changePage?.("Proposals")}>Review proposals</button>
        </div>
      )}
    </div>
  );
}
