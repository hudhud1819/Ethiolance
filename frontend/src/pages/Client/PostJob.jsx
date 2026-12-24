
import { useEffect, useState } from "react";
import { Send, Loader2 } from "lucide-react";
import "./PostJob.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");

const JOBS_ENDPOINT = `${API_BASE_URL}/api/jobs`;
const CATEGORIES_ENDPOINT = `${JOBS_ENDPOINT}/categories`;

function getToken() {
  return (
    localStorage.getItem("ethioLanceToken") ||
    sessionStorage.getItem("ethioLanceToken")
  );
}

function getCurrentUser() {
  const savedUser =
    localStorage.getItem("ethioLanceUser") ||
    sessionStorage.getItem("ethioLanceUser");

  try {
    return savedUser ? JSON.parse(savedUser) : null;
  } catch {
    return null;
  }
}

async function readResponse(response) {
  const text = await response.text();

  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error("Invalid server response. Check your backend API.");
  }
}

function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

const INITIAL_FORM = {
  title: "",
  description: "",
  fixedBudget: "",
  deadline: "",
  requiredSkills: "",
  attachments: "",
  categoryId: "",
};

export default function PostJob({ changePage }) {
  const [formData, setFormData] = useState(INITIAL_FORM);

  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch categories from backend
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await fetch(CATEGORIES_ENDPOINT);

        const data = await readResponse(response);

        if (!response.ok) {
          throw new Error(data.message || "Failed to load categories.");
        }

        setCategories(data.categories || []);
      } catch (err) {
        console.error("Fetch categories error:", err);
        setError(err.message || "Unable to load job categories.");
      } finally {
        setCategoriesLoading(false);
      }
    };

    fetchCategories();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");
    setSuccess("");

    const token = getToken();
    const user = getCurrentUser();

    if (!token) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    if (!user || user.role !== "CLIENT") {
      setError("Only client accounts can post jobs.");
      return;
    }

    if (!categories.length) {
      setError("Job categories are unavailable. Please reload the page.");
      return;
    }

    const {
      title,
      description,
      fixedBudget,
      deadline,
      requiredSkills,
      attachments,
      categoryId,
    } = formData;

    // Required fields
    if (
      !title.trim() ||
      !description.trim() ||
      !deadline ||
      !categoryId
    ) {
      setError("Please complete all required fields.");
      return;
    }

    // Validate category
    const selectedCategory = categories.find(
      (category) => Number(category.id) === Number(categoryId)
    );

    if (!selectedCategory) {
      setError("Please select a valid job category.");
      return;
    }

    // Validate deadline
    const parsedDeadline = new Date(`${deadline}T23:59:59`);

    if (
      Number.isNaN(parsedDeadline.getTime()) ||
      parsedDeadline <= new Date()
    ) {
      setError("Please select a future deadline.");
      return;
    }

    // Validate pricing
    let pricingData = {};

    const budget = Number(fixedBudget);
    if (!fixedBudget || !Number.isFinite(budget) || budget <= 0) {
      setError("Please enter a valid fixed budget.");
      return;
    }
    pricingData.fixedBudget = budget;

    // Convert skills into an array
    const skillsArray = requiredSkills
      .split(/,|\n/)
      .map((skill) => skill.trim())
      .filter(Boolean);

    // Convert attachment URLs into an array
    const attachmentsArray = attachments
      .split("\n")
      .map((url) => url.trim())
      .filter(Boolean);

    // Validate attachment URLs
    const invalidAttachment = attachmentsArray.some((url) => {
      try {
        const parsedUrl = new URL(url);

        return !["http:", "https:"].includes(parsedUrl.protocol);
      } catch {
        return true;
      }
    });

    if (invalidAttachment) {
      setError(
        "Please enter valid HTTP or HTTPS attachment URLs, one per line."
      );
      return;
    }

    // Payload matching createJobController
    const jobPayload = {
      title: title.trim(),
      description: description.trim(),
      contractType: "FIXED_PRICE",
      deadline: parsedDeadline.toISOString(),
      requiredSkills: skillsArray,
      attachments: attachmentsArray,
      categoryId: Number(categoryId),
      isRemote: true,
      ...pricingData,
    };

    try {
      setLoading(true);

      const response = await fetch(JOBS_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(jobPayload),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Failed to post your job.");
      }

      setSuccess(
        data.message || "Your job has been posted successfully!"
      );

      setFormData({ ...INITIAL_FORM });

      setTimeout(() => {
        changePage?.("My Jobs");
      }, 1000);
    } catch (err) {
      console.error("Post job error:", err);
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ethio-client-page">
      <div className="ethio-client-page-heading">
        <div>
          <h1>Post a Job</h1>
         
        </div>
      </div>

      <form className="ethio-client-form" onSubmit={handleSubmit}>
        {error && (
          <div className="ethio-client-form-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="ethio-client-form-success" role="status">
            {success}
          </div>
        )}

        {/* Job Title */}
        <div className="ethio-client-form-group">
          <label htmlFor="title">Job Title</label>
          <input
            id="title"
            type="text"
            name="title"
            value={formData.title}
            onChange={handleChange}
            placeholder="e.g. Build an e-commerce website"
            maxLength={150}
            required
            disabled={loading}
          />
        </div>

        {/* Description */}
        <div className="ethio-client-form-group">
          <label htmlFor="description">Project Description</label>
          <textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Explain your project requirements, goals, and expectations..."
            rows={7}
            required
            disabled={loading}
          />
        </div>

        {/* Category */}
        <div className="ethio-client-form-group">
          <label htmlFor="categoryId">Job Category</label>

          <select
            id="categoryId"
            name="categoryId"
            value={formData.categoryId}
            onChange={handleChange}
            required
            disabled={loading || categoriesLoading || !categories.length}
          >
            <option value="">
              {categoriesLoading
                ? "Loading categories..."
                : categories.length
                  ? "Select a category"
                  : "No categories available"}
            </option>

            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        {/* The backend requires a contract type; fixed price is the default posting model. */}
        <div className="ethio-client-form-group">
          <label htmlFor="fixedBudget">Project Budget (ETB)</label>
          <input
            id="fixedBudget"
            type="number"
            name="fixedBudget"
            value={formData.fixedBudget}
            onChange={handleChange}
            placeholder="Enter your project budget"
            min="0.01"
            step="0.01"
            required
            disabled={loading}
          />
        </div>

        {/* Deadline */}
        <div className="ethio-client-form-group">
          <label htmlFor="deadline">Project Deadline</label>

          <input
            id="deadline"
            type="date"
            name="deadline"
            value={formData.deadline}
            onChange={handleChange}
            min={getTodayDate()}
            required
            disabled={loading}
          />
        </div>

        {/* Required Skills */}
        <div className="ethio-client-form-group">
          <label htmlFor="requiredSkills">Required Skills</label>

          <textarea
            id="requiredSkills"
            name="requiredSkills"
            value={formData.requiredSkills}
            onChange={handleChange}
            placeholder="React, Node.js, PostgreSQL, UI/UX Design"
            rows={3}
            disabled={loading}
          />

        
        </div>

        {/* Attachments */}
        <div className="ethio-client-form-group">
          <label htmlFor="attachments">Project Attachment URLs</label>

          <textarea
            id="attachments"
            name="attachments"
            value={formData.attachments}
            onChange={handleChange}
            placeholder="Paste file URLs here, one URL per line"
            rows={3}
            disabled={loading}
          />

        
        </div>

      

        {/* Submit */}
        <button
          type="submit"
          className="ethio-client-primary-button"
          disabled={loading || categoriesLoading || !categories.length}
        >
          {loading ? (
            <>
              <Loader2 size={18} className="spin" />
              Posting...
            </>
          ) : (
            <>
              <Send size={18} />
              Submit Job
            </>
          )}
        </button>
      </form>
    </div>
  );
}
