import { useCallback, useEffect, useState } from "react";
import { ArrowRight, BriefcaseBusiness, CalendarDays, CheckCircle2, Compass, FileText, Loader2, RefreshCw, Wallet, X, ShieldCheck } from "lucide-react";
import "./MyContracts.css";
import ContractWorkroom from "../../components/ContractWorkroom/ContractWorkroom";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");

function getToken() {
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

function jobTitleFromNotification(message = "") {
  return message.match(/for [“"](.+?)[”"]\.?$/)?.[1] || "Project contract";
}

function getSavedContract(contractId) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith("ethioLanceContracts:")) continue;
      const values = JSON.parse(localStorage.getItem(key) || "[]");
      if (!Array.isArray(values)) continue;
      const saved = values.find((item) => String(item.id) === String(contractId));
      if (saved) return saved;
    }
  } catch {
    // Use proposal data when contract details are unavailable locally.
  }

  return null;
}

function formatDate(value) {
  if (!value) return "Not set";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not set"
    : date.toLocaleDateString("en-ET", { year: "numeric", month: "short", day: "numeric" });
}

function MyContracts({ onNavigate }) {
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState(null);
  const [error, setError] = useState("");
  const [selectedContract, setSelectedContract] = useState(null);
  const [workroomContractId, setWorkroomContractId] = useState(null);

  const loadContracts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = getToken();
      if (!token) throw new Error("Please log in to view your contracts.");

      const headers = { Authorization: `Bearer ${token}` };
      const notificationsResponse = await fetch(`${API_BASE_URL}/api/notifications?limit=50`, { headers });
      const notificationData = await readResponse(notificationsResponse);

      const notifications = (notificationData.notifications || [])
        .filter((item) => item.type === "CONTRACT_OFFERED" && item.relatedType === "CONTRACT" && item.relatedId);
      const offers = await Promise.all(notifications.map(async (notification) => {
        const response = await fetch(`${API_BASE_URL}/api/contracts/${notification.relatedId}`, { headers });
        const data = await readResponse(response);
        const record = data.contract;
        const saved = getSavedContract(notification.relatedId);
        return {
          ...record,
          id: record.id,
          jobTitle: record.proposal?.job?.title || jobTitleFromNotification(notification.message),
          deliveryTime: record.proposal?.deliveryTime,
          detailsAvailable: true,
          milestones: record.milestones || [],
          status: record.status,
          // Retain the client-entered delivery date if the backend stores it outside Contract.
          dueDate: record.dueDate || saved?.dueDate,
        };
      }));

      setContracts(offers);
    } catch (loadError) {
      setError(loadError.message || "Unable to load your contract offers.");
      setContracts([]);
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

  const acceptContract = async (contract) => {
    if (!contract.detailsAvailable) {
      setError("Full contract details are unavailable. Ask the client to share the offer terms before accepting.");
      return;
    }

    const confirmed = window.confirm(
      `Accept the contract for “${contract.jobTitle}”${contract.totalAmount ? ` at ETB ${contract.totalAmount.toLocaleString()}` : ""}?`
    );
    if (!confirmed) return;

    const token = getToken();
    if (!token) {
      setError("Please log in again to accept this contract.");
      return;
    }

    setAcceptingId(contract.id);
    setError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/contracts/${contract.id}/accept`,
        { method: "PUT", headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await readResponse(response);

      setContracts((previous) => previous.map((item) =>
        String(item.id) === String(contract.id) ? { ...item, ...data.contract, status: "ACTIVE" } : item
      ));
      setSelectedContract((previous) => previous && String(previous.id) === String(contract.id)
        ? { ...previous, ...data.contract, status: "ACTIVE" }
        : previous);
    } catch (acceptError) {
      setError(acceptError.message || "Unable to accept this contract.");
    } finally {
      setAcceptingId(null);
    }
  };

  const denyContract = async (contract) => {
    if (!window.confirm(`Deny the contract offer for "${contract.jobTitle}"?`)) return;
    const token = getToken();
    if (!token) { setError("Please log in again to deny this contract."); return; }
    setAcceptingId(contract.id);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/contracts/${contract.id}/decline`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readResponse(response);
      setContracts((previous) => previous.map((item) => String(item.id) === String(contract.id) ? { ...item, ...data.contract, status: "CANCELLED" } : item));
      setSelectedContract((previous) => previous && String(previous.id) === String(contract.id) ? { ...previous, ...data.contract, status: "CANCELLED" } : previous);
    } catch (denyError) {
      setError(denyError.message || "Unable to deny this contract.");
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <section className="freelancer-contracts-page">
      <header className="freelancer-contracts-heading">
        <div>
          
          <h1>My Contracts</h1>
         
        </div>
        <button type="button" className="freelancer-contracts-refresh" onClick={loadContracts} disabled={loading} aria-label="Refresh contracts">
          <RefreshCw size={17} />
        </button>
      </header>

      {error && <p className="freelancer-contracts-error" role="alert">{error}</p>}

      {loading ? (
        <div className="freelancer-contracts-empty"><Loader2 className="spin" size={26} /><h2>Loading contracts…</h2></div>
      ) : contracts.length ? (
        <div className="freelancer-contracts-list">
          {contracts.map((contract) => (
            <article className="freelancer-contract-card" key={contract.id}>
              <div className="freelancer-contract-card-heading">
                <BriefcaseBusiness size={20} />
                <div><h2>{contract.jobTitle}</h2><span>Contract #{contract.id}</span></div>
                <span className={`freelancer-contract-status ${contract.status.toLowerCase()}`}>
                  {contract.status === "ACTIVE" ? "Active" : contract.status === "CANCELLED" ? "Declined" : contract.status === "COMPLETED" ? "Completed" : "Offer pending"}
                </span>
              </div>
              <div className="freelancer-contract-details">
                <span><Wallet size={15} /> <strong>ETB {contract.totalAmount ? contract.totalAmount.toLocaleString() : "See proposal"}</strong></span>
                <span><CalendarDays size={15} /> {contract.deliveryTime ? `${contract.deliveryTime} days delivery` : `Due ${formatDate(contract.dueDate)}`}</span>
              </div>
              <button type="button" className="freelancer-contract-review" onClick={() => setSelectedContract(contract)}>
                <FileText size={16} /> View contract details <ArrowRight size={15} />
              </button>
              {["ACTIVE", "COMPLETED"].includes(contract.status) && (
                <button type="button" className="freelancer-contract-open-workroom" onClick={() => setWorkroomContractId(contract.id)}>
                  <BriefcaseBusiness size={16} /> Open Workroom <ArrowRight size={15} />
                </button>
              )}
              {contract.status === "ACTIVE" ? (
                <p className="freelancer-contract-active"><CheckCircle2 size={17} /> Contract accepted. You can begin working.</p>
              ) : contract.status === "PENDING" ? (
                <p className="freelancer-contract-review-hint">Review the contract details before deciding.</p>
              ) : (
                <p className="freelancer-contract-review-hint">This contract offer is {contract.status.toLowerCase()}.</p>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="freelancer-contracts-empty">
          <div className="freelancer-contracts-empty-icon"><BriefcaseBusiness size={28} aria-hidden="true" /></div>
          <span className="freelancer-contracts-empty-kicker">YOUR NEXT PROJECT STARTS HERE</span>
          <h2>No contract offers yet</h2>
          <p>When a client sends an offer for your proposal, it will appear here for your review.</p>
          <button type="button" onClick={() => onNavigate?.("Browse Jobs")}><Compass size={17} aria-hidden="true" /> Browse jobs <ArrowRight size={16} aria-hidden="true" /></button>
        </div>
      )}

      {selectedContract && (
        <div className="freelancer-contract-modal-overlay" onClick={() => setSelectedContract(null)}>
          <section
            className="freelancer-contract-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="freelancer-contract-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className="freelancer-contract-modal-close" onClick={() => setSelectedContract(null)} aria-label="Close contract details">
              <X size={20} />
            </button>
            <span className="freelancer-contract-modal-kicker"><ShieldCheck size={15} /> CONTRACT AGREEMENT</span>
            <h2 id="freelancer-contract-title">{selectedContract.jobTitle}</h2>
            <p className="freelancer-contract-modal-id">Contract #{selectedContract.id} <span className={`freelancer-contract-status ${selectedContract.status.toLowerCase()}`}>{selectedContract.status === "ACTIVE" ? "Active" : selectedContract.status === "CANCELLED" ? "Declined" : selectedContract.status === "COMPLETED" ? "Completed" : "Awaiting your decision"}</span></p>

            <div className="freelancer-contract-modal-grid">
              <div><span>Total amount</span><strong>ETB {selectedContract.totalAmount ? selectedContract.totalAmount.toLocaleString() : "Unavailable"}</strong></div>
              <div><span>Payment structure</span><strong>{selectedContract.paymentStructure === "MILESTONE" ? "Milestone payments" : selectedContract.paymentStructure === "SINGLE" ? "Single payment" : "Unavailable"}</strong></div>
              <div><span>Final due date</span><strong>{formatDate(selectedContract.dueDate)}</strong></div>
              <div><span>Proposal delivery estimate</span><strong>{selectedContract.deliveryTime ? `${selectedContract.deliveryTime} days` : "Unavailable"}</strong></div>
              <div><span>Status</span><strong>{selectedContract.status === "ACTIVE" ? "Active" : selectedContract.status === "CANCELLED" ? "Declined" : selectedContract.status === "COMPLETED" ? "Completed" : "Pending your approval"}</strong></div>
            </div>

            {selectedContract.proposal?.job?.description && (
              <div className="freelancer-contract-modal-description">
                <h3>Project description</h3>
                <p>{selectedContract.proposal.job.description}</p>
              </div>
            )}

            {selectedContract.paymentStructure === "MILESTONE" && (
              <div className="freelancer-contract-modal-milestones">
                <h3>Milestones</h3>
                {selectedContract.milestones.length ? selectedContract.milestones.map((milestone, index) => (
                  <div className="freelancer-contract-modal-milestone" key={milestone.id || `${milestone.title}-${index}`}>
                    <strong>{milestone.title}</strong>
                    <span>ETB {Number(milestone.amount || 0).toLocaleString()} · Due {formatDate(milestone.dueDate)}</span>
                  </div>
                )) : <p>Milestone details are unavailable for this offer.</p>}
              </div>
            )}

            {!selectedContract.detailsAvailable && (
              <p className="freelancer-contract-modal-note">The backend did not provide the full contract record. Ask the client to share the terms before accepting.</p>
            )}

            {selectedContract.status === "PENDING" && selectedContract.detailsAvailable && (
              <div className="freelancer-contract-modal-actions">
                <button type="button" className="freelancer-contract-accept" onClick={() => acceptContract(selectedContract)} disabled={acceptingId !== null}>
                  {acceptingId === selectedContract.id ? <Loader2 className="spin" size={17} /> : <CheckCircle2 size={17} />}
                  {acceptingId === selectedContract.id ? "Working..." : "Approve contract"}
                </button>
                <button type="button" className="freelancer-contract-deny" onClick={() => denyContract(selectedContract)} disabled={acceptingId !== null}>
                  {acceptingId === selectedContract.id ? <Loader2 className="spin" size={17} /> : <X size={17} />}
                  Deny contract
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}

export default MyContracts;
