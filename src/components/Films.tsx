import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useBackClose from "./useBackClose";
import { useWarm, usePlayer, warmVideo } from "./warm";

/* Late Night Studio: finished videos, and the player that shows them with sound.
   FILMS is the one list of videos the studio has made. The Motion graphics panel, the motion build's
   "Finished work" side and the Watch player all read it.
   To add a new brand video (e.g. Queenstar):
     1. put the file in public/video (mp4, h264, give it a new name, keep it under ~5 MB) and a still in public/images
     2. add a line to FILMS below. caseTitle = its project's title in CASES (WorkGrid.tsx): the video then also plays
        on that project's card in Selected work, in the case study and in its build's "Finished work" side.
   Open the player from anywhere with openFilm(film). <FilmHost /> is mounted once in App. */

// served by this site itself; warm.ts explains how they load and where the backup copy is.
// Browsers keep a video for a year, so a new or changed video always gets a new file name.
export const VIDEOS = "/video/";

export type Film = {
  title: string;
  tag: string; // one short line under the title: what it is and when
  src: string; // the video with sound
  tallSrc?: string; // optional 9:16 cut for phones held upright
  preview?: string; // small silent copy (name-p.mp4: 640px, 24fps, no sound) that panels play muted; defaults to src
  poster: string; // a still, in public/images or public/video
  tall?: boolean; // the video is upright (9:16)
  caseTitle?: string; // its project in CASES (WorkGrid.tsx), for "Open the project"
  brand?: boolean; // a logo or brand film: also plays in the Branding panel
};

/* ===================== CONFIG: edit these ===================== */
export const FILMS: Film[] = [
  {
    title: "Latenight Studio launch film",
    tag: "Launch film · 2026",
    src: VIDEOS + "launch-16x9-lite.mp4",
    tallSrc: VIDEOS + "launch-9x16-lite.mp4",
    preview: VIDEOS + "launch-preview-p.mp4",
    poster: "/video/launch-poster.png",
  },
  {
    title: "Benansah Loan Manager film",
    tag: "Client film · 2026",
    src: VIDEOS + "benansah-film-16x9.mp4",
    preview: VIDEOS + "benansah-film-16x9-p.mp4",
    poster: "/images/film-benansah-film.jpg",
    caseTitle: "Benansah Financial Solutions",
  },
  {
    title: "Benansah: Need a loan?",
    tag: "Client ad · 2026",
    src: VIDEOS + "benansah-ad-16x9.mp4",
    preview: VIDEOS + "benansah-ad-16x9-p.mp4",
    tallSrc: VIDEOS + "benansah-ad-9x16.mp4",
    poster: "/images/film-benansah-ad.jpg",
    caseTitle: "Benansah Financial Solutions",
  },
  {
    title: "Nexus: All your money, connected",
    tag: "Concept film · 2026",
    src: VIDEOS + "nexus-film-16x9.mp4",
    preview: VIDEOS + "nexus-film-16x9-p.mp4",
    tallSrc: VIDEOS + "nexus-film-9x16.mp4",
    poster: "/images/film-nexus.jpg",
    caseTitle: "21 day design challenge",
  },
  {
    title: "Latenight Studio intro",
    tag: "Studio intro · 2026",
    src: VIDEOS + "latenight-intro-16x9.mp4",
    preview: VIDEOS + "latenight-intro-16x9-p.mp4",
    tallSrc: VIDEOS + "latenight-intro-9x16.mp4",
    poster: "/images/film-latenight-intro.jpg",
  },
  {
    title: "Your website has 3 seconds",
    tag: "Studio ad · 2026",
    src: VIDEOS + "ad-website-3-seconds.mp4",
    preview: VIDEOS + "ad-website-3-seconds-p.mp4",
    poster: "/images/film-ad-website-3-seconds.jpg",
    tall: true,
  },
  {
    title: "Redesigning a chop bar website",
    tag: "Studio ad · 2026",
    src: VIDEOS + "ad-chop-bar-redesign.mp4",
    preview: VIDEOS + "ad-chop-bar-redesign-p.mp4",
    poster: "/images/film-ad-chop-bar-redesign.jpg",
    tall: true,
  },
  {
    title: "Get found online in 4 steps",
    tag: "Studio ad · 2026",
    src: VIDEOS + "ad-get-found-online.mp4",
    preview: VIDEOS + "ad-get-found-online-p.mp4",
    poster: "/images/film-ad-get-found-online.jpg",
    tall: true,
  },
  {
    title: "A logo is not a brand",
    tag: "Studio ad · 2026",
    src: VIDEOS + "ad-logo-not-a-brand.mp4",
    preview: VIDEOS + "ad-logo-not-a-brand-p.mp4",
    poster: "/images/film-ad-logo-not-a-brand.jpg",
    tall: true,
  },
  {
    title: "Need a website or a flyer?",
    tag: "Studio ad · 2026",
    src: VIDEOS + "ad-website-or-flyer.mp4",
    preview: VIDEOS + "ad-website-or-flyer-p.mp4",
    poster: "/images/film-ad-website-or-flyer.jpg",
    tall: true,
  },
  {
    title: "Who's up late? Episode 01",
    tag: "Social video · 2026",
    src: VIDEOS + "whos-up-late-01.mp4",
    preview: VIDEOS + "whos-up-late-01-p.mp4",
    poster: "/images/film-whos-up-late-01.jpg",
    tall: true,
  },
  {
    title: "Jelly fight",
    tag: "Animation · 2026",
    src: VIDEOS + "jelly-fight.mp4",
    preview: VIDEOS + "jelly-fight-p.mp4",
    poster: "/images/film-jelly-fight.jpg",
    tall: true,
  },
  {
    title: "Queenstar Special logo reel",
    tag: "Logo reel · 2026",
    src: VIDEOS + "reel-queenstar.mp4",
    preview: VIDEOS + "reel-queenstar-p.mp4",
    poster: "/images/film-reel-queenstar.jpg",
    tall: true,
    brand: true,
    caseTitle: "Queenstar Special",
  },
  {
    title: "Hustle Accra logo reel",
    tag: "Logo reel · 2026",
    src: VIDEOS + "reel-hustle.mp4",
    preview: VIDEOS + "reel-hustle-p.mp4",
    poster: "/images/film-reel-hustle.jpg",
    tall: true,
    brand: true,
    caseTitle: "Hustle Accra",
  },
  {
    title: "Iron Grit Gym logo reel",
    tag: "Logo reel · 2026",
    src: VIDEOS + "reel-iron.mp4",
    preview: VIDEOS + "reel-iron-p.mp4",
    poster: "/images/film-reel-iron.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Flora & Bean logo reel",
    tag: "Logo reel · 2026",
    src: VIDEOS + "reel-flora.mp4",
    preview: VIDEOS + "reel-flora-p.mp4",
    poster: "/images/film-reel-flora.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Eraman Realty logo reel",
    tag: "Logo reel · 2026",
    src: VIDEOS + "reel-era.mp4",
    preview: VIDEOS + "reel-era-p.mp4",
    poster: "/images/film-reel-era.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Neon Plus logo reel",
    tag: "Logo reel · 2026",
    src: VIDEOS + "reel-neon.mp4",
    preview: VIDEOS + "reel-neon-p.mp4",
    poster: "/images/film-reel-neon.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Pure Skin Lab logo reel",
    tag: "Logo reel · 2026",
    src: VIDEOS + "reel-skin.mp4",
    preview: VIDEOS + "reel-skin-p.mp4",
    poster: "/images/film-reel-skin.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Solstice Yoga logo reel",
    tag: "Logo reel · 2026",
    src: VIDEOS + "reel-yoga.mp4",
    preview: VIDEOS + "reel-yoga-p.mp4",
    poster: "/images/film-reel-yoga.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Vanguard Architects logo reel",
    tag: "Logo reel · 2026",
    src: VIDEOS + "reel-va.mp4",
    preview: VIDEOS + "reel-va-p.mp4",
    poster: "/images/film-reel-va.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Blue Wave logo reel",
    tag: "Logo reel · 2026",
    src: VIDEOS + "reel-wave.mp4",
    preview: VIDEOS + "reel-wave-p.mp4",
    poster: "/images/film-reel-wave.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Nexus logo reel",
    tag: "Logo reel · 2026",
    src: VIDEOS + "reel-nexus.mp4",
    preview: VIDEOS + "reel-nexus-p.mp4",
    poster: "/images/film-reel-nexus.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Yetoda brand board",
    tag: "Brand film · 2025",
    src: VIDEOS + "yetoda-film.mp4",
    preview: VIDEOS + "yetoda-film-p.mp4",
    poster: "/images/yetoda-film.jpg",
    tall: true,
    brand: true,
    caseTitle: "Yetoda",
  },
];
const CLOSE = "Close";
/* =============================================================== */

export const filmFor = (caseTitle: string) => FILMS.find((f) => f.caseTitle === caseTitle);

const EVT = "lns:film";
export function openFilm(film: Film) {
  window.dispatchEvent(new CustomEvent<Film>(EVT, { detail: film }));
}

/* plays muted while it is on screen, pauses when it is not (saves phones' data and batteries) or when a full-screen
   layer covers it. Until its file is in, the still shows. active={false} keeps it paused (e.g. a closed panel) */
export function LoopVideo({ src, poster, className, style, loop = true, active = true, onEnded }: { src: string; poster?: string; className?: string; style?: React.CSSProperties; loop?: boolean; active?: boolean; onEnded?: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const file = useWarm(src);
  const [seen, setSeen] = useState(false);
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: "200px 0px" });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  // layers sit next to the page in <body>: if the middle of the video belongs to another one, it can't be seen
  useEffect(() => {
    if (!seen || !active) return;
    const top = (el: Element | null) => {
      while (el && el.parentElement && el.parentElement !== document.body) el = el.parentElement;
      return el;
    };
    const look = () => {
      const v = ref.current;
      if (!v) return;
      const r = v.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      setCovered(!!hit && top(hit) !== top(v));
    };
    const t = window.setInterval(look, 800);
    return () => clearInterval(t);
  }, [seen, active]);
  useEffect(() => {
    if (seen && active) warmVideo(src); // jumps the queue
  }, [seen, active, src]);
  useEffect(() => {
    const v = ref.current;
    if (!v || !file) return;
    if (!seen || !active || covered) {
      v.pause();
      return;
    }
    const play = () => {
      if (v.paused && !v.ended) v.play().catch(() => {});
    };
    play();
    // phones can refuse to start a video (battery saver) or pause it in the background: try again on touch and on return
    v.addEventListener("canplay", play);
    document.addEventListener("pointerdown", play);
    document.addEventListener("visibilitychange", play);
    return () => {
      v.removeEventListener("canplay", play);
      document.removeEventListener("pointerdown", play);
      document.removeEventListener("visibilitychange", play);
    };
  }, [seen, active, covered, file]);
  return (
    <video
      ref={ref}
      className={className}
      style={style}
      src={seen || ref.current?.src ? file : undefined}
      data-src={src}
      poster={poster}
      muted
      loop={loop}
      playsInline
      preload="auto"
      aria-hidden="true"
      onEnded={onEnded}
    />
  );
}

/* the player's video, with sound */
function Player({ src, poster }: { src: string; poster: string }) {
  const p = usePlayer(src);
  return <video src={p.src} onError={p.onError} poster={poster} controls autoPlay playsInline preload="auto" />;
}

export function FilmHost() {
  const [film, setFilm] = useState<Film | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  useBackClose(!!film, () => setFilm(null));
  useEffect(() => {
    const on = (e: Event) => setFilm((e as CustomEvent<Film>).detail);
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  useEffect(() => {
    if (!film) return;
    const prev = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation(); // close only the player, not the layer under it
      setFilm(null);
    };
    addEventListener("keydown", key, true);
    return () => {
      removeEventListener("keydown", key, true);
      prev?.focus?.({ preventScroll: true });
    };
  }, [film]);
  if (!film) return null;
  const upright = innerHeight > innerWidth;
  const src = upright && film.tallSrc ? film.tallSrc : film.src;
  const tall = film.tall || (upright && !!film.tallSrc);
  return createPortal(
    <div className="lns-film" role="dialog" aria-modal="true" aria-label={film.title} onClick={(e) => e.target === e.currentTarget && setFilm(null)}>
      <style>{CSS}</style>
      <button ref={closeBtn} type="button" className="lns-film__x" onClick={() => setFilm(null)} aria-label={CLOSE}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <figure className={"lns-film__box" + (tall ? " is-tall" : "")}>
        {/* the click that opened this counts as permission to play with sound */}
        <Player key={src} src={src} poster={film.poster} />
        <figcaption>
          <b>{film.title}</b>
          <span>{film.tag}</span>
        </figcaption>
      </figure>
    </div>,
    document.body
  );
}

const CSS = `
.lns-film{position:fixed;inset:0;z-index:1200;display:grid;place-items:center;padding:clamp(16px,4vw,56px);
  background:rgba(20,19,21,.88);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);animation:lnsFilmIn .3s ease}
@keyframes lnsFilmIn{from{opacity:0}}
.lns-film__box{margin:0;display:flex;flex-direction:column;gap:12px;width:min(100%,calc((100svh - 140px) * 16 / 9));max-width:1280px}
.lns-film__box.is-tall{width:min(100%,calc((100svh - 140px) * 9 / 16))}
.lns-film__box video{display:block;width:100%;border-radius:14px;background:#000;box-shadow:0 30px 80px -30px rgba(0,0,0,.8)}
.lns-film__box figcaption{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;color:#d8d5ce;font:14px/1.4 var(--lns-body, system-ui, sans-serif)}
.lns-film__box figcaption b{font-weight:600;font-size:16px}
.lns-film__box figcaption span{opacity:.65}
.lns-film__x{position:fixed;right:clamp(16px,3vw,40px);top:clamp(16px,3vw,40px);width:44px;height:44px;display:grid;place-items:center;margin:0;padding:0;
  border:1px solid rgba(216,213,206,.3);border-radius:50%;background:#d8d5ce;color:#28272a;cursor:pointer;transition:background .25s,color .25s}
.lns-film__x:hover{background:#ed1d04;color:#fff}
.lns-film__x:focus-visible{outline:2px solid #ed1d04;outline-offset:3px}
.lns-film__x svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}
@media (prefers-reduced-motion:reduce){.lns-film{animation:none}}
`;
