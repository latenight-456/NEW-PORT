import React, { useState } from "react";
import { createPortal } from "react-dom";
import { CASES, CaseStudy, CSS as CASE_CSS } from "./components/WorkGrid";
import { openWork } from "./components/WorkOverlay";
import { openContactOverlay } from "./components/ContactOverlay";
import useBackClose from "./components/useBackClose";
import { LoopVideo, filmFor } from "./components/Films";

/* Late Night Studio: "Selected work", straight after the hero.
   A visitor sees real work within one scroll instead of after the intro, services and the build.
   Six real client projects, picked for the work the studio wants more of: websites and systems first, then brands, then flyers.
   Tap a card and its case study opens (the same one as in the album). Projects come from CASES in WorkGrid.tsx, matched by title.
   A card plays its project's video, muted, while it is on screen: the case study loop (CASES video) or else its film (FILMS in Films.tsx).
   Edit only the CONFIG block. */

/* ===================== CONFIG: edit these ===================== */
const EYEBROW = "Selected work";
const TITLE = "Built for real businesses.";
const LEAD = "Websites, systems, brands and flyers for clients who needed them to work. Tap any project for the full story.";
// title must match a CASES title exactly; line is the one sentence on the card (say what it is, never invent a result)
const PICKS: { title: string; line: string }[] = [
  { title: "Benansah Financial Solutions", line: "A loans website that explains the offer fast and gets businesses to apply or call." },
  { title: "MerchSales", line: "A team and sales dashboard that puts every promoter and store in one place." },
  { title: "Yetoda", line: "One mark for a delivery app, a rider's bag and the side of a box." },
  { title: "Queenstar Special", line: "A bottle label that stands out in a cooler, plus the flyers that sell it." },
  { title: "Trust Shipping", line: "Car-shipping ads built to stop the scroll and get the phone ringing." },
  { title: "Bispa Ventures", line: "Flyers for a tailoring brand: premium look, one clear call to action." },
];
const ALL = "See all {n} projects";
const TALK = "Start a project";
/* =============================================================== */

export default function Featured({ theme = "light" }: { theme?: "light" | "dark" }) {
  const picks = PICKS.map((p) => ({ ...p, ci: CASES.findIndex((c) => c.title === p.title) })).filter((p) => p.ci >= 0);
  const [open, setOpen] = useState<{ i: number; from: DOMRect | null } | null>(null);
  useBackClose(!!open, () => setOpen(null)); // phone Back closes the case study, not the site
  if (!picks.length) return null;

  return (
    <div className={`ft-track ${theme} linen`} id="selected-work">
      <style>{CSS}</style>
      <section className="ft-card linen" aria-labelledby="ft-title">
        <header className="ft-head">
          <p className="ft-eyebrow">{EYEBROW}</p>
          <h2 id="ft-title">{TITLE}</h2>
          <p className="ft-lead">{LEAD}</p>
        </header>
        <ul className="ft-grid">
          {picks.map((p, k) => {
            const c = CASES[p.ci];
            const film = filmFor(c.title);
            const vid = c.video || film?.preview || film?.src;
            const tall = c.kind === "Flyer" || !!c.tall || (!c.video && !!film?.tall);
            const still = !c.video && film ? film.poster : c.img;
            return (
              <li key={p.title} className={"ft-item" + (k < 2 ? " is-wide" : "")}>
                <button type="button" className="ft-tile" onClick={(e) => setOpen({ i: p.ci, from: e.currentTarget.querySelector(".ft-pic")!.getBoundingClientRect() })}>
                  <span className={"ft-pic" + (tall ? " is-tall" : "")}>
                    {tall && <img className="ft-bg" src={still} alt="" loading="lazy" decoding="async" aria-hidden="true" />}
                    {vid ? <LoopVideo className="ft-img" src={vid} poster={still} /> : <img className="ft-img" src={c.img} alt="" loading="lazy" decoding="async" />}
                    {vid && <span className="ft-live" aria-hidden="true">Playing</span>}
                  </span>
                  <span className="ft-meta">
                    <em>{[c.kind, c.year].filter(Boolean).join(" · ")}</em>
                    <b>{c.title}</b>
                    <span>{p.line}</span>
                  </span>
                  <span className="ft-go" aria-hidden="true">
                    <svg viewBox="0 0 16 16">
                      <path d="M4.5 11.5l7-7M5.5 4.5h6v6" />
                    </svg>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="ft-actions">
          <button type="button" className="ft-all" onClick={(e) => openWork(e)}>
            {ALL.replace("{n}", String(CASES.length))}
          </button>
          <button type="button" className="ft-talk" onClick={() => openContactOverlay()}>
            {TALK}
          </button>
        </div>
      </section>
      {open &&
        createPortal(
          <div className="lns-wb__host ft-host">
            <style>{CASE_CSS}</style>
            <CaseStudy key={open.i} i={open.i} from={open.from} onClose={() => setOpen(null)} onNext={() => setOpen({ i: (open.i + 1) % CASES.length, from: null })} />
          </div>,
          document.body
        )}
    </div>
  );
}

const CSS = `
.ft-track{--ink:#292929;--cream:#d8d5ce;padding:12px;box-sizing:border-box}
.ft-track.light{--frame:var(--ink);--card-bg:var(--cream);--card-text:var(--ink);background:var(--frame)}
.ft-track.dark{--frame:var(--cream);--card-bg:var(--ink);--card-text:var(--cream);background:var(--frame)}
.ft-track *{box-sizing:border-box}
.ft-card{--ft-red:#ed1d04;--ft-muted:color-mix(in srgb,var(--card-text) 62%,transparent);--ft-line:color-mix(in srgb,var(--card-text) 20%,transparent);
  position:relative;overflow:clip;border-radius:40px;background-color:var(--card-bg)!important;color:var(--card-text);
  padding:clamp(56px,8vw,104px) clamp(16px,4vw,56px) clamp(40px,6vw,72px);font-family:var(--lns-body, system-ui, sans-serif)}
.ft-head{max-width:760px;margin:0 auto clamp(28px,4vw,48px);text-align:center}
.ft-eyebrow{margin:0 0 14px;font:600 12px var(--lns-body, system-ui, sans-serif);letter-spacing:.14em;text-transform:uppercase;color:var(--ft-red)}
.ft-head h2{margin:0;font-family:var(--lns-display, system-ui, sans-serif);font-weight:400;font-size:clamp(36px,6vw,72px);line-height:1;letter-spacing:.01em}
.ft-lead{margin:16px auto 0;max-width:520px;font-size:clamp(15px,1.4vw,17px);line-height:1.6;color:var(--ft-muted)}
.ft-grid{list-style:none;margin:0 auto;padding:0;max-width:1280px;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:clamp(12px,1.6vw,20px)}
.ft-item{grid-column:span 3;min-width:0}
.ft-item.is-wide{grid-column:span 6}
.ft-tile{position:relative;display:flex;flex-direction:column;width:100%;height:100%;padding:0;margin:0;border:1px solid var(--ft-line);border-radius:22px;overflow:hidden;
  background:color-mix(in srgb,var(--card-text) 4%,transparent);color:inherit;text-align:left;font:inherit;cursor:pointer;
  transition:transform .4s cubic-bezier(.22,1,.36,1),box-shadow .4s,border-color .3s}
.ft-tile:hover{transform:translateY(-4px);box-shadow:0 22px 44px rgba(40,39,42,.18);border-color:color-mix(in srgb,var(--card-text) 40%,transparent)}
.ft-tile:focus-visible{outline:3px solid var(--ft-red);outline-offset:3px}
.ft-pic{position:relative;display:block;aspect-ratio:4/3;overflow:hidden;background:#e9e5df}
.is-wide .ft-pic{aspect-ratio:16/10}
.ft-pic img,.ft-pic video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 0;display:block;transition:transform .7s cubic-bezier(.22,1,.36,1)}
.ft-pic.is-tall .ft-bg{filter:blur(18px) brightness(.75);transform:scale(1.15)}
.ft-pic.is-tall .ft-img{object-fit:contain;object-position:50% 50%;padding:12px;filter:drop-shadow(0 8px 18px rgba(0,0,0,.35))}
.ft-tile:hover .ft-pic:not(.is-tall) img,.ft-tile:hover .ft-pic:not(.is-tall) video{transform:scale(1.03)}
.ft-pic video{background:#e9e5df}
.ft-pic.is-tall video{background:transparent}
.ft-live{position:absolute;right:12px;top:12px;z-index:1;display:inline-flex;align-items:center;gap:6px;padding:5px 9px 5px 8px;border-radius:999px;
  background:rgba(20,19,21,.62);color:#fff;font:500 10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;
  -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.ft-live::before{content:"";width:6px;height:6px;border-radius:50%;background:#ed1d04;animation:ftLive 1.6s ease-in-out infinite}
@keyframes ftLive{50%{opacity:.25}}
.ft-meta{display:flex;flex-direction:column;gap:6px;padding:16px 56px 18px 18px}
.ft-meta em{font:500 11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-style:normal;letter-spacing:.12em;text-transform:uppercase;color:var(--ft-red)}
.ft-meta b{font-size:clamp(17px,1.5vw,20px);font-weight:600;line-height:1.2}
.ft-meta span{font-size:14px;line-height:1.5;color:var(--ft-muted)}
.ft-go{position:absolute;right:14px;bottom:16px;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--ft-red);color:#fff;transition:transform .3s}
.ft-go svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.ft-tile:hover .ft-go{transform:rotate(45deg)}
.ft-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:clamp(28px,4vw,44px)}
.ft-actions button{height:50px;padding:0 26px;border-radius:999px;font:600 15px var(--lns-body, system-ui, sans-serif);cursor:pointer;transition:background .25s,color .25s,border-color .25s}
.ft-all{border:1px solid var(--card-text);background:var(--card-text);color:var(--card-bg)}
.ft-all:hover{background:transparent;color:var(--card-text)}
.ft-talk{border:1px solid var(--ft-red);background:var(--ft-red);color:#fff}
.ft-talk:hover{background:#c81803;border-color:#c81803}
.ft-actions button:focus-visible{outline:2px solid var(--ft-red);outline-offset:3px}
@media (max-width:900px){
  .ft-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ft-item,.ft-item.is-wide{grid-column:span 1}
  .ft-item.is-wide{grid-column:span 2}
}
@media (max-width:560px){
  .ft-card{border-radius:28px}
  .ft-meta{padding:12px 12px 14px}
  .ft-meta span{display:none}
  .is-wide .ft-meta{padding:14px 54px 16px 16px}
  .is-wide .ft-meta span{display:block}
  .ft-item:not(.is-wide) .ft-go{display:none}
  .ft-tile{border-radius:18px}
  .ft-actions button{flex:1 1 100%}
}
@media (prefers-reduced-motion:reduce){.ft-tile,.ft-pic img,.ft-pic video,.ft-go{transition:none}.ft-live{display:none}}
`;
