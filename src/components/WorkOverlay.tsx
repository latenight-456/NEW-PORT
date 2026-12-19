import React, { useEffect, useRef, useState } from "react";
import ProcessBuild, { BuildKey, MARK_D, MARK_VB } from "./ProcessBuild";
import { openContactOverlay } from "./ContactOverlay";
import WorkGrid from "./WorkGrid";

/* Late Night Studio: the Work layer. Opens from "My Work" in the nav (call openWork(event)).
   Entrance: the screen goes dark from where you clicked, your pieces appear as the dark windows of a building at night,
   and they switch on one by one. Then the building comes apart into a cloud of pieces around "The work." that turns slowly.
   Drag anywhere (mouse or finger) and the whole cloud spins around the title, with a throw when you let go; pieces at the
   back are out of focus and pass behind the title, pieces at the front pass over it.
   Click a piece and it opens big, with its name, what it is and "Watch it get built" (the build from Services).
   Esc, the × or clicking outside goes back. On the way out the pieces fly back into the building and the lights go off.
   Self-contained: styles injected below, no packages. Edit only the CONFIG block. */

/* ===================== CONFIG: edit these ===================== */
const TITLE = "The work.";
const SUB = "Websites, systems, brands and flyers. Click any piece.";
const BUILDING_TAG = "Accra · 23:40 · every lit window is a piece of work";
const BUILD_LABEL = "Watch it get built";
const VISIT_LABEL = "Visit";
const CLOSE = "Close";
// Each project fills several windows: the first shows the whole thing, the rest are close-up details.
// crops: [x %, y %, zoom] per window. img: the picture (put it in public/images). art: "logo" draws your mark instead.
// year / note: leave "" if you'd rather not say. build: which build from Services to play ("web", "system", "logo", "flyer", "video").
type Work = { title: string; kind: string; year: string; note: string; img?: string; art?: "logo"; url?: string; build?: BuildKey; crops: [number, number, number][] };
const WORK: Work[] = [
  {
    title: "Benansah Financial Solutions",
    kind: "Website",
    year: "", // TODO: the year
    note: "Loans for Ghanaian businesses: the site and its apply flow.",
    img: "/images/website-benansah.png",
    url: "", // TODO: the live address, e.g. "https://..."
    build: "web",
    crops: [[50, 50, 1], [12, 30, 2.2], [48, 72, 2.4], [86, 80, 2.6]],
  },
  {
    title: "MerchSales",
    kind: "System",
    year: "",
    note: "A sales and stock dashboard for a merchandise business.",
    img: "/images/system-merchsales.png",
    build: "system",
    crops: [[50, 50, 1], [8, 40, 2.4], [62, 30, 2.2], [70, 78, 2.3]],
  },
  {
    title: "Tropic like it's hot",
    kind: "Flyer",
    year: "2024",
    note: "A summer party flyer, from blank page to print.",
    img: "/images/flyer-tropic.jpg",
    build: "flyer",
    crops: [[50, 50, 1], [50, 22, 2], [50, 82, 2.2]],
  },
  {
    title: "Late night studio",
    kind: "Logo",
    year: "2025",
    note: "My own mark: one line, drawn at night.",
    art: "logo",
    build: "logo",
    crops: [[0, 0, 1], [1, 0, 1], [2, 0, 1]], // three colourways
  },
  {
    title: "Yetoda",
    kind: "Brand identity",
    year: "2025",
    note: "A delivery company and its app: one mark for the icon, the bag and the box.",
    img: "/images/yetoda-06.jpg",
    build: "logo",
    crops: [[50, 50, 1], [30, 25, 2], [70, 85, 2.2]],
  },
  {
    title: "Queenstar Special",
    kind: "Packaging",
    year: "2025",
    note: "Bottle labels and flyers for a local iced kenkey drink.",
    img: "/images/queenstar-01.jpg",
    build: "logo",
    crops: [[50, 50, 1], [50, 55, 2.2]],
  },
  {
    title: "21 day design challenge",
    kind: "Brand identities",
    year: "2026",
    note: "Ten made-up brands in 21 days, logo to launch post.",
    img: "/images/21day-01.jpg",
    build: "logo",
    crops: [[50, 50, 1], [40, 35, 1.8]],
  },
];
/* =============================================================== */

export function openWork(e?: { clientX: number; clientY: number } | null) {
  const x = e && "clientX" in e ? e.clientX : window.innerWidth / 2;
  const y = e && "clientY" in e ? e.clientY : 40;
  window.dispatchEvent(new CustomEvent("lns:work", { detail: { x, y } }));
}

type Piece = { w: Work; wi: number; ci: number; crop: [number, number, number]; aspect: number; size: number };
const ASPECTS = [1.5, 1.3, 0.8, 1.0, 1.42, 0.75];
const PIECES: Piece[] = (() => {
  const out: Piece[] = [];
  let n = 0;
  // interleave projects so neighbours differ
  const most = Math.max(...WORK.map((w) => w.crops.length));
  for (let c = 0; c < most; c++)
    WORK.forEach((w, wi) => {
      if (!w.crops[c]) return;
      const a = w.art ? 1 : c === 0 ? (w.kind === "Flyer" ? 0.75 : 1.6) : ASPECTS[n % ASPECTS.length];
      out.push({ w, wi, ci: c, crop: w.crops[c], aspect: a, size: c === 0 ? 1.2 : 0.8 + ((n * 37) % 40) / 100 });
      n++;
    });
  // repeat so the cloud feels full (repeats get a different size)
  const base = out.length;
  for (let r = 0; out.length < 21; r++) {
    const q = out[r % base];
    out.push({ ...q, size: 0.75 + ((out.length * 53) % 45) / 100 });
  }
  return out;
})();
const LOGO_COLS: [string, string][] = [["#28272a", "#ed1d04"], ["#ed1d04", "#f3efe9"], ["#f3efe9", "#28272a"]];

function Art({ p, full = false }: { p: Piece; full?: boolean }) {
  if (p.w.art === "logo") {
    const [bg, fg] = LOGO_COLS[p.ci % 3];
    return (
      <span className="lns-wk__art" style={{ background: bg }}>
        <svg viewBox={MARK_VB} aria-hidden="true">
          <path d={MARK_D} fill={fg} />
        </svg>
      </span>
    );
  }
  const [x, y, z] = full ? [50, 50, 1] : p.crop;
  return <img src={p.w.img} alt="" draggable={false} style={{ objectPosition: `${x}% ${y}%`, transform: `scale(${z})`, transformOrigin: `${x}% ${y}%` }} />;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const rnd = (i: number, k: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export default function WorkOverlay() {
  const [open, setOpen] = useState<{ x: number; y: number } | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const [build, setBuild] = useState<BuildKey | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const bg = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const lamps = useRef<(HTMLSpanElement | null)[]>([]);
  const head = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const leaving = useRef<number>(0); // time the exit started (0 = not leaving)
  const focusRef = useRef<number | null>(null);
  focusRef.current = focus;

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail || { x: innerWidth / 2, y: 40 };
      leaving.current = 0;
      setFocus(null);
      setBuild(null);
      setOpen({ x: d.x, y: d.y });
    };
    window.addEventListener("lns:work", on);
    return () => window.removeEventListener("lns:work", on);
  }, []);

  const close = () => {
    if (!leaving.current) leaving.current = performance.now();
  };

  // the whole show runs on one animation loop
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const back = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus({ preventScroll: true });
    const N = PIECES.length;
    let W = innerWidth, H = innerHeight;
    const small = () => (W < 720 ? 0.5 : Math.min(1, W / 1440));
    // the cloud: pieces spread over a ball around the title (always facing you). Drag to spin it.
    const ball = PIECES.map((_, i) => {
      const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996 + rnd(i, 1) * 0.5;
      const j = 0.82 + rnd(i, 2) * 0.3; // a little uneven, so it reads as a cloud, not a ball
      return { x: Math.cos(a) * r * j, y: y * j, z: Math.sin(a) * r * j };
    });
    const radii = () => (W < 720 ? { rx: W * 0.42, ry: H * 0.28, rz: 220 } : { rx: Math.min(W * 0.36, 600), ry: H * 0.3, rz: 330 });
    // the building: a grid of windows in the middle of the screen
    const cols = Math.ceil(Math.sqrt(N * 1.4)), rows = Math.ceil(N / cols);
    const cell = Math.min(W < 720 ? 58 : 86, (W * 0.7) / cols);
    const cw = cell, ch = cell * 0.72, gap = cell * 0.22;
    const gw = cols * cw + (cols - 1) * gap, gh = rows * ch + (rows - 1) * gap;
    const grid = PIECES.map((_, i) => ({ x: -gw / 2 + (i % cols) * (cw + gap) + cw / 2, y: -gh / 2 + Math.floor(i / cols) * (ch + gap) + ch / 2 + 20 }));
    const onAt = PIECES.map((_, i) => 380 + rnd(i, 4) * 800); // when each window switches on
    if (tag.current) {
      tag.current.style.width = `${Math.min(gw + 64, W - 24)}px`;
      tag.current.style.height = `${gh + 96}px`;
    }
    // spin: yaw (left/right) keeps turning slowly on its own; pitch (up/down) springs back to level
    const AUTO = reduce ? 0 : 0.14; // radians per second when nobody touches it
    const spin = { yaw: -0.6, pitch: 0, vy: AUTO, vp: 0 };
    let drag: { x: number; y: number; t: number; moved: boolean; id: number } | null = null;
    let hover = -1;
    const t0 = performance.now();
    let last = t0, raf = 0;
    const blurNow = PIECES.map(() => -1);

    const onDown = (e: PointerEvent) => {
      if (focusRef.current !== null || leaving.current || e.button > 0) return;
      const t = e.target as HTMLElement;
      if (t.closest(".lns-wk__close,.lns-wk__big,.lns-wk__build")) return;
      drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, id: e.pointerId };
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      const now = performance.now(), dt = Math.max(8, now - drag.t) / 1000;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      if (!drag.moved) root.current?.classList.add("is-dragging");
      drag.moved = true;
      const k = W < 720 ? 0.009 : 0.0055;
      spin.yaw += dx * k;
      spin.pitch = Math.max(-0.7, Math.min(0.7, spin.pitch - dy * k * 0.8));
      spin.vy = spin.vy * 0.5 + ((dx * k) / dt) * 0.5;
      spin.vp = spin.vp * 0.5 + ((-dy * k * 0.8) / dt) * 0.5;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.t = now;
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved) {
        // a drag is not a click: swallow the click that follows
        const stop = (ev: Event) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        window.addEventListener("click", stop, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 0);
        // let go after holding still: no throw
        if (performance.now() - drag.t > 90) spin.vy = spin.vp = 0;
      }
      root.current?.classList.remove("is-dragging");
      drag = null;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        if (focusRef.current === null) spin.vy += e.key === "ArrowLeft" ? -1.2 : 1.2;
        return;
      }
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (focusRef.current !== null) unfocus();
      else close();
    };
    const onResize = () => {
      W = innerWidth;
      H = innerHeight;
    };
    const overCard = (e: Event) => {
      const t = (e.target as HTMLElement).closest?.(".lns-wk__card") as HTMLElement | null;
      hover = t ? Number(t.dataset.i) : -1;
    };
    const rootEl = root.current;
    rootEl?.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    rootEl?.addEventListener("pointerover", overCard);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      const el = now - t0;
      const out = leaving.current ? now - leaving.current : 0;
      // entrance: 0-700 dark circle, 380-1180 windows switch on, 1350-2350 the building comes apart
      // exit: 0-550 back into the building, 400-800 lights off, 700-1250 circle closes
      const R = Math.hypot(Math.max(open.x, W - open.x), Math.max(open.y, H - open.y));
      let circ = reduce ? 1 : ease(clamp01(el / 700));
      if (out) circ = Math.min(circ, 1 - ease(clamp01((out - 700) / 550)));
      if (root.current) root.current.style.clipPath = `circle(${(circ * R).toFixed(1)}px at ${open.x}px ${open.y}px)`;
      let apart = reduce ? 1 : ease(clamp01((el - 1350) / 1000));
      if (out) apart = Math.min(apart, 1 - ease(clamp01(out / 550)));
      if (out > 1300 || (reduce && out > 0)) {
        cancelAnimationFrame(raf);
        setOpen(null);
        return;
      }
      if (head.current) {
        const h = reduce ? 1 : clamp01((el - 1650) / 600) * (out ? 1 - clamp01(out / 300) : 1);
        head.current.style.opacity = h.toFixed(3);
        head.current.style.transform = `translate(-50%,-50%) translateY(${((1 - h) * 24).toFixed(1)}px)`;
      }
      if (tag.current) tag.current.style.opacity = (reduce ? 0 : clamp01((el - 200) / 400) * (1 - apart)).toFixed(3);
      // spin: while dragging the pointer sets it; otherwise it eases back to a slow turn (slower over a piece, still when one is open)
      if (!drag?.moved) {
        const cruise = focusRef.current !== null ? 0 : hover >= 0 ? AUTO * 0.25 : AUTO;
        spin.vy += (cruise - spin.vy) * (1 - Math.exp(-dt * 1.6));
        spin.vp *= Math.exp(-dt * 3);
        spin.yaw += spin.vy * dt;
        spin.pitch += spin.vp * dt - spin.pitch * (1 - Math.exp(-dt * 1.2));
        spin.pitch = Math.max(-0.7, Math.min(0.7, spin.pitch));
      }
      const cy = Math.cos(spin.yaw), sy = Math.sin(spin.yaw), cp = Math.cos(spin.pitch), sp = Math.sin(spin.pitch);
      const { rx, ry, rz } = radii();
      const k = small();
      for (let i = 0; i < N; i++) {
        const b0 = ball[i];
        // turn around the vertical axis, then tilt
        const x1 = b0.x * cy + b0.z * sy, z1 = -b0.x * sy + b0.z * cy;
        const y2 = b0.y * cp - z1 * sp, z2 = b0.y * sp + z1 * cp;
        const p = PIECES[i];
        const w = 160 * p.size * k, h = w / p.aspect;
        const g = grid[i];
        const gs = Math.min(cw / w, ch / h);
        const x = g.x + (x1 * rx - g.x) * apart, y = g.y + (y2 * ry - g.y) * apart, z = z2 * rz * apart;
        const s = gs + (1 - gs) * apart;
        const card = cards.current[i];
        if (!card) continue;
        card.style.width = `${w.toFixed(1)}px`;
        card.style.height = `${h.toFixed(1)}px`;
        card.style.transform = `translate(-50%,-50%) translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) scale(${s.toFixed(4)})`;
        // the back of the cloud is out of focus (and so is everything behind an open piece)
        let b = apart * Math.max(0, Math.min(6, -z2 * 7));
        if (focusRef.current !== null) b = 10;
        b = Math.round(b * 2) / 2;
        if (b !== blurNow[i]) {
          card.style.filter = b ? `blur(${b}px)` : "";
          blurNow[i] = b;
        }
        card.style.pointerEvents = apart > 0.9 && z2 > -0.35 && focusRef.current === null ? "auto" : "none";
        // windows: off (dark) until their moment, then a quick flicker on. Off again on the way out.
        const lamp = lamps.current[i];
        if (lamp) {
          let dark = 1;
          if (reduce) dark = 0;
          else {
            const since = el - onAt[i];
            if (since > 0) dark = since < 90 ? 0.2 : since < 150 ? 0.85 : since < 230 ? 0 : since < 270 ? 0.5 : 0;
            if (out) dark = Math.max(dark, clamp01((out - 380 - rnd(i, 5) * 260) / 120));
          }
          lamp.style.opacity = dark.toFixed(2);
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      rootEl?.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      rootEl?.removeEventListener("pointerover", overCard);
      rootEl?.classList.remove("is-dragging");
      html.style.overflow = prevOverflow;
      back?.focus?.({ preventScroll: true });
    };
  }, [open]);

  // open a piece: it grows from where it is to the middle of the screen
  const pick = (i: number) => {
    setFocus(i);
    requestAnimationFrame(() => {
      const card = cards.current[i], b = big.current?.querySelector<HTMLElement>(".lns-wk__frame");
      if (!card || !b) return;
      const a = card.getBoundingClientRect(), z = b.getBoundingClientRect();
      b.animate(
        [
          { transform: `translate(${a.left - z.left}px,${a.top - z.top}px) scale(${a.width / z.width},${a.height / z.height})`, borderRadius: "14px" },
          { transform: "none", borderRadius: "18px" },
        ],
        { duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 620, easing: "cubic-bezier(.65,0,.35,1)" }
      );
    });
  };
  const unfocus = () => {
    const i = focusRef.current;
    const card = i !== null ? cards.current[i] : null, b = big.current?.querySelector<HTMLElement>(".lns-wk__frame");
    if (!card || !b) {
      setFocus(null);
      return;
    }
    const a = card.getBoundingClientRect(), z = b.getBoundingClientRect();
    const anim = b.animate(
      [{ transform: "none" }, { transform: `translate(${a.left - z.left}px,${a.top - z.top}px) scale(${a.width / z.width},${a.height / z.height})` }],
      { duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 480, easing: "cubic-bezier(.65,0,.35,1)", fill: "forwards" }
    );
    big.current?.classList.add("is-going");
    anim.onfinish = () => {
      big.current?.classList.remove("is-going");
      setFocus(null);
    };
  };

  if (!open) return null;
  const fp = focus !== null ? PIECES[focus] : null;
  const fullAspect = fp ? (fp.w.art ? 1 : fp.w.kind === "Flyer" ? 0.75 : 1.85) : 1;
  return (
    <div ref={root} className="lns-wk" role="dialog" aria-modal="true" aria-label={TITLE}>
      <style>{CSS}</style>
      <div ref={bg} className="lns-wk__bg" onClick={() => (focus !== null ? unfocus() : null)} />
      <div className="lns-wk__scene" onClick={(e) => e.target === e.currentTarget && focus !== null && unfocus()}>
        <div ref={world} className="lns-wk__world">
          <div ref={tag} className="lns-wk__house" aria-hidden="true">
            <span>{BUILDING_TAG}</span>
          </div>
          <div ref={head} className="lns-wk__head">
            <h2>{TITLE}</h2>
            <p>{SUB}</p>
          </div>
          {PIECES.map((p, i) => (
            <button
              key={i}
              ref={(el) => { cards.current[i] = el; }}
              data-i={i}
              type="button"
              className="lns-wk__card"
              aria-label={`${p.w.title}, ${p.w.kind}${p.ci ? " (detail)" : ""}`}
              onClick={() => pick(i)}
            >
              <span className="lns-wk__in">
                <Art p={p} />
              </span>
              <span ref={(el) => { lamps.current[i] = el; }} className="lns-wk__lamp" />
            </button>
          ))}
        </div>
      </div>

      {fp && (
        <div ref={big} className="lns-wk__big" onClick={(e) => e.target === e.currentTarget && unfocus()}>
          <figure className="lns-wk__frame" style={{ ["--a" as string]: String(fullAspect) } as React.CSSProperties}>
            <Art p={fp} full />
          </figure>
          <div className="lns-wk__meta">
            <h3>{fp.w.title}</h3>
            <span>{[fp.w.kind, fp.w.year].filter(Boolean).join(" · ")}</span>
            {fp.w.note && <p>{fp.w.note}</p>}
            <div className="lns-wk__acts">
              {fp.w.build && (
                <button type="button" className="lns-wk__btn" onClick={() => setBuild(fp.w.build!)}>
                  {BUILD_LABEL}
                  <span className="lns-wk__go">
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M4.5 11.5l7-7M5.5 4.5h6v6" />
                    </svg>
                  </span>
                </button>
              )}
              {fp.w.url && (
                <a className="lns-wk__link" href={fp.w.url} target="_blank" rel="noreferrer">
                  {VISIT_LABEL} ↗
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      <button ref={closeBtn} type="button" className="lns-wk__close" onClick={() => (focus !== null ? unfocus() : close())} aria-label={CLOSE}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>

      {build && (
        <div className="lns-wk__build" role="dialog" aria-modal="true">
          <button type="button" className="lns-wk__close lns-wk__close--build" onClick={() => setBuild(null)} aria-label={CLOSE}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <ProcessBuild
            build={build}
            tabs
            onCta={() => {
              setBuild(null);
              close();
              openContactOverlay();
            }}
          />
          <WorkGrid
            from={build}
            onCta={() => {
              setBuild(null);
              close();
            }}
          />
        </div>
      )}
    </div>
  );
}

const CSS = `
.lns-wk{--wk-bg:#141316;--wk-ink:#f3efe9;--wk-muted:rgba(243,239,233,.6);--wk-red:#ed1d04;--wk-e:cubic-bezier(.65,0,.35,1);
  --lns-display:inherit;--lns-body:inherit;
  position:fixed;inset:0;z-index:950;clip-path:circle(0 at 50% 0);color:var(--wk-ink);font-family:var(--lns-body, system-ui, sans-serif)}
.lns-wk *{box-sizing:border-box}
.lns-wk__bg{position:absolute;inset:0;background:var(--wk-bg)}
.lns-wk__bg::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 55%,rgba(255,178,87,.07),transparent 60%)}
.lns-wk__scene{position:absolute;inset:0;perspective:1000px;overflow:hidden;cursor:grab;touch-action:none}
.lns-wk.is-dragging,.lns-wk.is-dragging *{cursor:grabbing!important;user-select:none}
.lns-wk__world{position:absolute;left:50%;top:50%;width:0;height:0;transform-style:preserve-3d}
.lns-wk__head{position:absolute;left:0;top:0;width:min(90vw,900px);text-align:center;opacity:0;pointer-events:none;transform:translate(-50%,-50%)}
.lns-wk__head h2{margin:0;font-family:var(--lns-display, system-ui, sans-serif);font-weight:800;font-size:clamp(64px,13vw,200px);line-height:.85;letter-spacing:-.02em;color:var(--wk-ink)}
.lns-wk__head p{margin:16px 0 0;font:500 12px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--wk-muted)}
.lns-wk__house{position:absolute;left:0;top:0;transform:translate(-50%,-50%) translateY(20px);border:1px solid rgba(243,239,233,.18);border-bottom:0;border-radius:6px 6px 0 0;opacity:0;pointer-events:none}
.lns-wk__house span{position:absolute;left:0;top:-26px;white-space:nowrap;font:500 11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.06em;color:var(--wk-red)}
.lns-wk__card{position:absolute;left:0;top:0;margin:0;padding:0;border:0;background:#1d1c1f;border-radius:14px;cursor:pointer;will-change:transform,opacity;
  box-shadow:0 18px 40px rgba(0,0,0,.35);outline:none}
.lns-wk__in{position:absolute;inset:0;border-radius:inherit;overflow:hidden;transition:transform .35s var(--wk-e)}
.lns-wk__in img,.lns-wk__frame img{width:100%;height:100%;object-fit:cover;display:block;user-select:none}
.lns-wk__art{position:absolute;inset:0;display:grid;place-items:center}
.lns-wk__art svg{width:46%;height:auto}
.lns-wk__lamp{position:absolute;inset:0;border-radius:inherit;background:#1d1c1f;box-shadow:inset 0 0 0 1px rgba(243,239,233,.12);pointer-events:none}
.lns-wk__card:hover .lns-wk__in,.lns-wk__card:focus-visible .lns-wk__in{transform:scale(1.06)}
.lns-wk__card:hover,.lns-wk__card:focus-visible{box-shadow:0 0 0 2px var(--wk-red),0 18px 40px rgba(0,0,0,.35)}
.lns-wk__big{position:absolute;inset:0;background:rgba(20,19,22,.62);animation:lnsWkDim .5s var(--wk-e);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:72px clamp(16px,5vw,64px) 40px;z-index:2}
.lns-wk__frame{position:relative;margin:0;aspect-ratio:var(--a,1.6);width:min(86vw,calc(62vh * var(--a,1.6)));border-radius:18px;overflow:hidden;background:#1d1c1f;
  box-shadow:0 30px 80px rgba(0,0,0,.5);transform-origin:0 0}
.lns-wk__meta{width:min(86vw,880px);display:grid;grid-template-columns:1fr auto;gap:6px 24px;align-items:end;transition:opacity .3s}
.lns-wk__big.is-going .lns-wk__meta{opacity:0}
.lns-wk__meta h3{margin:0;font-family:var(--lns-display, system-ui, sans-serif);font-weight:800;font-size:clamp(26px,3vw,40px);line-height:1}
.lns-wk__meta > span{grid-column:1;font:500 12px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--wk-red)}
.lns-wk__meta p{grid-column:1;margin:4px 0 0;color:var(--wk-muted);max-width:52ch;line-height:1.45}
.lns-wk__acts{grid-column:2;grid-row:1 / span 3;display:flex;align-items:center;gap:16px}
.lns-wk__btn{display:inline-flex;align-items:center;gap:14px;padding:6px 6px 6px 20px;border:0;border-radius:999px;background:var(--wk-ink);color:#141316;font:600 15px/1 var(--lns-body, system-ui, sans-serif);cursor:pointer}
.lns-wk__go{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:var(--wk-red);color:#fff;transition:transform .35s var(--wk-e)}
.lns-wk__go svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.lns-wk__btn:hover .lns-wk__go,.lns-wk__btn:focus-visible .lns-wk__go{transform:rotate(45deg)}
.lns-wk__link{color:var(--wk-ink);text-decoration:none;border-bottom:1px solid rgba(243,239,233,.3)}
.lns-wk__close{position:fixed;right:clamp(16px,4vw,56px);top:clamp(20px,4vh,40px);z-index:5;display:grid;place-items:center;width:44px;height:44px;margin:0;padding:0;
  border:1px solid rgba(243,239,233,.25);border-radius:50%;background:rgba(20,19,22,.6);color:var(--wk-ink);cursor:pointer}
.lns-wk__close svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
.lns-wk__close:hover{background:var(--wk-red);border-color:var(--wk-red)}
.lns-wk__close:focus-visible,.lns-wk__btn:focus-visible{outline:2px solid var(--wk-red);outline-offset:4px}
.lns-wk__build{position:fixed;inset:0;z-index:10;overflow-y:auto;overscroll-behavior:contain;background:#cdc9c3;color:#28272a;animation:lnsWkIn .5s var(--wk-e)}
.lns-wk__close--build{z-index:20;border-color:rgba(40,39,42,.25);background:rgba(205,201,195,.8);color:#28272a}
.lns-wk__build .lns-pb__meter{top:calc(clamp(20px,4vh,40px) + 64px)}
@keyframes lnsWkDim{from{background:rgba(20,19,22,0)}}
.lns-wk__big.is-going{transition:background .45s;background:rgba(20,19,22,0)}
@keyframes lnsWkIn{from{clip-path:inset(100% 0 0 0)}to{clip-path:inset(0)}}
@media (max-width:720px){
  .lns-wk__meta{grid-template-columns:1fr}
  .lns-wk__house span{font-size:9px;letter-spacing:.02em;top:-20px}
  .lns-wk__acts{grid-column:1;grid-row:auto;margin-top:10px}
  .lns-wk__frame{width:min(88vw,calc(50vh * var(--a,1.6)))}
  .lns-wk__build .lns-pb__meter{top:140px}
}
@media (prefers-reduced-motion:reduce){.lns-wk *{transition:none!important;animation:none!important}}
`;
