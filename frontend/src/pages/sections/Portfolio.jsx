import { useEffect, useRef, useState } from "react";
import {
  Plus, X, FileText,
  FolderOpen, Pencil, ExternalLink, Trash2,
} from "lucide-react";
import "./Portfolio.css";
import { apiRequest } from "../../services/api";

const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const emptyProject = () => ({
  id: null, title: "", description: "", skills: [], content: [], file: null,
  url: "",
});

const mapPortfolioItem = (item) => ({
  id: item.id,
  title: item.title || "",
  description: item.description || "",
  skills: Array.isArray(item.technologies) ? item.technologies : [],
  url: item.projectUrl || "",
  status: "published",
  fileDownloadUrl: item.fileDownloadUrl || "",
  content: item.fileDownloadUrl ? [{ id: `remote-${item.id}`, name: "Attached file", type: "file", data: item.fileDownloadUrl }] : [],
});

export default function Portfolio() {
  const [projects, setProjects] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [skillInput, setSkillInput] = useState("");
  const [error, setError] = useState("");
  const fileInput = useRef(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const loadPortfolio = async () => {
      try {
        await apiRequest("/profiles/freelancer/me");
      } catch (profileError) {
        if (profileError.message !== "Freelancer profile not found") throw profileError;
        await apiRequest("/profiles/freelancer/me", { method: "POST", body: JSON.stringify({}) });
      }
      return apiRequest("/profiles/freelancer/portfolio");
    };
    loadPortfolio()
      .then(({ portfolioItems = [] }) => {
        if (active) setProjects(portfolioItems.map(mapPortfolioItem));
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Could not load your portfolio.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const openNew = () => {
    setDraft(emptyProject());
    setSkillInput("");
    setError("");
    setIsOpen(true);
  };

  const openEdit = (project) => {
    setDraft({
      ...project,
      skills: Array.isArray(project.skills)
        ? [...project.skills]
        : String(project.technologies || "").split(",").map((x) => x.trim()).filter(Boolean),
      content: Array.isArray(project.content) ? [...project.content] : [],
      file: null,
    });
    setSkillInput("");
    setError("");
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
    setDraft(null);
    setError("");
  };

  const updateDraft = (field, value) => setDraft((old) => ({ ...old, [field]: value }));

  const addSkill = () => {
    const skill = skillInput.trim();
    if (!skill || draft.skills.length >= 5) return;
    if (draft.skills.some((item) => item.toLowerCase() === skill.toLowerCase())) {
      setSkillInput("");
      return;
    }
    updateDraft("skills", [...draft.skills, skill]);
    setSkillInput("");
  };

  const handleFile = (event) => {
    const file = event.target.files?.[0];
    if (!file || !draft) return;
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf", "audio/mpeg", "video/mp4"];
    if (!allowed.includes(file.type)) {
      setError("Attach a JPG, PNG, WebP, PDF, MP3, or MP4 file.");
      event.target.value = "";
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setError("Attachments must be 50 MB or smaller.");
      event.target.value = "";
      return;
    }
    setDraft((old) => ({ ...old, file, content: [...old.content.filter((entry) => entry.type === "link"), { id: makeId(), name: file.name, type: file.type, data: "" }] }));
    setError("");
    event.target.value = "";
  };

  const saveProject = async () => {
    if (!draft.title.trim()) {
      setError("Add a project title before saving.");
      return;
    }
    const technologies = [...draft.skills];
    const pendingTechnology = skillInput.trim();
    if (pendingTechnology && technologies.length < 5 && !technologies.some((item) => item.toLowerCase() === pendingTechnology.toLowerCase())) {
      technologies.push(pendingTechnology);
    }
    if (technologies.length === 0) {
      setError("Add at least one technology before saving.");
      return;
    }
    if (draft.url && !/^https?:\/\//i.test(draft.url.trim())) {
      setError("Enter a valid project URL beginning with http:// or https://.");
      return;
    }
    setIsSaving(true);
    setError("");
    try {
      const body = new FormData();
      body.append("title", draft.title.trim());
      body.append("description", draft.description.trim());
      body.append("projectUrl", draft.url.trim());
      body.append("technologies", JSON.stringify(technologies));
      if (draft.file) body.append("file", draft.file);
      await apiRequest(
        draft.id ? `/profiles/freelancer/portfolio/${draft.id}` : "/profiles/freelancer/portfolio",
        { method: draft.id ? "PUT" : "POST", body }
      );
      const { portfolioItems = [] } = await apiRequest("/profiles/freelancer/portfolio");
      setProjects(portfolioItems.map(mapPortfolioItem));
      closeModal();
    } catch (requestError) {
      setError(requestError.message || "Could not save this project.");
    } finally {
      setIsSaving(false);
    }
  };

  const removeAttachment = (file) => {
    updateDraft("content", draft.content.filter((item) => item.id !== file.id));
    if (file.type !== "link") updateDraft("file", null);
  };

  const deleteProject = async (id) => {
    if (window.confirm("Delete this portfolio project?")) {
      try {
        await apiRequest(`/profiles/freelancer/portfolio/${id}`, { method: "DELETE" });
        setProjects((old) => old.filter((item) => item.id !== id));
      } catch (requestError) {
        setError(requestError.message || "Could not delete this project.");
      }
    }
  };

  return (
    <div className="eth-portfolio-page">
      <div className="eth-portfolio-heading">
        <button className="eth-portfolio-primary" type="button" onClick={openNew}>
          <Plus size={17} /> Add project
        </button>
      </div>

      {error && !isOpen && <p className="eth-portfolio-error" role="alert">{error}</p>}
      {isLoading && <p role="status">Loading portfolio…</p>}

      {!isLoading && projects.length ? (
        <div className="eth-project-grid">
          {projects.map((project) => (
            <article className="eth-project-card" key={project.id}>
              <div className="eth-project-card-top">
                <span className="eth-project-folder"><FolderOpen size={20} /></span>
                <span className={`eth-project-status ${project.status === "draft" ? "draft" : "published"}`}>
                  {project.status === "draft" ? "Draft" : "Published"}
                </span>
                <div className="eth-project-actions">
                  <button type="button" onClick={() => openEdit(project)} aria-label={`Edit ${project.title || "project"}`} title="Edit project"><Pencil size={15} /></button>
                  <button type="button" onClick={() => deleteProject(project.id)} aria-label={`Delete ${project.title || "project"}`} title="Delete project"><Trash2 size={15} /></button>
                </div>
              </div>
              <h3>{project.title || "Untitled project"}</h3>
              {project.role && <span className="eth-project-role">{project.role}</span>}
              <p>{project.description || "No description added."}</p>
              <div className="eth-project-tags">{(project.skills || []).map((skill) => <span key={skill}>{skill}</span>)}</div>
              {project.content?.some((file) => file.type?.startsWith("image/")) && (
                <div className="eth-project-thumbnails">
                  {project.content.filter((file) => file.type?.startsWith("image/")).slice(0, 3).map((file) => <img key={file.id} src={file.data} alt={file.name} />)}
                </div>
              )}
              {project.url?.startsWith("http") && <a className="eth-project-link" href={project.url} target="_blank" rel="noreferrer">View project <ExternalLink size={13} /></a>}
            </article>
          ))}
        </div>
      ) : (
        <div className="eth-portfolio-empty">
          <span><FolderOpen size={27} /></span>
          <h2>Your portfolio is waiting</h2>
          <p>Add your first project to show clients what you can do.</p>
          <button type="button" className="eth-portfolio-primary" onClick={openNew}><Plus size={16} /> Add your first project</button>
        </div>
      )}

      {isOpen && draft && (
        <div className="eth-portfolio-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}>
          <section className="eth-portfolio-modal" role="dialog" aria-modal="true" aria-labelledby="eth-portfolio-modal-title">
          <header className="eth-portfolio-modal-head">
            <div>
              <h2 id="eth-portfolio-modal-title">Add a portfolio project</h2>
              <p>Add the project title, description, technologies, URL, and file.</p>
            </div>
            <button className="eth-portfolio-close" type="button" onClick={closeModal} aria-label="Close"><X size={25} /></button>
          </header>

          <div className="eth-portfolio-form">
                  <div className="eth-portfolio-fields">
                    <label className="eth-portfolio-field">
                      <span>Project title <b>*</b></span>
                      <input maxLength={70} value={draft.title} onChange={(e) => updateDraft("title", e.target.value)} placeholder="Enter a brief but descriptive title." />
                      <small>{70 - draft.title.length} characters left</small>
                    </label>
                    <label className="eth-portfolio-field">
                      <span>Project description <b>*</b></span>
                      <textarea maxLength={600} rows={3} value={draft.description} onChange={(e) => updateDraft("description", e.target.value)} placeholder="Briefly describe the project's goals, your solution and the impact you made here." />
                      <small>{600 - draft.description.length} characters left</small>
                    </label>
                    <div className="eth-portfolio-field">
                      <span>Technologies <b>*</b></span>
                      <div className="eth-skill-entry">
                        <input value={skillInput} disabled={draft.skills.length >= 5} onChange={(e) => setSkillInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }} placeholder="Add technologies used in this project" />
                        <button type="button" onClick={addSkill} disabled={!skillInput.trim() || draft.skills.length >= 5}><Plus size={17} /></button>
                      </div>
                      <small>{5 - draft.skills.length} technologies left</small>
                      <div className="eth-project-tags eth-project-tags-edit">{draft.skills.map((skill) => <span key={skill}>{skill}<button type="button" onClick={() => updateDraft("skills", draft.skills.filter((item) => item !== skill))}><X size={12} /></button></span>)}</div>
                    </div>
                  </div>

            <div className="eth-portfolio-content-column">
              <div className="eth-content-drop">
                <strong>Project file</strong>
                <span>Attach a JPG, PNG, WebP, PDF, MP3, or MP4 file up to 50 MB.</span>
                <div className="eth-content-tools">
                  <button type="button" onClick={() => fileInput.current?.click()} aria-label="Add file"><FileText size={18} /><span>Add file</span></button>
                </div>
                <input ref={fileInput} className="eth-hidden-file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf,audio/mpeg,video/mp4" onChange={handleFile} />
              </div>
              {draft.content.length > 0 && (
                <div className="eth-portfolio-attachments">
                  {draft.content.map((file) => (
                    <div key={file.id}>
                      {file.type === "link" && file.data?.startsWith("http")
                        ? <a href={file.data} target="_blank" rel="noreferrer">{file.name}</a>
                        : file.data?.startsWith("http")
                          ? <a href={file.data} target="_blank" rel="noreferrer">{file.name}</a>
                          : <span>{file.name}</span>}
                      {!file.id?.startsWith("remote-") && <button type="button" onClick={() => removeAttachment(file)} aria-label={`Remove ${file.name}`}><X size={14} /></button>}
                    </div>
                  ))}
                </div>
              )}
              <label className="eth-portfolio-field eth-portfolio-url">
                <span>Project URL <em>(optional)</em></span>
                <input type="url" value={draft.url} onChange={(event) => updateDraft("url", event.target.value)} placeholder="https://your-project.com" />
              </label>
            </div>
          </div>
          {error && <p className="eth-portfolio-error" role="alert">{error}</p>}
          <footer className="eth-portfolio-footer">
            <button type="button" className="eth-portfolio-primary" onClick={saveProject} disabled={isSaving}>{isSaving ? "Saving…" : "Save project"}</button>
          </footer>
          </section>
        </div>
      )}
    </div>
  );
}
