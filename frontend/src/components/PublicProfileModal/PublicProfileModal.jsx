import { useEffect, useState } from "react";
import {
  Award,
  ArrowLeft,
  BriefcaseBusiness,
  ExternalLink,
  GraduationCap,
  Loader2,
  MapPin,
  UserRound,
} from "lucide-react";
import { apiRequest } from "../../services/api";
import "./PublicProfileModal.css";

const formatMonthYear = (date) => {
  if (!date) return "Not specified";
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? "Not specified"
    : parsed.toLocaleDateString(undefined, { month: "short", year: "numeric" });
};

export default function PublicProfileModal({ userId, onClose }) {
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [photoFailed, setPhotoFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setRecord(null);
    setPhotoFailed(false);
    apiRequest(`/profiles/public/${userId}`)
      .then((data) => { if (active) setRecord(data); })
      .catch((loadError) => { if (active) setError(loadError.message || "Unable to load this profile."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId, reloadKey]);

  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const user = record?.user || {};
  const profile = record?.profile || {};
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ") ||
    (record?.role === "CLIENT" ? profile.companyName : "") || "EthioLance member";
  const isFreelancer = record?.role === "FREELANCER";
  const hasDetails = Boolean(
    profile.bio || profile.headline || profile.location || profile.hourlyRate ||
    profile.skills?.length || profile.experiences?.length || profile.educations?.length ||
    profile.certifications?.length || profile.portfolioItems?.length ||
    profile.companyName || profile.website || profile.projects?.length ||
    profile.reviewCount || profile.completedProjectCount
  );

  return (
    <main className="public-profile-page" aria-label="Public profile" aria-busy={loading}>
      <nav className="public-profile-back-row" aria-label="Profile navigation">
        <button type="button" className="public-profile-back" onClick={onClose} aria-label="Return to previous page">
          <ArrowLeft size={18} /><span>Back</span>
        </button>
      </nav>

      {loading ? (
        <div className="public-profile-loading" role="status"><Loader2 className="spin" size={28} /><span>Loading profile…</span></div>
      ) : error ? (
        <div className="public-profile-error" role="alert">
          <UserRound size={28} /><h1>Profile unavailable</h1><p>{error}</p>
          <button type="button" onClick={() => setReloadKey((key) => key + 1)}>Try again</button>
        </div>
      ) : (
        <>
          <header className="public-profile-header">
            <span className="public-profile-photo">
              {profile.profileImageUrl && !photoFailed
                ? <img src={profile.profileImageUrl} alt={`${name} profile`} onError={() => setPhotoFailed(true)} />
                : <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>}
            </span>
            <div className="public-profile-identity">
              <span className="public-profile-eyebrow">{isFreelancer ? "FREELANCER PROFILE" : "CLIENT PROFILE"}</span>
              <h1 id="public-profile-title">{name}</h1>
              <p>{isFreelancer ? profile.headline || "Freelancer" : profile.companyName || "Client"}</p>
              {profile.location && <small><MapPin size={15} />{profile.location}</small>}
            </div>
          </header>

          <div className="public-profile-content">
            {profile.bio && <section className="public-profile-section"><h2>About</h2><p className="public-profile-bio">{profile.bio}</p></section>}

            {isFreelancer && (
              <>
                <section className="public-profile-facts" aria-label="Professional details">
                  <div><span>Completed projects</span><strong>{profile.completedProjectCount || 0}</strong></div>
                  <div><span>Rating</span><strong>{profile.reviewCount ? `${Number(profile.averageRating).toFixed(1)} / 5 (${profile.reviewCount} ${profile.reviewCount === 1 ? "review" : "reviews"})` : "No reviews yet"}</strong></div>
                  <div><span>Member since</span><strong>{formatMonthYear(user.createdAt)}</strong></div>
                </section>
                {profile.skills?.length > 0 && <section className="public-profile-section"><h2>Skills</h2><div className="public-profile-skills">{profile.skills.map((skill, index) => <span key={`${skill}-${index}`}>{skill}</span>)}</div></section>}
                <section className="public-profile-section">
                  <h2><BriefcaseBusiness size={17} />Experience</h2>
                  {profile.experiences?.length ? <div className="public-profile-list public-profile-experience-list">{profile.experiences.map((item, index) => <article key={`${item.jobTitle}-${index}`}><strong>{item.jobTitle}</strong><span className="public-profile-entry-meta">{item.company}{item.location ? ` · ${item.location}` : ""}</span>{(item.startDate || item.endDate || item.isCurrent) && <small className="public-profile-date">{item.startDate ? formatMonthYear(item.startDate) : ""}{(item.startDate || item.isCurrent) && item.endDate && " – "}{item.isCurrent ? "Present" : item.endDate ? formatMonthYear(item.endDate) : ""}</small>}{item.description && <p>{item.description}</p>}</article>)}</div> : <p className="public-profile-empty">No experience has been added yet.</p>}
                </section>
                {profile.educations?.length > 0 && <section className="public-profile-section"><h2><GraduationCap size={17} />Education</h2><div className="public-profile-list">{profile.educations.map((item, index) => <article key={`${item.institution}-${index}`}><strong>{[item.degree, item.fieldOfStudy].filter(Boolean).join(" · ") || "Education"}</strong><span>{item.institution}</span>{(item.startDate || item.endDate) && <small>{formatMonthYear(item.startDate)} – {formatMonthYear(item.endDate)}</small>}{item.description && <p>{item.description}</p>}</article>)}</div></section>}
                <section className="public-profile-section">
                  <h2><Award size={17} />Certifications</h2>
                  {profile.certifications?.length ? <div className="public-profile-list public-profile-cert-list">{profile.certifications.map((item, index) => <article key={`${item.name}-${index}`}><strong>{item.name}</strong><span className="public-profile-entry-meta">{item.issuingOrganization}</span>{(item.issueDate || item.expiryDate) && <small className="public-profile-date">{item.issueDate && `Issued ${formatMonthYear(item.issueDate)}`}{item.expiryDate && `${item.issueDate ? " · " : ""}Expires ${formatMonthYear(item.expiryDate)}`}</small>}{item.description && <p>{item.description}</p>}{item.credentialId && <small className="public-profile-credential-id">Credential ID: {item.credentialId}</small>}{(item.credentialUrl || item.certificateDownloadUrl) && <div className="public-profile-item-links">{item.credentialUrl && <a href={item.credentialUrl} target="_blank" rel="noreferrer">Verify credential <ExternalLink size={14} /></a>}{item.certificateDownloadUrl && <a href={item.certificateDownloadUrl} target="_blank" rel="noreferrer">View certificate <ExternalLink size={14} /></a>}</div>}</article>)}</div> : <p className="public-profile-empty">No certifications have been added yet.</p>}
                </section>
                <section className="public-profile-section">
                  <h2><BriefcaseBusiness size={17} />Portfolio</h2>
                  {profile.portfolioItems?.length ? <div className="public-profile-list public-profile-portfolio-list">{profile.portfolioItems.map((item, index) => <article key={`${item.title}-${index}`}><strong>{item.title}</strong>{item.description && <p>{item.description}</p>}{item.technologies?.length > 0 && <div className="public-profile-technologies">{item.technologies.map((technology) => <span key={technology}>{technology}</span>)}</div>}{(item.projectUrl || item.fileDownloadUrl) && <div className="public-profile-item-links">{item.projectUrl && <a href={item.projectUrl} target="_blank" rel="noreferrer">View project <ExternalLink size={14} /></a>}{item.fileDownloadUrl && <a href={item.fileDownloadUrl} target="_blank" rel="noreferrer">View attached work <ExternalLink size={14} /></a>}</div>}</article>)}</div> : <p className="public-profile-empty">No portfolio projects have been added yet.</p>}
                </section>
              </>
            )}

            {!isFreelancer && <>
              <section className="public-profile-facts" aria-label="Client details">
                <div><span>Company</span><strong>{profile.companyName || "Not specified"}</strong></div>
                <div><span>Projects posted</span><strong>{profile.projectCount || 0}</strong></div>
                <div><span>Completed projects</span><strong>{profile.completedProjectCount || 0}</strong></div>
                <div><span>Rating</span><strong>{profile.reviewCount ? `${Number(profile.averageRating).toFixed(1)} / 5 (${profile.reviewCount} ${profile.reviewCount === 1 ? "review" : "reviews"})` : "No reviews yet"}</strong></div>
                <div><span>Member since</span><strong>{formatMonthYear(user.createdAt)}</strong></div>
                {profile.website && <div><span>Website</span><a href={profile.website} target="_blank" rel="noreferrer">Visit website <ExternalLink size={14} /></a></div>}
              </section>
              {profile.projects?.length > 0 && <section className="public-profile-section"><h2><BriefcaseBusiness size={17} />Open projects</h2><div className="public-profile-list">{profile.projects.map((project, index) => <article key={`${project.title}-${index}`}><strong>{project.title}</strong><span>{project.category?.name || "Uncategorized"}</span><small>Posted {formatMonthYear(project.createdAt)}</small></article>)}</div></section>}
            </>}
            {!hasDetails && <p className="public-profile-empty">This user hasn’t added more public profile details yet.</p>}
          </div>
        </>
      )}
    </main>
  );
}
