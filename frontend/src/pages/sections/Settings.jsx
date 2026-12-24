
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  UserRound,
  Bell,
  Shield,
  Lock,
  Eye,
  Palette,
  Trash2,
  Save,
  Camera,
  ChevronRight,
  Mail,
  Smartphone,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  LogOut,
} from "lucide-react";
import "./Settings.css";
import { readUserData, writeUserData } from "../../services/api";
import ProfileAvatar from "../../components/ProfileAvatar/ProfileAvatar";
import AccountRoleSettings from "../../components/AccountRoleSettings";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const defaultSettings = {
  fullName: "",
  profileImageUrl: "",
  email: "",
  phone: "",
  location: "",
  bio: "",
  emailNotifications: true,
  jobNotifications: true,
  messageNotifications: true,
  marketingNotifications: false,
  profileVisibility: "public",
  showEmail: false,
  showPhone: false,
  theme: "light",
};

const sections = [
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: Shield },
  { id: "privacy", label: "Privacy", icon: Eye },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "danger", label: "Danger Zone", icon: Trash2 },
];

export default function SettingsPage() {
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState("profile");
  const [settings, setSettings] = useState(defaultSettings);
  const [saved, setSaved] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordMessageType, setPasswordMessageType] = useState("error");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    try {
      const stored = readUserData("ethioLanceSettings", {});
      const profile = readUserData("ethioLanceProfile", {});
      const user = JSON.parse(
        localStorage.getItem("ethioLanceUser") ||
          sessionStorage.getItem("ethioLanceUser") ||
          "{}"
      );
      const currentUserId = user.id || user.userId;

      setSettings((previous) => ({
        ...previous,
        ...stored,
        fullName:
          stored.fullName ??
          profile.fullName ??
          profile.name ??
          user.name ??
          user.firstName ??
          "",
        profileImageUrl: profile.profileImageUrl || profile.avatar || user.profileImageUrl || "",
        userId: currentUserId,
        email: stored.email ?? profile.email ?? user.email ?? "",
        phone: stored.phone ?? profile.phone ?? user.phone ?? "",
        location: stored.location ?? profile.location ?? user.location ?? "",
        bio: stored.bio ?? profile.bio ?? "",
      }));
    } catch {
      console.error("Could not load saved settings.");
    }
  }, []);

  const updateSetting = (field, value) => {
    setSettings((previous) => ({
      ...previous,
      [field]: value,
    }));
    setSaved(false);
  };

  const saveSettings = () => {
    try {
      writeUserData("ethioLanceSettings", settings);
      window.dispatchEvent(new Event("ethio-theme-change"));

      // Keep the settings form and freelancer profile in sync locally.
      const profile = readUserData("ethioLanceProfile", {});
      writeUserData("ethioLanceProfile", {
        ...profile,
        name: settings.fullName,
        email: settings.email,
        phone: settings.phone,
        location: settings.location,
        bio: settings.bio,
      });

      const userStorage = localStorage.getItem("ethioLanceUser")
        ? localStorage
        : sessionStorage;
      const user = JSON.parse(userStorage.getItem("ethioLanceUser") || "{}");
      if (Object.keys(user).length) {
        const nameParts = settings.fullName.trim().split(/\s+/);
        user.name = settings.fullName.trim();
        user.firstName = nameParts[0] || "";
        user.email = settings.email.trim();
        user.phone = settings.phone.trim();
        userStorage.setItem("ethioLanceUser", JSON.stringify(user));
      }

      setSaved(true);
      window.setTimeout(() => setSaved(false), 3000);
    } catch {
      setSaved(false);
      window.alert("Could not save settings in this browser.");
    }
  };

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    setPasswordMessage("");
    setPasswordMessageType("error");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordMessage("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordMessage("Your new password must be at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage("The new passwords do not match.");
      return;
    }

    const token =
      localStorage.getItem("ethioLanceToken") ||
      sessionStorage.getItem("ethioLanceToken");

    if (!token) {
      setPasswordMessage("Your session has expired. Please sign in again.");
      return;
    }

    setIsChangingPassword(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/change-password`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not update your password.");
      }

      setPasswordMessage(data.message || "Password changed successfully. Please sign in again.");
      setPasswordMessageType("success");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      // The backend increments tokenVersion, so the current session is no longer valid.
      localStorage.removeItem("ethioLanceToken");
      localStorage.removeItem("ethioLanceUser");
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      sessionStorage.removeItem("ethioLanceToken");
      sessionStorage.removeItem("ethioLanceUser");
      window.setTimeout(() => navigate("/login", { replace: true }), 1800);
    } catch (error) {
      setPasswordMessage(error.message || "Unable to contact the server. Please try again.");
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("ethioLanceToken");
    localStorage.removeItem("ethioLanceUser");
    sessionStorage.removeItem("ethioLanceToken");
    sessionStorage.removeItem("ethioLanceUser");
    navigate("/", { replace: true });
  };

  const handleDeleteAccount = () => {
    if (deleteConfirmation !== "DELETE") return;

    setShowDelete(false);
    setDeleteConfirmation("");

    alert(
      "Account deletion requires a backend endpoint. No database account has been deleted."
    );
  };

  const Toggle = ({ label, description, checked, onChange }) => (
    <div className="settings-toggle-row">
      <div className="settings-toggle-text">
        <strong>{label}</strong>
        <span>{description}</span>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`settings-switch ${checked ? "active" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );

  return (
    <div
      className={`ethio-settings-page ${
        settings.theme === "dark" ? "settings-dark-mode" : ""
      }`}
    >
      <div className="settings-header">
        <div>
          <span className="settings-eyebrow">ACCOUNT MANAGEMENT</span>
          <h1>Settings</h1>
          <p>Manage your account, preferences and security.</p>
        </div>

        <button className="settings-logout-button" onClick={handleLogout}>
          <LogOut size={17} />
          Log out
        </button>
      </div>

      <div className="settings-layout">
        <aside className="settings-sidebar">
          <h3>Settings menu</h3>

          {sections.map(({ id, label, icon: Icon }) => (
            <button
              type="button"
              key={id}
              className={`settings-nav-item ${
                activeSection === id ? "active" : ""
              }`}
              aria-current={activeSection === id ? "page" : undefined}
              onClick={() => setActiveSection(id)}
            >
              <Icon size={19} />
              <span>{label}</span>
              <ChevronRight size={16} />
            </button>
          ))}
        </aside>

        <main className="settings-content">
          {activeSection === "profile" && (
            <section>
              <div className="settings-section-heading">
                <div>
                  <h2>Profile settings</h2>
                  <p>Update your personal information.</p>
                </div>
                <UserRound size={24} />
              </div>

              <div className="settings-avatar-area">
                <div className="settings-avatar"><ProfileAvatar userId={settings.userId} name={settings.fullName} imageUrl={settings.profileImageUrl} /></div>
                <div>
                  <strong>Profile information</strong>
                  <p>Your profile details help others recognize you.</p>
                </div>
                <Camera size={20} />
              </div>

              <div className="settings-form-grid">
                <label>
                  Full name
                  <input
                    value={settings.fullName}
                    autoComplete="name"
                    onChange={(e) =>
                      updateSetting("fullName", e.target.value)
                    }
                    placeholder="Enter your full name"
                  />
                </label>

                <label>
                  Email address
                  <input
                    type="email"
                    autoComplete="email"
                    value={settings.email}
                    onChange={(e) => updateSetting("email", e.target.value)}
                    placeholder="example@email.com"
                  />
                </label>

                <label>
                  Phone number
                  <input
                    value={settings.phone}
                    autoComplete="tel"
                    onChange={(e) => updateSetting("phone", e.target.value)}
                    placeholder="+251 9..."
                  />
                </label>

                <label>
                  Location
                  <input
                    value={settings.location}
                    onChange={(e) => updateSetting("location", e.target.value)}
                    placeholder="City, Ethiopia"
                  />
                </label>

                <label className="settings-full-width">
                  About me
                  <textarea
                    rows="4"
                    value={settings.bio}
                    onChange={(e) => updateSetting("bio", e.target.value)}
                    placeholder="Tell people a little about yourself..."
                  />
                </label>
              </div>

              <div className="settings-save-area">
                {saved && (
                  <span className="settings-success">
                    <CheckCircle2 size={17} /> Settings saved
                  </span>
                )}
                <button className="settings-save-button" onClick={saveSettings}>
                  <Save size={17} /> Save changes
                </button>
              </div>
              <AccountRoleSettings currentRole="FREELANCER" />
            </section>
          )}

          {activeSection === "notifications" && (
            <section>
              <div className="settings-section-heading">
                <div>
                  <h2>Notifications</h2>
                  <p>Choose which updates you want to receive.</p>
                </div>
                <Bell size={24} />
              </div>

              <div className="settings-options">
                <Toggle
                  label="Email notifications"
                  description="Receive important account updates by email."
                  checked={settings.emailNotifications}
                  onChange={(v) => updateSetting("emailNotifications", v)}
                />
                <Toggle
                  label="Job notifications"
                  description="Get notified about relevant jobs and applications."
                  checked={settings.jobNotifications}
                  onChange={(v) => updateSetting("jobNotifications", v)}
                />
                <Toggle
                  label="Messages"
                  description="Get notified when someone sends you a message."
                  checked={settings.messageNotifications}
                  onChange={(v) => updateSetting("messageNotifications", v)}
                />
                <Toggle
                  label="Promotional updates"
                  description="Receive platform news, offers and announcements."
                  checked={settings.marketingNotifications}
                  onChange={(v) =>
                    updateSetting("marketingNotifications", v)
                  }
                />
              </div>

              <div className="settings-save-area">
                {saved && activeSection !== "profile" && (
                  <span className="settings-success">
                    <CheckCircle2 size={17} /> Settings saved
                  </span>
                )}
                <button className="settings-save-button" onClick={saveSettings}>
                  <Save size={17} /> Save preferences
                </button>
              </div>
            </section>
          )}

          {activeSection === "security" && (
            <section>
              <div className="settings-section-heading">
                <div>
                  <h2>Security</h2>
                  <p>Protect your EthioLance account.</p>
                </div>
                <Shield size={24} />
              </div>

              <div className="settings-security-card">
                <div className="settings-security-icon">
                  <Lock size={21} />
                </div>
                <div>
                  <strong>Change password</strong>
                  <p>Use a strong password that you do not use elsewhere.</p>
                </div>
              </div>

              <form
                className="settings-password-form"
                onSubmit={handlePasswordChange}
              >
                <label>
                  Current password
                  <input
                    type="password"
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                  />
                </label>

                <label>
                  New password
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                  />
                </label>

                <label>
                  Confirm new password
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                  />
                </label>

                {passwordMessage && (
                  <p className={`settings-message ${passwordMessageType}`} role={passwordMessageType === "error" ? "alert" : "status"}>
                    {passwordMessage}
                  </p>
                )}

                <button className="settings-save-button" type="submit" disabled={isChangingPassword}>
                  <Lock size={17} /> {isChangingPassword ? "Updating password…" : "Update password"}
                </button>
              </form>

              <div className="settings-info-note">
                <Shield size={18} />
                <p>For your security, changing your password signs you out. Sign in again with your new password.</p>
              </div>
            </section>
          )}

          {activeSection === "privacy" && (
            <section>
              <div className="settings-section-heading">
                <div>
                  <h2>Privacy</h2>
                  <p>Choose what other users can see.</p>
                </div>
                <Eye size={24} />
              </div>

              <div className="settings-form-grid">
                <label className="settings-full-width">
                  Profile visibility
                  <select
                    value={settings.profileVisibility}
                    onChange={(e) =>
                      updateSetting("profileVisibility", e.target.value)
                    }
                  >
                    <option value="public">Public – everyone can see it</option>
                    <option value="registered">
                      Registered users only
                    </option>
                    <option value="private">Private</option>
                  </select>
                </label>
              </div>

              <div className="settings-options">
                <Toggle
                  label="Show email address"
                  description="Allow other users to see your email."
                  checked={settings.showEmail}
                  onChange={(v) => updateSetting("showEmail", v)}
                />
                <Toggle
                  label="Show phone number"
                  description="Allow other users to see your phone number."
                  checked={settings.showPhone}
                  onChange={(v) => updateSetting("showPhone", v)}
                />
              </div>

              <div className="settings-save-area">
                {saved && activeSection !== "profile" && (
                  <span className="settings-success">
                    <CheckCircle2 size={17} /> Settings saved
                  </span>
                )}
                <button className="settings-save-button" onClick={saveSettings}>
                  <Save size={17} /> Save privacy settings
                </button>
              </div>
            </section>
          )}

          {activeSection === "appearance" && (
            <section>
              <div className="settings-section-heading">
                <div>
                  <h2>Appearance</h2>
                  <p>Choose how EthioLance looks on your device.</p>
                </div>
                <Palette size={24} />
              </div>

              <div className="settings-theme-options">
                <button
                  type="button"
                  className={`settings-theme-card ${
                    settings.theme === "light" ? "selected" : ""
                  }`}
                  onClick={() => updateSetting("theme", "light")}
                >
                  <div className="settings-theme-preview light-preview" />
                  <strong>Light mode</strong>
                  <span>Clean and bright</span>
                </button>

                <button
                  type="button"
                  className={`settings-theme-card ${
                    settings.theme === "dark" ? "selected" : ""
                  }`}
                  onClick={() => updateSetting("theme", "dark")}
                >
                  <div className="settings-theme-preview dark-preview" />
                  <strong>Dark mode</strong>
                  <span>Comfortable in low light</span>
                </button>
              </div>

              <p className="settings-message">
                Your theme is applied to this settings screen and saved in this
                browser.
              </p>

              <div className="settings-save-area">
                {saved && activeSection !== "profile" && (
                  <span className="settings-success">
                    <CheckCircle2 size={17} /> Settings saved
                  </span>
                )}
                <button className="settings-save-button" onClick={saveSettings}>
                  <Save size={17} /> Save appearance
                </button>
              </div>
            </section>
          )}

          {activeSection === "danger" && (
            <section>
              <div className="settings-section-heading">
                <div>
                  <h2>Danger zone</h2>
                  <p>Actions that can affect your account permanently.</p>
                </div>
                <AlertTriangle size={24} />
              </div>

              <div className="settings-danger-card">
                <div>
                  <h3>Delete account</h3>
                  <p>
                    Permanently deleting your account may remove your profile
                    and account information. This action cannot be undone.
                  </p>
                </div>

                <button
                  className="settings-delete-button"
                  onClick={() => setShowDelete(true)}
                >
                  <Trash2 size={17} /> Delete account
                </button>
              </div>

              <div className="settings-info-note">
                <AlertTriangle size={18} />
                <p>
                  Account deletion is not connected yet. A secure backend
                  endpoint is required to delete your account from PostgreSQL.
                </p>
              </div>
            </section>
          )}
        </main>
      </div>

      {showDelete && (
        <div className="settings-modal-overlay">
          <div className="settings-delete-modal">
            <div className="settings-delete-icon">
              <Trash2 size={25} />
            </div>
            <h2>Delete your account?</h2>
            <p>
              This action is permanent. Type <strong>DELETE</strong> below to
              confirm that you understand.
            </p>

            <input
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              placeholder="Type DELETE"
            />

            <div className="settings-modal-actions">
              <button
                className="settings-cancel-button"
                onClick={() => {
                  setShowDelete(false);
                  setDeleteConfirmation("");
                }}
              >
                Cancel
              </button>
              <button
                className="settings-delete-button"
                disabled={deleteConfirmation !== "DELETE"}
                onClick={handleDeleteAccount}
              >
                Confirm deletion
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
