import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ProcessBuild, { BuildKey } from "./ProcessBuild";
import { CASES, CaseStudy, CSS as CASE_CSS } from "./WorkGrid";
import { warmImage, warmVideo } from "./warm";
import { FILMS, Film, LoopVideo, filmFor, openFilm } from "./Films";
import useBackClose from "./useBackClose";

/* Late Night Studio: a build sequence with its finished work beside it.
   Wide screens: finished work on the left (stays put while you scroll), the build on the right.
   Phones: the finished work first, then the build below it.
   The finished work plays by itself, one piece after another (videos play through, pictures hold a few seconds).
   Tap a thumbnail to pick one. Click the big one to watch it with sound (films) or open its case study (everything else).
   Work comes from CASES in WorkGrid.tsx and FILMS in Films.tsx: a project with a video plays, the rest show their picture.
   Edit only the CONFIG block. */

/* ===================== CONFIG: edit these ===================== */
const EYEBROW = "Finished work";
const SHOW: Record<BuildKey, { kinds: string[]; title: string }> = {
  web: { kinds: ["Website", "System"], title: "Sites I built." },
  system: { kinds: ["System", "Website"], title: "Systems I built." },
  logo: { kinds: ["Brand identity", "Packaging"], title: "Brands I made." },
  flyer: { kinds: ["Flyer"], title: "Flyers I made." },
  motion: { kinds: [], title: "Motion I made." }, // plays FILMS too
  video: { kinds: [], title: "Films I made." }, // the video build shows FILMS
};
const MAX = 12; // most pieces in the strip
const HOLD = 4500; // how long a picture stays before the next piece, in ms
const WATCH = "Watch with sound";
const OPEN = "Open the project";
const PICK = "Pick a piece";
/* =============================================================== */

type Item = { key: string; title: string; tag: string; src?: string; poster: string; tall: boolean; film?: Film; ci?: number };

function itemsFor(k: BuildKey): Item[] {
  if (k === "motion" || k === "video")
    return FILMS.map((f) => ({ key: f.src, title: f.title, tag: f.tag, src: f.preview || f.src, poster: f.poster, tall: !!f.tall, film: f, ci: f.caseTitle ? CASES.findIndex((c) => c.title === f.caseTitle) : undefined }));
  const kinds = SHOW[k].kinds;
  const list: Item[] = [];
  CASES.forEach((c, ci) => {
    if (!kinds.includes(c.kind) || (!c.img && !c.video)) return;
    const film = filmFor(c.title);
    const src = c.video || film?.preview || film?.src;
    list.push({
      key: c.title,
      title: c.title,
      tag: [c.kind, c.year].filter(Boolean).join(" · "),
      src,
      poster: (!c.video && film ? film.poster : c.img) || "",
      tall: c.kind === "Flyer" || !!c.tall || (!c.video && !!film?.tall),
      film,
      ci,
    });
  });
  // moving work first, then the rest in the order of CASES
  return [...list.filter((x) => x.src), ...list.filter((x) => !x.src)].slice(0, MAX);
}

export default function BuildSplit({ build, onCta, after }: { build: BuildKey; onCta?: () => void; after?: (key: BuildKey) => React.ReactNode }) {
  const [key, setKey] = useState<BuildKey>(build);
  const items = useMemo(() => itemsFor(key), [key]);
  const [n, setN] = useState(0);
  const [open, setOpen] = useState<{ i: number; from: DOMRect | null } | null>(null);
  const frame = useRef<HTMLButtonElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  useBackClose(!!open, () => setOpen(null));
  useEffect(() => setN(0), [key]);

  const it = items[n % Math.max(1, items.length)];
  const next = () => setN((x) => (x + 1) % Math.max(1, items.length));

  // the next piece downloads while this one is up
  useEffect(() => {
    const after = items[(n + 1) % Math.max(1, items.length)];
    if (!after) return;
    if (after.poster) warmImage(after.poster);
    if (after.src) warmVideo(after.src);
  }, [n, items]);

  // pictures hold for a while, then the next piece comes up (videos move on when they end)
  useEffect(() => {
    if (!it || it.src || items.length < 2 || open) return;
    const t = window.setTimeout(next, HOLD);
    return () => clearTimeout(t);
  }, [it, items.length, open]);

  // keep the current thumbnail in view in the strip
  useEffect(() => {
    const s = strip.current;
    const b = s?.children[n] as HTMLElement | undefined;
    if (!s || !b) return;
    s.scrollTo({ left: b.offsetLeft - s.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" });
  }, [n]);

  const act = () => {
    if (!it) return;
    if (it.film) openFilm(it.film);
    else if (it.ci != null && it.ci >= 0) setOpen({ i: it.ci, from: frame.current?.getBoundingClientRect() || null });
  };

  return (
    <>
      <style>{CSS}</style>
      <div className="lns-bs">
        {items.length > 0 && (
          <aside className="lns-bs__work" aria-label={EYEBROW}>
            <div className="lns-bs__in">
              <header className="lns-bs__head">
                <p>{EYEBROW}</p>
                <h3>{SHOW[key].title}</h3>
                <span className="lns-bs__count">
                  {String((n % items.length) + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
                </span>
              </header>
              {it && (
                <button ref={frame} type="button" className={"lns-bs__frame" + (it.tall ? " is-tall" : "")} onClick={act} aria-label={`${it.film ? WATCH : OPEN}: ${it.title}`}>
                  {it.src ? (
                    <LoopVideo key={it.key} className="lns-bs__media" src={it.src} poster={it.poster} loop={items.length < 2} onEnded={next} />
                  ) : (
                    <img key={it.key} className="lns-bs__media is-still" src={it.poster} alt="" />
                  )}
                  <span className="lns-bs__go">
                    <span aria-hidden="true">{it.film ? "▶" : "↗"}</span>
                    {it.film ? WATCH : OPEN}
                  </span>
                </button>
              )}
              {it && (
                <p className="lns-bs__cap">
                  <b>{it.title}</b>
                  <span>{it.tag}</span>
                </p>
              )}
              {items.length > 1 && (
                <div className="lns-bs__strip" ref={strip} role="list" aria-label={PICK}>
                  {items.map((x, k) => (
                    <button
                      key={x.key}
                      type="button"
                      role="listitem"
                      className={"lns-bs__thumb" + (k === n % items.length ? " is-on" : "")}
                      onClick={() => setN(k)}
                      aria-label={x.title}
                      aria-current={k === n % items.length}
                    >
                      <img src={x.poster} alt="" loading="lazy" />
                      {x.src && <i aria-hidden="true">▶</i>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}
        <div className="lns-bs__build">
          <ProcessBuild build={build} tabs onCta={onCta} onKey={setKey} />
        </div>
      </div>
      {after?.(key)}
      {open &&
        createPortal(
          <div className="lns-wb__host" style={{ position: "relative", zIndex: 1000 }}>
            <style>{CASE_CSS}</style>
            <CaseStudy
              key={open.i}
              i={open.i}
              from={open.from}
              onClose={() => setOpen(null)}
              onNext={() => {
                const list = items.filter((x) => x.ci != null && x.ci >= 0);
                const k = list.findIndex((x) => x.ci === open.i);
                const nx = list[(k + 1) % list.length];
                setOpen({ i: nx ? nx.ci! : (open.i + 1) % CASES.length, from: null });
              }}
            />
          </div>,
          document.body
        )}
    </>
  );
}

const CSS = `
.lns-bs{--bs-red:#ed1d04;--bs-ink:#28272a;--bs-muted:#5e5a57;--bs-line:rgba(40,39,42,.2);position:relative}
.lns-bs *{box-sizing:border-box}
.lns-bs__work{font-family:var(--lns-body, system-ui, sans-serif);color:var(--bs-ink)}
.lns-bs__head{display:grid;grid-template-columns:1fr auto;align-items:end;gap:4px 12px;margin:0 0 14px}
.lns-bs__head p{grid-column:1 / -1;margin:0;font:600 11px/1 var(--lns-body, system-ui, sans-serif);letter-spacing:.14em;text-transform:uppercase;color:var(--bs-red)}
.lns-bs__head h3{margin:0;font-family:var(--lns-display, system-ui, sans-serif);font-weight:400;font-size:clamp(26px,2.6vw,38px);line-height:1}
.lns-bs__count{font:12px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--bs-muted);font-variant-numeric:tabular-nums;padding-bottom:4px}
.lns-bs__frame{position:relative;display:block;width:100%;aspect-ratio:16/10;margin:0;padding:0;border:0;border-radius:16px;overflow:hidden;cursor:pointer;
  background:#141316;box-shadow:0 0 0 1px rgba(40,39,42,.14),0 24px 50px -26px rgba(0,0,0,.55)}
.lns-bs__frame.is-tall{aspect-ratio:4/5}
.lns-bs__frame:focus-visible{outline:3px solid var(--bs-red);outline-offset:3px}
.lns-bs__media{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 0;display:block;animation:lnsBsIn .5s ease}
/* upright work fills an upright box: no blurred edges, no shrinking */
.is-tall .lns-bs__media{object-position:50% 30%}
.lns-bs__media.is-still{animation:lnsBsIn .5s ease,lnsBsDrift 6s ease-out both}
@keyframes lnsBsIn{from{opacity:0}}
@keyframes lnsBsDrift{from{transform:scale(1.06)}to{transform:none}}
.lns-bs__go{position:absolute;left:12px;bottom:12px;display:inline-flex;align-items:center;gap:8px;padding:7px 14px 7px 7px;border-radius:999px;
  background:rgba(20,19,21,.72);color:#fff;font:600 13px/1 var(--lns-body, system-ui, sans-serif);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);
  transition:background .25s}
.lns-bs__go span{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--bs-red);font-size:10px}
.lns-bs__frame:hover .lns-bs__go{background:var(--bs-red)}
.lns-bs__cap{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px;margin:12px 0 0;font-size:14px;line-height:1.4}
.lns-bs__cap b{font-weight:600;font-size:16px}
.lns-bs__cap span{color:var(--bs-muted)}
.lns-bs__strip{display:flex;gap:8px;margin:14px 0 0;padding:2px 2px 8px;overflow-x:auto;scrollbar-width:thin;scroll-snap-type:x proximity}
.lns-bs__thumb{position:relative;flex:none;width:72px;height:54px;margin:0;padding:0;border:0;border-radius:9px;overflow:hidden;cursor:pointer;scroll-snap-align:center;
  background:#e9e5df;opacity:.55;outline:2px solid transparent;outline-offset:2px;transition:opacity .25s,outline-color .25s}
.lns-bs__thumb img{width:100%;height:100%;object-fit:cover;object-position:50% 0;display:block}
.lns-bs__thumb i{position:absolute;right:4px;bottom:4px;display:grid;place-items:center;width:16px;height:16px;border-radius:50%;background:rgba(20,19,21,.7);color:#fff;font-size:7px;font-style:normal;padding-left:1px}
.lns-bs__thumb:hover{opacity:.85}
.lns-bs__thumb.is-on{opacity:1;outline-color:var(--bs-red)}
.lns-bs__thumb:focus-visible{outline-color:var(--bs-ink)}

/* wide screens: finished work on the left, pinned; the build on the right */
@media (min-width:1000px){
  .lns-bs{display:grid;grid-template-columns:minmax(320px,36%) minmax(0,1fr);align-items:start}
  .lns-bs__work{position:sticky;top:0;height:100vh;height:100svh;display:flex;align-items:center;
    padding:96px clamp(16px,2vw,32px) 40px clamp(16px,3vw,48px);border-right:1px solid var(--bs-line)}
  .lns-bs__in{width:100%}
  .lns-bs__frame{max-height:calc(100svh - 330px)}
  .lns-bs__frame.is-tall{aspect-ratio:4/5;width:auto;height:calc(100svh - 330px);max-height:none;max-width:100%;margin:0 auto}
  .lns-bs__build{min-width:0}
  /* the build's column is narrower than the screen: its tabs move right, next to Close, clear of the intro line */
  .lns-bs__build .lns-pb__tabs{left:auto;right:calc(clamp(16px,4vw,56px) + 56px);transform:none}
}
/* phones and narrow screens: finished work first, then the build */
@media (max-width:999px){
  .lns-bs__work{padding:96px 16px 28px;border-bottom:1px solid var(--bs-line)}
  .lns-bs__frame.is-tall{aspect-ratio:4/5;width:auto;height:62svh;max-width:100%;margin:0 auto}
  .lns-bs__frame{max-height:62svh}
}
@media (max-width:560px){
  .lns-bs__work{padding-top:88px}
  .lns-bs__thumb{width:60px;height:46px}
}
@media (prefers-reduced-motion:reduce){.lns-bs__media,.lns-bs__media.is-still{animation:none}}
`;
