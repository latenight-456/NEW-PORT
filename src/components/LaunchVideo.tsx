import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { openContactOverlay } from "./ContactOverlay";

/* Late Night Studio: the launch video player.
   Opens over the page and plays the intro with sound. Esc, the × or a click outside closes it.
   When the video ends it closes and opens "Let's talk".
   Wide screens get the 16:9 cut, tall (phone) screens the 9:16 cut. Files live in public/video. */

const WIDE = { src: "/video/launch-16x9.mp4", poster: "/video/launch-poster.png" };
const TALL = { src: "/video/launch-9x16.mp4", poster: "/video/launch-cover-9x16.png" };

export default function LaunchVideo({ onClose }: { onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const tall = typeof window !== "undefined" && innerHeight > innerWidth;
  const cut = tall ? TALL : WIDE;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus({ preventScroll: true });
    video.current?.play().catch(() => {}); // the click that opened this counts as permission to play with sound
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    addEventListener("keydown", key, true);
    const lock = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", key, true);
      document.documentElement.style.overflow = lock;
      prev?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div className={"lns-lv" + (tall ? " is-tall" : "")} role="dialog" aria-modal="true" aria-label="Late Night Studio launch video" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <style>{CSS}</style>
      <button ref={closeBtn} type="button" className="lns-lv__x" onClick={onClose} aria-label="Close the video">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <video
        ref={video}
        className="lns-lv__video"
        src={cut.src}
        poster={cut.poster}
        playsInline
        controls
        preload="auto"
        onEnded={() => {
          onClose();
          openContactOverlay();
        }}
      />
    </div>,
    document.body
  );
}

const CSS = `
.lns-lv{position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;padding:24px;
  background:rgba(20,19,22,.92);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:lnsLvIn .35s cubic-bezier(.16,1,.3,1)}
@keyframes lnsLvIn{from{opacity:0}to{opacity:1}}
.lns-lv__video{display:block;width:min(1280px,92vw);max-height:86vh;aspect-ratio:16/9;border-radius:18px;background:#000;box-shadow:0 30px 80px rgba(0,0,0,.5);
  animation:lnsLvUp .5s cubic-bezier(.16,1,.3,1)}
.lns-lv.is-tall .lns-lv__video{width:auto;height:min(86vh,calc(92vw * 16 / 9));aspect-ratio:9/16}
@keyframes lnsLvUp{from{transform:translateY(24px) scale(.96);opacity:0}to{transform:none;opacity:1}}
.lns-lv__x{position:absolute;top:18px;right:18px;width:46px;height:46px;border-radius:50%;border:1px solid rgba(243,239,233,.25);
  background:rgba(243,239,233,.08);color:#f3efe9;cursor:pointer;display:flex;align-items:center;justify-content:center}
.lns-lv__x svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
.lns-lv__x:hover{background:rgba(243,239,233,.18)}
.lns-lv__x:focus-visible{outline:2px solid #ed1d04;outline-offset:3px}
@media (prefers-reduced-motion:reduce){.lns-lv,.lns-lv__video{animation:none}}
`;
