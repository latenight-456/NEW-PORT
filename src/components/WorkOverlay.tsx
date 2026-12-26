import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import WorkAlbum from "./WorkAlbum";
import { CASES } from "./WorkGrid";
import { openContactOverlay } from "./ContactOverlay";
import useBackClose from "./useBackClose";

/* Late Night Studio: the My Work layer. Opens from "My Work" in the nav (call openWork(event)).
   The page opens as a circle from where you clicked and shows every project as a page-flip book (WorkAlbum):
   scroll, swipe or use the arrows to flip, click the open page for the case study.
   The chips at the top narrow the book to one kind of work. Esc or the × closes it.
   Projects come from CASES in WorkGrid.tsx. Edit only the CONFIG block here. */

/* ===================== CONFIG: edit these ===================== */
const TITLE = "The work.";
const HINT = "Scroll, swipe or use the arrows to turn the pages. Click the open page.";
const CLOSE = "Close";
const END_TITLE = "That's the book, for now.";
const END_TEXT = "Got something that belongs in it?";
const END_CTA = "Start a project";
// the chips: label and which kinds of project they show (null = everything)
const SHELVES: { label: string; kinds: string[] | null }[] = [
  { label: "All", kinds: null },
  { label: "Websites & systems", kinds: ["Website", "System"] },
  { label: "Brands", kinds: ["Brand identity", "Packaging"] },
  { label: "Flyers", kinds: ["Flyer"] },
  { label: "Social & print", kinds: ["Social media", "Poster series", "Book cover", "Video"] },
];
/* =============================================================== */

export function openWork(e?: { clientX: number; clientY: number } | null) {
  const x = e && "clientX" in e ? e.clientX : window.innerWidth / 2;
  const y = e && "clientY" in e ? e.clientY : 40;
  window.dispatchEvent(new CustomEvent("lns:work", { detail: { x, y } }));
}

const count = (kinds: string[] | null) => (kinds ? CASES.filter((c) => kinds.includes(c.kind)).length : CASES.length);
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(.65,0,.35,1)";

export default function WorkOverlay() {
  const [open, setOpen] = useState<{ x: number; y: number } | null>(null);
  const [shelf, setShelf] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const leaving = useRef(false);

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail || { x: innerWidth / 2, y: 40 };
      leaving.current = false;
      setShelf(0);
      setOpen({ x: d.x, y: d.y });
    };
    window.addEventListener("lns:work", on);
    return () => window.removeEventListener("lns:work", on);
  }, []);

  const circle = (r: number, o: { x: number; y: number }) => `circle(${r}px at ${o.x}px ${o.y}px)`;
  const far = (o: { x: number; y: number }) => Math.hypot(Math.max(o.x, innerWidth - o.x), Math.max(o.y, innerHeight - o.y)) + 2;

  const close = (then?: () => void) => {
    if (!open || leaving.current) return;
    leaving.current = true;
    const el = root.current;
    const done = () => {
      setOpen(null);
      then?.();
    };
    if (!el || reduced()) return done();
    el.animate([{ clipPath: circle(far(open), open) }, { clipPath: circle(0, open) }], { duration: 650, easing: EASE, fill: "forwards" }).onfinish = done;
  };

  // the phone's Back button closes the book instead of leaving the site
  useBackClose(!!open, () => close());

  // the way in: a circle that grows from the click
  useLayoutEffect(() => {
    if (!open) return;
    const el = root.current;
    if (el && !reduced()) el.animate([{ clipPath: circle(0, open) }, { clipPath: circle(far(open), open) }], { duration: 750, easing: EASE });
  }, [open]);

  // while open: the page under it stays still, focus moves in, Esc closes (an open case study takes Esc first)
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const back = document.activeElement as HTMLElement | null;
    root.current?.focus({ preventScroll: true }); // the dialog itself, so no ring shows on the ×
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      close();
    };
    addEventListener("keydown", key);
    return () => {
      removeEventListener("keydown", key);
      html.style.overflow = prev;
      back?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const pickShelf = (i: number) => {
    if (i === shelf) return;
    scroll.current?.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    setShelf(i);
  };

  if (!open) return null;
  const s = SHELVES[shelf];
  return (
    <div ref={root} className="lns-wk" role="dialog" aria-modal="true" aria-label={TITLE} tabIndex={-1}>
      <style>{CSS}</style>
      <div ref={scroll} className="lns-wk__scroll linen">
        <WorkAlbum key={shelf} kinds={s.kinds || undefined} title={TITLE} hint={HINT} counter />
        <section className="lns-wk__end">
          <h3>{END_TITLE}</h3>
          <p>{END_TEXT}</p>
          <button type="button" onClick={() => close(openContactOverlay)}>
            {END_CTA}
          </button>
        </section>
      </div>
      <div className="lns-wk__bar">
        <nav className="lns-wk__shelves" aria-label="Show">
          {SHELVES.map((sh, i) => {
            const n = count(sh.kinds);
            if (!n) return null;
            return (
              <button key={sh.label} type="button" className={i === shelf ? "is-on" : ""} aria-pressed={i === shelf} onClick={() => pickShelf(i)}>
                {sh.label}
                <small>{n}</small>
              </button>
            );
          })}
        </nav>
        <button ref={closeBtn} type="button" className="lns-wk__x" onClick={() => close()} aria-label={CLOSE}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
          </svg>
        </button>
      </div>
    </div>
  );
}

const CSS = `
.lns-wk{--wk-ink:#28272a;--wk-muted:rgba(40,39,42,.6);--wk-line:rgba(40,39,42,.22);--wk-red:#ed1d04;--card-text:#28272a;
  position:fixed;inset:0;z-index:950;color:var(--wk-ink);font-family:var(--lns-body, system-ui, sans-serif);outline:none}
.lns-wk *{box-sizing:border-box}
.lns-wk__scroll{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.lns-wk__bar{position:absolute;left:0;right:0;top:0;height:64px;display:flex;align-items:center;gap:12px;padding:0 clamp(12px,3vw,40px);pointer-events:none}
.lns-wk__bar > *{pointer-events:auto}
.lns-wk__shelves{flex:1;min-width:0;display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:4px 2px;mask-image:linear-gradient(90deg,#000 calc(100% - 24px),transparent)}
.lns-wk__shelves::-webkit-scrollbar{display:none}
.lns-wk__shelves button{flex:none;height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--wk-line);background:rgba(255,255,255,.35);color:var(--wk-ink);
  font:500 13px var(--lns-body, system-ui, sans-serif);display:inline-flex;align-items:center;gap:8px;cursor:pointer;transition:background .25s,color .25s,border-color .25s;
  -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.lns-wk__shelves button small{font-size:11px;opacity:.6}
.lns-wk__shelves button:hover{background:rgba(255,255,255,.6)}
.lns-wk__shelves button.is-on{background:var(--wk-ink);border-color:var(--wk-ink);color:#f3efe9}
.lns-wk__x{flex:none;width:44px;height:44px;border-radius:50%;border:1px solid var(--wk-line);background:rgba(255,255,255,.35);color:var(--wk-ink);display:grid;place-items:center;cursor:pointer;
  -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);transition:background .25s,transform .25s}
.lns-wk__x:hover{background:var(--wk-red);border-color:var(--wk-red);color:#fff;transform:rotate(90deg)}
.lns-wk__x svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
.lns-wk button:focus-visible{outline:2px solid var(--wk-red);outline-offset:3px}
.lns-wk__end{min-height:60vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:40px 24px 96px;text-align:center}
.lns-wk__end h3{margin:0;font-family:var(--lns-display, inherit);font-size:clamp(28px,4vw,44px);line-height:1.05}
.lns-wk__end p{margin:0 0 12px;color:var(--wk-muted);font-size:15px}
.lns-wk__end button{height:48px;padding:0 24px;border-radius:999px;border:0;background:var(--wk-red);color:#fff;font:600 15px var(--lns-body, system-ui, sans-serif);cursor:pointer;transition:background .25s}
.lns-wk__end button:hover{background:#c81803}
@media (max-width:720px){.lns-wk__bar{height:60px;gap:8px}.lns-wk__shelves button{height:34px;padding:0 12px;font-size:12px}.lns-wk__x{width:40px;height:40px}}
`;
