const configuredApiUrl = (import.meta.env.VITE_API_URL || "http://localhost:5000")
  .replace(/\/$/, "")
  .replace(/\/api$/i, "");

const hasValue = (value) =>
  Array.isArray(value) ? value.length > 0 : String(value ?? "").trim().length > 0;

export async function getProfileSetupPath(user, token) {
  const isClient = user?.role === "CLIENT";
  const isFreelancer = user?.role === "FREELANCER";
  if (!isClient && !isFreelancer) return null;

  const profileType = isClient ? "client" : "freelancer";
  const setupPath = isClient
    ? "/client/create-profile"
    : "/freelancer-dashboard?section=My%20Profile";

  try {
    const response = await fetch(`${configuredApiUrl}/api/profiles/${profileType}/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.status === 404) return setupPath;
    if (!response.ok) return null;

    const { profile } = await response.json();
    const fields = isClient
      ? [profile?.companyName, profile?.location, profile?.website, profile?.bio, profile?.profileImageUrl]
      : [profile?.headline, profile?.bio, profile?.location, profile?.hourlyRate, profile?.skills, profile?.experiences, profile?.educations];

    return fields.some(hasValue) ? null : setupPath;
  } catch {
    // Keep sign-in available if the profile check cannot reach the API.
    return null;
  }
}
