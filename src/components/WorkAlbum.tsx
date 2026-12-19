import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CASES, CaseStudy, Pic, CSS as CASE_CSS } from "./WorkGrid";

/* Late Night Studio: "The work", the page-flip album at the end of the Work section.
   Every project is a few pages in a book: the open page faces you, the rest stand edge-on in two stacks.
   Scroll down (or sideways on a trackpad), drag/swipe sideways or use the arrow keys and the pages flip over.
   Click the open page and its case study opens (brief, what I did, gallery). Click a page in a stack to flip to it.
   Projects and their pictures come from CASES in WorkGrid.tsx: edit them there. Edit only the CONFIG block here. */

/* ===================== CONFIG: edit these ===================== */
const TITLE = "The work.";
const HINT = "Scroll or swipe sideways. Click the open page.";
const OPEN = "Open the project";
const PREV = "Previous page";
const NEXT = "Next page";
const EXTRA_PAGES = 2; // gallery pictures added after each project's cover page
const STEP = 26; // scroll per page flip, in % of the screen height (higher = slower)
/* =============================================================== */

type Page = { ci: number; src?: string; n: number; of: number };
const PAGES: Page[] = CASES.flatMap((c, ci) => {
  const extra = c.gallery.slice(0, EXTRA_PAGES);
  const of = 1 + extra.length;
  return [{ ci, n: 1, of }, ...extra.map((src, k) => ({ ci, src, n: k + 2, of }))];
});
const N = PAGES.length;

// the nearest ancestor that scrolls, or null for the window
const scroller = (el: HTMLElement | null): HTMLElement | null => {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
};

export default function WorkAlbum() {
  const sec = useRef<HTMLElement>(null);
  const pages = useRef<(HTMLButtonElement | null)[]>([]);
  const pos = useRef({ f: 0, target: 0, drag: null as null | { x: number; moved: boolean } });
  const [cur, setCur] = useState(0);
  const [open, setOpen] = useState<{ i: number; from: DOMRect | null } | null>(null);
  const openRef = useRef(open);
  openRef.current = open;

  // where the section sits in its scroller, and how much scroll one page takes
  const geo = () => {
    const el = sec.current!;
    const s = scroller(el);
    const vh = s ? s.clientHeight : innerHeight;
    const top = s ? el.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop : el.getBoundingClientRect().top + scrollY;
    const scrolled = s ? s.scrollTop : scrollY;
    const per = (el.offsetHeight - vh) / Math.max(1, N - 1);
    return { s, top, scrolled, per };
  };
  const scrollBy_ = (dy: number, smooth = false) => {
    const { s } = geo();
    (s || window).scrollBy({ top: dy, behavior: smooth ? "smooth" : "auto" });
  };
  const goTo = (k: number) => {
    const { s, top, per } = geo();
    const i = Math.max(0, Math.min(N - 1, k));
    (s || window).scrollTo({ top: top + i * per + 1, behavior: "smooth" });
  };

  // the loop: follow the scroll position and lay the pages out
  useLayoutEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, shown = -1;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const el = sec.current;
      if (!el) return;
      const { scrolled, top, per } = geo();
      const p = pos.current;
      p.target = Math.max(0, Math.min(N - 1, (scrolled - top) / Math.max(1, per)));
      p.f = reduce ? p.target : p.f + (p.target - p.f) * 0.14;
      if (Math.abs(p.target - p.f) < 0.001) p.f = p.target;
      const W = pages.current[0]?.offsetWidth || 500;
      for (let i = 0; i < N; i++) {
        const node = pages.current[i];
        if (!node) continue;
        const d = i - p.f, a = Math.abs(d), s = Math.sign(d), t = Math.min(a, 1), past = Math.max(0, a - 1);
        const x = s * (t * W * 0.56 + past * W * 0.032);
        const ry = -s * (t * 76 + past * 2);
        const z = -t * W * 0.22 - past * 8;
        node.style.transform = `translate3d(${x.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) scale(${(1 - t * 0.05).toFixed(3)})`;
        node.style.zIndex = String(1000 - Math.round(a * 10));
        node.style.opacity = a > 11 ? "0" : "1";
        node.style.setProperty("--shade", (t * 0.5 + Math.min(past, 8) * 0.03).toFixed(3));
        node.tabIndex = Math.round(p.f) === i ? 0 : -1;
      }
      const c = Math.round(p.f);
      if (c !== shown) {
        shown = c;
        setCur(c);
      }
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  // sideways wheel, drag and swipe all turn into scrolling, so there is one position to follow
  useEffect(() => {
    const el = sec.current!;
    const stage = el.querySelector(".lns-wb__stage") as HTMLElement;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const { per } = geo();
      scrollBy_((e.deltaX / 110) * per);
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pos.current.drag = { x: e.clientX, moved: false };
    };
    const onMove = (e: PointerEvent) => {
      const d = pos.current.drag;
      if (!d) return;
      const dx = e.clientX - d.x;
      if (!d.moved && Math.abs(dx) < 6) return;
      d.moved = true;
      d.x = e.clientX;
      const W = pages.current[0]?.offsetWidth || 500;
      const { per } = geo();
      scrollBy_((-dx / (W * 0.45)) * per);
      stage.classList.add("is-dragging");
    };
    const onUp = () => {
      const d = pos.current.drag;
      stage.classList.remove("is-dragging");
      if (d?.moved) {
        goTo(Math.round(pos.current.target)); // settle on a page
        setTimeout(() => (pos.current.drag = null), 0); // swallow the click that ends a drag
      } else pos.current.drag = null;
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("pointerdown", onDown);
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    return () => {
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("pointerdown", onDown);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
    };
  }, []);

  // arrow keys flip while the album fills the screen
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (openRef.current || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      const r = sec.current!.getBoundingClientRect();
      if (r.top > 1 || r.bottom < innerHeight - 1) return;
      e.preventDefault();
      goTo(Math.round(pos.current.target) + (e.key === "ArrowRight" ? 1 : -1));
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  const click = (i: number, e: React.MouseEvent<HTMLButtonElement>) => {
    if (pos.current.drag?.moved) return;
    if (i === Math.round(pos.current.f)) setOpen({ i: PAGES[i].ci, from: e.currentTarget.getBoundingClientRect() });
    else goTo(i);
  };

  const page = PAGES[cur];
  const c = CASES[page.ci];
  return (
    <section ref={sec} className="lns-wb" style={{ height: `calc(100vh + ${(N - 1) * STEP}vh)` }} aria-label={TITLE}>
      <style>{CSS}</style>
      <div className="lns-wb__pin">
        <header className="lns-wb__head">
          <h2>{TITLE}</h2>
          <p>
            {CASES.length} projects · {N} pages
          </p>
        </header>
        <div className="lns-wb__stage" aria-roledescription="carousel">
          {PAGES.map((pg, i) => {
            const pc = CASES[pg.ci];
            return (
              <button
                key={i}
                ref={(el) => {
                  pages.current[i] = el;
                }}
                type="button"
                className="lns-wb__page"
                onClick={(e) => click(i, e)}
                aria-label={`${pc.title}, page ${pg.n} of ${pg.of}. ${i === cur ? OPEN : "Flip to this page"}`}
              >
                {pg.src ? <img src={pg.src} alt="" loading="lazy" decoding="async" draggable={false} /> : <Pic c={pc} crop={[50, 30, 1]} way={0} />}
                <span className="lns-wb__shade" aria-hidden="true" />
              </button>
            );
          })}
        </div>
        <div className="lns-wb__foot">
          <p className="lns-wb__cap" aria-live="polite">
            <b>{c.title}</b>
            <em>{[c.kind, c.year].filter(Boolean).join(" · ")}</em>
          </p>
          <div className="lns-wb__ctrl">
            <button type="button" onClick={() => goTo(cur - 1)} aria-label={PREV} disabled={cur === 0}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M10 3L5 8l5 5" />
              </svg>
            </button>
            <button type="button" className="lns-wb__open" onClick={(e) => setOpen({ i: page.ci, from: (pages.current[cur] || e.currentTarget).getBoundingClientRect() })}>
              {OPEN}
            </button>
            <button type="button" onClick={() => goTo(cur + 1)} aria-label={NEXT} disabled={cur === N - 1}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M6 3l5 5-5 5" />
              </svg>
            </button>
          </div>
          <p className="lns-wb__hint">{HINT}</p>
        </div>
      </div>
      {open &&
        createPortal(
          <div className="lns-wb__host">
            <style>{CASE_CSS}</style>
            <CaseStudy key={open.i} i={open.i} from={open.from} onClose={() => setOpen(null)} onNext={() => setOpen({ i: (open.i + 1) % CASES.length, from: null })} />
          </div>,
          document.body
        )}
    </section>
  );
}

const CSS = `
.lns-wb{--wb-bg:#1d1c20;--wb-ink:#f3efe9;--wb-muted:rgba(243,239,233,.6);--wb-red:#ed1d04;--wb-e:cubic-bezier(.65,0,.35,1);
  position:relative;margin-top:12px;border-radius:40px;background:var(--wb-bg);color:var(--wb-ink);font-family:var(--lns-body, system-ui, sans-serif)}
.lns-wb *{box-sizing:border-box}
.lns-wb__pin{position:sticky;top:0;height:100vh;height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(16px,3vh,32px);padding-top:64px;overflow:hidden;
  border-radius:40px;background:radial-gradient(120% 80% at 50% 0%,#2c2b33 0%,var(--wb-bg) 60%)}
.lns-wb__head{text-align:center}
.lns-wb__head h2{margin:0;font-family:var(--lns-display, inherit);font-size:clamp(34px,5vw,56px);line-height:1;letter-spacing:.02em}
.lns-wb__head p{margin:8px 0 0;font:500 11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--wb-muted)}
.lns-wb__stage{position:relative;width:100%;height:min(48vh,calc(min(56vw,600px) * .72));perspective:1500px;perspective-origin:50% 45%;
  display:flex;align-items:center;justify-content:center;touch-action:pan-y;cursor:grab;user-select:none;-webkit-user-select:none}
.lns-wb__stage.is-dragging,.lns-wb__stage.is-dragging *{cursor:grabbing}
.lns-wb__page{--shade:0;position:absolute;left:50%;top:50%;width:min(56vw,600px,calc(48vh / .72));aspect-ratio:1/.72;margin:0;padding:0;border:0;
  translate:-50% -50%;border-radius:16px;overflow:hidden;background:#2a2930;cursor:pointer;transform-style:preserve-3d;will-change:transform;
  box-shadow:0 30px 60px rgba(0,0,0,.45),0 0 0 1px rgba(255,255,255,.06);backface-visibility:hidden}
.lns-wb__page img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.lns-wb__page .lns-wg__art{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.lns-wb__page .lns-wg__art svg{width:min(40%,160px);height:auto}
.lns-wb__page > img + .lns-wb__shade,.lns-wb__shade{position:absolute;inset:0;pointer-events:none;border-radius:inherit;opacity:var(--shade);
  background:linear-gradient(90deg,rgba(0,0,0,.75),rgba(0,0,0,.35) 40%,rgba(255,255,255,.08))}
.lns-wb__page:focus-visible{outline:3px solid var(--wb-red);outline-offset:4px}
.lns-wb__foot{display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;padding:0 20px}
.lns-wb__cap{margin:0;display:flex;flex-direction:column;gap:6px;min-height:46px}
.lns-wb__cap b{font-size:clamp(18px,2vw,22px);font-weight:600}
.lns-wb__cap em{font:500 11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-style:normal;letter-spacing:.12em;text-transform:uppercase;color:var(--wb-red)}
.lns-wb__ctrl{display:flex;align-items:center;gap:10px}
.lns-wb__ctrl button{height:42px;min-width:42px;padding:0 16px;border-radius:999px;border:1px solid rgba(243,239,233,.22);background:rgba(243,239,233,.08);color:var(--wb-ink);
  font:500 14px var(--lns-body, system-ui, sans-serif);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background .25s,opacity .25s}
.lns-wb__ctrl button svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.lns-wb__ctrl button:hover:not(:disabled){background:rgba(243,239,233,.18)}
.lns-wb__ctrl button:disabled{opacity:.3;cursor:default}
.lns-wb__ctrl .lns-wb__open{background:var(--wb-red);border-color:var(--wb-red);color:#fff}
.lns-wb__ctrl .lns-wb__open:hover{background:#c81803!important}
.lns-wb__ctrl button:focus-visible{outline:2px solid var(--wb-red);outline-offset:3px}
.lns-wb__hint{margin:0;font-size:13px;color:var(--wb-muted)}
.lns-wb__host{--wg-bg:#141316;--wg-ink:#f3efe9;--wg-muted:rgba(243,239,233,.6);--wg-red:#ed1d04;--wg-paper:#cdc9c3;--wg-e:cubic-bezier(.65,0,.35,1);font-family:var(--lns-body, system-ui, sans-serif)}
@media (max-width:720px){
  .lns-wb,.lns-wb__pin{border-radius:28px}
  .lns-wb__page{width:min(74vw,calc(40vh / .72))}
  .lns-wb__stage{height:min(40vh,calc(74vw * .72))}
}
`;
