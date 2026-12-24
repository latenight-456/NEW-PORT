import React, { useEffect, useRef, useState } from "react";
import { openContactOverlay } from "./ContactOverlay";

/* Late Night Studio: "Night sky" easter egg hunt.
   Stars are hidden around the site. Nothing announces the hunt: the first star a visitor stumbles on brings up a
   tiny constellation in the bottom-left corner that counts what they've found. Tap it for cryptic hints.
   Find them all and the constellation joins up and a reward card opens.
   Progress is kept in localStorage, so it survives refreshes.

   Where the stars hide (all found by listening on the page, so the other components are unchanged):
     moon     click "Tonight's moon" in the footer: it runs through a whole month of phases
     clock    click the Accra clock in the footer: it strikes midnight
     dot      click the red full stop at the end of the giant LATENIGHT. in the footer
     logo     click the nav logo 5 times quickly
     torch    (desktop) with the lights out, a star hides in the hero; only the torch shows it
     type     (desktop) type "latenight" anywhere
     console  (desktop) open the browser console and follow the note there
   Phones and tablets don't get the desktop-only stars, so their total is smaller.

   Mount <EasterEggs /> once in App, next to <LightsOut />. Self-contained: styles injected below, no packages.
   Edit only the CONFIG block. */

/* ===================== CONFIG: edit these ===================== */
const REWARD_TITLE = "You found every star.";
const REWARD_TEXT = "The first 10 people to get here win a free design: a flyer, a poster or a social post. Submit your ticket to claim yours.";
const REWARD_CODE = "NIGHTOWL";
const REWARD_CTA = "Submit my ticket";
const LOGO_CLICKS = 5; // nav logo clicks needed...
const LOGO_WINDOW = 2000; // ...within this many ms
const WORD = "latenight"; // the word to type
/* =============================================================== */

const RED = "#ed1d04";
const KEY = "lns-stars";
const MOBILE_Q = "(hover: none), (pointer: coarse), (max-width: 768px)";
const isMobile = () => typeof window !== "undefined" && !!window.matchMedia?.(MOBILE_Q).matches;

type Star = { id: string; name: string; hint: string; desktop?: boolean };
const STARS: Star[] = [
  { id: "moon", name: "A whole month in a second", hint: "Tonight's moon has more than one face." },
  { id: "clock", name: "Midnight in Accra", hint: "Ask the time where the studio is." },
  { id: "dot", name: "Full stop", hint: "Every sentence ends somewhere. So does the site." },
  { id: "logo", name: "Persistence", hint: "Knock on the front door. Keep knocking." },
  { id: "torch", name: "Found in the dark", hint: "Turn the lights out and look near the top.", desktop: true },
  { id: "type", name: "Say the name", hint: "Spell it out. No box needed.", desktop: true },
  { id: "console", name: "Under the hood", hint: "Developers look where others don't.", desktop: true },
];

// where each star sits in the little constellation (0..100 box)
const POS: Record<string, [number, number]> = {
  moon: [8, 70],
  clock: [24, 30],
  dot: [44, 52],
  logo: [60, 14],
  torch: [74, 46],
  type: [90, 22],
  console: [84, 82],
};

const load = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch (_) {
    return [];
  }
};

export function findStar(id: string) {
  window.dispatchEvent(new CustomEvent("lns:star", { detail: id }));
}

export default function EasterEggs() {
  const [found, setFound] = useState<string[]>(load);
  const [toast, setToast] = useState<{ name: string; n: number; total: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [reward, setReward] = useState(false);
  const [mobile, setMobile] = useState(isMobile);
  const torchRef = useRef<HTMLButtonElement>(null);
  const foundRef = useRef(found);
  foundRef.current = found;

  const active = STARS.filter((s) => !(mobile && s.desktop));
  const total = active.length;
  const count = active.filter((s) => found.includes(s.id)).length;

  // ---- record a find ----
  useEffect(() => {
    let tt = 0;
    const onStar = (e: Event) => {
      const id = (e as CustomEvent).detail as string;
      const star = STARS.find((s) => s.id === id);
      if (!star || foundRef.current.includes(id)) return;
      const next = [...foundRef.current, id];
      foundRef.current = next;
      setFound(next);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch (_) {}
      const act = STARS.filter((s) => !(isMobile() && s.desktop));
      const n = act.filter((s) => next.includes(s.id)).length;
      setToast({ name: star.name, n, total: act.length });
      clearTimeout(tt);
      tt = window.setTimeout(() => setToast(null), 3600);
      if (n >= act.length) window.setTimeout(() => setReward(true), 1400);
    };
    const mq = window.matchMedia(MOBILE_Q);
    const onMq = () => setMobile(mq.matches);
    window.addEventListener("lns:star", onStar);
    mq.addEventListener?.("change", onMq);
    return () => {
      clearTimeout(tt);
      window.removeEventListener("lns:star", onStar);
      mq.removeEventListener?.("change", onMq);
    };
  }, []);

  // ---- the hiding places ----
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers: number[] = [];
    let logoHits: number[] = [];

    // moon: a month of phases in a second (swaps the footer's moon svg drawing for a moment)
    const spinMoon = (svg: SVGSVGElement) => {
      if (svg.classList.contains("lns-egg-moon")) return;
      svg.classList.add("lns-egg-moon");
      timers.push(window.setTimeout(() => svg.classList.remove("lns-egg-moon"), 1300));
    };
    // clock: strikes midnight for a few seconds
    const strike = (el: HTMLElement) => {
      if (el.dataset.egg) return;
      el.dataset.egg = "1";
      el.classList.add("lns-egg-midnight");
      timers.push(
        window.setTimeout(() => {
          el.classList.remove("lns-egg-midnight");
          delete el.dataset.egg;
        }, 3200),
      );
    };

    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t?.closest) return;
      const moon = t.closest(".lns-nf__cell--moon");
      if (moon) {
        const svg = moon.querySelector<SVGSVGElement>(".lns-nf__moon");
        if (svg && !reduce) spinMoon(svg);
        findStar("moon");
        return;
      }
      const clock = t.closest<HTMLElement>(".lns-nf__clock");
      if (clock) {
        strike(clock);
        findStar("clock");
        return;
      }
      if (t.closest(".lns-nf__dot")) {
        const dot = t.closest<HTMLElement>(".lns-nf__dot")!;
        dot.classList.add("lns-egg-pop");
        timers.push(window.setTimeout(() => dot.classList.remove("lns-egg-pop"), 700));
        findStar("dot");
        return;
      }
      if (t.closest(".nav-logo")) {
        const now = performance.now();
        logoHits = [...logoHits.filter((h) => now - h < LOGO_WINDOW), now];
        if (logoHits.length >= LOGO_CLICKS) {
          logoHits = [];
          const mark = document.querySelector<HTMLElement>(".nav-logo-mark");
          if (mark && !reduce) {
            mark.classList.add("lns-egg-spin");
            timers.push(window.setTimeout(() => mark.classList.remove("lns-egg-spin"), 1100));
          }
          findStar("logo");
        }
      }
    };

    // the clock text is re-rendered every second by React; while it strikes midnight we paint over it with CSS
    // (see .lns-egg-midnight below), so nothing in NightFooter changes.

    // typing the name
    let typed = "";
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement | null)?.isContentEditable) return;
      if (e.key.length !== 1) return;
      typed = (typed + e.key.toLowerCase()).slice(-WORD.length);
      if (typed === WORD) {
        typed = "";
        document.documentElement.classList.add("lns-egg-shoot");
        timers.push(window.setTimeout(() => document.documentElement.classList.remove("lns-egg-shoot"), 1600));
        findStar("type");
      }
    };

    // the console
    const w = window as unknown as Record<string, unknown>;
    w.goodnight = () => {
      findStar("console");
      return "★ Goodnight. That's a star.";
    };
    if (!isMobile()) {
      console.log(
        "%c LATENIGHT. %c\nYou're reading the source. Good habit.\nThere's a star hidden here for people like you: type  goodnight()  and press Enter.",
        `background:${RED};color:#fff;font:700 14px system-ui;padding:4px 8px;border-radius:4px`,
        "color:inherit;font:12px ui-monospace,monospace",
      );
    }

    document.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      timers.forEach(clearTimeout);
      document.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
      delete w.goodnight;
    };
  }, []);

  // ---- the star in the dark: only shows inside the torch while the lights are out ----
  useEffect(() => {
    const el = torchRef.current;
    if (!el) return;
    let dark = document.documentElement.classList.contains("lns-lights-out");
    let px = -999;
    let py = -999;
    let raf = 0;
    const place = () => {
      raf = 0;
      const hero = document.getElementById("hero");
      if (!dark || !hero) {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        return;
      }
      const r = hero.getBoundingClientRect();
      // tucked near the top right of the hero, clear of the nav
      const x = r.left + r.width * 0.82;
      const y = r.top + Math.min(r.height * 0.3, 260);
      el.style.transform = `translate(${x - 14}px, ${y - 14}px)`;
      const d = Math.hypot(px - x, py - y);
      const vis = Math.max(0, Math.min(1, (190 - d) / 90));
      el.style.opacity = String(vis);
      el.style.pointerEvents = vis > 0.4 ? "auto" : "none";
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(place);
    };
    const move = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      if (dark) kick();
    };
    const lights = (e: Event) => {
      dark = !!(e as CustomEvent).detail;
      kick();
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("lns:lights-changed", lights);
    document.addEventListener("scroll", kick, { passive: true, capture: true });
    window.addEventListener("resize", kick);
    kick();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("lns:lights-changed", lights);
      document.removeEventListener("scroll", kick, { capture: true } as EventListenerOptions);
      window.removeEventListener("resize", kick);
    };
  }, []);

  const unfound = active.filter((s) => !found.includes(s.id));

  return (
    <div className="lns-egg">
      <style>{CSS}</style>

      {!mobile && (
        <button
          ref={torchRef}
          type="button"
          className={`lns-egg__dark ${found.includes("torch") ? "is-found" : ""}`}
          aria-label="A hidden star"
          tabIndex={-1}
          onClick={() => findStar("torch")}
        >
          <StarShape />
        </button>
      )}

      <div className="lns-egg__shoot" aria-hidden="true" />

      {count > 0 && (
        <button
          type="button"
          className={`lns-egg__sky ${count >= total ? "is-done" : ""}`}
          onClick={() => (count >= total ? setReward(true) : setOpen((o) => !o))}
          aria-label={`${count} of ${total} hidden stars found`}
          aria-expanded={open}
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {count >= total && (
              <polyline
                className="lns-egg__line"
                points={active.map((s) => POS[s.id].join(",")).join(" ")}
              />
            )}
            {active.map((s) => (
              <circle
                key={s.id}
                cx={POS[s.id][0]}
                cy={POS[s.id][1]}
                r={found.includes(s.id) ? 7 : 4}
                className={found.includes(s.id) ? "on" : ""}
              />
            ))}
          </svg>
          <span>
            {count}/{total}
          </span>
        </button>
      )}

      {open && count < total && (
        <div className="lns-egg__hints" role="dialog" aria-label="Hints">
          <span className="lns-egg__label">Still hidden</span>
          {unfound.map((s) => (
            <p key={s.id}>{s.hint}</p>
          ))}
          <button type="button" className="lns-egg__x" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      )}

      <div className={`lns-egg__toast ${toast ? "is-on" : ""}`} role="status" aria-live="polite">
        {toast && (
          <>
            <StarShape />
            <span>
              <b>{toast.name}</b>
              <small>
                Star {toast.n} of {toast.total}
                {toast.n === 1 ? ". There are more." : ""}
              </small>
            </span>
          </>
        )}
      </div>

      {reward && (
        <div className="lns-egg__reward" role="dialog" aria-modal="true" aria-label={REWARD_TITLE} onClick={() => setReward(false)}>
          <div className="lns-egg__card" onClick={(e) => e.stopPropagation()}>
            <svg viewBox="0 0 100 100" aria-hidden="true" className="lns-egg__big">
              <polyline className="lns-egg__line" points={active.map((s) => POS[s.id].join(",")).join(" ")} />
              {active.map((s) => (
                <circle key={s.id} cx={POS[s.id][0]} cy={POS[s.id][1]} r={5} className="on" />
              ))}
            </svg>
            <h3>{REWARD_TITLE}</h3>
            <p>{REWARD_TEXT}</p>
            <code>{REWARD_CODE}</code>
            <div className="lns-egg__row">
              <button
                type="button"
                className="lns-egg__cta"
                onClick={() => {
                  setReward(false);
                  openContactOverlay("ticket");
                }}
              >
                {REWARD_CTA}
                <span className="lns-egg__go">
                  <svg viewBox="0 0 24 24">
                    <path d="M7 17L17 7M9 7h8v8" />
                  </svg>
                </span>
              </button>
              <button type="button" className="lns-egg__x" onClick={() => setReward(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const StarShape = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="lns-egg__star">
    <path d="M12 2l2.6 6.9L22 9.3l-5.8 4.6L18.2 21 12 17l-6.2 4 2-7.1L2 9.3l7.4-.4z" />
  </svg>
);

const CSS = `
.lns-egg{position:relative;z-index:960}
.lns-egg button{font:inherit}
.lns-egg__dark{position:fixed;left:0;top:0;width:28px;height:28px;padding:0;border:0;background:none;cursor:pointer;opacity:0;
  pointer-events:none;z-index:961;color:#f3e6c4;filter:drop-shadow(0 0 8px rgba(243,230,196,.8));transition:opacity .2s}
.lns-egg__dark .lns-egg__star{width:28px;height:28px;fill:currentColor;animation:lns-egg-twinkle 1.6s ease-in-out infinite}
.lns-egg__dark.is-found{color:${RED};filter:drop-shadow(0 0 8px rgba(237,29,4,.7))}
@keyframes lns-egg-twinkle{50%{transform:scale(.8) rotate(15deg)}}

.lns-egg__sky{position:fixed;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;padding:8px 12px 8px 8px;border:0;
  border-radius:999px;background:#141316;color:#f3e6c4;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.25);
  font-size:12px;letter-spacing:.04em;font-variant-numeric:tabular-nums;animation:lns-egg-in .5s cubic-bezier(.2,.9,.3,1.3)}
.lns-egg__sky svg{width:40px;height:28px;overflow:visible}
.lns-egg__sky circle,.lns-egg__big circle{fill:rgba(243,230,196,.25);transition:r .4s,fill .4s}
.lns-egg__sky circle.on,.lns-egg__big circle.on{fill:#f3e6c4}
.lns-egg__sky.is-done circle.on{fill:${RED}}
.lns-egg__line{fill:none;stroke:${RED};stroke-width:2;stroke-linejoin:round;stroke-dasharray:400;stroke-dashoffset:400;
  animation:lns-egg-draw 1.4s .2s ease forwards}
@keyframes lns-egg-draw{to{stroke-dashoffset:0}}
@keyframes lns-egg-in{from{transform:translateY(20px) scale(.8);opacity:0}}

.lns-egg__hints{position:fixed;left:16px;bottom:64px;width:min(300px,calc(100vw - 32px));padding:16px 18px;border-radius:18px;
  background:#141316;color:#f3e6c4;box-shadow:0 10px 30px rgba(0,0,0,.3);animation:lns-egg-in .3s ease}
.lns-egg__hints p{margin:8px 0 0;font-size:14px;line-height:1.35}
.lns-egg__hints p::before{content:"☆ ";color:${RED}}
.lns-egg__label{font-size:11px;letter-spacing:.12em;text-transform:uppercase;opacity:.6}
.lns-egg__x{margin-top:12px;padding:6px 12px;border:1px solid rgba(243,230,196,.3);border-radius:999px;background:none;color:inherit;cursor:pointer;font-size:12px}

.lns-egg__toast{position:fixed;left:50%;bottom:24px;display:flex;align-items:center;gap:12px;padding:12px 18px 12px 14px;
  border-radius:999px;background:#141316;color:#f3e6c4;box-shadow:0 10px 30px rgba(0,0,0,.3);pointer-events:none;
  transform:translate(-50%,140%);opacity:0;transition:transform .45s cubic-bezier(.2,.9,.3,1.2),opacity .3s}
.lns-egg__toast.is-on{transform:translate(-50%,0);opacity:1}
.lns-egg__toast .lns-egg__star{width:22px;height:22px;fill:${RED};animation:lns-egg-twinkle 1.6s ease-in-out infinite}
.lns-egg__toast b{display:block;font-size:15px;white-space:nowrap}
.lns-egg__toast small{white-space:nowrap}
@media (max-width:768px){.lns-egg__toast{bottom:72px;max-width:calc(100vw - 32px)}.lns-egg__hints{bottom:64px}}
.lns-egg__toast small{display:block;font-size:12px;opacity:.7}

.lns-egg__reward{position:fixed;inset:0;display:grid;place-items:center;padding:20px;background:rgba(20,19,22,.7);
  backdrop-filter:blur(6px);animation:lns-egg-fade .3s ease}
@keyframes lns-egg-fade{from{opacity:0}}
.lns-egg__card{width:min(440px,100%);padding:32px;border-radius:32px;background:#141316;color:#f3e6c4;text-align:center;
  animation:lns-egg-in .5s cubic-bezier(.2,.9,.3,1.3)}
.lns-egg__big{width:180px;height:130px;overflow:visible;margin:0 auto 8px;display:block}
.lns-egg__card h3{margin:8px 0;font-family:var(--lns-display,system-ui,sans-serif);font-size:32px;line-height:1}
.lns-egg__card p{margin:0 0 16px;font-size:15px;line-height:1.45;opacity:.8}
.lns-egg__card code{display:inline-block;padding:8px 16px;border:1px dashed ${RED};border-radius:10px;color:${RED};
  font:700 18px ui-monospace,monospace;letter-spacing:.2em;user-select:all}
.lns-egg__row{display:flex;justify-content:center;align-items:center;gap:12px;margin-top:20px}
.lns-egg__row .lns-egg__x{margin-top:0}
.lns-egg__cta{display:inline-flex;align-items:center;gap:10px;padding:6px 6px 6px 18px;border:0;border-radius:999px;
  background:#f3e6c4;color:#141316;cursor:pointer;font-weight:600}
.lns-egg__go{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:${RED}}
.lns-egg__go svg{width:16px;height:16px;fill:none;stroke:#fff;stroke-width:2.2;transition:transform .35s}
.lns-egg__cta:hover .lns-egg__go svg,.lns-egg__cta:focus-visible .lns-egg__go svg{transform:rotate(45deg)}

/* the hiding places */
.lns-nf__cell--moon,.lns-nf__clock,.lns-nf__dot{cursor:default}
.lns-egg-moon{animation:lns-egg-month 1.2s cubic-bezier(.5,0,.3,1)}
@keyframes lns-egg-month{
  0%{transform:none;filter:drop-shadow(0 0 14px rgba(243,230,196,.25))}
  25%{transform:scale(.6) rotate(180deg);filter:brightness(.3)}
  50%{transform:scale(1.25) rotate(360deg);filter:brightness(1.6) drop-shadow(0 0 24px #f3e6c4)}
  75%{transform:scale(.6) rotate(540deg);filter:brightness(.3)}
  100%{transform:rotate(720deg)}}
.lns-egg-midnight{position:relative;color:transparent !important}
.lns-egg-midnight::after{content:"00:00:00";position:absolute;inset:0;color:${RED};animation:lns-egg-blink .5s steps(1) infinite}
@keyframes lns-egg-blink{50%{opacity:.25}}
.lns-egg-pop{display:inline-block;animation:lns-egg-pop .7s cubic-bezier(.2,.9,.3,1.4)}
@keyframes lns-egg-pop{40%{transform:translateY(-30%) scale(1.5)}}
.lns-egg-spin{animation:lns-egg-spin 1s cubic-bezier(.3,1.4,.4,1)}
@keyframes lns-egg-spin{to{transform:rotate(360deg)}}
.lns-egg__shoot{position:fixed;left:-20vw;top:12vh;width:18vw;height:2px;border-radius:2px;opacity:0;pointer-events:none;
  background:linear-gradient(90deg,transparent,#f3e6c4 70%,#fff);box-shadow:0 0 12px #f3e6c4}
html.lns-egg-shoot .lns-egg__shoot{animation:lns-egg-shoot 1.4s cubic-bezier(.3,.2,.4,1)}
@keyframes lns-egg-shoot{0%{opacity:0;transform:translate(0,0) rotate(18deg)}10%{opacity:1}
  100%{opacity:0;transform:translate(130vw,40vh) rotate(18deg)}}
@media (prefers-reduced-motion: reduce){
  .lns-egg-moon,.lns-egg-pop,.lns-egg-spin,html.lns-egg-shoot .lns-egg__shoot,.lns-egg__line,.lns-egg__sky,.lns-egg__card{animation:none}
  .lns-egg__line{stroke-dashoffset:0}
}
`;
