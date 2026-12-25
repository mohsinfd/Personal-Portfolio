import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  Github,
  Linkedin,
  Mail,
  Menu,
  Moon,
  Sun,
} from "lucide-react";
import CollectionPage from "./CollectionPage";
import { SITE_DATA } from "./data/site";
import { getPageMeta } from "./data/seo";
import { RESUME_TXT } from "./constants";
import { Hero } from "./components/Hero";
import { SelectedWorkSection } from "./components/SelectedWorkSection";
import { ExperienceTimeline } from "./components/ExperienceTimeline";
import { EngineeringDemos } from "./components/EngineeringDemos";
import { WorkPage } from "./components/WorkPage";
import { MissingPage } from "./components/MissingPage";

export const ThemeContext = createContext({
  isDark: false,
  toggleTheme: () => {},
});

function ThemeToggle() {
  const { isDark, toggleTheme } = useContext(ThemeContext);
  const label = isDark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button
      type="button"
      className="icon-button tooltip-button"
      onClick={toggleTheme}
      aria-label={label}
    >
      <span className="tooltip" role="tooltip">
        {label}
      </span>
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

function SiteHeader() {
  const [activeSection, setActiveSection] = useState("");
  const menuRef = useRef<HTMLDetailsElement>(null);
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (menuRef.current) menuRef.current.open = false;
  }, [pathname, hash]);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (
        menuRef.current?.open &&
        !menuRef.current.contains(event.target as Node)
      )
        menuRef.current.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menuRef.current?.open) {
        menuRef.current.open = false;
        menuRef.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  useEffect(() => {
    if (pathname !== "/") {
      setActiveSection("work");
      return;
    }
    setActiveSection("");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { rootMargin: "-15% 0px -65% 0px" },
    );
    document
      .querySelectorAll("#top, #work, #background, #elsewhere, #contact")
      .forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [pathname]);

  return (
    <header className="site-header">
      <div className="header-inner page-width">
        <Link to="/#top" className="site-brand">
          Mohsin Dingankar
          <span className="brand-dot" aria-hidden="true" />
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          {[
            { id: "work", label: "Work" },
            { id: "background", label: "Background" },
            { id: "elsewhere", label: "Elsewhere" },
          ].map((item) => (
            <Link
              key={item.id}
              to={`/#${item.id}`}
              className={activeSection === item.id ? "active" : ""}
              aria-current={activeSection === item.id ? "location" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <details className="mobile-menu" ref={menuRef}>
            <summary className="icon-button" aria-label="Navigation menu">
              <Menu size={19} />
            </summary>
            <nav aria-label="Mobile navigation">
              {[
                { id: "work", label: "Work" },
                { id: "background", label: "Background" },
                { id: "elsewhere", label: "Elsewhere" },
                { id: "contact", label: "Contact" },
              ].map((item) => (
                <Link
                  to={`/#${item.id}`}
                  key={item.id}
                  onClick={() => {
                    if (menuRef.current) menuRef.current.open = false;
                  }}
                >
                  {item.label}
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              ))}
              <a href={SITE_DATA.cv}>
                Resume<span className="file-label">PDF</span>
              </a>
            </nav>
          </details>
          <ThemeToggle />
          <a className="header-contact" href={`mailto:${SITE_DATA.email}`}>
            <span>Get in touch</span>
            <Mail size={17} aria-hidden="true" />
          </a>
        </div>
      </div>
    </header>
  );
}

function Contact() {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copyResume() {
    try {
      await navigator.clipboard.writeText(RESUME_TXT);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopyStatus("idle"), 2500);
  }

  return (
    <footer id="contact" className="contact-section section-band">
      <div className="page-width">
        <div className="contact-top">
          <div>
            <p className="contact-label">Get in touch</p>
            <h2>
              <a href={`mailto:${SITE_DATA.email}`}>
                {SITE_DATA.email}
                <ArrowUpRight size={28} aria-hidden="true" />
              </a>
            </h2>
          </div>
          <div className="contact-socials">
            <a
              className="quiet-link"
              href={SITE_DATA.linkedin}
              target="_blank"
              rel="noreferrer"
            >
              <Linkedin size={16} aria-hidden="true" />
              LinkedIn
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <a
              className="quiet-link"
              href={SITE_DATA.github}
              target="_blank"
              rel="noreferrer"
            >
              <Github size={16} aria-hidden="true" />
              GitHub
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <a className="quiet-link" href={SITE_DATA.cv}>
              <Download size={16} aria-hidden="true" />
              Resume<span className="file-label">PDF</span>
            </a>
          </div>
        </div>
        <details id="resume" className="resume-disclosure">
          <summary>
            <span>Plain-text resume</span>
            <ChevronDown size={17} aria-hidden="true" />
          </summary>
          <div className="resume-content">
            <div className="resume-tools">
              <span role="status" aria-live="polite">
                {copyStatus === "failed"
                  ? "Could not copy. The text below is selectable."
                  : copyStatus === "copied"
                    ? "Copied"
                    : "Resume"}
              </span>
              <button type="button" className="quiet-link" onClick={copyResume}>
                {copyStatus === "copied" ? (
                  <Check size={16} />
                ) : (
                  <Copy size={16} />
                )}
                Copy text
              </button>
            </div>
            <pre tabIndex={0} aria-label="Plain-text resume">
              {RESUME_TXT}
            </pre>
          </div>
        </details>
        <div className="footer-bottom">
          <p>
            {SITE_DATA.name} / {SITE_DATA.location}
          </p>
          <p>&copy; {new Date().getFullYear()}</p>
          <Link to="/#top" className="quiet-link">
            Back to top
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </footer>
  );
}

function RouteEffects() {
  const location = useLocation();
  useEffect(() => {
    const aliases: Record<string, string> = {
      experience: "background",
      demos: "elsewhere",
      "how-i-work": "work",
    };
    let hash = location.hash.slice(1);
    try {
      hash = decodeURIComponent(hash);
    } catch {
      // Malformed external fragments should not prevent the page from rendering.
    }
    const frame = requestAnimationFrame(() => {
      if (hash)
        document.getElementById(aliases[hash] || hash)?.scrollIntoView();
      else window.scrollTo({ top: 0, behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const meta = getPageMeta(location.pathname);
    document.title = meta.title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", meta.description);
    document
      .querySelector('link[rel="canonical"]')
      ?.setAttribute("href", meta.url);
    for (const [selector, value] of [
      ['meta[property="og:title"]', meta.title],
      ['meta[property="og:description"]', meta.description],
      ['meta[property="og:url"]', meta.url],
      ['meta[property="og:type"]', meta.type],
      ['meta[name="twitter:title"]', meta.title],
      ['meta[name="twitter:description"]', meta.description],
      ['meta[name="robots"]', meta.robots],
    ])
      document.querySelector(selector)?.setAttribute("content", value);
    const schema = document.querySelector('script[type="application/ld+json"]');
    if (schema) schema.textContent = JSON.stringify(meta.schema);
  }, [location.pathname]);
  return null;
}

function Home() {
  return (
    <>
      <Hero />
      <SelectedWorkSection />
      <ExperienceTimeline />
      <EngineeringDemos />
    </>
  );
}

export default function Portfolio() {
  const location = useLocation();
  const [isDark, setIsDark] = useState(false);
  const [themeReady, setThemeReady] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("theme");
      setIsDark(
        saved
          ? saved === "dark"
          : window.matchMedia("(prefers-color-scheme: dark)").matches,
      );
    } catch {
      /* Use the default when storage is unavailable. */
    }
    setThemeReady(true);
  }, []);
  useEffect(() => {
    if (!themeReady) return;
    document.documentElement.classList.toggle("dark", isDark);
    try {
      localStorage.setItem("theme", isDark ? "dark" : "light");
    } catch {
      /* Theme still works when browser storage is unavailable. */
    }
  }, [isDark, themeReady]);
  const collection =
    location.pathname.replace(/\/+$/, "") === "/cs2-collection";

  return (
    <ThemeContext.Provider
      value={{ isDark, toggleTheme: () => setIsDark((value) => !value) }}
    >
      <>
        <RouteEffects />
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {!collection && <SiteHeader />}
        <main id="main" tabIndex={-1}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/work/:id" element={<WorkPage />} />
            <Route path="/cs2-collection" element={<CollectionPage />} />
            <Route path="*" element={<MissingPage />} />
          </Routes>
        </main>
        {!collection && <Contact />}
      </>
    </ThemeContext.Provider>
  );
}
