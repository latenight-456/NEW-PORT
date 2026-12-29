import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { WarmVideo } from "./warm";
import { createPortal } from "react-dom";
import { CASES, coverOf, CaseStudy, Pic, CSS as CASE_CSS } from "./WorkGrid";
import useBackClose from "./useBackClose";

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
const STEP = 18; // scroll per page flip, in % of the screen height (higher = slower)
/* =============================================================== */

// one page per project: its cover picture
type Page = { ci: number; src?: string };

// the nearest ancestor that scrolls, or null for the window
const scroller = (el: HTMLElement | null): HTMLElement | null => {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
};

/* counter: show "page / pages" in the caption (the My Work layer uses it).
   kinds: show only projects of these kinds (e.g. ["Flyer"]); title/hint replace the defaults.
   The services build sequences use this to end with just the matching work. */
export default function WorkAlbum({ kinds, title = TITLE, hint = HINT, counter = false }: { kinds?: string[]; title?: string; hint?: string; counter?: boolean } = {}) {
  const PAGES = useMemo<Page[]>(
    () => CASES.map((c, ci) => ({ ci, kind: c.kind })).filter((p) => !kinds || kinds.includes(p.kind)).map(({ ci }) => ({ ci })),
    [kinds?.join("|")]
  );
  const N = Math.max(1, PAGES.length);
  const sec = useRef<HTMLElement>(null);
  const pages = useRef<(HTMLButtonElement | null)[]>([]);
  const pos = useRef({ f: 0, target: 0, drag: null as null | { x: number; moved: boolean } });
  const [cur, setCur] = useState(0);
  // pages whose picture may load: the ones near the open page (a stack of 70 covers must not all download at once)
  const seen = useRef(new Set<number>());
  for (let k = Math.max(0, cur - 6); k <= Math.min(N - 1, cur + 6); k++) seen.current.add(k);
  const [open, setOpen] = useState<{ i: number; from: DOMRect | null } | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  useBackClose(!!open, () => setOpen(null)); // phone Back closes the case study, not the site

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
    (s || window).scrollBy({ top: dy, behavior: smooth ? "smooth" : ("instant" as ScrollBehavior) });
  };
  // the page position right now, straight from the scroll (the render loop may not have caught up yet)
  const at = () => {
    const { scrolled, top, per } = geo();
    return Math.max(0, Math.min(N - 1, (scrolled - top) / Math.max(1, per)));
  };
  const goTo = (k: number) => {
    const { s, top, per } = geo();
    const i = Math.max(0, Math.min(N - 1, k));
    (s || window).scrollTo({ top: top + i * per + 1, behavior: "smooth" });
  };

  // the loop: follow the scroll position and lay the pages out.
  // It only runs while the album is near the screen and the pages are still moving, and it only touches
  // the pages near the open one (the rest are hidden), so the rest of the site never pays for it.
  useLayoutEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el0 = sec.current;
    if (!el0) return;
    let raf = 0, shown = -1, running = false, near = true, lastScrolled = NaN, W0 = 0;
    const wrote: string[] = [];
    let sc = scroller(el0);
    const tick = () => {
      raf = 0;
      const el = sec.current;
      if (!el) return (running = false);
      const vh = sc ? sc.clientHeight : innerHeight;
      const top = sc ? el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop : el.getBoundingClientRect().top + scrollY;
      const scrolled = sc ? sc.scrollTop : scrollY;
      const per = (el.offsetHeight - vh) / Math.max(1, N - 1);
      const p = pos.current;
      p.target = Math.max(0, Math.min(N - 1, (scrolled - top) / Math.max(1, per)));
      p.f = reduce ? p.target : p.f + (p.target - p.f) * 0.14;
      if (Math.abs(p.target - p.f) < 0.001) p.f = p.target;
      // page width, from the open page (pages far down a stack are hidden and measure 0)
      const W = pages.current[Math.round(p.f)]?.offsetWidth || W0 || 500;
      W0 = W;
      for (let i = 0; i < N; i++) {
        const node = pages.current[i];
        if (!node) continue;
        const d = i - p.f, a = Math.abs(d), s = Math.sign(d), t = Math.min(a, 1), past = Math.max(0, a - 1);
        let key: string;
        if (a > 11) key = "h";
        else {
          const x = s * (t * W * 0.56 + past * W * 0.032);
          const ry = -s * (t * 76 + past * 2);
          const z = -t * W * 0.22 - past * 8;
          key = `translate3d(${x.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) scale(${(1 - t * 0.05).toFixed(3)})|${(t * 0.5 + Math.min(past, 8) * 0.03).toFixed(3)}|${1000 - Math.round(a * 10)}`;
        }
        if (wrote[i] === key) continue; // nothing changed for this page: leave the browser alone
        const was = wrote[i];
        wrote[i] = key;
        if (key === "h") {
          node.style.display = "none"; // far down a stack: not laid out, drawn or kept as a layer
          continue;
        }
        if (was === "h" || was === undefined) node.style.display = "";
        const [tf, shade, zi] = key.split("|");
        node.style.transform = tf;
        node.style.zIndex = zi;
        node.style.setProperty("--shade", shade);
        node.tabIndex = Math.round(p.f) === i ? 0 : -1;
      }
      const c = Math.round(p.f);
      if (c !== shown) {
        shown = c;
        setCur(c);
      }
      // settled and the scroll did not move: sleep until the next scroll, resize or drag
      if (p.f === p.target && scrolled === lastScrolled) return (running = false);
      lastScrolled = scrolled;
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (running || !near) return;
      running = true;
      raf = requestAnimationFrame(tick);
    };
    const onResize = () => {
      sc = scroller(el0);
      wrote.length = 0;
      start();
    };
    const io = new IntersectionObserver(
      ([e]) => {
        near = e.isIntersecting;
        if (near) start();
      },
      { rootMargin: "50% 0px" }
    );
    io.observe(el0);
    addEventListener("scroll", start, { passive: true, capture: true });
    addEventListener("resize", onResize);
    running = true;
    tick();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      removeEventListener("scroll", start, { capture: true } as EventListenerOptions);
      removeEventListener("resize", onResize);
    };
  }, [N]);

  // sideways wheel, drag and swipe all turn into scrolling, so there is one position to follow
  useEffect(() => {
    const el = sec.current;
    if (!el) return;
    const stage = el.querySelector(".lns-wb__stage") as HTMLElement;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const { per } = geo();
      scrollBy_((e.deltaX / 110) * per);
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || e.pointerType === "touch") return; // fingers are handled by the touch handlers below
      pos.current.drag = { x: e.clientX, moved: false };
    };
    const onMove = (e: PointerEvent) => {
      const d = pos.current.drag;
      if (!d) return;
      const dx = e.clientX - d.x;
      if (!d.moved && Math.abs(dx) < 6) return;
      d.moved = true;
      d.x = e.clientX;
      const W = pages.current[Math.round(pos.current.f)]?.offsetWidth || 500;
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
    /* phones: a sideways swipe flips pages, an up/down swipe scrolls the page as usual (which also flips).
       The swipe follows the finger, then settles on a page, carrying on a little with a fast flick. */
    let t: null | { x: number; y: number; lx: number; lt: number; v: number; axis: "" | "x" | "y"; from: number } = null;
    const onTStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return (t = null);
      const p = e.touches[0];
      t = { x: p.clientX, y: p.clientY, lx: p.clientX, lt: performance.now(), v: 0, axis: "", from: at() };
    };
    const onTMove = (e: TouchEvent) => {
      if (!t || e.touches.length !== 1) return;
      const p = e.touches[0];
      const dx = p.clientX - t.x, dy = p.clientY - t.y;
      if (!t.axis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        t.axis = Math.abs(dx) > Math.abs(dy) * 1.1 ? "x" : "y";
        if (t.axis === "x") {
          pos.current.drag = { x: p.clientX, moved: true };
          stage.classList.add("is-dragging");
        }
      }
      if (t.axis !== "x") return;
      e.preventDefault(); // the page must not scroll sideways or bounce while flipping
      const now = performance.now();
      t.v = (p.clientX - t.lx) / Math.max(1, now - t.lt);
      t.lx = p.clientX;
      t.lt = now;
      const W = pages.current[Math.round(pos.current.f)]?.offsetWidth || 300;
      const { per } = geo();
      // the page follows the finger, but one swipe never goes further than the next or previous page
      const home = Math.round(t.from);
      const want = Math.max(0, home - 1, Math.min(N - 1, home + 1, t.from - dx / (W * 0.55)));
      scrollBy_((want - at()) * per);
    };
    const onTEnd = () => {
      if (!t) return;
      if (t.axis === "x") {
        stage.classList.remove("is-dragging");
        // one swipe turns exactly one page: a quick flick or a swipe of more than ~40px turns it, a shorter one springs back
        const total = t.lx - t.x, fast = Math.abs(t.v) > 0.35, home = Math.round(t.from);
        let k = home;
        if (fast || Math.abs(total) > 40) k = home - Math.sign(fast ? t.v : total);
        goTo(k);
        setTimeout(() => (pos.current.drag = null), 0); // swallow the tap that ends a swipe
      }
      t = null;
    };
    stage.addEventListener("touchstart", onTStart, { passive: true });
    stage.addEventListener("touchmove", onTMove, { passive: false });
    stage.addEventListener("touchend", onTEnd);
    stage.addEventListener("touchcancel", onTEnd);
    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("pointerdown", onDown);
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    return () => {
      stage.removeEventListener("touchstart", onTStart);
      stage.removeEventListener("touchmove", onTMove);
      stage.removeEventListener("touchend", onTEnd);
      stage.removeEventListener("touchcancel", onTEnd);
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("pointerdown", onDown);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
    };
  }, [N]);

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

  if (!PAGES.length) return null;
  const page = PAGES[Math.min(cur, PAGES.length - 1)];
  // the open page plays its project's loop (if it has one); the others stay still so only one video runs
  const still = typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const c = CASES[page.ci];
  return (
    <section ref={sec} className="lns-wb" style={{ height: `calc(100vh + ${(N - 1) * STEP}vh)` }} aria-label={title}>
      <style>{CSS}</style>
      <div className="lns-wb__pin">
        <header className="lns-wb__head">
          <h2>{title}</h2>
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
                aria-label={`${pc.title}. ${i === cur ? OPEN : "Flip to this page"}`}
              >
                {pc.img && !pc.art ? (
                  seen.current.has(i) && (
                    <img
                      className="lns-wb__img"
                      src={coverOf(pc.img)}
                      alt=""
                      onError={(e) => {
                        if (!e.currentTarget.src.endsWith(pc.img!)) e.currentTarget.src = pc.img!; // no small copy: the big one
                      }}
                      decoding="async"
                      draggable={false}
                      onLoad={(e) => {
                        const im = e.currentTarget;
                        im.parentElement?.classList.toggle("is-tall", im.naturalHeight > im.naturalWidth * 1.05);
                      }}
                    />
                  )
                ) : (
                  <Pic c={pc} crop={[50, 30, 1]} way={0} />
                )}
                {pc.video && !pg.src && i === cur && !still && (
                  <WarmVideo className="lns-wb__vid" src={pc.video} poster={pc.img} autoPlay muted loop playsInline preload="auto" aria-hidden="true" />
                )}
                <span className="lns-wb__shade" aria-hidden="true" />
              </button>
            );
          })}
        </div>
        <div className="lns-wb__foot">
          <p className="lns-wb__cap" aria-live="polite">
            <b>{c.title}</b>
            <em>{[counter ? `${String(cur + 1).padStart(2, "0")} / ${N}` : "", c.kind, c.year].filter(Boolean).join(" · ")}</em>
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
          <p className="lns-wb__hint">{hint}</p>
        </div>
      </div>
      {open &&
        createPortal(
          <div className="lns-wb__host">
            <style>{CASE_CSS}</style>
            <CaseStudy key={open.i} i={open.i} from={open.from} onClose={() => setOpen(null)} onNext={() => {
              const k = PAGES.findIndex((pg) => pg.ci === open.i);
              setOpen({ i: PAGES[(k + 1) % PAGES.length].ci, from: null });
            }} />
          </div>,
          document.body
        )}
    </section>
  );
}

const CSS = `
.lns-wb{--wb-ink:var(--card-text,#28272a);--wb-muted:color-mix(in srgb,var(--wb-ink) 62%,transparent);--wb-line:color-mix(in srgb,var(--wb-ink) 22%,transparent);--wb-red:#ed1d04;--wb-e:cubic-bezier(.65,0,.35,1);
  position:relative;background:transparent;color:var(--wb-ink);font-family:var(--lns-body, system-ui, sans-serif)}
.lns-wb *{box-sizing:border-box}
.lns-wb__pin{position:sticky;top:0;height:100vh;height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(16px,3vh,32px);padding-top:64px;overflow:hidden}
.lns-wb__head{text-align:center}
.lns-wb__head h2{margin:0;font-family:var(--lns-display, inherit);font-size:clamp(34px,5vw,56px);line-height:1;letter-spacing:.02em}
.lns-wb__head p{margin:8px 0 0;font:500 11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--wb-muted)}
.lns-wb__stage{position:relative;width:100%;height:min(48vh,calc(min(56vw,600px) * .72));perspective:1500px;perspective-origin:50% 45%;
  display:flex;align-items:center;justify-content:center;touch-action:pan-y pinch-zoom;cursor:grab;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.lns-wb__stage.is-dragging,.lns-wb__stage.is-dragging *{cursor:grabbing}
.lns-wb__page{--shade:0;position:absolute;left:50%;top:50%;width:min(56vw,600px,calc(48vh / .72));aspect-ratio:1/.72;margin:0;padding:0;border:0;
  translate:-50% -50%;border-radius:16px;overflow:hidden;background:#e9e5df;cursor:pointer;transform-style:preserve-3d;will-change:transform;
  box-shadow:0 24px 50px rgba(40,39,42,.28),0 0 0 1px rgba(40,39,42,.08);backface-visibility:hidden}
.lns-wb__page img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.lns-wb__page img.lns-wb__img{object-position:50% 30%}
.lns-wb__page img.lns-wb__bg{display:none}
.lns-wb__page video.lns-wb__vid{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 0;display:block;pointer-events:none}

.lns-wb__page.is-tall img.lns-wb__img{object-fit:cover;object-position:50% 50%}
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
.lns-wb__ctrl button{height:42px;min-width:42px;padding:0 16px;border-radius:999px;border:1px solid var(--wb-line);background:transparent;color:var(--wb-ink);
  font:500 14px var(--lns-body, system-ui, sans-serif);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background .25s,opacity .25s}
.lns-wb__ctrl button svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.lns-wb__ctrl button:hover:not(:disabled){background:color-mix(in srgb,var(--wb-ink) 10%,transparent)}
.lns-wb__ctrl button:disabled{opacity:.3;cursor:default}
.lns-wb__ctrl .lns-wb__open{background:var(--wb-red);border-color:var(--wb-red);color:#fff}
.lns-wb__ctrl .lns-wb__open:hover{background:#c81803!important}
.lns-wb__ctrl button:focus-visible{outline:2px solid var(--wb-red);outline-offset:3px}
.lns-wb__hint{margin:0;font-size:13px;color:var(--wb-muted)}
.lns-wb__host{position:relative;z-index:1000;--wg-bg:#141316;--wg-ink:#f3efe9;--wg-muted:rgba(243,239,233,.6);--wg-red:#ed1d04;--wg-paper:#cdc9c3;--wg-e:cubic-bezier(.65,0,.35,1);font-family:var(--lns-body, system-ui, sans-serif)}
@media (max-width:720px){
  .lns-wb__page{width:min(74vw,calc(40vh / .72))}
  .lns-wb__stage{height:min(40vh,calc(74vw * .72))}
}
`;
