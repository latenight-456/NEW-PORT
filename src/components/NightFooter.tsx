import React, { useEffect, useRef, useState } from "react";
import { openContactOverlay } from "./ContactOverlay";
import { CONTACT } from "./ContactPage";
import { replayLoader } from "./LogoLoader";
import { MARK_D, MARK_VB } from "./ProcessBuild";
import { openWork } from "./WorkOverlay";

/* Late Night Studio: the site-wide footer. The lights go off at the bottom of the page.
   - Always "night": a dark band, full width, the same in light and dark mode.
   - A live strip: the time where the studio is, what that means ("Late night. The studio's open."),
     tonight's real moon phase, and whether you're taking on work.
   - Back to the top replays the logo loader (LogoLoader) and lands at the top.
   - Your logo, drawn in the characters of this site's own code. It types itself in when the footer arrives;
     under the cursor (or a finger) the characters scramble and glow red.
   - A slow glow wanders behind the whole footer. Where it passes behind the code logo the characters warm up,
     and where it passes behind LATENIGHT. the letters fill with its light.
   - The giant LATENIGHT. wordmark is drawn as outlines; the cursor drags a trail of liquid colour through the letters
     (lamp amber, signal red, plum, night blue). On touch screens the trail drifts across on its own.
   Self-contained: styles injected below, no packages. Edit only the CONFIG block. */

/* ===================== CONFIG: edit these ===================== */
const WORD = "LATENIGHT";
const ASK = "Got something to build?";
const NOTE = "I'm up late anyway";
const CTA = "Let's talk";
const CITY = "Accra, Ghana";
const TIME_ZONE = "Africa/Accra";
const AVAILABILITY = "Taking on new projects"; // e.g. "Booked until March". "" hides it
const LINKS: [string, string][] = [
  ["Services", "#services"],
  ["My Work", "#work"],
  ["About", "#/about"],
  ["Contact", "#/contact"],
];
const SOCIALS: [string, string][] = [];
const SIGN_OFF = "Designed and built, mostly after dark.";
/* the code your logo is drawn with (any text works; this is the footer's own code) */
const CODE = `const fit=()=>{const avail=mark.clientWidth;if(!avail)return;words.forEach(w=>w.style.fontSize="100px");const w=words[0].getBoundingClientRect().width;if(w>0)words.forEach(x=>x.style.fontSize=((100*avail)/w).toFixed(2)+"px")};const paint=()=>{x+=(tx-x)*0.2;y+=(ty-y)*0.2;mark.style.setProperty("--mx",x+"px")};function moonPhase(d=new Date()){const days=(d.getTime()-NEW_MOON)/864e5;const p=(((days%SYNODIC)+SYNODIC)%SYNODIC)/SYNODIC;return{p}};<footer className="lns-nf"><h2>Got something to build?</h2><button onClick={()=>openContactOverlay()}>Let's talk</button></footer>;`;
const CODE_COLOUR = "rgba(205,201,195,.5)";
/* what the clock says about the hour, where the studio is */
const MOODS: [number, string][] = [
  [0, "Late night. The studio's open."],
  [5, "Early. Coffee first, then pixels."],
  [9, "Daytime. Heads down, building."],
  [18, "Evening. Best time to catch me."],
  [22, "Late night. The studio's open."],
];
/* the wandering glow: seconds for one sweep across, and one trip down and back */
const GLOW_X_SECONDS = 17;
const GLOW_Y_SECONDS = 11;
/* =============================================================== */

/* where the glow is right now, in viewport pixels (r = 0 when the footer is off screen) */
const GLOW = { x: -9999, y: -9999, r: 0 };
/* the code characters' colour ramp, from resting to fully lit by the glow */
const WARM = ["rgba(205,201,195,.5)", "rgba(214,196,176,.6)", "rgba(224,190,150,.7)", "rgba(234,186,126,.8)", "rgba(244,184,108,.88)", "rgba(252,186,98,.94)", "#ffc070", "#ffd28f"];

const SYNODIC = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14); // a known new moon
function moonPhase(d = new Date()) {
  const days = (d.getTime() - NEW_MOON) / 86400000;
  const p = (((days % SYNODIC) + SYNODIC) % SYNODIC) / SYNODIC; // 0 new → .5 full → 1 new
  const lit = Math.round(((1 - Math.cos(2 * Math.PI * p)) / 2) * 100);
  const names = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
  return { p, lit, name: names[Math.round(p * 8) % 8] };
}

function Moon({ p }: { p: number }) {
  // the real shape of tonight's moon: a lit half-disc plus an ellipse for the terminator
  const r = 16;
  const c = 20;
  const k = (1 - Math.cos(2 * Math.PI * p)) / 2; // share lit
  const waxing = p < 0.5; // lit on the right while waxing, on the left while waning
  const rx = Math.abs(1 - 2 * k) * r;
  const gibbous = k > 0.5;
  const outer = waxing ? 1 : 0;
  const inner = waxing ? (gibbous ? 1 : 0) : gibbous ? 0 : 1;
  const d = `M${c} ${c - r}A${r} ${r} 0 0 ${outer} ${c} ${c + r}A${rx} ${r} 0 0 ${inner} ${c} ${c - r}Z`;
  return (
    <svg className="lns-nf__moon" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx={c} cy={c} r={r} fill="#2a282d" />
      <path d={d} fill="#f3e6c4" />
      <circle cx={c} cy={c} r={r} fill="none" stroke="rgba(243,230,196,.3)" strokeWidth=".8" />
    </svg>
  );
}

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 17L17 7M9 7h8v8" />
  </svg>
);

/* your logo in code characters; scrambles and glows under the pointer */
function CodeMark() {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current!;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const GLYPHS = "{}[]()<>=+-*/;:.,!?#$%&01";
    let cells: { x: number; y: number; ch: string; heat: number; n: number; on: boolean }[] = [];
    let W = 0, H = 0, step = 9, raf = 0, shown = 0, seen = false, visible = false;
    const ptr = { x: -999, y: -999, on: false };

    const build = () => {
      const r = c.getBoundingClientRect();
      W = Math.round(r.width);
      H = Math.round(r.height);
      if (!W || !H) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = W * dpr;
      c.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      step = W < 360 ? 7 : 9;
      // draw the mark small and read which cells it covers
      const cols = Math.floor(W / step), rows = Math.floor(H / step);
      const m = document.createElement("canvas");
      m.width = cols;
      m.height = rows;
      const mc = m.getContext("2d")!;
      const [vx, vy, vw, vh] = MARK_VB.split(" ").map(Number);
      const k = Math.min(cols / vw, (rows * 0.92) / vh);
      mc.translate((cols - vw * k) / 2, (rows - vh * k) / 2);
      mc.scale(k, k);
      mc.translate(-vx, -vy);
      const path = new Path2D(MARK_D);
      mc.fill(path);
      mc.lineWidth = 1.6 / k; // thicken the line so it reads in characters
      mc.lineJoin = "round";
      mc.strokeStyle = "#000";
      mc.stroke(path);
      const a = mc.getImageData(0, 0, cols, rows).data;
      cells = [];
      let n = 0;
      // every cell holds the next character of the code; the ones inside the mark are bright
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const ch = CODE[n % CODE.length];
          cells.push({ x: i * step + step / 2, y: j * step + step / 2, ch: ch === " " ? "·" : ch, heat: 0, n: n++, on: a[(j * cols + i) * 4 + 3] > 60 });
        }
      if (reduce) shown = cells.length;
    };

    let gx = -9999, gy = -9999, gr = 0;
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const cr = c.getBoundingClientRect();
      gx = GLOW.x - cr.left;
      gy = GLOW.y - cr.top;
      gr = GLOW.r * 0.8;
      const G2 = gr * gr;
      ctx.font = `600 ${step + 1}px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const R2 = (W < 360 ? 46 : 70) ** 2;
      let busy = shown < cells.length;
      for (let i = 0; i < cells.length && i < shown; i++) {
        const q = cells[i];
        const d = (q.x - ptr.x) ** 2 + (q.y - ptr.y) ** 2;
        if (ptr.on && d < R2) q.heat = Math.max(q.heat, 1 - d / R2);
        let ch = q.ch;
        if (q.heat > 0.02) {
          busy = true;
          if (Math.random() < q.heat) ch = GLYPHS[(Math.random() * GLYPHS.length) | 0];
          ctx.fillStyle = q.heat > 0.5 ? "#ff7a45" : "#ed1d04";
          ctx.globalAlpha = 0.55 + q.heat * 0.45;
          q.heat *= 0.93;
        } else {
          q.heat = 0;
          // the glow behind: characters near it warm up, and the faint ones around the logo come out
          const gd = G2 ? (q.x - gx) ** 2 + (q.y - gy) ** 2 : Infinity;
          const g = gd < G2 ? (1 - Math.sqrt(gd / G2)) ** 1.6 : 0;
          ctx.fillStyle = g > 0.02 ? WARM[Math.min(7, (g * 8) | 0)] : CODE_COLOUR;
          ctx.globalAlpha = q.on ? 1 : 0.1 + g * 0.5;
        }
        // the newest characters (still typing in) are red
        if (shown < cells.length && i > shown - 60) {
          ctx.fillStyle = "#ed1d04";
          ctx.globalAlpha = 1;
        }
        ctx.fillText(ch, q.x, q.y);
      }
      ctx.globalAlpha = 1;
      return busy;
    };
    const loop = () => {
      raf = 0;
      if (shown < cells.length) shown = Math.min(cells.length, shown + Math.max(20, cells.length / 80));
      if ((draw() || ptr.on || GLOW.r > 0) && visible) raf = requestAnimationFrame(loop);
    };
    const kick = () => {
      if (!raf && visible) raf = requestAnimationFrame(loop);
    };

    const move = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      ptr.x = e.clientX - r.left;
      ptr.y = e.clientY - r.top;
      ptr.on = ptr.x > -80 && ptr.y > -80 && ptr.x < W + 80 && ptr.y < H + 80;
      if (ptr.on) kick();
    };
    const leave = () => {
      ptr.on = false;
      kick();
    };
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible && !seen) seen = true;
      kick();
    });
    const ro = new ResizeObserver(() => {
      build();
      draw();
      kick();
    });
    io.observe(c);
    ro.observe(c);
    window.addEventListener("lns:glow", kick);
    if (!reduce) {
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointerdown", move, { passive: true });
      window.addEventListener("pointerup", leave);
      document.documentElement.addEventListener("pointerleave", leave);
    }
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("lns:glow", kick);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      window.removeEventListener("pointerup", leave);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <canvas ref={cv} className="lns-nf__code" aria-hidden="true" />;
}

export default function NightFooter() {
  const ref = useRef<HTMLElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<Date | null>(null);

  // the clock, ticking in the studio's time zone
  // (it only ticks while the footer is on screen, so the footer does not redraw every second for nobody)
  useEffect(() => {
    setNow(new Date());
    let t = 0;
    const io = new IntersectionObserver(([en]) => {
      clearInterval(t);
      t = 0;
      if (en.isIntersecting) {
        setNow(new Date());
        t = window.setInterval(() => setNow(new Date()), 1000);
      }
    });
    if (ref.current) io.observe(ref.current);
    return () => {
      io.disconnect();
      clearInterval(t);
    };
  }, []);

  // the glow: one soft light drifting behind the footer, between the code logo and the wordmark
  useEffect(() => {
    const el = ref.current!;
    const glow = glowRef.current!;
    const mark = markRef.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      glow.style.display = "none";
      return;
    }
    let raf = 0;
    let t0 = 0;
    const loop = (t: number) => {
      if (!t0) t0 = t;
      const s = (t - t0) / 1000;
      const fr = el.getBoundingClientRect();
      const code = el.querySelector(".lns-nf__code")?.getBoundingClientRect();
      const mr = mark.getBoundingClientRect();
      // across: the full width, eased at the edges; down and back: from the code logo's middle to the wordmark's middle
      const x = fr.width * (0.5 - 0.46 * Math.cos((s / GLOW_X_SECONDS) * Math.PI * 2));
      const top = (code ? code.top + code.height / 2 : mr.top - fr.height * 0.25) - fr.top;
      const bottom = mr.top + mr.height / 2 - fr.top;
      const y = top + (bottom - top) * (0.5 - 0.5 * Math.cos((s / GLOW_Y_SECONDS) * Math.PI * 2));
      const r = Math.max(170, Math.min(420, fr.width * 0.2));
      glow.style.transform = `translate3d(${(x - r).toFixed(1)}px,${(y - r).toFixed(1)}px,0)`;
      glow.style.width = glow.style.height = `${(r * 2).toFixed(0)}px`;
      GLOW.x = fr.left + x;
      GLOW.y = fr.top + y;
      GLOW.r = r;
      // the same light, clipped to the wordmark's letters
      mark.style.setProperty("--gx", `${(GLOW.x - mr.left).toFixed(1)}px`);
      mark.style.setProperty("--gy", `${(GLOW.y - mr.top).toFixed(1)}px`);
      mark.style.setProperty("--gr", `${(r * 0.85).toFixed(1)}px`);
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([en]) => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (en.isIntersecting) {
        raf = requestAnimationFrame(loop);
        window.setTimeout(() => window.dispatchEvent(new Event("lns:glow")), 50);
      } else GLOW.r = 0;
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      GLOW.r = 0;
    };
  }, []);

  useEffect(() => {
    const el = ref.current!;
    const mark = markRef.current!;
    const words = Array.from(mark.querySelectorAll<HTMLElement>(".lns-nf__word"));

    // the wordmark always fills the width exactly
    // (re-fits when the width changes and again whenever a web font finishes loading, since the
    // display font usually arrives after the first paint and is much wider or narrower than the fallback)
    const fit = () => {
      const avail = mark.clientWidth;
      if (!avail) return;
      words.forEach((w) => (w.style.fontSize = "100px"));
      const w = words[0].getBoundingClientRect().width;
      if (w > 0) words.forEach((x) => (x.style.fontSize = ((100 * avail) / w).toFixed(2) + "px"));
    };
    const ro = new ResizeObserver(fit);
    ro.observe(mark);
    fit();
    document.fonts?.ready.then(fit);
    document.fonts?.addEventListener?.("loadingdone", fit);
    const late = [300, 1200, 3000].map((ms) => window.setTimeout(fit, ms));

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = window.matchMedia("(hover: none)").matches;
    // the liquid: four blobs of colour chase the pointer, each a little slower than the one before,
    // so moving leaves a trail that stretches out and catches up
    const EASE = [0.22, 0.13, 0.08, 0.05];
    const blobs = EASE.map(() => ({ x: -999, y: -999 }));
    let tx = -999;
    let ty = -999;
    let r = 0;
    let tr = 0;
    let raf = 0;
    const put = () => {
      blobs.forEach((b, i) => {
        mark.style.setProperty(`--x${i}`, `${b.x.toFixed(1)}px`);
        mark.style.setProperty(`--y${i}`, `${b.y.toFixed(1)}px`);
      });
      mark.style.setProperty("--mr", `${Math.max(0, r).toFixed(1)}px`);
    };
    const paint = () => {
      raf = 0;
      let moving = Math.abs(tr - r);
      blobs.forEach((b, i) => {
        b.x += (tx - b.x) * EASE[i];
        b.y += (ty - b.y) * EASE[i];
        moving += Math.abs(tx - b.x) + Math.abs(ty - b.y);
      });
      r += (tr - r) * 0.12;
      put();
      if (moving > 0.5) raf = requestAnimationFrame(paint);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const size = () => Math.max(110, mark.clientHeight * 0.9);

    const unfit = () => {
      ro.disconnect();
      late.forEach(clearTimeout);
      document.fonts?.removeEventListener?.("loadingdone", fit);
    };
    if (reduce) {
      mark.classList.add("is-static");
      return unfit;
    }

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const b = mark.getBoundingClientRect();
      tx = e.clientX - b.left;
      ty = e.clientY - b.top;
      if (blobs[0].x < -900) blobs.forEach((p) => ((p.x = tx), (p.y = ty)));
      tr = size();
      kick();
    };
    const leave = () => {
      tr = 0;
      kick();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);

    // touch screens: the torch drifts along the word on its own while it's on screen
    let drift = 0;
    let io: IntersectionObserver | undefined;
    if (touch) {
      let t0 = 0;
      const loop = (t: number) => {
        if (!t0) t0 = t;
        const s = ((t - t0) / 5200) % 1;
        const w = mark.clientWidth;
        tx = (0.5 - Math.cos(s * Math.PI * 2) / 2) * w;
        ty = mark.clientHeight * (0.5 + Math.sin(s * Math.PI * 4) * 0.12);
        tr = size();
        if (blobs[0].x < -900) blobs.forEach((p) => ((p.x = tx), (p.y = ty)));
        blobs.forEach((p, i) => {
          p.x += (tx - p.x) * EASE[i];
          p.y += (ty - p.y) * EASE[i];
        });
        r += (tr - r) * 0.1;
        put();
        drift = requestAnimationFrame(loop);
      };
      io = new IntersectionObserver(([en]) => {
        cancelAnimationFrame(drift);
        if (en.isIntersecting) drift = requestAnimationFrame(loop);
      });
      io.observe(mark);
    }

    return () => {
      unfit();
      io?.disconnect();
      cancelAnimationFrame(raf);
      cancelAnimationFrame(drift);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  const time = now
    ? new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now)
    : "--:--:--";
  const hour = now ? Number(new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "numeric", hour12: false }).format(now)) % 24 : 0;
  const mood = [...MOODS].reverse().find(([h]) => hour >= h)?.[1] ?? MOODS[0][1];
  const moon = moonPhase(now || new Date());
  const year = (now || new Date()).getFullYear();
  // back to the top replays the logo loader (it jumps to the top behind it); without the loader, a smooth scroll
  const toTop = () => {
    if (!replayLoader()) window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer ref={ref} className="lns-nf">
      <style>{CSS}</style>
      <div ref={glowRef} className="lns-nf__glow" aria-hidden="true" />

      <div className="lns-nf__top">
        <h2 className="lns-nf__ask">{ASK}</h2>
        <div className="lns-nf__cta">
          <button type="button" className="lns-nf__btn" onClick={() => openContactOverlay()}>
            {CTA}
            <span className="lns-nf__go">
              <Arrow />
            </span>
          </button>
          <span className="lns-nf__note" aria-hidden="true">
            <svg viewBox="0 0 60 50">
              <path d="M54 44C40 40 22 32 12 8M12 8l-2 12M12 8l10 6" />
            </svg>
            {NOTE}
          </span>
        </div>
      </div>

      <div className="lns-nf__strip">
        <div className="lns-nf__cell">
          <span className="lns-nf__label">{CITY}</span>
          <span className="lns-nf__clock" aria-label={`Local time ${time}`}>
            {time}
          </span>
          <span className="lns-nf__mood">{mood}</span>
        </div>
        <div className="lns-nf__cell lns-nf__cell--moon">
          <Moon p={moon.p} />
          <span>
            <span className="lns-nf__label">Tonight's moon</span>
            <span className="lns-nf__mood">
              {moon.name} · {moon.lit}% lit
            </span>
          </span>
        </div>
        {AVAILABILITY && (
          <div className="lns-nf__cell">
            <span className="lns-nf__label">Right now</span>
            <span className="lns-nf__avail">
              <i />
              {AVAILABILITY}
            </span>
          </div>
        )}
      </div>

      <div className="lns-nf__cols">
        <CodeMark />
        <nav aria-label="Footer">
          <span className="lns-nf__label">Menu</span>
          {LINKS.map(([t, h]) => (
            <a
              key={t}
              href={h}
              onClick={
                h === "#work"
                  ? (e) => {
                      e.preventDefault();
                      openWork(e);
                    }
                  : undefined
              }
            >
              {t}
            </a>
          ))}
        </nav>
        <div>
          <span className="lns-nf__label">Say hello</span>
          <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
          {CONTACT.phone && <a href={`tel:${CONTACT.phone.replace(/\s/g, "")}`}>{CONTACT.phone}</a>}
        </div>
        {SOCIALS.length > 0 && (
          <div>
            <span className="lns-nf__label">Follow</span>
            {SOCIALS.map(([t, h]) => (
              <a key={t} href={h} target="_blank" rel="noreferrer">
                {t}
                <Arrow />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* the wordmark: outlines, and a trail of liquid colour through them */}
      <div ref={markRef} className="lns-nf__mark" aria-label="Late Night Studio" role="img">
        <span className="lns-nf__word lns-nf__word--line" aria-hidden="true">
          {WORD}
          <span className="lns-nf__dot">.</span>
        </span>
        <span className="lns-nf__word lns-nf__word--lit" aria-hidden="true">
          {WORD}
          <span className="lns-nf__dot">.</span>
        </span>
      </div>

      <div className="lns-nf__bar">
        <span>© {year} Late Night Studio</span>
        <span className="lns-nf__sign">{SIGN_OFF}</span>
        <button type="button" className="lns-nf__top-btn" onClick={toTop}>
          Back to the top
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 19V5M6 11l6-6 6 6" />
          </svg>
        </button>
      </div>
    </footer>
  );
}

const CSS = `
@import url("https://fonts.googleapis.com/css2?family=Caveat:wght@500&display=swap");
.lns-nf{
  /* always night, in light and dark mode */
  --nf-bg:#141316;--nf-ink:#cdc9c3;--nf-muted:#8d8781;--nf-line:rgba(205,201,195,.14);--nf-red:#ed1d04;
  --lns-display:"LNS Numerals", "Blackburn", system-ui, sans-serif;--lns-body:"LNS Numerals", Inter, system-ui, -apple-system, sans-serif;
  position:relative;width:100%;overflow:hidden;background:var(--nf-bg);color:var(--nf-ink);font-family:var(--lns-body);
  padding:clamp(56px,9vw,120px) clamp(16px,4vw,56px) 24px;box-sizing:border-box}
.lns-nf__glow{position:absolute;left:0;top:0;width:0;height:0;border-radius:50%;pointer-events:none;z-index:0;will-change:transform;
  background:radial-gradient(circle closest-side,rgba(255,196,120,.34) 0%,rgba(255,120,50,.18) 35%,rgba(237,29,4,.07) 60%,rgba(237,29,4,0) 100%)}
.lns-nf > :not(.lns-nf__glow):not(style){position:relative;z-index:1}
.lns-nf *,.lns-nf *::before,.lns-nf *::after{box-sizing:border-box}
.lns-nf a{color:inherit;text-decoration:none}
.lns-nf__label{display:block;font:11px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--nf-muted);margin-bottom:12px}

/* ask + button */
.lns-nf__top{display:flex;align-items:flex-end;justify-content:space-between;gap:32px;flex-wrap:wrap}
.lns-nf__ask{margin:0;max-width:12ch;font-family:var(--lns-display, system-ui, sans-serif);font-weight:800;font-size:clamp(40px,7vw,104px);line-height:.95;letter-spacing:-.01em;color:var(--nf-ink)}
.lns-nf__cta{position:relative;padding-bottom:6px}
.lns-nf__btn{display:inline-flex;align-items:center;gap:14px;margin:0;padding:8px 8px 8px 24px;border:0;border-radius:999px;cursor:pointer;
  background:var(--nf-ink);color:var(--nf-bg);font:600 16px/1 var(--lns-body, system-ui, sans-serif);transition:background .3s,color .3s}
.lns-nf__go{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--nf-red);color:#fff;transition:transform .35s}
.lns-nf__go svg,.lns-nf__cols svg,.lns-nf__top-btn svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.lns-nf__btn:hover{background:#fff}
.lns-nf__btn:hover .lns-nf__go{transform:rotate(45deg)}
.lns-nf__btn:focus-visible,.lns-nf a:focus-visible,.lns-nf__top-btn:focus-visible{outline:2px solid var(--nf-red);outline-offset:4px}
.lns-nf__note{position:absolute;right:0;top:calc(100% + 4px);display:flex;align-items:flex-start;gap:4px;white-space:nowrap;
  font:500 20px/1 "Caveat","Segoe Print","Bradley Hand",cursive;color:var(--nf-red);transform:rotate(-4deg)}
.lns-nf__note svg{width:30px;height:24px;margin-top:-10px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}

/* live strip */
.lns-nf__strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin-top:clamp(56px,7vw,96px);
  border-top:1px solid var(--nf-line);border-bottom:1px solid var(--nf-line)}
.lns-nf__cell{padding:24px 24px 24px 0;display:flex;flex-direction:column;justify-content:center}
.lns-nf__cell + .lns-nf__cell{padding-left:24px;border-left:1px solid var(--nf-line)}
.lns-nf__clock{font-family:var(--lns-display, system-ui, sans-serif);font-weight:700;font-size:clamp(32px,4vw,52px);line-height:1;font-variant-numeric:tabular-nums;letter-spacing:.02em}
.lns-nf__mood{display:block;margin-top:10px;font-size:14px;color:var(--nf-muted)}
.lns-nf__cell--moon{flex-direction:row;align-items:center;justify-content:flex-start;gap:16px}
.lns-nf__cell--moon .lns-nf__mood{margin-top:0;font-size:15px;color:var(--nf-ink)}
.lns-nf__moon{width:56px;height:56px;flex:none;filter:drop-shadow(0 0 14px rgba(243,230,196,.25))}
.lns-nf__avail{display:flex;align-items:center;gap:10px;font-size:16px;font-weight:500}
.lns-nf__avail i{position:relative;width:9px;height:9px;border-radius:50%;background:var(--nf-red)}.lns-nf__avail i::after{content:"";position:absolute;inset:0;border-radius:50%;background:rgba(237,29,4,.6);animation:lnsNfPulse 2s infinite}
@keyframes lnsNfPulse{0%{transform:scale(1);opacity:1}70%{transform:scale(3);opacity:0}100%{transform:scale(1);opacity:0}}

/* link columns */
.lns-nf__cols{position:relative;display:grid;grid-template-columns:repeat(3,minmax(140px,1fr)) minmax(260px,1.4fr);gap:32px;align-items:start;padding:40px 0 clamp(40px,6vw,80px)}
.lns-nf__code{grid-column:4;grid-row:1 / span 3;width:100%;height:clamp(260px,26vw,400px);display:block;cursor:crosshair}
.lns-nf__cols a{display:flex;align-items:center;gap:6px;width:fit-content;padding:5px 0;font-size:16px;color:var(--nf-ink);transition:color .25s,gap .25s}
.lns-nf__cols a:hover{color:var(--nf-red);gap:10px}
.lns-nf__cols a svg{width:13px;height:13px;opacity:.6}

/* the wordmark */
.lns-nf__mark{position:relative;width:100%;min-width:100%;grid-column:1 / -1;line-height:.8;user-select:none;--mr:0px;
  --x0:-999px;--y0:-999px;--x1:-999px;--y1:-999px;--x2:-999px;--y2:-999px;--x3:-999px;--y3:-999px;--gx:-9999px;--gy:-9999px;--gr:0px}
.lns-nf__word{display:block;width:max-content;max-width:none;white-space:nowrap;font-family:var(--lns-display, system-ui, sans-serif);font-weight:800;letter-spacing:-.02em;font-size:16vw}
.lns-nf__word--line{color:transparent;-webkit-text-stroke:1px rgba(205,201,195,.28)}
.lns-nf__word--line .lns-nf__dot{-webkit-text-stroke-color:rgba(237,29,4,.6)}
.lns-nf__word--lit{position:absolute;left:0;top:0;color:transparent;-webkit-text-fill-color:transparent;
  background:
    radial-gradient(circle var(--gr) at var(--gx) var(--gy), rgba(255,226,170,.95) 0%, rgba(255,160,80,.7) 30%, rgba(237,29,4,.35) 62%, rgba(237,29,4,0) 100%),
    radial-gradient(circle calc(var(--mr) * .55) at var(--x0) var(--y0), #ffb347 0%, rgba(255,179,71,0) 100%),
    radial-gradient(circle calc(var(--mr) * .8) at var(--x1) var(--y1), #ed1d04 0%, rgba(237,29,4,0) 100%),
    radial-gradient(circle calc(var(--mr) * .95) at var(--x2) var(--y2), #b3124e 0%, rgba(179,18,78,0) 100%),
    radial-gradient(circle calc(var(--mr) * 1.1) at var(--x3) var(--y3), #3a2be0 0%, rgba(58,43,224,0) 100%);
  -webkit-background-clip:text;background-clip:text}
.lns-nf__word--lit .lns-nf__dot{-webkit-text-fill-color:transparent}
.lns-nf__dot{display:inline}
.lns-nf__mark.is-static .lns-nf__word--lit{background:linear-gradient(90deg,#3a2be0,#b3124e 35%,#ed1d04 65%,#ffb347);-webkit-background-clip:text;background-clip:text}

/* bottom bar */
.lns-nf__bar{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-top:24px;padding-top:20px;
  border-top:1px solid var(--nf-line);font-size:13px;color:var(--nf-muted)}
.lns-nf__top-btn{display:inline-flex;align-items:center;gap:8px;margin:0;padding:10px 14px;border:1px solid var(--nf-line);border-radius:999px;
  background:transparent;color:var(--nf-ink);font:500 13px/1 var(--lns-body, system-ui, sans-serif);cursor:pointer;transition:background .25s,color .25s}
.lns-nf__top-btn:hover{background:var(--nf-ink);color:var(--nf-bg)}

@media (max-width:720px){
  .lns-nf__cell,.lns-nf__cell + .lns-nf__cell{padding:20px 0;border-left:0}
  .lns-nf__cell + .lns-nf__cell{border-top:1px solid var(--nf-line)}
  .lns-nf__sign{order:3;width:100%}
  .lns-nf__cols{grid-template-columns:1fr 1fr}
  .lns-nf__code{grid-column:1 / -1;grid-row:auto;height:240px}
}
@media (prefers-reduced-motion:reduce){.lns-nf *{transition:none!important;animation:none!important}}
`;
