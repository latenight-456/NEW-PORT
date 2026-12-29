import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useBackClose from "./useBackClose";
import { WarmVideo, useWarm } from "./warm";

/* Late Night Studio: finished videos, and the player that shows them with sound.
   FILMS is the one list of videos the studio has made. The Motion graphics panel, the motion build's
   "Finished work" side and the Watch player all read it.
   To add a new brand video (e.g. Queenstar):
     1. put the file in public/video (mp4, h264, give it a new name, keep it under ~5 MB) and a still in public/images
     2. add a line to FILMS below. caseTitle = its project's title in CASES (WorkGrid.tsx): the video then also plays
        on that project's card in Selected work, in the case study and in its build's "Finished work" side.
   Open the player from anywhere with openFilm(film). <FilmHost /> is mounted once in App. */

// served from jsDelivr: phones (iPhones above all) only play video from a host that answers byte-range requests.
// @main is safe because a file name is never reused: a new or changed video gets a new name.
export const VIDEO_CDN = "https://cdn.jsdelivr.net/gh/latenight-456/NEW-PORT@main/public/video/";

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
    src: VIDEO_CDN + "launch-16x9-lite.mp4",
    tallSrc: VIDEO_CDN + "launch-9x16-lite.mp4",
    preview: VIDEO_CDN + "launch-preview-p.mp4",
    poster: "/video/launch-poster.png",
  },
  {
    title: "Benansah Loan Manager film",
    tag: "Client film · 2026",
    src: VIDEO_CDN + "benansah-film-16x9.mp4",
    preview: VIDEO_CDN + "benansah-film-16x9-p.mp4",
    poster: "/images/film-benansah-film.jpg",
    caseTitle: "Benansah Financial Solutions",
  },
  {
    title: "Benansah: Need a loan?",
    tag: "Client ad · 2026",
    src: VIDEO_CDN + "benansah-ad-16x9.mp4",
    preview: VIDEO_CDN + "benansah-ad-16x9-p.mp4",
    tallSrc: VIDEO_CDN + "benansah-ad-9x16.mp4",
    poster: "/images/film-benansah-ad.jpg",
    caseTitle: "Benansah Financial Solutions",
  },
  {
    title: "Nexus: All your money, connected",
    tag: "Concept film · 2026",
    src: VIDEO_CDN + "nexus-film-16x9.mp4",
    preview: VIDEO_CDN + "nexus-film-16x9-p.mp4",
    tallSrc: VIDEO_CDN + "nexus-film-9x16.mp4",
    poster: "/images/film-nexus.jpg",
    caseTitle: "21 day design challenge",
  },
  {
    title: "Latenight Studio intro",
    tag: "Studio intro · 2026",
    src: VIDEO_CDN + "latenight-intro-16x9.mp4",
    preview: VIDEO_CDN + "latenight-intro-16x9-p.mp4",
    tallSrc: VIDEO_CDN + "latenight-intro-9x16.mp4",
    poster: "/images/film-latenight-intro.jpg",
  },
  {
    title: "Your website has 3 seconds",
    tag: "Studio ad · 2026",
    src: VIDEO_CDN + "ad-website-3-seconds.mp4",
    preview: VIDEO_CDN + "ad-website-3-seconds-p.mp4",
    poster: "/images/film-ad-website-3-seconds.jpg",
    tall: true,
  },
  {
    title: "Redesigning a chop bar website",
    tag: "Studio ad · 2026",
    src: VIDEO_CDN + "ad-chop-bar-redesign.mp4",
    preview: VIDEO_CDN + "ad-chop-bar-redesign-p.mp4",
    poster: "/images/film-ad-chop-bar-redesign.jpg",
    tall: true,
  },
  {
    title: "Get found online in 4 steps",
    tag: "Studio ad · 2026",
    src: VIDEO_CDN + "ad-get-found-online.mp4",
    preview: VIDEO_CDN + "ad-get-found-online-p.mp4",
    poster: "/images/film-ad-get-found-online.jpg",
    tall: true,
  },
  {
    title: "A logo is not a brand",
    tag: "Studio ad · 2026",
    src: VIDEO_CDN + "ad-logo-not-a-brand.mp4",
    preview: VIDEO_CDN + "ad-logo-not-a-brand-p.mp4",
    poster: "/images/film-ad-logo-not-a-brand.jpg",
    tall: true,
  },
  {
    title: "Need a website or a flyer?",
    tag: "Studio ad · 2026",
    src: VIDEO_CDN + "ad-website-or-flyer.mp4",
    preview: VIDEO_CDN + "ad-website-or-flyer-p.mp4",
    poster: "/images/film-ad-website-or-flyer.jpg",
    tall: true,
  },
  {
    title: "Who's up late? Episode 01",
    tag: "Social video · 2026",
    src: VIDEO_CDN + "whos-up-late-01.mp4",
    preview: VIDEO_CDN + "whos-up-late-01-p.mp4",
    poster: "/images/film-whos-up-late-01.jpg",
    tall: true,
  },
  {
    title: "Jelly fight",
    tag: "Animation · 2026",
    src: VIDEO_CDN + "jelly-fight.mp4",
    preview: VIDEO_CDN + "jelly-fight-p.mp4",
    poster: "/images/film-jelly-fight.jpg",
    tall: true,
  },
  {
    title: "Queenstar Special logo reel",
    tag: "Logo reel · 2026",
    src: VIDEO_CDN + "reel-queenstar.mp4",
    preview: VIDEO_CDN + "reel-queenstar-p.mp4",
    poster: "/images/film-reel-queenstar.jpg",
    tall: true,
    brand: true,
    caseTitle: "Queenstar Special",
  },
  {
    title: "Hustle Accra logo reel",
    tag: "Logo reel · 2026",
    src: VIDEO_CDN + "reel-hustle.mp4",
    preview: VIDEO_CDN + "reel-hustle-p.mp4",
    poster: "/images/film-reel-hustle.jpg",
    tall: true,
    brand: true,
    caseTitle: "Hustle Accra",
  },
  {
    title: "Iron Grit Gym logo reel",
    tag: "Logo reel · 2026",
    src: VIDEO_CDN + "reel-iron.mp4",
    preview: VIDEO_CDN + "reel-iron-p.mp4",
    poster: "/images/film-reel-iron.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Flora & Bean logo reel",
    tag: "Logo reel · 2026",
    src: VIDEO_CDN + "reel-flora.mp4",
    preview: VIDEO_CDN + "reel-flora-p.mp4",
    poster: "/images/film-reel-flora.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Eraman Realty logo reel",
    tag: "Logo reel · 2026",
    src: VIDEO_CDN + "reel-era.mp4",
    preview: VIDEO_CDN + "reel-era-p.mp4",
    poster: "/images/film-reel-era.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Neon Plus logo reel",
    tag: "Logo reel · 2026",
    src: VIDEO_CDN + "reel-neon.mp4",
    preview: VIDEO_CDN + "reel-neon-p.mp4",
    poster: "/images/film-reel-neon.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Pure Skin Lab logo reel",
    tag: "Logo reel · 2026",
    src: VIDEO_CDN + "reel-skin.mp4",
    preview: VIDEO_CDN + "reel-skin-p.mp4",
    poster: "/images/film-reel-skin.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Solstice Yoga logo reel",
    tag: "Logo reel · 2026",
    src: VIDEO_CDN + "reel-yoga.mp4",
    preview: VIDEO_CDN + "reel-yoga-p.mp4",
    poster: "/images/film-reel-yoga.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Vanguard Architects logo reel",
    tag: "Logo reel · 2026",
    src: VIDEO_CDN + "reel-va.mp4",
    preview: VIDEO_CDN + "reel-va-p.mp4",
    poster: "/images/film-reel-va.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Blue Wave logo reel",
    tag: "Logo reel · 2026",
    src: VIDEO_CDN + "reel-wave.mp4",
    preview: VIDEO_CDN + "reel-wave-p.mp4",
    poster: "/images/film-reel-wave.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Nexus logo reel",
    tag: "Logo reel · 2026",
    src: VIDEO_CDN + "reel-nexus.mp4",
    preview: VIDEO_CDN + "reel-nexus-p.mp4",
    poster: "/images/film-reel-nexus.jpg",
    tall: true,
    brand: true,
    caseTitle: "21 day design challenge",
  },
  {
    title: "Yetoda brand board",
    tag: "Brand film · 2025",
    src: VIDEO_CDN + "yetoda-film.mp4",
    preview: VIDEO_CDN + "yetoda-film-p.mp4",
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

/* plays muted while it is on screen, pauses when it is not (saves phones' data and batteries) */
/* active={false} keeps it paused (e.g. a closed panel) */
export function LoopVideo({ src, poster, className, style, loop = true, active = true, onEnded }: { src: string; poster?: string; className?: string; style?: React.CSSProperties; loop?: boolean; active?: boolean; onEnded?: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const warm = useWarm(src); // the copy downloaded behind the loading screen (warm.ts), once it is ready
  const [use, setUse] = useState<string | undefined>(); // fixed once it starts, so a finished download never restarts it
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: "200px 0px" });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (seen && active) {
      setNear(true);
      setUse((u) => u || warm);
      v.play().catch(() => {});
    } else v.pause();
  }, [seen, active, src, near]);
  return (
    <video
      ref={ref}
      className={className}
      style={style}
      src={near ? use || warm : undefined}
      data-src={src}
      poster={poster}
      muted
      loop={loop}
      playsInline
      preload="none"
      aria-hidden="true"
      onEnded={onEnded}
    />
  );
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
        <WarmVideo key={src} src={src} poster={film.poster} controls autoPlay playsInline preload="auto" />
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
