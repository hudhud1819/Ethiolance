import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRightLeft, BriefcaseBusiness, Building2 } from "lucide-react";
import { apiRequest, switchAccountRole } from "../services/api";
import "./AccountRoleSettings.css";

export default function AccountRoleSettings({ currentRole }) {
  const navigate = useNavigate();
  const [isSwitching, setIsSwitching] = useState(false);
  const [error, setError] = useState("");
  const [profiles, setProfiles] = useState(null);
  const targetRole = currentRole === "CLIENT" ? "FREELANCER" : "CLIENT";
  const targetLabel = targetRole === "FREELANCER" ? "Freelancer" : "Business";
  const targetName = targetRole === "FREELANCER" ? "freelancer" : "business";
  const TargetIcon = targetRole === "FREELANCER" ? BriefcaseBusiness : Building2;

  useEffect(() => {
    apiRequest("/auth/roles")
      .then((result) => setProfiles(result.profiles || {}))
      .catch(() => setProfiles({}));
  }, []);

  const handleContinue = async () => {
    setIsSwitching(true);
    setError("");
    try {
      const result = await switchAccountRole(targetRole);
      const dashboardPath = targetRole === "FREELANCER" ? "/freelancer-dashboard" : "/client-dashboard";
      const setupPath = targetRole === "FREELANCER" ? "/freelancer/create-profile" : "/client/create-profile";
      navigate(result.profileExists ? dashboardPath : setupPath, { replace: true });
    } catch (switchError) {
      setError(switchError.message || "We couldn't change your account mode. Please try again.");
      setIsSwitching(false);
    }
  };

  return (
    <section className="account-role-settings" aria-labelledby="account-role-heading">
      <div className="account-role-settings-copy">
        <span className="account-role-settings-icon"><TargetIcon size={20} /></span>
        <div>
          <h2 id="account-role-heading">Account type</h2>
          <p>{profiles?.[targetRole]
            ? `Your ${targetName} profile is ready. Switch roles from the profile menu.`
            : `Create a ${targetName} profile to use both sides of EthioLance with this account and email.`}</p>
        </div>
      </div>
      {!profiles?.[targetRole] && (
        <button type="button" className="account-role-settings-action" onClick={handleContinue} disabled={isSwitching}>
          {isSwitching ? "Preparing your account…" : `Create ${targetLabel} Account`}
          {!isSwitching && <ArrowRightLeft size={17} />}
        </button>
      )}
      {error && <p className="account-role-settings-error" role="alert">{error}</p>}
    </section>
  );
}
