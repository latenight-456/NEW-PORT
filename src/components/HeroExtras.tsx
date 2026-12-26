import React, { useEffect, useRef, useState } from "react";
import { WHATSAPP_NUMBER, EMAIL_ADDRESS } from "../Contact";

/* Late Night Studio: hero extras.
   1. <HoverWord>: a headline word. Hovering (or tapping) it tells the hero which word to show at the bottom.
   2. <WordArt>: the big red outline word at the bottom of the hero. Shows `word` drawn in, or nothing (the hero
      then shows its usual DESIGN artwork).
   3. <Socials>: round social buttons that fan out above the portrait while it is hovered, focused or flipped.
   Edit only the SOCIALS list: an entry with an empty href is left out. */

/* ===================== SOCIALS: edit these ===================== */
type Social = { label: string; href: string; icon: React.ReactNode };
const SOCIALS: Social[] = [
  { label: "WhatsApp", href: `https://wa.me/${WHATSAPP_NUMBER}`, icon: <WhatsAppIcon /> },
  { label: "Email", href: `mailto:${EMAIL_ADDRESS}`, icon: <MailIcon /> },
  { label: "Instagram", href: "https://www.instagram.com/latenight_bot", icon: <InstagramIcon /> },
  { label: "TikTok", href: "https://www.tiktok.com/@latenightbot_", icon: <TikTokIcon /> },
  { label: "Facebook", href: "https://www.facebook.com/share/1FnQHZZ7FG/", icon: <FacebookIcon /> },
  { label: "X", href: "", icon: <XIcon /> }, // add later, e.g. "https://x.com/yourhandle"
  { label: "LinkedIn", href: "", icon: <LinkedInIcon /> }, // e.g. "https://linkedin.com/in/yourname"
  { label: "Behance", href: "", icon: <BehanceIcon /> }, // e.g. "https://behance.net/yourname"
];
/* =============================================================== */

const RED = "#ed1d04";

// the word as the bottom art shows it: capitals, no punctuation ("Richy." -> "RICHY", "I’m" -> "I’M")
const artText = (w: string) => w.replace(/[.,!?;:]+$/g, "").toUpperCase();

export function HoverWord({ w, onWord }: { w: string; onWord: (w: string) => void }) {
  return (
    <span className="hw" onMouseEnter={() => onWord(w)} onClick={() => onWord(w)}>
      {w}
    </span>
  );
}

// the headline's plain words, each one hoverable
export function HoverWords({ text, onWord }: { text: string; onWord: (w: string) => void }) {
  return (
    <>
      {text.split(/\s+/).filter(Boolean).map((w, i) => (
        <HoverWord key={w + i} w={w} onWord={onWord} />
      ))}
    </>
  );
}

const VB_W = 1542;
const VB_H = 316;

// width of the word in the art font, measured synchronously so a new word never jumps after it appears
let measureCtx: CanvasRenderingContext2D | null = null;
function fitFor(text: string) {
  if (!measureCtx) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx) return 1;
  measureCtx.font = `300px "Blackburn", system-ui, sans-serif`;
  const w = measureCtx.measureText(text).width + Math.max(0, text.length - 1) * 6; // + letter-spacing
  return w ? Math.min((VB_W * 0.97) / w, 1.25) : 1;
}

type Layer = { id: number; text: string; fit: number; out: boolean };

/* Every word is its own layer. A new word fades and sharpens in while the previous one fades out
   underneath it, so switching (even quickly across many words) is one continuous crossfade, never a cut. */
export function WordArt({ word, className }: { word: string | null; className?: string }) {
  const [layers, setLayers] = useState<Layer[]>([]);
  const seq = useRef(0);
  const shown = word ? artText(word) : "";

  useEffect(() => {
    setLayers((prev) => {
      const top = prev.filter((l) => !l.out).pop();
      if ((top?.text || "") === shown) return prev;
      const next = prev.map((l) => (l.out ? l : { ...l, out: true }));
      if (shown) next.push({ id: ++seq.current, text: shown, fit: fitFor(shown), out: false });
      return next.slice(-4); // keep the tail short when hovering fast
    });
  }, [shown]);

  // drop layers once they have faded out
  useEffect(() => {
    if (!layers.some((l) => l.out)) return;
    const t = setTimeout(() => setLayers((prev) => prev.filter((l) => !l.out)), 700);
    return () => clearTimeout(t);
  }, [layers]);

  // re-measure once the display font has loaded
  useEffect(() => {
    document.fonts?.ready.then(() => setLayers((prev) => prev.map((l) => ({ ...l, fit: fitFor(l.text) }))));
  }, []);

  return (
    <svg className={"word-art" + (className ? " " + className : "")} viewBox={`0 0 ${VB_W} ${VB_H}`} aria-hidden="true">
      {layers.map((l) => (
        <g key={l.id} className={"word-art__layer" + (l.out ? " is-out" : "")}>
          <g transform={`translate(${VB_W / 2} ${VB_H}) scale(${l.fit}) translate(${-VB_W / 2} ${-VB_H})`}>
            <text x={VB_W / 2} y={VB_H - 6} className="word-art__ink">{l.text}</text>
            <text x={VB_W / 2} y={VB_H - 6} className="word-art__dots">{l.text}</text>
          </g>
        </g>
      ))}
    </svg>
  );
}

export function Socials() {
  const list = SOCIALS.filter((s) => s.href);
  const n = list.length;
  return (
    <span className="socials" role="list" aria-label="Find me online">
      {list.map((s, i) => {
        // spread along an arc above and to the right of the portrait
        const a = (-150 + (n === 1 ? 60 : (120 * i) / (n - 1))) * (Math.PI / 180);
        const r = 62;
        return (
          <a
            key={s.label}
            role="listitem"
            className="social"
            href={s.href}
            target={s.href.startsWith("mailto:") ? undefined : "_blank"}
            rel="noopener noreferrer"
            aria-label={s.label}
            style={{ ["--x" as any]: `${Math.cos(a) * r}px`, ["--y" as any]: `${Math.sin(a) * r}px`, ["--i" as any]: i } as React.CSSProperties}
          >
            {s.icon}
            <span className="social__tip">{s.label} ↗</span>
          </a>
        );
      })}
    </span>
  );
}

export const HERO_EXTRAS_CSS = `
.hw { cursor: default; border-radius: .25em; padding: 0 .06em; transition: background .2s, color .2s; }
.hw:hover { background: color-mix(in srgb, ${RED} 14%, transparent); }

/* the bottom word: same spot and size as the DESIGN artwork */
.word-art { position: absolute; left: 0; bottom: -2px; width: 100%; height: auto; z-index: 1; display: block; pointer-events: none; overflow: visible; }
.word-art__ink, .word-art__dots {
  font-family: "Blackburn", system-ui, sans-serif; font-size: 300px; text-anchor: middle; letter-spacing: 6px;
  fill: none; stroke: ${RED}; stroke-linejoin: round; stroke-linecap: round;
}
.word-art__ink { stroke-width: 3.2; }
.word-art__dots { stroke-width: 3; stroke-dasharray: 0.1 26; opacity: .8; transform: translate(0, -9px) scale(.985); transform-origin: center; transform-box: fill-box; }
.word-art__layer {
  transform-box: view-box; transform-origin: 50% 100%;
  animation: wordIn .6s cubic-bezier(.22,1,.36,1) both;
  will-change: opacity, transform, filter;
}
/* the leaving word runs its own animation: a transition cannot fade it while the entry animation still holds it */
.word-art__layer.is-out { animation: wordOut .45s cubic-bezier(.4,0,.2,1) forwards; }
@keyframes wordOut { from { opacity: 1; transform: none; filter: blur(0); } to { opacity: 0; transform: translateY(-12px) scale(.985); filter: blur(6px); } }
@keyframes wordIn { from { opacity: 0; transform: translateY(18px) scale(1.015); filter: blur(8px); } to { opacity: 1; transform: none; filter: blur(0); } }
.hero.light .word-art { opacity: .65; }
.hero.dark .word-art { opacity: .9; }
.art { transition: opacity .55s cubic-bezier(.4,0,.2,1), transform .55s cubic-bezier(.4,0,.2,1), filter .55s !important; }
.art.is-swapped { opacity: 0 !important; transform: translateY(-14px) scale(.985); filter: blur(6px); }

/* socials around the portrait */
.avatar-wrap { position: relative; }
.socials { position: absolute; left: 50%; top: 50%; width: 0; height: 0; z-index: 6; pointer-events: none; }
.social {
  position: absolute; left: -17px; top: -17px; width: 34px; height: 34px; border-radius: 50%;
  display: grid; place-items: center; background: #fff; color: #1a1a1a; text-decoration: none;
  box-shadow: 0 6px 16px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.06);
  opacity: 0; transform: translate(0, 0) scale(.4);
  transition: transform .45s cubic-bezier(.34,1.56,.64,1), opacity .25s, background .2s, color .2s;
  transition-delay: calc(var(--i) * 30ms);
}
.social svg { width: 16px; height: 16px; display: block; }
.social:hover, .social:focus-visible { background: #1a1a1a; color: #fff; outline: none; }
.social__tip {
  position: absolute; bottom: calc(100% + 8px); left: 50%; transform: translateX(-50%) translateY(4px);
  padding: 4px 8px; border-radius: 999px; background: #1a1a1a; color: #fff; white-space: nowrap;
  font: 600 11px/1 system-ui, sans-serif; letter-spacing: 0; opacity: 0; pointer-events: none; transition: opacity .2s, transform .2s;
}
.social:hover .social__tip, .social:focus-visible .social__tip { opacity: 1; transform: translateX(-50%) translateY(0); }
.avatar-wrap:hover .socials, .avatar-wrap:focus-within .socials, .avatar-wrap.is-open .socials { pointer-events: auto; }
.avatar-wrap:hover .social, .avatar-wrap:focus-within .social, .avatar-wrap.is-open .social {
  opacity: 1; transform: translate(var(--x), var(--y)) scale(1);
}
/* a bridge so the pointer can travel from the portrait to the buttons without the fan closing */
.avatar-wrap::before { content: ""; position: absolute; left: -60px; right: -60px; top: -96px; bottom: 100%; }
.avatar-wrap:not(:hover):not(:focus-within):not(.is-open)::before { pointer-events: none; }
/* touch screens have no real hover: a tap used to fan the buttons out right under the finger and open Facebook
   in the same tap. Here only a tap opens the fan (.is-open), and the buttons answer once they have landed (.is-ready). */
@media (hover: none) {
  .avatar-wrap:not(.is-open) .social { opacity: 0; transform: translate(0, 0) scale(.4); }
  .avatar-wrap:not(.is-ready) .socials { pointer-events: none; }
  .avatar-wrap:not(.is-ready)::before { pointer-events: none; }
  /* a bigger target than the small face in the headline */
  .avatar-flipper::after { content: ""; position: absolute; inset: -12px -10px; }
}
@media (max-width: 640px) {
  .social { width: 36px; height: 36px; left: -18px; top: -18px; }
  /* spread wider so 36px buttons don't touch */
  .avatar-wrap.is-open .social { transform: translate(calc(var(--x) * 1.4), calc(var(--y) * 1.4)) scale(1); }
  .social svg { width: 14px; height: 14px; }
}
@media (prefers-reduced-motion: reduce) {
  .word-art__layer { animation: none; filter: none !important; transform: none !important; }
  .word-art__layer.is-out { opacity: 0; }
}
`;

/* ---- icons (24x24, currentColor) ---- */
function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}
function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}
function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
function TikTokIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.6 3c.4 2.2 1.8 3.7 4 3.9v3.1a7.4 7.4 0 0 1-4-1.2v6.3a5.9 5.9 0 1 1-5.9-5.9l.9.1v3.2a2.8 2.8 0 1 0 2 2.7V3h3Z" />
    </svg>
  );
}
function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4a21 21 0 0 0-2.3-.1c-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1Z" />
    </svg>
  );
}
function XIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z" />
    </svg>
  );
}
function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4V21H3V9.5Zm7 0h3.8v1.6h.1a4.2 4.2 0 0 1 3.8-2c4 0 4.8 2.6 4.8 6.1V21h-4v-5.1c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7V21h-4V9.5Z" />
    </svg>
  );
}
function BehanceIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8.2 11.4c.9-.4 1.5-1.2 1.5-2.4C9.7 6.8 8 6 6 6H1v12h5.2c2.2 0 4.2-1 4.2-3.5 0-1.5-.8-2.7-2.2-3.1ZM3.3 8h2.3c.9 0 1.7.3 1.7 1.3S6.7 10.6 5.8 10.6H3.3V8Zm2.6 8H3.3v-3.1h2.7c1.1 0 1.8.5 1.8 1.6S7 16 5.9 16ZM15 7.2h5.5v1.4H15V7.2Zm2.8 2.7c-2.6 0-4.3 1.9-4.3 4.4 0 2.6 1.6 4.4 4.3 4.4 2 0 3.3-.9 4-2.8h-2.1c-.2.7-1.1 1.1-1.8 1.1-1.3 0-2.1-.8-2.1-2.2h6.1c.1-2.8-1.4-4.9-4.1-4.9Zm-2 3.5c.1-1.1.8-1.8 1.9-1.8 1.2 0 1.7.7 1.8 1.8h-3.7Z" />
    </svg>
  );
}
