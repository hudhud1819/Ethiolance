import { useCallback, useEffect, useState } from "react";
import {
    ArrowRight,
    Search,
    Code2,
    Palette,
    PenTool,
    Megaphone,
    Video,
    Database,
    Wallet,
    ShieldCheck,
    Users,
    BriefcaseBusiness,
    Sparkles,
    CheckCircle2,
    Globe,
  } from "lucide-react";
  
  import "./HomePage.css";
  const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000")
    .replace(/\/api\/?$/, "")
    .replace(/\/$/, "");
  const categoryDescriptions = {
    "Web Development": "Websites, web applications, and frontend or backend work.",
    "Mobile App Development": "Mobile apps for Android, iOS, and cross-platform projects.",
    "UI/UX Design": "Product research, user flows, wireframes, and interface design.",
    "Graphic Design": "Branding, illustrations, marketing graphics, and visual assets.",
    "Data Science": "Data analysis, modeling, dashboards, and insights.",
    "Artificial Intelligence": "Machine learning, AI integrations, and intelligent tools.",
    Cybersecurity: "Security reviews, testing, and protection for digital systems.",
    "Software Testing & QA": "Testing, quality assurance, and release support.",
    "Database Management": "Database design, optimization, and administration.",
    "Digital Marketing": "Search, social media, campaigns, and online growth.",
    "Content Writing": "Articles, website copy, editing, and other written content.",
    "Video Editing": "Video editing, motion graphics, and post-production.",
  };
  const getCategoryIcon = (name) => {
    if (/design/i.test(name)) return Palette;
    if (/marketing/i.test(name)) return Megaphone;
    if (/database/i.test(name)) return Database;
    if (/video/i.test(name)) return Video;
    if (/content/i.test(name)) return PenTool;
    return Code2;
  };
  
  function HomePage({ onRegisterClick, onLoginClick }) {
    const [categoryQuery, setCategoryQuery] = useState("");
    const [categories, setCategories] = useState([]);
    const [categoriesLoading, setCategoriesLoading] = useState(true);
    const [categoriesError, setCategoriesError] = useState("");
    const [featuredJobs, setFeaturedJobs] = useState([]);
    const [jobSearch, setJobSearch] = useState("");
    const [jobsLoading, setJobsLoading] = useState(true);
    const [jobsError, setJobsError] = useState("");

    const fetchFeaturedJobs = useCallback(async (search = "") => {
      setJobsLoading(true);
      setJobsError("");
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        const response = await fetch(`${API_BASE_URL}/api/jobs/featured?${params}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load projects.");
        setFeaturedJobs(Array.isArray(data.jobs) ? data.jobs : []);
      } catch (error) {
        setJobsError(error.message || "Unable to load projects.");
        setFeaturedJobs([]);
      } finally {
        setJobsLoading(false);
      }
    }, []);

    useEffect(() => {
      fetchFeaturedJobs();
    }, [fetchFeaturedJobs]);

    useEffect(() => {
      let isMounted = true;
      fetch(`${API_BASE_URL}/api/jobs/categories`)
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok) throw new Error(data.message || "Unable to load categories.");
          return Array.isArray(data) ? data : data.categories || [];
        })
        .then((items) => {
          if (isMounted) setCategories(items.filter((item) => item?.name));
        })
        .catch((error) => {
          if (isMounted) setCategoriesError(error.message || "Unable to load categories.");
        })
        .finally(() => {
          if (isMounted) setCategoriesLoading(false);
        });

      return () => { isMounted = false; };
    }, []);

    useEffect(() => {
      const handleSearch = (event) => setCategoryQuery(String(event.detail || "").trim());
      window.addEventListener("ethio-search", handleSearch);
      return () => window.removeEventListener("ethio-search", handleSearch);
    }, []);

    const visibleCategories = categories.filter((category) =>
      `${category.name} ${categoryDescriptions[category.name] || ""}`
        .toLowerCase()
        .includes(categoryQuery.toLowerCase())
    );
    const handleRegisterClick = (event) => {
      event.preventDefault();
      onRegisterClick?.();
    };
  
    const handleLoginClick = (event) => {
      event.preventDefault();
      onLoginClick?.();
    };

    const formatJobBudget = (job) => {
      const amount = (value) => Number(value || 0).toLocaleString();
      return job.contractType === "HOURLY"
        ? `ETB ${amount(job.hourlyMinRate)}–${amount(job.hourlyMaxRate)} / hr`
        : job.fixedBudget == null
          ? "Budget not specified"
          : `ETB ${amount(job.fixedBudget)}`;
    };
  
    return (
    <div className="homepage">
        {/* Hero section */}
        <section className="hero" id="home">
          <div className="container hero-container">
            <div className="hero-content">
              <div className="hero-badge">
                <Sparkles size={16} />
                <span>Made for Ethiopian talent</span>
              </div>
  
              <h1>
                Your skills.
                <br />
                Your future.
                <br />
                <span className="hero-highlight">
                  Your opportunity.
                </span>
              </h1>
  
              <p className="hero-description">
                EthioLance connects Ethiopian freelancers with clients
                who value their skills. Discover opportunities, work
                together, and grow your career in one place.
              </p>
  
              <div className="hero-actions">
                <a
                  href="#latest-jobs"
                  className="button button-primary"
                >
                  Find work <ArrowRight size={18} />
                </a>
  
                <a
                  href="#hire-talent"
                  className="button button-secondary"
                >
                  Hire talent
                </a>
              </div>
  
              <div className="hero-trust">
                <ShieldCheck size={19} />
                <span>
                  A smarter way to work, connect, and grow.
                </span>
              </div>
            </div>
  
            <div className="hero-visual">
              <div className="hero-card hero-card-main">
                <div className="hero-card-top">
                  <span className="hero-card-label">
                    Your next opportunity
                  </span>
                  <BriefcaseBusiness size={22} />
                </div>
  
                <h3>Build something great.</h3>
  
                <p>
                  Connect your skills with projects that matter.
                </p>
  
                <div className="hero-card-tags">
                  <span>Web Development</span>
                  <span>UI/UX Design</span>
                  <span>Content</span>
                </div>
  
                <div className="hero-card-bottom">
                  <div className="hero-card-avatar">
                    <Users size={21} />
                  </div>
  
                  <div>
                    <strong>Skills meet opportunity</strong>
                    <p>Start your journey with EthioLance</p>
                  </div>
  
                  <CheckCircle2 size={22} />
                </div>
              </div>
  
              <div className="floating-card floating-card-top">
                <Sparkles size={18} />
                <span>Discover your potential</span>
              </div>
  
              <div className="floating-card floating-card-bottom">
                <Globe size={18} />
                <span>Connecting Ethiopian talent</span>
              </div>
            </div>
          </div>
        </section>
  
        {/* Featured jobs from the public jobs endpoint */}
        <section className="section featured-jobs-section" id="latest-jobs">
          <div className="container">
            <div className="section-heading">
              <span className="section-eyebrow">Open projects</span>
              <h2>Find projects that fit your skills</h2>
              <p>Search current projects by title, description, skill, or category.</p>
            </div>
            <form className="featured-job-search" onSubmit={(event) => { event.preventDefault(); fetchFeaturedJobs(jobSearch); }} role="search">
              <Search size={19} aria-hidden="true" />
              <input
                type="search"
                value={jobSearch}
                onChange={(event) => setJobSearch(event.target.value)}
                placeholder="Search jobs, skills, or categories"
                aria-label="Search open projects"
              />
              <button className="button button-primary" type="submit" disabled={jobsLoading}>
                Search
              </button>
            </form>
            {jobsLoading ? (
              <p className="category-no-results" role="status">Loading open projects...</p>
            ) : jobsError ? (
              <p className="category-no-results" role="alert">{jobsError}</p>
            ) : featuredJobs.length ? (
              <div className="featured-job-grid">
                {featuredJobs.map((job) => (
                  <article className="featured-job-card" key={job.id}>
                    <span className="featured-job-category">{job.category?.name || "Open project"}</span>
                    <h3>{job.title}</h3>
                    <p>{job.description}</p>
                    <div className="featured-job-card-footer">
                      <span><Wallet size={15} />{formatJobBudget(job)}</span>
                      <button type="button" onClick={onRegisterClick}>View project <ArrowRight size={15} /></button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="category-no-results">No open projects match that search. Try another skill or category.</p>
            )}
            <div className="featured-jobs-join">
              <span>Want to apply? Create a freelancer account to send proposals and manage your work.</span>
              <button type="button" className="button button-primary" onClick={onRegisterClick}>Join EthioLance <ArrowRight size={16} /></button>
            </div>
          </div>
        </section>

        {/* Categories section */}
        <section
          className="section categories-section"
          id="categories"
        >
          <div className="container">
            <div className="section-heading">
              <span className="section-eyebrow">
                Explore opportunities
              </span>
  
              <h2>Find work that matches your skills</h2>
  
              <p>
                Explore different fields and discover where your
                talents can take you.
              </p>
              {categoryQuery && (
                <button className="clear-category-search" type="button" onClick={() => setCategoryQuery("")}>
                  Showing matches for “{categoryQuery}” · Clear search
                </button>
              )}
            </div>
  
            {categoriesLoading ? (
              <p className="category-no-results">Loading skill categories…</p>
            ) : categoriesError ? (
              <p className="category-no-results" role="status">{categoriesError}</p>
            ) : <div className="categories-grid">
              {visibleCategories.map((category) => {
                const Icon = getCategoryIcon(category.name);
  
                return (
                  <a
                    href="#find-work"
                    className="category-card"
                    key={category.id ?? category.name}
                  >
        <div className="category-icon !bg-gradient-to-br from-amber-200 via-amber-400 to-yellow-600 !text-amber-950 shadow-lg shadow-amber-500/30">
  <Icon
    size={30}
    strokeWidth={2.5}
    className="drop-shadow-md"
  />
</div>
                    <h3>{category.name}</h3>
  
                    <p>{categoryDescriptions[category.name] || `Explore projects in ${category.name}.`}</p>
  
                    <span className="category-link">
                      Explore category
                      <ArrowRight size={17} />
                    </span>
                  </a>
                );
              })}
            </div>}
            {!categoriesLoading && !categoriesError && visibleCategories.length === 0 && (
              <p className="category-no-results">No categories match “{categoryQuery}”. Try a different skill or search term.</p>
            )}
          </div>
        </section>
  
        {/* Freelancer and client sections */}
        <section className="section roles-section" id="find-work">
          <div className="container roles-grid">
            <div className="role-card role-card-freelancer">
              <div className="role-icon">
                <Code2 size={27} />
              </div>
  
              <span className="section-eyebrow">
                For freelancers
              </span>
  
              <h2>Turn your skills into opportunities.</h2>
  
              <p>
                Build your professional profile, showcase your
                portfolio, discover projects, and connect with clients
                looking for your expertise.
              </p>
  
              <ul className="role-features">
                <li>
                  <CheckCircle2 size={18} />
                  Discover relevant job opportunities
                </li>
  
                <li>
                  <CheckCircle2 size={18} />
                  Submit proposals to clients
                </li>
  
                <li>
                  <CheckCircle2 size={18} />
                  Manage projects and milestones
                </li>
              </ul>
  
              <a
                href="/register"
                className="button button-primary"
                onClick={handleRegisterClick}
              >
                Start freelancing <ArrowRight size={18} />
              </a>
            </div>
  
            {/* Client section */}
            <div className="role-card role-card-client" id="hire-talent">
              <div className="role-icon">
                <BriefcaseBusiness size={27} />
              </div>
  
              <span className="section-eyebrow">
                For clients
              </span>
  
              <h2>Find the right talent for your project.</h2>
  
              <p>
                Bring your ideas to life by discovering skilled
                Ethiopian professionals who can help your business
                move forward.
              </p>
  
              <ul className="role-features">
                <li>
                  <CheckCircle2 size={18} />
                  Post jobs with clear requirements
                </li>
  
                <li>
                  <CheckCircle2 size={18} />
                  Review proposals and freelancer profiles
                </li>
  
                <li>
                  <CheckCircle2 size={18} />
                  Manage contracts and project milestones
                </li>
              </ul>
  
              <a
                href="/register"
                className="button button-secondary"
                onClick={handleRegisterClick}
              >
                Find talent <ArrowRight size={18} />
              </a>
            </div>
          </div>
        </section>

        {/* About EthioLance */}
        <section className="section about-section" id="about-us">
          <div className="container">
            <div className="section-heading">
              <span className="section-eyebrow">About EthioLance</span>
              <h2>A place for Ethiopian talent and meaningful work</h2>
              <p>EthioLance brings clients and freelancers together to find each other, agree on work, and manage projects in one platform.</p>
            </div>
            <div className="about-info-grid">
              <article className="step-card about-info-card">
                <div className="step-icon"><Users size={24} /></div>
                <h3>Built for both sides</h3>
                <p>Freelancers can create profiles and show their skills. Clients can share project requirements and review proposals.</p>
              </article>
              <article className="step-card about-info-card">
                <div className="step-icon"><Search size={24} /></div>
                <h3>Discover the right fit</h3>
                <p>Browse open projects by category and skills, or explore freelancer profiles to find relevant experience.</p>
              </article>
              <article className="step-card about-info-card">
                <div className="step-icon"><BriefcaseBusiness size={24} /></div>
                <h3>Manage project work</h3>
                <p>Keep proposals, contracts, milestones, submissions, and project conversations together in your workspace.</p>
              </article>
            </div>
          </div>
        </section>
  
        {/* How it works */}
        <section
          className="section how-section"
          id="how-it-works"
        >
          <div className="container">
            <div className="section-heading">
              <span className="section-eyebrow">
                Simple and straightforward
              </span>
  
              <h2>How EthioLance works</h2>
  
              <p>Get started with a few simple steps.</p>
            </div>
  
            <div className="steps-grid">
              <div className="step-card">
                <div className="step-number">01</div>
                <div className="step-icon">
                  <Users size={25} />
                </div>
  
                <h3>Create your account</h3>
  
                <p>
                  Register as a freelancer or a client and set up
                  your account.
                </p>
              </div>
  
              <div className="step-card">
                <div className="step-number">02</div>
                <div className="step-icon">
                  <Search size={25} />
                </div>
  
                <h3>Explore opportunities</h3>
  
                <p>
                  Find projects that match your skills or discover
                  professionals for your needs.
                </p>
              </div>
  
              <div className="step-card">
                <div className="step-number">03</div>
                <div className="step-icon">
                  <BriefcaseBusiness size={25} />
                </div>
  
                <h3>Work together</h3>
  
                <p>
                  Manage proposals, contracts, milestones, and
                  payments in one place.
                </p>
              </div>
            </div>
          </div>
        </section>
  
        {/* Footer */}
        <footer className="footer" id="contact">
          <div className="container footer-container">
            <div className="footer-main">
              <div className="footer-brand-block">
                <a className="brand footer-brand" href="#home">
                  <span className="brand-mark">e</span>
                  <span>ethio<span className="brand-accent">lance</span></span>
                </a>
                <p>Great things happen when skills meet opportunity.</p>
              </div>

              <nav className="footer-column" aria-label="Explore EthioLance">
                <h3>Explore</h3>
                <a href="#about-us">About EthioLance</a>
                <a href="#categories">Skill categories</a>
                <a href="#how-it-works">How it works</a>
              </nav>

              <div className="footer-column">
                <h3>Get started</h3>
                <p>Sign in to access your workspace, or create an account to join EthioLance.</p>
                <a href="/login" onClick={handleLoginClick}>Sign in</a>
                <a href="/register" onClick={handleRegisterClick}>Create an account</a>
              </div>

              <div className="footer-column">
                <h3>Contact</h3>
                <p>For questions about an active project, sign in to access your project messages.</p>
                <a href="/login" onClick={handleLoginClick}>Open your messages</a>
              </div>
            </div>

            <div className="footer-bottom">
              <p className="footer-copyright">© {new Date().getFullYear()} EthioLance. All rights reserved.</p>
              <span>Made for Ethiopian talent</span>
            </div>
          </div>
        </footer>
  </div>
    );
  }
  
  export default HomePage;
