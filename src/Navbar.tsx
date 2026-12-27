import { useEffect, useRef, useState } from "react";
import { LogoMark } from "./assets";
import { LightSwitch } from "./components/LightsOut";
import { openWork } from "./components/WorkOverlay";
import { openContactOverlay } from "./components/ContactOverlay";
import LaunchVideo from "./components/LaunchVideo";

const MENU = [
  { key: "services", label: "Services", href: "#services" },
  { key: "work", label: "My Work", href: "#work" },
  { key: "about", label: "About", href: "#/about" },
  { key: "contact", label: "Contact", href: "#/contact" },
];

interface NavbarProps {
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
  isContactPage?: boolean;
  isAboutPage?: boolean;
}

export default function Navbar({ theme = "light", onToggleTheme, isContactPage = false, isAboutPage = false }: NavbarProps) {
  const [visible, setVisible] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>(isContactPage ? "contact" : isAboutPage ? "about" : "hero");
  const lastScrollYRef = useRef(0);

  // Auto-hiding on scroll down, revealing on scroll up
  useEffect(() => {
    let rafId = 0;

    const handleScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        const delta = currentScrollY - lastScrollYRef.current;

        // Scrolled past top
        setScrolled(currentScrollY > 20);

        if (currentScrollY <= 60) {
          setVisible(true);
        } else if (delta > 7) {
          // Scrolling down
          setVisible(false);
        } else if (delta < -7) {
          // Scrolling up
          setVisible(true);
        }

        lastScrollYRef.current = currentScrollY;
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  // Reset navbar visibility and active highlight on route switch
  useEffect(() => {
    setVisible(true);
    setMenuOpen(false);
    setScrolled(window.scrollY > 20);
    lastScrollYRef.current = window.scrollY;
    if (isContactPage) {
      setActiveSection("contact");
    } else if (isAboutPage) {
      setActiveSection("about");
    }
  }, [isContactPage, isAboutPage]);

  // Phone menu: Escape closes it, the page behind can't scroll while it is open,
  // and it closes itself if the screen grows past phone width.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    const mq = window.matchMedia("(min-width: 641px)");
    const onWide = () => { if (mq.matches) setMenuOpen(false); };
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    mq.addEventListener?.("change", onWide);
    return () => {
      html.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener?.("change", onWide);
    };
  }, [menuOpen]);

  // Scroll spy to highlight active section in navbar on Home page
  useEffect(() => {
    if (isContactPage) {
      setActiveSection("contact");
      return;
    }
    if (isAboutPage) {
      setActiveSection("about");
      return;
    }
    const sections = ["work", "services", "hero"];
    const onScrollSpy = () => {
      const scrollPos = window.scrollY + 200;
      let matched = "hero";
      for (const id of sections) {
        const el = document.getElementById(id);
        if (el) {
          const rect = el.getBoundingClientRect();
          const top = rect.top + window.scrollY;
          const height = rect.height;
          if (scrollPos >= top && scrollPos < top + height) {
            matched = id;
            break;
          }
        }
      }
      setActiveSection(matched);
    };

    // measured once per frame at most, not on every scroll event
    let spyRaf = 0;
    const onSpy = () => {
      if (!spyRaf) spyRaf = requestAnimationFrame(() => { spyRaf = 0; onScrollSpy(); });
    };
    window.addEventListener("scroll", onSpy, { passive: true });
    onScrollSpy();
    return () => {
      cancelAnimationFrame(spyRaf);
      window.removeEventListener("scroll", onSpy);
    };
  }, [isContactPage, isAboutPage]);

  return (
    <header className={`global-navbar-wrap ${visible || menuOpen ? "is-visible" : "is-hidden"} ${menuOpen ? "menu-open" : ""}`}>
      <style>{`
        .global-navbar-wrap {
          position: fixed;
          top: 12px;
          left: 12px;
          right: 12px;
          z-index: 50;
          transition: transform 0.38s cubic-bezier(0.16, 1, 0.3, 1);
          pointer-events: none;
        }
        .global-navbar-wrap.is-visible {
          transform: translateY(0);
        }
        .global-navbar-wrap.is-hidden {
          transform: translateY(-135%);
        }

        .nav-card {
          --ink: #292929;
          --cream: #d8d5ce;
          --red: #ff3100;
          width: 100%;
          box-sizing: border-box;
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px clamp(16px, 2.5vw, 28px);
          pointer-events: auto;
          transition: border-radius 0.3s ease, box-shadow 0.3s ease, background-color 0.3s ease, color 0.3s ease;
        }

        .nav-card.dark {
          --card-bg: var(--ink);
          --card-text: var(--cream);
          --border-color: rgba(216, 213, 206, 0.14);
          color: var(--card-text);
        }

        .nav-card.light {
          --card-bg: var(--cream);
          --card-text: var(--ink);
          --border-color: rgba(41, 41, 41, 0.12);
          color: var(--card-text);
        }

        .nav-card {
          border-top-left-radius: 40px;
          border-top-right-radius: 40px;
          border-bottom-left-radius: 24px;
          border-bottom-right-radius: 24px;
          border-bottom: 1px solid var(--border-color);
        }

        .nav-card.is-scrolled {
          border-radius: 32px;
          box-shadow: 0 14px 35px rgba(0, 0, 0, 0.18);
          border: 1px solid var(--border-color);
        }

        .nav-logo {
          display: flex;
          align-items: center;
          gap: 6px;
          background: none;
          border: 0;
          padding: 0;
          cursor: pointer;
          color: var(--card-text);
          transition: transform 0.25s ease;
          text-decoration: none;
        }
        .nav-logo:focus { outline: none; }
        .nav-logo:focus-visible { outline: 2px solid #ed1d04; outline-offset: 4px; border-radius: 6px; }
        .nav-logo:hover {
          transform: rotate(-3deg) scale(1.04);
        }
        .nav-logo-mark {
          height: 36px;
          width: auto;
          display: block;
        }
        .nav-logo-text {
          display: flex;
          flex-direction: column;
          text-align: left;
          font-family: "LNS Numerals", "Blackburn", system-ui, sans-serif;
          font-size: 0.82rem;
          line-height: 0.94;
          letter-spacing: 0.04em;
        }

        .nav-links-wrap {
          display: flex;
          align-items: center;
          gap: clamp(14px, 2.2vw, 32px);
        }

        .nav-link {
          display: inline-block;
          color: var(--card-text);
          text-decoration: none;
          font-family: "LNS Numerals", "Blackburn", system-ui, sans-serif;
          letter-spacing: 0.08em;
          font-size: clamp(0.78rem, 1vw, 0.92rem);
          white-space: nowrap;
          transition: color 0.2s ease, transform 0.2s ease;
          position: relative;
        }
        .nav-link:hover {
          color: var(--red);
          transform: translateY(-2px);
        }
        .nav-link.active {
          color: var(--card-text);
          text-decoration: underline;
          text-decoration-color: var(--red);
          text-decoration-thickness: 2.5px;
          text-underline-offset: 6px;
        }

        .nav-play {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          padding: 0;
          border: 0;
          border-radius: 50%;
          background: var(--red);
          color: #1a1a1a;
          cursor: pointer;
          transition: background 0.2s ease;
          flex: none;
        }
        .nav-play:hover { background: #ff4500; }
        .nav-play:focus-visible { outline: 2px solid var(--card-text); outline-offset: 3px; }
        .nav-play svg { width: 15px; height: 15px; fill: currentColor; margin-left: 2px; display: block; }

        .nav-theme-toggle {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: none;
          border: 0;
          padding: 6px;
          cursor: pointer;
          color: var(--card-text);
          transition: color 0.2s ease, transform 0.25s ease;
        }
        .nav-theme-toggle:hover {
          color: var(--red);
          transform: rotate(15deg) scale(1.15);
        }
        .nav-theme-toggle:focus-visible {
          outline: 2px solid var(--card-text);
          outline-offset: 2px;
          border-radius: 8px;
        }
        .nav-theme-toggle svg {
          width: 18px;
          height: 18px;
          display: block;
        }

        /* ---------- Phone menu (hidden on wider screens) ---------- */
        .nav-menu-btn,
        .nav-sheet,
        .nav-scrim { display: none; }

        @media (max-width: 640px) {
          .nav-card {
            padding: 8px 8px 8px 14px;
            border-radius: 24px;
          }
          .nav-card.is-scrolled { border-radius: 24px; }
          .nav-links-wrap { gap: 6px; }
          .nav-links-wrap > .nav-link { display: none; }
          .nav-logo { min-height: 44px; }
          .nav-logo-mark { height: 30px; }
          .nav-logo-text { font-size: 0.7rem; }

          .nav-play { width: 44px; height: 44px; }
          .nav-play svg { width: 17px; height: 17px; }

          .nav-menu-btn {
            display: inline-flex;
            align-items: center;
            gap: 10px;
            height: 44px;
            padding: 0 16px 0 18px;
            border: 1.5px solid currentColor;
            border-radius: 999px;
            background: transparent;
            color: var(--card-text);
            font: inherit;
            font-family: "LNS Numerals", "Blackburn", system-ui, sans-serif;
            font-size: 0.82rem;
            letter-spacing: 0.08em;
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }
          .nav-menu-btn:focus-visible { outline: 2px solid var(--red); outline-offset: 3px; }
          .nav-menu-icon { position: relative; width: 16px; height: 10px; flex: none; }
          .nav-menu-icon::before,
          .nav-menu-icon::after {
            content: "";
            position: absolute;
            left: 0; right: 0;
            height: 2px;
            border-radius: 2px;
            background: currentColor;
            transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), top 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          }
          .nav-menu-icon::before { top: 0; }
          .nav-menu-icon::after { top: 8px; }
          .menu-open .nav-menu-icon::before { top: 4px; transform: rotate(45deg); }
          .menu-open .nav-menu-icon::after { top: 4px; transform: rotate(-45deg); }

          /* a transform would trap the fixed scrim inside the header box */
          .global-navbar-wrap.menu-open { transform: none; }
          .nav-scrim {
            display: block;
            position: fixed;
            inset: 0;
            z-index: -1;
            background: rgba(20, 20, 20, 0.45);
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.3s ease;
          }
          .menu-open .nav-scrim { opacity: 1; pointer-events: auto; }

          .nav-sheet {
            display: block;
            margin-top: 8px;
            padding: 10px 8px 8px;
            border-radius: 24px;
            background: #292929;
            color: #d8d5ce;
            box-shadow: 0 18px 40px rgba(0, 0, 0, 0.28);
            pointer-events: none;
            opacity: 0;
            transform: translateY(-12px) scale(0.98);
            transform-origin: top center;
            visibility: hidden;
            transition: opacity 0.25s ease, transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s linear 0.35s;
          }
          .menu-open .nav-sheet {
            pointer-events: auto;
            opacity: 1;
            transform: none;
            visibility: visible;
            transition: opacity 0.25s ease, transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s;
          }
          .nav-sheet-link {
            display: flex;
            align-items: baseline;
            gap: 14px;
            min-height: 60px;
            padding: 12px 14px;
            color: inherit;
            text-decoration: none;
            font-family: "LNS Numerals", "Blackburn", system-ui, sans-serif;
            font-size: 1.9rem;
            line-height: 1.1;
            letter-spacing: 0.01em;
            box-sizing: border-box;
            -webkit-tap-highlight-color: transparent;
          }
          .nav-sheet-link + .nav-sheet-link { border-top: 1px solid rgba(216, 213, 206, 0.12); }
          .nav-sheet-num { font-size: 0.75rem; letter-spacing: 0.1em; opacity: 0.5; min-width: 1.6em; }
          .nav-sheet-link:active { background: rgba(216, 213, 206, 0.08); }
          .nav-sheet-link.active { color: #ff3100; }
          .nav-sheet-link.active .nav-sheet-num { opacity: 1; }
          .nav-sheet-cta {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-top: 8px;
            min-height: 56px;
            padding: 0 20px;
            border-radius: 18px;
            background: #ff3100;
            color: #1a1a1a;
            text-decoration: none;
            font-family: "LNS Numerals", "Blackburn", system-ui, sans-serif;
            font-size: 1rem;
            letter-spacing: 0.06em;
          }
        }
        @media (max-width: 359px) {
          .nav-logo-text { display: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .nav-sheet, .nav-scrim, .nav-menu-icon::before, .nav-menu-icon::after { transition: none !important; }
        }
      `}</style>

      <div className={`nav-card linen ${theme} ${scrolled ? "is-scrolled" : ""}`}>
        {/* Left: Logo */}
        <a href="#hero" className="nav-logo" aria-label="Late night studio home">
          <LogoMark className="nav-logo-mark" aria-hidden="true" />
          <span className="nav-logo-text">
            <span>Late</span>
            <span>night</span>
            <span>studio</span>
          </span>
        </a>

        {/* Right: Nav Links and Theme Toggle */}
        <nav className="nav-links-wrap">
          <a
            href="#services"
            className={`nav-link ${activeSection === "services" ? "active" : ""}`}
          >
            Services
          </a>
          <a
            href="#work"
            className={`nav-link ${activeSection === "work" ? "active" : ""}`}
            onClick={(e) => {
              e.preventDefault();
              openWork(e);
            }}
          >
            My Work
          </a>
          <a
            href="#/about"
            className={`nav-link ${isAboutPage || activeSection === "about" ? "active" : ""}`}
          >
            About
          </a>
          <a
            href="#/contact"
            className={`nav-link ${isContactPage || activeSection === "contact" ? "active" : ""}`}
          >
            Contact
          </a>

          <LightSwitch />

          <button
            type="button"
            className="nav-play"
            onClick={() => setPlaying(true)}
            aria-label="Play the Late Night Studio launch video"
            title="Play the launch video"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 5.5v13l10.5-6.5z" />
            </svg>
          </button>

          <button
            type="button"
            className="nav-menu-btn"
            aria-expanded={menuOpen}
            aria-controls="nav-sheet"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span>{menuOpen ? "Close" : "Menu"}</span>
            <span className="nav-menu-icon" aria-hidden="true" />
          </button>
        </nav>
        {playing && <LaunchVideo onClose={() => setPlaying(false)} />}
      </div>

      {/* Phone-only menu sheet. Links stay plain anchors so App's hash/scroll handling still runs. */}
      <div className="nav-scrim" aria-hidden="true" onClick={() => setMenuOpen(false)} />
      <nav id="nav-sheet" className="nav-sheet" aria-label="Menu" aria-hidden={!menuOpen} inert={!menuOpen}>
        {MENU.map((item, i) => {
          const active =
            (item.key === "about" && isAboutPage) ||
            (item.key === "contact" && isContactPage) ||
            activeSection === item.key;
          return (
            <a
              key={item.key}
              href={item.href}
              className={`nav-sheet-link ${active ? "active" : ""}`}
              onClick={(e) => {
                setMenuOpen(false);
                if (item.key === "work") {
                  e.preventDefault();
                  openWork(e);
                }
              }}
            >
              <span className="nav-sheet-num">{String(i + 1).padStart(2, "0")}</span>
              {item.label}
            </a>
          );
        })}
        <a
          href="#/contact"
          className="nav-sheet-cta"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setMenuOpen(false);
            openContactOverlay();
          }}
        >
          <span>Let&rsquo;s talk</span>
          <span aria-hidden="true">&rarr;</span>
        </a>
      </nav>
    </header>
  );
}
