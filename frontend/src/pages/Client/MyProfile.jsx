
import { useEffect, useRef, useState } from "react";
import {
  UserRound,
  Mail,
  Phone,
  MapPin,
  Building2,
  Globe,
  FileText,
  Pencil,
  Save,
  X,
  BriefcaseBusiness,
  Camera,
} from "lucide-react";
import "./MyProfile.css";

// API CONFIGURATION
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const PROFILE_ENDPOINT = `${API_BASE_URL}/api/profiles/client/me`;
const USER_ENDPOINT = `${API_BASE_URL}/api/users/me`;

// READ API RESPONSE
const readResponse = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

// DEFAULT PROFILE
const defaultProfile = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  companyName: "",
  location: "",
  website: "",
  bio: "",
  profileImageUrl: "",
};

// GET SAVED USER
const getSavedUser = () => {
  try {
    const savedUser =
      localStorage.getItem("ethioLanceUser") ||
      sessionStorage.getItem("ethioLanceUser");

    return savedUser ? JSON.parse(savedUser) : {};
  } catch (error) {
    console.error("Could not load user:", error);
    return {};
  }
};

// UPDATE SAVED USER
const updateSavedUser = (updatedFields) => {
  try {
    const user = getSavedUser();
    const updatedUser = { ...user, ...updatedFields };

    if (localStorage.getItem("ethioLanceUser")) {
      localStorage.setItem(
        "ethioLanceUser",
        JSON.stringify(updatedUser)
      );
    } else {
      sessionStorage.setItem(
        "ethioLanceUser",
        JSON.stringify(updatedUser)
      );
    }
  } catch (error) {
    console.error("Could not update saved user:", error);
  }
};

// GET JWT TOKEN
const getToken = () => {
  return (
    localStorage.getItem("ethioLanceToken") ||
    sessionStorage.getItem("ethioLanceToken")
  );
};

export default function MyProfile() {
  const [profile, setProfile] = useState(defaultProfile);
  const [formData, setFormData] = useState(defaultProfile);

  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [profileExists, setProfileExists] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const [profileImagePreview, setProfileImagePreview] = useState("");
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);

  const photoUploadInput = useRef(null);
  const photoCameraInput = useRef(null);

  // LOAD CLIENT AND USER PROFILE
  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      setIsLoading(true);

      try {
        const savedUser = getSavedUser();
        const token = getToken();

        if (!token) {
          throw new Error(
            "Authentication token not found. Please log in again."
          );
        }

        if (savedUser.role && savedUser.role !== "CLIENT") {
          throw new Error(
            "This profile is only available to client accounts."
          );
        }

        const headers = {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        };

        // Fetch account information from User table
        const userResponse = await fetch(USER_ENDPOINT, {
          method: "GET",
          headers,
        });

        const userData = await readResponse(userResponse);

        if (!userResponse.ok) {
          throw new Error(
            userData.message || "Failed to load account information."
          );
        }

        const accountUser = userData.user || {};

        // Fetch company information from ClientProfile table
        const profileResponse = await fetch(PROFILE_ENDPOINT, {
          method: "GET",
          headers,
        });

        const profileData = await readResponse(profileResponse);

        if (!profileResponse.ok && profileResponse.status !== 404) {
          throw new Error(
            profileData.message || "Failed to load your client profile."
          );
        }

        const initialProfile = {
          ...defaultProfile,

          // User table information
          firstName: accountUser.firstName || "",
          lastName: accountUser.lastName || "",
          email: accountUser.email || "",
          phone: accountUser.phone || "",

          // ClientProfile table information
          companyName: profileData.profile?.companyName || "",
          location: profileData.profile?.location || "",
          website: profileData.profile?.website || "",
          bio: profileData.profile?.bio || "",
          profileImageUrl:
            profileData.profile?.profileImageUrl || "",
        };

        if (cancelled) return;

        updateSavedUser({
          firstName: initialProfile.firstName,
          lastName: initialProfile.lastName,
          email: initialProfile.email,
          phone: initialProfile.phone,
        });

        setProfile(initialProfile);
        setFormData(initialProfile);
        setProfileImagePreview(initialProfile.profileImageUrl);

        setProfileExists(
          profileResponse.ok && Boolean(profileData.profile)
        );
      } catch (error) {
        console.error("LOAD CLIENT PROFILE ERROR:", error);

        if (!cancelled) {
          setMessage(error.message || "Unable to load your profile.");
          setMessageType("error");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  // INPUT CHANGE
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // PROFILE IMAGE VALIDATION
  const handleProfileImageChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage("Choose a JPG, PNG, or WEBP image.");
      setMessageType("error");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Profile pictures must be 5 MB or smaller.");
      setMessageType("error");
      event.target.value = "";
      return;
    }

    event.target.value = "";
    setMessage("");
    setMessageType("");

    void uploadProfileImage(file);
  };

  // UPLOAD PROFILE IMAGE
  const uploadProfileImage = async (file) => {
    const token = getToken();

    if (!token) {
      setMessage("Your session has expired. Please log in again.");
      setMessageType("error");
      return;
    }

    const body = new FormData();

    body.append("companyName", profile.companyName || "");
    body.append("location", profile.location || "");
    body.append("website", profile.website || "");
    body.append("bio", profile.bio || "");
    body.append("profileImage", file);

    setIsSaving(true);

    try {
      const response = await fetch(PROFILE_ENDPOINT, {
        method: profileExists ? "PUT" : "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body,
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to update your profile photo."
        );
      }

      const updated = {
        ...profile,
        profileImageUrl:
          data.profile?.profileImageUrl || profile.profileImageUrl,
      };

      setProfile(updated);
      setFormData(updated);
      setProfileImagePreview(updated.profileImageUrl);
      setProfileExists(true);

      setMessage("Profile picture updated.");
      setMessageType("success");
    } catch (error) {
      console.error("PROFILE IMAGE ERROR:", error);
      setMessage(error.message || "Unable to update your profile photo.");
      setMessageType("error");
    } finally {
      setIsSaving(false);
    }
  };

  // SAVE PROFILE
  const handleSave = async (event) => {
    event.preventDefault();

    setMessage("");
    setMessageType("");

    const token = getToken();

    if (!token) {
      setMessage("Your session has expired. Please log in again.");
      setMessageType("error");
      return;
    }

    const updatedProfile = {
      ...formData,
      phone: formData.phone.trim(),
      companyName: formData.companyName.trim(),
      location: formData.location.trim(),
      website: formData.website.trim(),
      bio: formData.bio.trim(),
    };

    setIsSaving(true);

    try {
      // STEP 1: SAVE PHONE NUMBER IN USER TABLE
      const userResponse = await fetch(USER_ENDPOINT, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          phone: updatedProfile.phone || null,
        }),
      });

      const userData = await readResponse(userResponse);

      if (!userResponse.ok) {
        throw new Error(
          userData.message || "Failed to update your phone number."
        );
      }

      // STEP 2: SAVE COMPANY INFORMATION IN CLIENT PROFILE
      const payload = {
        companyName: updatedProfile.companyName,
        location: updatedProfile.location,
        website: updatedProfile.website,
        bio: updatedProfile.bio,
      };

      const response = await fetch(PROFILE_ENDPOINT, {
        method: profileExists ? "PUT" : "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Phone number was saved, but the client profile could not be updated."
        );
      }

      const savedProfile = {
        ...updatedProfile,

        phone: userData.user?.phone ?? updatedProfile.phone,

        companyName:
          data.profile?.companyName ?? payload.companyName,

        location:
          data.profile?.location ?? payload.location,

        website:
          data.profile?.website ?? payload.website,

        bio:
          data.profile?.bio ?? payload.bio,

        profileImageUrl:
          data.profile?.profileImageUrl ||
          profile.profileImageUrl,
      };

      // Update local state
      setProfile(savedProfile);
      setFormData(savedProfile);
      setProfileImagePreview(savedProfile.profileImageUrl);
      setProfileExists(true);
      setIsEditing(false);

      // Keep saved account information in sync
      updateSavedUser({
        phone: savedProfile.phone,
      });

      setMessage("Your profile has been saved successfully.");
      setMessageType("success");
    } catch (error) {
      console.error("SAVE CLIENT PROFILE ERROR:", error);

      setMessage(error.message || "Unable to save your profile.");
      setMessageType("error");
    } finally {
      setIsSaving(false);
    }
  };

  // CANCEL EDITING
  const handleCancel = () => {
    setFormData(profile);
    setProfileImagePreview(profile.profileImageUrl || "");
    setIsEditing(false);
    setMessage("");
  };

  // DISPLAY INFORMATION
  const fullName =
    `${profile.firstName} ${profile.lastName}`.trim() || "Your Name";

  const initials = fullName
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (isLoading) {
    return (
      <div className="ethio-client-profile">
        <div className="ethio-profile-message">
          Loading your profile...
        </div>
      </div>
    );
  }

  return (
    <div className="ethio-client-profile">
      <div className="ethio-client-profile-header">
        <div>
          <h1>My Profile</h1>
        </div>

        {!isEditing && (
          <button
            type="button"
            className="ethio-profile-edit-btn"
            onClick={() => {
              setFormData(profile);
              setIsEditing(true);
              setMessage("");
            }}
          >
            <Pencil size={17} />
            Edit Profile
          </button>
        )}
      </div>

      {message && (
        <div
          className={`ethio-profile-message ${messageType}`}
          role="alert"
        >
          {message}
        </div>
      )}

      <div className="ethio-profile-layout">
        {/* PROFILE SUMMARY */}
        <section className="ethio-profile-card ethio-profile-summary">
          <div className="ethio-profile-avatar-wrap">
            <div className="ethio-profile-avatar">
              {profile.profileImageUrl ? (
                <img
                  src={profile.profileImageUrl}
                  alt={`${fullName} profile`}
                />
              ) : (
                initials
              )}
            </div>

            <button
              type="button"
              className="ethio-client-avatar-edit"
              disabled={isSaving}
              onClick={() => setPhotoMenuOpen((open) => !open)}
              aria-label="Change profile photo"
            >
              <Camera size={15} />
            </button>

            {photoMenuOpen && (
              <div className="ethio-client-photo-menu">
                <button
                  type="button"
                  onClick={() => {
                    setPhotoMenuOpen(false);
                    photoCameraInput.current?.click();
                  }}
                >
                  <Camera size={15} />
                  Take a photo
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPhotoMenuOpen(false);
                    photoUploadInput.current?.click();
                  }}
                >
                  <UserRound size={15} />
                  Upload a photo
                </button>
              </div>
            )}

            <input
              ref={photoCameraInput}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={handleProfileImageChange}
            />

            <input
              ref={photoUploadInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={handleProfileImageChange}
            />
          </div>

          <h2>{fullName}</h2>

          <p className="ethio-profile-role">
            <BriefcaseBusiness size={15} />
            Client Account
          </p>

          <div className="ethio-profile-summary-divider" />

          <div className="ethio-profile-summary-item">
            <Mail size={17} />
            <span>{profile.email || "No email added"}</span>
          </div>

          <div className="ethio-profile-summary-item">
            <Phone size={17} />
            <span>{profile.phone || "No phone number added"}</span>
          </div>

          <div className="ethio-profile-summary-item">
            <MapPin size={17} />
            <span>{profile.location || "Location not added"}</span>
          </div>

          <div className="ethio-profile-summary-item">
            <Building2 size={17} />
            <span>{profile.companyName || "No company added"}</span>
          </div>

          <div className="ethio-profile-account-type">
            <span className="ethio-profile-status-dot" />
            Active Client
          </div>
        </section>

        {/* PROFILE DETAILS */}
        <section className="ethio-profile-card ethio-profile-details">
          <div className="ethio-profile-section-heading">
            <div>
              <h2>Personal Information</h2>
            </div>

            <UserRound size={22} />
          </div>

          <form onSubmit={handleSave}>
            <div className="ethio-profile-form-grid">
              {/* ACCOUNT INFORMATION - READ ONLY */}
              <div className="ethio-profile-field">
                <label htmlFor="firstName">First Name</label>

                <input
                  id="firstName"
                  name="firstName"
                  value={formData.firstName}
                  disabled
                  placeholder="First name"
                />
              </div>

              <div className="ethio-profile-field">
                <label htmlFor="lastName">Last Name</label>

                <input
                  id="lastName"
                  name="lastName"
                  value={formData.lastName}
                  disabled
                  placeholder="Last name"
                />
              </div>

              <div className="ethio-profile-field">
                <label htmlFor="email">Email Address</label>

                <input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  disabled
                  placeholder="example@email.com"
                />
              </div>

              {/* PHONE NUMBER - SAVED IN USER TABLE */}
              <div className="ethio-profile-field">
                <label htmlFor="phone">
                  <Phone size={15} />
                  Phone Number
                </label>

                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  disabled={!isEditing}
                  placeholder="+251 9XX XXX XXX"
                />
              </div>

              {/* CLIENT PROFILE INFORMATION */}
              <div className="ethio-profile-field">
                <label htmlFor="companyName">Company Name</label>

                <input
                  id="companyName"
                  name="companyName"
                  value={formData.companyName}
                  onChange={handleChange}
                  disabled={!isEditing}
                  placeholder="Your company name"
                />
              </div>

              <div className="ethio-profile-field">
                <label htmlFor="location">Location</label>

                <input
                  id="location"
                  name="location"
                  value={formData.location}
                  onChange={handleChange}
                  disabled={!isEditing}
                  placeholder="City, Ethiopia"
                />
              </div>

              <div className="ethio-profile-field ethio-profile-full-width">
                <label htmlFor="website">
                  <Globe size={15} />
                  Website
                </label>

                <input
                  id="website"
                  name="website"
                  type="url"
                  value={formData.website}
                  onChange={handleChange}
                  disabled={!isEditing}
                  placeholder="https://yourwebsite.com"
                />
              </div>

              <div className="ethio-profile-field ethio-profile-full-width">
                <label htmlFor="bio">
                  <FileText size={15} />
                  Bio
                </label>

                <textarea
                  id="bio"
                  name="bio"
                  value={formData.bio}
                  onChange={handleChange}
                  disabled={!isEditing}
                  placeholder="Tell freelancers about yourself or your company..."
                  rows={5}
                />
              </div>
            </div>

            {isEditing && (
              <div className="ethio-profile-form-actions">
                <button
                  type="button"
                  className="ethio-profile-cancel-btn"
                  onClick={handleCancel}
                  disabled={isSaving}
                >
                  <X size={17} />
                  Cancel
                </button>

                <button
                  type="submit"
                  className="ethio-profile-save-btn"
                  disabled={isSaving}
                >
                  <Save size={17} />
                  {isSaving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            )}
          </form>
        </section>
      </div>
    </div>
  );
}
