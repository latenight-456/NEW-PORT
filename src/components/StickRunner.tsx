import { useEffect, useRef } from "react";

/* ─────────────────────────────────────────────────────────────────────────────
   StickRunner: a tiny stickman who lives on the page.

   • He is never taller than the capital R in the hero ("Richy."): his height is
     measured from that glyph every time the layout changes.
   • The tops of real things on the page are his ground: every hero letter (per glyph,
     so he steps up from an "i" to an "h"), headings, images, videos, cards and buttons.
   • First visit: he gives a tour (TOUR below): presents the portrait, points things out,
     drops to the bottom of the screen and asks for a scroll, then meets you in each section.
     It runs once per browser and can be skipped from his speech bubble.
   • Click him and he suits up (black cowl, two pointed ears, cape) and takes the cursor
     hostage until you type "please". Shake the mouse hard and it comes loose; then he
     shoots at the pointer for a few seconds before calling a truce. Esc always lets go.
   • Phones: tap him; "please" is a button, five quick taps break free.
   • Scroll and he follows: when his ground leaves the screen he shoots a grapple line
     at something on screen and swings over to it.
   • He is drawn on one fixed canvas with pointer-events: none, so he never blocks a click
     (except while he holds the cursor).
   • prefers-reduced-motion: he does not appear at all.
   ──────────────────────────────────────────────────────────────────────────── */

type V = { x: number; y: number };
type Seg = { x1: number; x2: number; y: number };
type Plat = {
  el: Element;
  text: boolean; // glyph terrain (local segs) or the element's flat top
  local: Seg[]; // relative to the element's rect left/top
  rect: DOMRect | null;
};
type WSeg = Seg & { p: Plat };

type State =
  | "stand"
  | "run"
  | "crouch"
  | "air"
  | "land"
  | "grapple"
  | "tumble"
  | "down"
  | "getup"
  | "sit";

const INK = "#292929";
const HALO = "rgba(216,213,206,.92)";
const RED = "#ed1d04";

const CANDIDATES = [
  "#hero h1 .hw",
  "#hero .avatar-flipper",
  "#hero .pill",
  "#hero .cta",
  "h2",
  "h3",
  "img",
  "video",
  "button",
  "figure",
  "[data-stick]",
].join(",");

/* ── the tour: edit the lines here ──────────────────────────────────────────
   Each step: where he stands (`on`: element, `at`: 0..1 across it, or `floor`: the bottom
   edge of the screen), what he points at, and what he says (text, seconds). A step with
   `until` waits there until that section scrolls into view. `sec` is the section the step
   belongs to: if the visitor scrolls ahead, he skips to that section's first step. */
type TourStep = {
  sec: number;
  on?: string;
  match?: RegExp; // pick the element among `on` matches whose text matches
  at?: number;
  floor?: boolean;
  point?: string | "down";
  present?: boolean;
  lines: [string, number][];
  until?: string; // selector whose top must reach mid-screen
};
const SECTIONS = ["#hero", "#selected-work", ".about-track", ".services-section", ".work-section"];
const TOUR: TourStep[] = [
  { sec: 0, on: "#hero h1 .hw", match: /Richy/, at: 0.12, point: "#hero .avatar-flipper", present: true, lines: [["Ladies and gentlemen…", 1.9], ["here is the boy.", 2.6]] },
  { sec: 0, on: "#hero h1 .hw", match: /Richy/, at: 0.12, point: 'a[href="#/about"], .nav-menu-btn', lines: [["You can find more about him in the About section.", 3.2]] },
  { sec: 0, on: "#hero h1 .hw", match: /Designing/, at: 0.85, point: "#hero .pill", lines: [["Hit play for his launch film.", 2.6]] },
  { sec: 0, on: "#hero .cta", at: 0.2, point: "#hero .cta", lines: [["And this one gets you talking to him.", 2.8]] },
  { sec: 0, floor: true, point: "down", lines: [["Scroll down. I'll meet you there.", 0]], until: "#selected-work" },
  { sec: 1, on: "#ft-title", at: 0.08, point: "#selected-work .ft-tile", lines: [["Real businesses. Real work.", 2.4], ["Tap any of these for the full story.", 2.8]] },
  { sec: 1, floor: true, point: "down", lines: [["Keep going.", 0]], until: ".about-track" },
  { sec: 2, on: "#lns-dm-title", at: 0.06, point: "#lns-dm-title", lines: [["He means every word of that.", 2.6]] },
  { sec: 2, floor: true, point: "down", lines: [["More below.", 0]], until: ".services-section" },
  { sec: 3, on: "#lns-sp-title", at: 0.1, point: "#services", lines: [["Websites, systems, branding, design, motion.", 3], ["Pick one. He builds it.", 2.4]] },
  { sec: 3, floor: true, point: "down", lines: [["Now the fun part.", 0]], until: ".work-section" },
  { sec: 4, on: "#lns-wip-title", at: 0.1, point: "#lns-wip-title", lines: [["Watch a site get built from a blank page.", 3], ["That's the tour. Click me if you dare.", 3.2]] },
];
const TOUR_KEY = "lns_stick_toured";

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const frac = (v: number) => v - Math.floor(v);

/* two-bone IK: joint between root a and target t, bend = +1 / -1 picks the side */
function ik(a: V, t: V, l1: number, l2: number, bend: number): { j: V; e: V } {
  let dx = t.x - a.x;
  let dy = t.y - a.y;
  let d = Math.hypot(dx, dy) || 1e-4;
  const max = l1 + l2 - 1e-3;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
  }
  d = Math.max(d, Math.abs(l1 - l2) + 1e-3);
  const a0 = Math.atan2(dy, dx);
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const ang = a0 + bend * Math.acos(c);
  return { j: { x: a.x + Math.cos(ang) * l1, y: a.y + Math.sin(ang) * l1 }, e: { x: a.x + dx, y: a.y + dy } };
}

type Pose = {
  hip: V;
  sh: V;
  head: V;
  kL: V;
  fL: V;
  kR: V;
  fR: V;
  eL: V;
  hL: V;
  eR: V;
  hR: V;
};
const JOINTS: (keyof Pose)[] = ["hip", "sh", "head", "kL", "fL", "kR", "fR", "eL", "hL", "eR", "hR"];

export default function StickRunner() {
  const ref = useRef<HTMLCanvasElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const shieldRef = useRef<HTMLDivElement>(null);
  const floorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d")!;
    const bubble = bubbleRef.current!;
    const bText = bubble.querySelector(".lns-sb__t") as HTMLSpanElement;
    const bBtns = bubble.querySelector(".lns-sb__btns") as HTMLSpanElement;
    const shield = shieldRef.current!;
    const floorEl = floorRef.current!;
    const mctx = document.createElement("canvas").getContext("2d")!; // for glyph metrics

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      needRefresh = true;
    };

    /* ── size: as tall as the hero's capital R (cap height), never more ───────── */
    let H = 26;
    const measureH = () => {
      const h1 = document.querySelector("#hero h1");
      if (!h1) return;
      const cs = getComputedStyle(h1);
      mctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const capR = mctx.measureText("R").actualBoundingBoxAscent;
      if (capR > 4) H = clamp(capR * 0.9, 11, 34);
    };

    /* ── platforms ───────────────────────────────────────────────────────────── */
    let plats: Plat[] = [];
    let needRefresh = true;
    let lastRefresh = 0;

    const textTerrainRaw = (el: Element): Seg[] | null => {
      const txt = el.textContent || "";
      if (!txt.trim() || txt.length > 90) return null;
      const r0 = el.getBoundingClientRect();
      const segs: Seg[] = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let n: Node | null;
      while ((n = walker.nextNode())) {
        const parent = (n as Text).parentElement;
        if (!parent) continue;
        const cs = getComputedStyle(parent);
        if (cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) continue;
        mctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const s = (n as Text).data;
        for (let i = 0; i < s.length; i++) {
          const ch = s[i];
          if (/\s/.test(ch)) continue;
          range.setStart(n, i);
          range.setEnd(n, i + 1);
          const rr = range.getClientRects()[0];
          if (!rr || rr.width < 1) continue;
          const m = mctx.measureText(ch);
          const fontAsc = m.fontBoundingBoxAscent ?? rr.height * 0.8;
          const fontDesc = m.fontBoundingBoxDescent ?? rr.height * 0.2;
          // the inline box is fontAsc+fontDesc tall; centre it in the rect in case of line-height quirks
          const baseline = rr.top + (rr.height - (fontAsc + fontDesc)) / 2 + fontAsc;
          const top = baseline - m.actualBoundingBoxAscent;
          if (m.actualBoundingBoxAscent < 1) continue;
          const x1 = rr.left - m.actualBoundingBoxLeft;
          const x2 = rr.left + m.actualBoundingBoxRight;
          if (x2 - x1 < 1) continue;
          segs.push({ x1: x1 - r0.left, x2: x2 - r0.left, y: top - r0.top });
        }
      }
      range.detach?.();
      if (!segs.length) return null;
      segs.sort((a, b) => a.x1 - b.x1);
      // bridge the hairline gaps between letters (letter-spacing) so he doesn't fall into them
      const bridge = H * 0.42;
      for (let i = 0; i < segs.length - 1; i++) {
        const a = segs[i];
        const b = segs[i + 1];
        const gap = b.x1 - a.x2;
        if (gap > 0 && gap < bridge && Math.abs(a.y - b.y) < H * 2) {
          const mid = a.x2 + gap / 2;
          a.x2 = mid;
          b.x1 = mid;
        }
      }
      return segs;
    };

    // measuring letters is slow (a style read + a range per letter), so a heading's terrain is kept until its text or size changes
    const terrainCache = new WeakMap<Element, { k: string; t: number; segs: Seg[] | null }>();
    const textTerrain = (el: Element): Seg[] | null => {
      const r = el.getBoundingClientRect();
      const k = `${el.textContent}|${r.width.toFixed(0)}|${r.height.toFixed(0)}|${H.toFixed(1)}`;
      const c = terrainCache.get(el);
      const t = performance.now();
      if (c && c.k === k && t - c.t < 2500) return c.segs;
      const segs = textTerrainRaw(el);
      terrainCache.set(el, { k, t, segs });
      return segs;
    };

    const watched = new WeakSet<Element>();
    const nearSet = new Set<Element>();
    const nearIO = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) nearSet.add(e.target);
          else nearSet.delete(e.target);
        }
        needRefresh = true;
      },
      { rootMargin: "50% 0px" }
    );

    const refresh = () => {
      lastRefresh = performance.now();
      needRefresh = false;
      measureH();
      const old = new Map(plats.map((p) => [p.el, p]));
      const next: Plat[] = [];
      // only elements near the screen are measured: the browser tells us which ones (no layout reads for the rest)
      const els0 = Array.from(document.querySelectorAll(CANDIDATES));
      if (tourEl && !els0.includes(tourEl)) els0.unshift(tourEl);
      const els = els0;
      for (const el of els) {
        if (!watched.has(el)) {
          watched.add(el);
          nearIO.observe(el);
        }
      }
      for (const el of nearSet) if (!el.isConnected) nearSet.delete(el);
      for (const el of els) {
        const forced = el === tourEl;
        if (!nearSet.has(el) && !forced) continue;
        if (next.length > 140) break;
        if ((el as HTMLElement).closest("nav, .navbar, [data-no-stick], .lns-ov, .lns-lv, .lns-ld, .lns-wb__host")) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 24 || r.height < 10) continue;
        if (r.bottom < -vh * 0.5 || r.top > vh * 1.5) continue;
        if ((el as HTMLElement).offsetParent === null && el.tagName !== "BODY") continue; // display:none or position:fixed
        // in view: make sure the top edge is not covered by something else (overlays, clipped carousels)
        if (!forced && r.top > 0 && r.top < vh - 4) {
          const cx = clamp(r.left + r.width / 2, 1, vw - 1);
          const hit = document.elementFromPoint(cx, r.top + 3);
          if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) continue;
        }
        const isText = /^H[1-3]$/.test(el.tagName) || el.classList.contains("hw");
        const prev = old.get(el);
        let local: Seg[] | null = null;
        if (isText) local = textTerrain(el);
        if (!local) {
          const rad = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, r.width / 4);
          local = [{ x1: rad * 0.6, x2: r.width - rad * 0.6, y: 0 }];
        }
        if (prev) {
          prev.local = local; // keep the same object: he may be standing on it
          prev.text = isText;
          next.push(prev);
        } else next.push({ el, text: isText, local, rect: null });
      }
      plats = next;
    };

    let segs: WSeg[] = [];
    let floorOn = false;
    const floorPlat: Plat = { el: floorEl, text: false, local: [], rect: null };
    const updateSegs = () => {
      segs = [];
      if (floorOn) {
        const r = (floorPlat.rect = floorEl.getBoundingClientRect());
        segs.push({ x1: 6, x2: vw - 6, y: r.top, p: floorPlat });
      }
      for (const p of plats) {
        if (!p.el.isConnected) continue;
        const r = p.el.getBoundingClientRect();
        p.rect = r;
        if (r.bottom < -200 || r.top > vh + 200) continue;
        for (const s of p.local) segs.push({ x1: r.left + s.x1, x2: r.left + s.x2, y: r.top + s.y, p });
      }
    };

    /* highest ground at x whose surface lies in [y - up, y + down] */
    const groundAt = (x: number, y: number, up: number, down: number): WSeg | null => {
      let best: WSeg | null = null;
      for (const s of segs) {
        if (x < s.x1 || x > s.x2) continue;
        if (s.y < y - up || s.y > y + down) continue;
        if (!best || s.y < best.y) best = s;
      }
      return best;
    };
    /* surface crossed going from y0 down to y1 at x */
    const landOn = (x: number, y0: number, y1: number): WSeg | null => {
      let best: WSeg | null = null;
      for (const s of segs) {
        if (x < s.x1 || x > s.x2) continue;
        if (s.y >= y0 - 0.5 && s.y <= y1 + 0.5) {
          if (!best || s.y < best.y) best = s;
        }
      }
      return best;
    };

    /* ── the man ─────────────────────────────────────────────────────────────── */
    const me = {
      x: -100,
      y: -100, // feet (ground contact point)
      vx: 0,
      vy: 0,
      f: 1, // facing
      state: "air" as State,
      t: 0, // time in state
      ground: null as WSeg | null,
      gEl: null as Plat | null,
      gLocal: { x: 0, y: 0 },
      phase: 0,
      speed: 0,
      rot: 0,
      spin: 0,
      flip: 0, // remaining backflip rotation
      flipT: 0,
      flipDur: 0,
      jumpPlan: null as null | { vx: number; vy: number },
      rope: null as null | { p: Plat; lx: number; ly: number; len: number; shot: number },
      aim: 0, // aim angle
      aimAmt: 0,
      kick: 0,
      burst: 0,
      burstT: 0,
      cool: 0.8,
      angry: 0,
      landSquash: 0,
      idle: 0,
      wanderX: null as number | null,
      wanderT: 2,
      stuck: 0,
      lastX: 0,
      offscreen: 0,
      born: false,
      flinch: 0,
      drop: false,
      dropTo: null as V | null,
      fallFrom: 0,
      arrived: false,
      pointAt: null as V | null,
      pointK: 0,
      present: -1, // seconds into a grand presentation
      bow: 0,
      extraLean: 0,
      suit: 0, // 0..1 night suit (cowl, ears, cape)
    };
    type Mode = "tour" | "free" | "hostage" | "angry";
    let mode: Mode = "free";
    let resumeMode: Mode = "free";
    let tourDone = false;
    try {
      tourDone = localStorage.getItem(TOUR_KEY) === "1";
    } catch (_) {}
    let tourI = 0;
    let tourPhase: "go" | "talk" | "wait" = "go";
    let tourT = 0;
    let lineI = 0;
    let lineT = 0;
    let floorX = 0;
    let tourGoal: { s: WSeg; x: number } | null = null;
    let tourEl: Element | null = null; // forced into the platform list while he heads there
    let angryT = 0;
    let angrySaid = false;
    let greeted = false;
    const hostage = { t: 0, s: 0, tx: 0, ty: 0, keys: "", touch: false, taps: [] as number[], line: "" };
    let pose: Pose | null = null;

    const pointer = { x: vw / 2, y: vh / 2, t: -99, vx: 0, vy: 0, touch: false, has: false };
    const bullets: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    const sparks: { x: number; y: number; vx: number; vy: number; life: number; max: number; ring?: boolean; smoke?: boolean }[] = [];
    let now = 0;
    if (import.meta.env.DEV) (window as any).__lnsStick = { me, pointer, segs: () => segs, info: () => ({ mode, tourI, tourPhase, s: hostage.s, H }) };
    let lastScroll = -99;

    const G = () => 42 * H;

    const setState = (s: State) => {
      if (me.state !== s) {
        me.state = s;
        me.t = 0;
      }
    };

    const attach = (s: WSeg) => {
      me.ground = s;
      me.gEl = s.p;
      const r = s.p.rect!;
      me.gLocal = { x: me.x - r.left, y: s.y - r.top };
    };

    const startJump = (tx: number, ty: number, extra = 0.7) => {
      // ballistic shot that peaks `extra` H above the higher of start and target
      const g = G();
      const apexY = Math.min(me.y, ty) - extra * H;
      const up = me.y - apexY;
      const vy0 = -Math.sqrt(2 * g * Math.max(up, 1));
      const tUp = -vy0 / g;
      const tDown = Math.sqrt((2 * Math.max(ty - apexY, 1)) / g);
      const vx = clamp((tx - me.x) / (tUp + tDown), -16 * H, 16 * H);
      me.jumpPlan = { vx, vy: vy0 };
      if (Math.abs(vx) > 0.5 * H) me.f = Math.sign(vx);
      setState("crouch");
    };

    const launch = () => {
      if (!me.jumpPlan) return;
      me.vx = me.jumpPlan.vx;
      me.vy = me.jumpPlan.vy;
      me.jumpPlan = null;
      me.ground = null;
      me.y -= 1;
      me.fallFrom = me.y;
      setState("air");
    };

    const shootRope = (seg: WSeg, x: number) => {
      const r = seg.p.rect!;
      const ax = clamp(x, seg.x1 + 2, seg.x2 - 2);
      me.rope = { p: seg.p, lx: ax - r.left, ly: seg.y - r.top, len: 0, shot: 0 };
      if (me.state !== "air" && me.state !== "grapple") {
        me.vy = -6 * H; // little hop as he throws it
        me.y -= 1;
      }
      me.ground = null;
      me.f = ax >= me.x ? 1 : -1;
      setState("grapple");
    };
    const ropeAnchor = (): V | null => {
      if (!me.rope) return null;
      if (!me.rope.p.el.isConnected) return null;
      const r = me.rope.p.el.getBoundingClientRect();
      return { x: r.left + me.rope.lx, y: r.top + me.rope.ly };
    };

    const knock = (fromX: number, fromY: number, power: number) => {
      if (me.state === "down" || me.state === "getup") {
        // poke him while he's down: he slides a little
        me.vx = Math.sign(me.x - fromX || 1) * 3 * H;
        return;
      }
      const dir = Math.sign(me.x - fromX) || (Math.random() < 0.5 ? -1 : 1);
      me.rope = null;
      me.ground = null;
      me.vx = dir * lerp(5, 11, power) * H + (Math.random() - 0.5) * 2 * H;
      me.vy = -Math.sqrt(2 * G() * lerp(1.4, 3.6, power) * H) * (fromY > me.y - H * 0.5 ? 1 : 0.6);
      me.spin = dir * lerp(9, 18, power);
      me.rot = 0;
      me.y -= 1;
      me.fallFrom = me.y;
      me.burst = 0;
      setState("tumble");
    };

    const backflip = (awayFrom: number) => {
      const dir = Math.sign(me.x - awayFrom) || 1;
      const g = G();
      me.vy = -Math.sqrt(2 * g * 1.9 * H);
      me.vx = dir * 3.2 * H;
      me.flipDur = (2 * -me.vy) / g;
      me.flipT = 0;
      me.flip = 1;
      me.f = -dir; // keeps looking at the pointer: flips backwards
      me.ground = null;
      me.y -= 1;
      me.fallFrom = me.y;
      setState("air");
    };

    const fire = () => {
      const p = gunTip();
      const dx = pointer.x - p.x;
      const dy = pointer.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const sp = 950;
      const spread = (Math.random() - 0.5) * 0.06;
      const ang = Math.atan2(dy, dx) + spread;
      bullets.push({ x: p.x, y: p.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: d / sp });
      sparks.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.06, max: 0.06, ring: true });
      me.kick = 1;
    };

    let gunHand: V = { x: 0, y: 0 };
    let gunDir: V = { x: 1, y: 0 };
    const gunTip = (): V => ({ x: gunHand.x + gunDir.x * H * 0.2, y: gunHand.y + gunDir.y * H * 0.2 });

    /* the stretch of ground he can walk along from where he stands */
    const runExtent = (): [number, number] => {
      const out: [number, number] = [me.x, me.x];
      for (const d of [-1, 1]) {
        let x = me.x;
        let y = me.y;
        for (let k = 0; k < 80; k++) {
          const g2 = groundAt(x + d * H * 0.3, y, H * 0.45, H * 0.6);
          if (!g2) break;
          x += d * H * 0.3;
          y = g2.y;
        }
        out[d < 0 ? 0 : 1] = x;
      }
      return out;
    };

    /* choose where to go: the surface right under the pointer, else the nearest one */
    const pickTarget = (px: number, py: number): { s: WSeg; x: number } | null => {
      let best: WSeg | null = null;
      let bd = Infinity;
      for (const s of segs) {
        if (s.y < 60 || s.y > vh - 6 || s.x2 < 4 || s.x1 > vw - 4) continue; // on screen, under the nav
        if (s.x2 - s.x1 < H * 0.35) continue;
        const cx = clamp(px, s.x1, s.x2);
        const below = s.y - py;
        let d: number;
        if (px >= s.x1 - H && px <= s.x2 + H && below >= -H * 0.5 && below < 340) d = below * 0.6 + Math.abs(cx - px);
        else d = Math.hypot(cx - px, s.y - py) + 200;
        if (d < bd) {
          bd = d;
          best = s;
        }
      }
      if (!best) return null;
      // stand a little to the side he is on, so he shoots across, not straight up
      const side = me.x <= px ? -1 : 1;
      const keep = clamp(Math.abs(best.y - py) < H * 3 ? H * 4 : H * 1.5, 0, (best.x2 - best.x1) / 2);
      const x = clamp(px + side * keep, best.x1 + H * 0.2, best.x2 - H * 0.2);
      return { s: best, x };
    };

    const spawn = () => {
      updateSegs();
      // first time: drop onto the R of "Richy."
      let target: { s: WSeg; x: number } | null = null;
      if (!me.born) {
        const hw = Array.from(document.querySelectorAll("#hero h1 .hw")).find((e) => /Richy/.test(e.textContent || ""));
        const s = hw && segs.filter((q) => q.p.el === hw)[0];
        if (s && s.y > 40 && s.y < vh) target = { s, x: (s.x1 + s.x2) / 2 };
      }
      if (!target) {
        const px = pointer.has && now - pointer.t < 4 ? pointer.x : vw / 2;
        const py = pointer.has && now - pointer.t < 4 ? pointer.y : vh * 0.45;
        target = pickTarget(px, py);
      }
      if (!target) return false;
      me.rot = 0;
      me.spin = 0;
      me.flip = 0;
      if (!me.born) {
        me.born = true;
        me.x = target.x;
        me.y = Math.max(-H * 2, target.s.y - vh * 0.6);
        me.vx = 0;
        me.vy = 0;
        me.fallFrom = me.y;
        me.ground = null;
        setState("air");
        return true;
      }
      // swing in from the nearer side edge on a grapple line
      const fromLeft = target.x > vw / 2 ? false : true;
      me.x = fromLeft ? -H : vw + H;
      me.y = clamp(target.s.y - H * 5, -H, vh * 0.6);
      me.vx = (fromLeft ? 1 : -1) * 10 * H;
      me.vy = -2 * H;
      me.ground = null;
      shootRope(target.s, target.x);
      me.rope!.shot = 1;
      return true;
    };

    /* ── input ───────────────────────────────────────────────────────────────── */
    const body = (): V => ({ x: me.x, y: me.y - H * 0.5 });
    const onMove = (e: PointerEvent) => {
      if (mode === "hostage") {
        // tug of war: every pixel of real movement counts as pulling
        const dx = pointer.has ? e.clientX - pointer.x : 0;
        const dy = pointer.has ? e.clientY - pointer.y : 0;
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.t = performance.now() / 1000;
        if (e.pointerType === "mouse") {
          hostage.s += Math.hypot(dx, dy);
          hostage.tx = clamp(hostage.tx + dx * 0.03, -H * 0.5, H * 0.5);
          hostage.ty = clamp(hostage.ty + dy * 0.03, -H * 0.4, H * 0.3);
        }
        return;
      }
      const t = performance.now() / 1000;
      const dt = Math.max(t - pointer.t, 1 / 240);
      const nx = e.clientX;
      const ny = e.clientY;
      if (pointer.has && dt < 0.2) {
        pointer.vx = (nx - pointer.x) / dt;
        pointer.vy = (ny - pointer.y) / dt;
        // a fast swipe straight through him knocks him over
        const sp = Math.hypot(pointer.vx, pointer.vy);
        if (e.pointerType === "mouse" && sp > 900 && mode === "angry" && me.state !== "tumble") {
          const b = body();
          const ax = pointer.x;
          const ay = pointer.y;
          const lx = nx - ax;
          const ly = ny - ay;
          const l2 = lx * lx + ly * ly || 1;
          const u = clamp(((b.x - ax) * lx + (b.y - ay) * ly) / l2, 0, 1);
          const d = Math.hypot(ax + lx * u - b.x, ay + ly * u - b.y);
          if (d < H * 0.55) knock(ax, ay, clamp((sp - 900) / 2500, 0.15, 0.8));
        }
      }
      if (e.pointerType !== "mouse" && e.type === "pointermove") return; // a finger dragging = scrolling, not a target
      pointer.x = nx;
      pointer.y = ny;
      pointer.t = t;
      pointer.has = true;
      pointer.touch = e.pointerType !== "mouse";
    };
    const onDown = (e: PointerEvent) => {
      if (mode === "hostage") {
        if ((e.target as Element | null)?.closest?.(".lns-sb")) return; // his "please" button
        const t = performance.now() / 1000;
        hostage.taps = hostage.taps.filter((q) => t - q < 1.4).concat(t);
        hostage.tx = clamp(e.clientX - me.x, -1, 1) * H * 0.4;
        if (e.pointerType !== "mouse" && hostage.taps.length >= 5) breakFree();
        return;
      }
      const b = body();
      const reach = Math.max(H * 0.7, e.pointerType === "mouse" ? 18 : 24);
      if (Math.abs(e.clientX - b.x) < reach && Math.abs(e.clientY - b.y) < reach + H * 0.2) {
        if (mode === "angry") {
          knock(e.clientX, e.clientY, e.pointerType === "mouse" ? 0.55 : 0.7);
          me.angry = 5;
        } else if (me.state !== "tumble" && me.state !== "down" && me.state !== "getup") startHostage(e.pointerType !== "mouse", e.clientX, e.clientY);
        return;
      }
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.t = performance.now() / 1000;
      pointer.has = true;
      pointer.touch = e.pointerType !== "mouse";
    };
    const onKey = (e: KeyboardEvent) => {
      if (mode !== "hostage") return;
      if (e.key === "Escape") return release("Fine. Spoilsport.");
      if (e.key.length !== 1) return;
      hostage.keys = (hostage.keys + e.key.toLowerCase()).slice(-8);
      if (hostage.keys.endsWith("please") || hostage.keys.endsWith("pls")) release("Good manners. Off you go.", true);
    };
    const onScroll = () => {
      lastScroll = performance.now() / 1000;
      if (performance.now() - lastRefresh > 220) needRefresh = true;
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return; // a finger lifting also "leaves"
      pointer.t = -99; // mouse left the window: he calms down
    };

    /* ── talking ─────────────────────────────────────────────────────────────── */
    let sayText = "";
    let sayStart = 0;
    let sayUntil = 0;
    let sayN = -1;
    let bubbleW = 0;
    let bubbleH = 0;
    /* dur 0 = stays until the next line or hush() */
    const say = (text: string, dur: number, btns: { label: string; on: () => void }[] = []) => {
      sayText = text;
      sayStart = now;
      sayUntil = dur > 0 ? now + dur : Infinity;
      sayN = -1;
      bText.textContent = text; // full text first, to size the bubble once
      bBtns.replaceChildren(
        ...btns.map((b) => {
          const el = document.createElement("button");
          el.type = "button";
          el.className = "lns-sb__b";
          el.textContent = b.label;
          el.addEventListener("click", (ev) => {
            ev.stopPropagation();
            b.on();
          });
          return el;
        })
      );
      bText.style.minWidth = "";
      bubble.classList.add("is-on");
      bubbleW = bubble.offsetWidth;
      bubbleH = bubble.offsetHeight;
      bText.style.minWidth = bText.offsetWidth + "px"; // no reflow while it types
    };
    const hush = () => {
      sayUntil = 0;
      bubble.classList.remove("is-on");
    };
    const tickBubble = (p: Pose) => {
      if (!bubble.classList.contains("is-on")) return;
      if (now > sayUntil) return hush();
      const n = Math.min(sayText.length, Math.floor((now - sayStart) * 42) + 1);
      if (n !== sayN) {
        sayN = n;
        bText.textContent = sayText.slice(0, n);
      }
      const hx = clamp(p.head.x, 8, vw - 8);
      const above = p.head.y - H * 0.34 - bubbleH - 10 > 6;
      let x = clamp(hx - bubbleW * 0.28, 8, vw - bubbleW - 8);
      let y = p.head.y - H * 0.34 - bubbleH - 10;
      let side = "";
      if (!above) {
        // no room over his head: speak from beside him, so the heading under his feet stays readable
        side = hx + H * 0.7 + bubbleW < vw - 8 ? "right" : "left";
        x = clamp(side === "right" ? hx + H * 0.7 : hx - H * 0.7 - bubbleW, 8, Math.max(8, vw - bubbleW - 8));
        y = clamp(me.y - bubbleH - 4, 6, vh - bubbleH - 8);
      }
      bubble.dataset.side = side;
      bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      bubble.style.setProperty("--tail", `${clamp(hx - x, 14, bubbleW - 14)}px`);
      bubble.style.setProperty("--tail-y", `${clamp(p.head.y - y, 14, bubbleH - 14)}px`);
    };

    /* ── the tour ────────────────────────────────────────────────────────────── */
    const find = (sel: string, m?: RegExp): Element | null =>
      m ? Array.from(document.querySelectorAll(sel)).find((e) => m.test(e.textContent || "")) || null : document.querySelector(sel);
    const sectionNow = () => {
      let c = 0;
      SECTIONS.forEach((q, i) => {
        const e = document.querySelector(q);
        if (e && e.getBoundingClientRect().top < vh * 0.45) c = i;
      });
      return c;
    };
    const skipBtn = () => [{ label: "skip tour", on: () => finishTour("Okay. I'll be around.") }];
    const beginStep = (i: number) => {
      const st = TOUR[i];
      tourI = i;
      tourPhase = "go";
      tourT = 0;
      lineI = 0;
      lineT = 0;
      tourGoal = null;
      me.pointAt = null;
      me.present = -1;
      floorOn = !!st.floor;
      if (st.floor) floorX = clamp(me.x, vw * 0.15, vw * 0.85);
      tourEl = st.on ? find(st.on, st.match) : null;
      needRefresh = true;
      if (sayUntil === Infinity) hush();
    };
    const finishTour = (last?: string) => {
      tourDone = true;
      greeted = true;
      try {
        localStorage.setItem(TOUR_KEY, "1");
      } catch (_) {}
      mode = "free";
      tourGoal = null;
      tourEl = null;
      floorOn = false;
      me.pointAt = null;
      me.present = -1;
      if (last) say(last, 2.2);
      else hush();
    };
    const nextStep = () => (tourI + 1 < TOUR.length ? beginStep(tourI + 1) : finishTour());
    const tickTour = (dt: number) => {
      const home = !!document.querySelector("#hero");
      if (mode === "free" && !tourDone && home && me.born) {
        mode = "tour";
        const c = sectionNow();
        beginStep(Math.max(0, TOUR.findIndex((q) => q.sec === c)));
      }
      if (mode !== "tour") return;
      if (!home) {
        mode = "free"; // another page: the tour picks up again on the way back
        tourGoal = null;
        tourEl = null;
        floorOn = false;
        me.pointAt = null;
        hush();
        return;
      }
      const st = TOUR[tourI];
      const c = sectionNow();
      if (c > st.sec) {
        const n = TOUR.findIndex((q) => q.sec === c);
        if (n > tourI) return beginStep(n);
      }
      // where to stand
      if (st.floor) {
        const fs = segs.find((q) => q.p === floorPlat);
        tourGoal = fs ? { s: fs, x: floorX } : null;
      } else {
        const own = tourEl ? segs.filter((q) => q.p.el === tourEl && q.y > 50 && q.y < vh - 4) : [];
        if (own.length) {
          const lo = Math.min(...own.map((q) => q.x1));
          const hi = Math.max(...own.map((q) => q.x2));
          const x = clamp(lerp(lo, hi, st.at ?? 0.5), 10, vw - 10);
          let b = own[0];
          let bd = Infinity;
          for (const q of own) {
            const d = x < q.x1 ? q.x1 - x : x > q.x2 ? x - q.x2 : 0;
            if (d < bd) {
              bd = d;
              b = q;
            }
          }
          tourGoal = { s: b, x: clamp(x, b.x1 + 1, b.x2 - 1) };
        } else tourGoal = null;
      }
      tourT += dt;
      if (tourPhase === "go") {
        if (!st.floor && !tourEl) return nextStep();
        const there = me.arrived && (me.state === "stand" || me.state === "land");
        if (!there && tourT < 9) return;
        if (!there && !tourGoal) return; // scrolled away from it: wait for the visitor
        tourPhase = "talk";
        tourT = 0;
        lineT = 0;
        if (st.present) me.present = 0;
        say(st.lines[0][0], st.lines[0][1] ? 0 : 0, skipBtn());
      }
      // keep pointing at it, wherever it moves
      if (st.point === "down") {
        const f = me.f;
        me.pointAt = { x: me.x + f * H * 0.6, y: me.y - H * 0.35 + Math.sin(now * 7) * H * 0.22 };
      } else if (st.point) {
        // first match that is actually showing (the About link lives in the menu on phones)
        const r = Array.from(document.querySelectorAll(st.point), (e) => e.getBoundingClientRect()).find((q) => q.width > 0 && q.height > 0);
        if (r) {
          me.pointAt = { x: clamp(r.left + r.width / 2, 0, vw), y: clamp(r.top + Math.min(r.height / 2, 220), 0, vh) };
        }
      }
      if (tourPhase === "talk") {
        lineT += dt;
        const d = st.lines[lineI][1];
        if (d === 0) tourPhase = "wait";
        else if (lineT > d) {
          if (lineI + 1 < st.lines.length) {
            lineI++;
            lineT = 0;
            say(st.lines[lineI][0], 0, skipBtn());
          } else if (st.present && lineT < d + 0.8) {
            me.bow = Math.min(1, me.bow + dt * 6); // take a bow
            me.pointAt = null;
          } else nextStep();
        }
      } else if (tourPhase === "wait" && st.until) {
        const e = document.querySelector(st.until);
        if (!e || e.getBoundingClientRect().top < vh * 0.55) nextStep();
      }
    };

    /* ── cursor hostage ──────────────────────────────────────────────────────── */
    const cursorAt = (): V => ({
      x: me.x + me.f * H * 0.36 + hostage.tx + (hostage.s > 150 ? Math.sin(now * 55) * Math.min(3, hostage.s / 500) : 0),
      y: me.y - H * 0.72 + hostage.ty,
    });
    const pleaseBtn = () => (hostage.touch ? [{ label: "please", on: () => release("Good manners. Off you go.", true) }] : []);
    const puff = () => {
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * Math.PI * 2;
        sparks.push({ x: me.x + Math.cos(a) * H * 0.2, y: me.y - H * 0.5 + Math.sin(a) * H * 0.35, vx: Math.cos(a) * H * 1.6, vy: Math.sin(a) * H * 1.2 - H, life: 0.45, max: 0.45, smoke: true });
      }
    };
    const startHostage = (touch: boolean, x: number, y: number) => {
      resumeMode = mode === "hostage" || mode === "angry" ? resumeMode : mode;
      mode = "hostage";
      hostage.t = 0;
      hostage.s = 0;
      hostage.tx = 0;
      hostage.ty = 0;
      hostage.keys = "";
      hostage.taps = [];
      hostage.touch = touch;
      hostage.line = "";
      pointer.x = x;
      pointer.y = y;
      me.vx = 0;
      me.pointAt = null;
      me.present = -1;
      if (Math.abs(x - me.x) > 2) me.f = Math.sign(x - me.x);
      puff();
      shield.style.display = "block";
      say(touch ? "Gotcha. Say please." : "Your cursor is mine now. Say please.", 0, pleaseBtn());
    };
    const endHostage = () => {
      shield.style.display = "none";
      me.extraLean = 0;
      if (resumeMode === "tour") {
        // pick the tour up where it was: say the current line again
        tourPhase = "go";
        tourT = 0;
        lineI = 0;
      }
    };
    const release = (line: string, polite = false) => {
      endHostage();
      mode = resumeMode;
      holdTour = 2.4;
      if (polite) me.bow = 1;
      puff();
      say(line, 2.2);
    };
    const breakFree = () => {
      const dir = Math.sign(hostage.tx) || 1;
      endHostage();
      mode = "angry";
      angryT = 9;
      angrySaid = false;
      hush();
      knock(me.x - dir * 20, me.y, 0.7); // still hanging on when you yank it away
      me.angry = 9;
      pointer.has = true;
      pointer.t = performance.now() / 1000;
    };
    let holdTour = 0;
    const tickHostage = (dt: number) => {
      if (mode !== "hostage") return;
      hostage.t += dt;
      hostage.s *= Math.exp(-2 * dt);
      hostage.tx *= Math.exp(-5 * dt);
      hostage.ty *= Math.exp(-5 * dt);
      me.extraLean = -me.f * clamp(hostage.tx / (H * 0.5), -1, 1) * 0.4 - 0.08;
      if (me.offscreen > 0.2) return release("Next time.");
      if (!hostage.touch && hostage.s > 2300) return breakFree();
      let line = hostage.line;
      if (hostage.s > 1400) line = "Hey! Stop pulling!";
      else if (hostage.s > 450) line = "Nope. Still mine.";
      else if (hostage.t > 7 && hostage.s < 150) line = hostage.touch ? "The button. Press it." : "Type it. P-L-E-A-S-E.";
      if (line !== hostage.line) {
        hostage.line = line;
        say(line, 0, pleaseBtn());
      }
      if (hostage.t > 18) release("You're no fun. Take it.");
    };
    const tickAngry = (dt: number) => {
      if (mode !== "angry") return;
      if (!angrySaid && me.state === "stand" && me.ground) {
        angrySaid = true;
        say("Oh, it's ON.", 1.8);
      }
      if (me.state !== "down" && me.state !== "getup" && me.state !== "tumble") angryT -= dt;
      if (angryT <= 0 && me.burst <= 0 && me.ground) {
        mode = resumeMode;
        me.angry = 0;
        holdTour = 2.4;
        puff();
        say("Fine. Truce.", 2.2);
      }
    };

    /* ── simulation ──────────────────────────────────────────────────────────── */
    const step = (dt: number) => {
      const g = G();
      me.t += dt;
      me.cool -= dt;
      me.kick = Math.max(0, me.kick - dt * 9);
      me.angry = Math.max(0, me.angry - dt);
      me.landSquash = Math.max(0, me.landSquash - dt);
      me.flinch = Math.max(0, me.flinch - dt);

      const active = pointer.has && now - pointer.t < (pointer.touch ? 4 : 3.5);
      const scrolling = now - lastScroll < 0.35;

      // carry him along with whatever he stands on (scroll, pinned panels, hover lifts)
      if (me.ground && me.gEl && me.gEl.rect && (me.state === "stand" || me.state === "run" || me.state === "crouch" || me.state === "land" || me.state === "sit" || me.state === "down" || me.state === "getup")) {
        const r = (me.gEl.rect = me.gEl.el.getBoundingClientRect());
        if (!me.gEl.el.isConnected) {
          me.ground = null;
          setState("air");
        } else {
          me.x = r.left + me.gLocal.x;
          me.y = r.top + me.gLocal.y;
        }
      }

      // off screen for a moment (scrolled away, fell off, page changed): come back on a rope
      const off = me.y < -H * 1.5 || me.y > vh + H * 2 || me.x < -H * 2 || me.x > vw + H * 2;
      me.offscreen = off ? me.offscreen + dt : 0;
      if (me.offscreen > (me.born ? 0.35 : 0) || !me.born) {
        if (spawn()) me.offscreen = 0;
        return;
      }

      // grounded and about to scroll off the top/bottom: grapple to something on screen
      if (me.ground && scrolling && me.gEl !== floorPlat && mode !== "hostage" && (me.y < 76 || me.y > vh - 12) && me.state !== "down" && me.state !== "getup") {
        const px = active ? pointer.x : clamp(me.x, vw * 0.2, vw * 0.8);
        const py = active ? pointer.y : vh * 0.5;
        const tg = pickTarget(px, py);
        if (tg && tg.s.p !== me.gEl) {
          shootRope(tg.s, tg.x);
          return;
        }
      }

      switch (me.state) {
        case "stand":
        case "run":
        case "sit":
        case "land": {
          if (!me.ground) {
            setState("air");
            break;
          }
          if (me.state === "land" && me.t < 0.12) {
            me.vx *= 0.8;
          }
          let want = 0; // desired horizontal speed
          let shoot = false;
          me.drop = false;
          me.arrived = false;
          const chase = mode === "angry" && active;
          const goalT = !chase && (mode === "tour" || mode === "angry") ? tourGoal : null;
          const going = chase || !!goalT;
          // in a fight, a pointer right on top of him makes him backflip out of the way
          if (chase && !pointer.touch && me.flinch <= 0 && me.state !== "land" && Math.hypot(pointer.x - me.x, pointer.y - (me.y - H * 0.7)) < H * 1.1) {
            me.flinch = 1.2;
            backflip(pointer.x);
            break;
          }
          if (mode === "hostage") {
            me.idle = 0;
            if (me.state === "sit") setState("stand");
          } else if (going) {
            me.idle = 0;
            if (me.state === "sit") setState("stand");
            const tg = chase ? pickTarget(pointer.x, pointer.y) : goalT;
            const dist = Math.hypot(pointer.x - me.x, pointer.y - (me.y - H * 0.7));
            if (tg) {
              const dy = tg.s.y - me.y;
              const dx = tg.x - me.x;
              if (Math.abs(dy) < H * 0.9 || (tg.s.p === me.gEl && Math.abs(dy) < H * 2.2)) {
                // same level: run there, hopping gaps and tall letters on the way
                if (Math.abs(dx) > H * 0.4) {
                  const far = Math.abs(dx) > H * 8;
                  want = Math.sign(dx) * (far ? 10.5 : Math.abs(dx) > H * 2.5 ? 6.5 : 3) * H;
                } else if (chase) shoot = true;
                else me.arrived = true;
              } else if (dy < 0 && dy > -H * 3.4 && Math.abs(dx) < H * 9) {
                startJump(tg.x, tg.s.y, 0.6);
                break;
              } else if (dy > 0 && Math.abs(dx) < H * 12) {
                // target is lower: walk off the end of what he stands on (toward it, or the nearer end
                // if it is right underneath) and drop
                const [eL, eR] = runExtent();
                let goX = tg.x;
                if (tg.x > eL - H * 0.2 && tg.x < eR + H * 0.2) goX = tg.x - eL < eR - tg.x ? eL - H : eR + H;
                want = Math.sign(goX - me.x) * (Math.abs(goX - me.x) > H * 3 ? 7 : 4) * H;
                me.drop = true;
                me.dropTo = goX === tg.x ? { x: tg.x, y: tg.s.y } : null;
              } else {
                shootRope(tg.s, tg.x);
                break;
              }
              if (chase && dist < 440 && (shoot || dist < H * 9)) shoot = true;
            }
            // stuck (blocked by a wall of letters, etc.): rope out
            if (Math.abs(want) > 0) {
              me.stuck = Math.abs(me.x - me.lastX) < 0.15 * H * dt * 60 ? me.stuck + dt : 0;
              if (me.stuck > 1.2 && tg) {
                me.stuck = 0;
                shootRope(tg.s, tg.x);
                break;
              }
            } else me.stuck = 0;
          } else if (mode === "tour") {
            // tour step with nowhere to go yet: stay put and present
            me.idle = 0;
            if (me.state === "sit") setState("stand");
          } else {
            // nobody around: wander, look about, sit down eventually
            me.idle += dt;
            me.wanderT -= dt;
            if (me.wanderT <= 0 && me.state !== "sit") {
              me.wanderT = 3 + Math.random() * 5;
              const r = me.gEl?.rect;
              const lo = r ? r.left + Math.min(...me.gEl!.local.map((s) => s.x1)) : me.x - 3 * H;
              const hi = r ? r.left + Math.max(...me.gEl!.local.map((s) => s.x2)) : me.x + 3 * H;
              me.wanderX = Math.random() < 0.65 ? clamp(me.x + (Math.random() - 0.5) * 8 * H, lo + H * 0.3, hi - H * 0.3) : null;
            }
            if (me.wanderX !== null && me.state !== "sit") {
              const dx = me.wanderX - me.x;
              if (Math.abs(dx) > H * 0.3) want = Math.sign(dx) * 2.4 * H;
              else me.wanderX = null;
            }
            if (me.idle > 9 && me.state === "stand" && me.wanderX === null) setState("sit");
          }

          // shooting
          const aimTo = Math.atan2(pointer.y - (me.y - H * 0.75), pointer.x - me.x);
          if (shoot && me.state !== "sit") {
            want = 0;
            me.f = pointer.x >= me.x ? 1 : -1;
            me.aimAmt = Math.min(1, me.aimAmt + dt * 6);
            if (me.burst <= 0 && me.cool <= 0 && me.aimAmt > 0.85) {
              me.burst = me.angry > 0 ? 5 : 3;
              me.burstT = 0;
            }
          } else me.aimAmt = Math.max(0, me.aimAmt - dt * 4);
          me.aim = aimTo;
          if (me.burst > 0) {
            me.burstT -= dt;
            if (me.burstT <= 0) {
              fire();
              me.burst--;
              me.burstT = me.angry > 0 ? 0.09 : 0.13;
              if (me.burst === 0) me.cool = me.angry > 0 ? 0.7 : 1.5 + Math.random() * 0.8;
            }
          }

          // accelerate toward the wanted speed
          const acc = (want === 0 ? 30 : 22) * H;
          const dv = want - me.vx;
          me.vx += clamp(dv, -acc * dt, acc * dt);
          if (Math.abs(me.vx) > 0.4 * H && me.aimAmt < 0.3) me.f = Math.sign(me.vx);
          else if (me.pointAt && me.pointK > 0.2 && Math.abs(me.pointAt.x - me.x) > 2) me.f = Math.sign(me.pointAt.x - me.x);
          me.lastX = me.x;

          // move along the ground, stepping over letter tops
          if (Math.abs(me.vx) > 0.01) {
            const nx = me.x + me.vx * dt;
            const ahead = groundAt(nx + Math.sign(me.vx) * H * 0.12, me.y, H * 0.45, H * 0.6);
            if (ahead) {
              me.x = nx;
              me.y = ahead.y;
              attach(ahead);
            } else {
              // edge or a tall step: is there something to hop onto ahead?
              if (me.drop && me.dropTo && Math.abs(me.dropTo.x - me.x) > H * 0.8 && (me.dropTo.x - me.x) * me.vx > 0) {
                // his mark is further out than the edge: leap to it instead of stepping off
                startJump(me.dropTo.x, me.dropTo.y, 0.35);
                break;
              }
              if (me.drop) {
                me.x = nx;
                me.ground = null;
                me.fallFrom = me.y;
                me.vy = 0;
                setState("air");
                break;
              }
              const tall = groundAt(nx + Math.sign(me.vx) * H * 0.3, me.y, H * 3, -H * 0.4);
              if (tall) {
                startJump(nx + Math.sign(me.vx) * H * 0.9, tall.y, 0.4);
                break;
              }
              let hop: WSeg | null = null;
              for (let k = 1; k <= 12 && !hop; k++) {
                hop = groundAt(me.x + Math.sign(me.vx) * k * H * 0.4, me.y, H * 1.6, H * 1.6);
              }
              if (hop && (going || me.wanderX !== null)) {
                const lx = Math.sign(me.vx) > 0 ? hop.x1 + H * 0.5 : hop.x2 - H * 0.5;
                startJump(clamp(lx, hop.x1, hop.x2), hop.y, 0.5);
                break;
              }
              if (!going) {
                // idle and at an edge: turn back
                me.vx = 0;
                me.wanderX = null;
              } else {
                // walk off the edge
                me.x = nx;
                me.ground = null;
                me.fallFrom = me.y;
                setState("air");
                break;
              }
            }
          }
          me.speed = Math.abs(me.vx);
          if (me.state !== "land" && me.state !== "sit") setState(me.speed > 0.5 * H ? "run" : "stand");
          if (me.state === "land" && me.t > 0.16) setState("stand");
          me.phase += (me.speed * lerp(0.6, 0.4, clamp(me.speed / (10 * H), 0, 1))) / (lerp(0.42, 0.95, clamp(me.speed / (10 * H), 0, 1)) * H) * dt;
          break;
        }

        case "crouch": {
          me.vx *= 0.7;
          if (me.t > 0.09) launch();
          break;
        }

        case "air":
        case "tumble": {
          const y0 = me.y;
          me.vy += g * dt;
          me.vy = Math.min(me.vy, 30 * H);
          if (me.state === "air" && active && !me.flip) {
            // a little air control toward the target
            const tg = pickTarget(pointer.x, pointer.y);
            if (tg) me.vx += clamp(tg.x - me.x, -1, 1) * 2 * H * dt;
          }
          if (me.state === "air" && !me.flip && mode === "tour" && tourGoal && me.vy > 0 && tourGoal.s.y > me.y) {
            // dropping down to his next mark: steer onto it
            me.vx += clamp(clamp((tourGoal.x - me.x) * 6, -7 * H, 7 * H) - me.vx, -45 * H * dt, 45 * H * dt);
          }
          me.x += me.vx * dt;
          me.y += me.vy * dt;
          if (me.state === "tumble") me.rot += me.spin * dt;
          if (me.flip) {
            me.flipT += dt;
            me.rot = -me.f * Math.PI * 2 * smooth(clamp(me.flipT / me.flipDur, 0, 1));
          }
          if (me.vy > 0) {
            const s = landOn(me.x, y0, me.y);
            if (s) {
              me.y = s.y;
              attach(s);
              const drop = s.y - me.fallFrom;
              if (me.state === "tumble") {
                if (me.vy > 9 * H && Math.abs(me.vy) > 0) {
                  // bounce once
                  me.vy = -me.vy * 0.28;
                  me.vx *= 0.55;
                  me.spin *= 0.5;
                  me.y -= 1;
                  me.ground = null;
                  me.fallFrom = me.y;
                } else {
                  me.vx = 0;
                  me.vy = 0;
                  me.rot = 0;
                  setState("down");
                }
              } else {
                me.flip = 0;
                me.rot = 0;
                me.vy = 0;
                me.vx *= 0.35;
                me.landSquash = drop > H * 4 ? 0.28 : 0.16;
                setState("land");
              }
            }
          }
          break;
        }

        case "grapple": {
          const a = ropeAnchor();
          if (!a || !me.rope) {
            me.rope = null;
            me.fallFrom = me.y;
            setState("air");
            break;
          }
          const hand = { x: me.x, y: me.y - H * 0.98 };
          const dx = a.x - hand.x;
          const dy = a.y - hand.y;
          const d = Math.hypot(dx, dy) || 1;
          if (me.rope.shot < 1) {
            // the hook is still flying
            me.rope.shot = Math.min(1, me.rope.shot + dt / Math.max(0.08, d / 2400));
            me.vy += g * dt;
            me.x += me.vx * dt;
            me.y += me.vy * dt;
            if (me.rope.shot >= 1) me.rope.len = d;
            break;
          }
          // reel in and swing
          me.rope.len = Math.max(H * 0.4, me.rope.len - 15 * H * dt);
          me.vy += g * dt;
          me.x += me.vx * dt;
          me.y += me.vy * dt;
          const h2 = { x: me.x, y: me.y - H * 0.98 };
          const ex = h2.x - a.x;
          const ey = h2.y - a.y;
          const el = Math.hypot(ex, ey) || 1;
          if (el > me.rope.len) {
            const nx = ex / el;
            const ny = ey / el;
            me.x = a.x + nx * me.rope.len;
            me.y = a.y + ny * me.rope.len + H * 0.98;
            const vr = me.vx * nx + me.vy * ny;
            if (vr > 0) {
              me.vx -= vr * nx;
              me.vy -= vr * ny;
            }
          }
          me.vx *= 1 - 0.6 * dt;
          if (Math.abs(me.vx) > 0.5 * H) me.f = Math.sign(me.vx);
          // close enough: let go with a pop so he lands on top
          if (el < H * 1.25 || me.t > 2.6) {
            me.vy = -Math.sqrt(2 * g * (Math.max(0, me.y - a.y) + H * 0.6));
            me.vx = clamp(a.x - me.x, -1, 1) * 2 * H + me.vx * 0.2;
            me.rope = null;
            me.fallFrom = me.y;
            setState("air");
          }
          break;
        }

        case "down": {
          me.vx *= 0.85;
          if (me.t > 0.75) setState("getup");
          break;
        }
        case "getup": {
          if (me.t > 0.5) {
            setState("stand");
            me.cool = 0.25; // shoots back sooner
          }
          break;
        }
      }
    };

    /* ── posing ──────────────────────────────────────────────────────────────── */
    const L = () => ({
      hip: 0.47 * H,
      torso: 0.31 * H,
      neck: 0.05 * H,
      headR: 0.085 * H,
      th: 0.245 * H,
      sh: 0.245 * H,
      ua: 0.165 * H,
      fa: 0.155 * H,
    });

    let lastPoint: V = { x: 0, y: 0 };
    const computePose = (): Pose => {
      const l = L();
      const f = me.f;
      const X = me.x;
      const Y = me.y; // ground
      const st = me.state;
      const tt = now;
      const P = (dx: number, up: number): V => ({ x: X + f * dx, y: Y - up });
      const dir = (ang: number, len: number, from: V): V => ({ x: from.x + Math.cos(ang) * len, y: from.y + Math.sin(ang) * len });
      // angle helpers in screen space: down = PI/2; "forward" means toward f
      const fwd = (a: number) => (f > 0 ? a : Math.PI - a); // mirror an angle measured for f=+1

      let hip: V;
      let sh: V;
      let head: V;
      let fL: V;
      let fR: V;
      let lean = 0;

      const sp = clamp(me.speed / (10 * H), 0, 1);
      const moving = st === "run" ? clamp(me.speed / (1.2 * H), 0, 1) : 0;

      if (st === "stand" || st === "run" || st === "land" || st === "crouch") {
        const S = lerp(0.42, 0.95, sp) * H;
        const stanceF = lerp(0.6, 0.4, sp);
        const lift = lerp(0.1, 0.26, sp) * H;
        const feet: V[] = [];
        for (let i = 0; i < 2; i++) {
          const u = frac(me.phase + i * 0.5);
          let fx: number;
          let fy = 0;
          if (u < stanceF) fx = S / 2 - S * (u / stanceF);
          else {
            const s2 = (u - stanceF) / (1 - stanceF);
            fx = -S / 2 + S * smooth(s2);
            fy = lift * Math.sin(Math.PI * s2) * (s2 < 0.5 ? 1 : 0.8);
          }
          const standX = (i === 0 ? 0.1 : -0.09) * H;
          fx = lerp(standX, fx, moving);
          fy *= moving;
          const wx = X + f * fx;
          const gs = groundAt(wx, Y, H * 0.45, H * 0.45);
          const gy = gs ? gs.y : Y;
          feet.push({ x: wx, y: gy - fy });
        }
        fL = feet[0];
        fR = feet[1];
        let hipUp = l.hip * lerp(1, 0.93, sp);
        hipUp -= moving * lerp(0.015, 0.05, sp) * H * (0.5 + 0.5 * Math.cos(4 * Math.PI * me.phase));
        const breath = (1 - moving) * Math.sin(tt * 2.2) * 0.008 * H;
        if (st === "crouch") hipUp -= 0.14 * H;
        if (me.landSquash > 0) hipUp -= 0.14 * H * (me.landSquash / 0.16);
        if (me.aimAmt > 0) hipUp -= 0.02 * H * me.aimAmt;
        // keep the hip over the lower foot on uneven letters
        const lowFoot = Math.max(fL.y, fR.y);
        const hipY = Math.min(Y, lowFoot) - hipUp + (lowFoot - Y) * 0.3;
        hip = { x: X - f * moving * 0.03 * H, y: hipY };
        lean = moving * lerp(0.08, 0.32, sp) + (st === "crouch" ? 0.35 : 0) - me.kick * 0.08 + (me.landSquash > 0 ? 0.25 : 0);
        lean += me.extraLean + me.bow * 0.95 - (me.present >= 0 ? 0.1 * me.pointK : 0);
        sh = { x: hip.x + f * Math.sin(lean) * l.torso, y: hip.y - Math.cos(lean) * l.torso - breath };
        const headLean = lean * 0.6 + (me.aimAmt > 0 ? 0 : 0);
        head = { x: sh.x + f * Math.sin(headLean) * (l.neck + l.headR), y: sh.y - Math.cos(headLean) * (l.neck + l.headR) };
        if (st === "stand" && me.idle > 2.5 && me.aimAmt < 0.1) {
          // looking around
          head.x += f * Math.sin(tt * 0.9) * 0.02 * H;
        }
      } else if (st === "sit") {
        hip = P(-0.02 * H, 0.04 * H);
        fL = P(0.3 * H, 0);
        fR = P(0.24 * H, 0);
        lean = 0.12 + Math.sin(tt * 1.6) * 0.03;
        sh = { x: hip.x + f * Math.sin(lean) * l.torso, y: hip.y - Math.cos(lean) * l.torso };
        head = { x: sh.x + f * Math.sin(lean) * (l.neck + l.headR), y: sh.y - Math.cos(lean) * (l.neck + l.headR) };
      } else if (st === "grapple") {
        // hanging from the rope: hand up, body below
        const a = ropeAnchor();
        hip = P(0, l.hip);
        const swing = clamp(me.vx / (12 * H), -1, 1);
        fL = { x: hip.x - f * 0.05 * H - swing * 0.1 * H, y: hip.y + 0.42 * H };
        fR = { x: hip.x + f * 0.1 * H - swing * 0.12 * H, y: hip.y + 0.36 * H };
        sh = { x: hip.x + swing * 0.04 * H, y: hip.y - l.torso };
        head = { x: sh.x + f * 0.03 * H, y: sh.y - (l.neck + l.headR) };
        void a;
      } else {
        // airborne / tumbling: legs tucked when rising, reaching when falling
        const rising = clamp(-me.vy / (8 * H), 0, 1);
        const falling = clamp(me.vy / (10 * H), 0, 1);
        hip = P(0, l.hip);
        const tuck = me.flip ? 1 : me.state === "tumble" ? 0.6 + 0.4 * Math.sin(tt * 17) : rising * 0.85;
        fL = { x: hip.x + f * lerp(0.08, 0.1, tuck) * H, y: hip.y + lerp(0.47, 0.2, tuck) * H };
        fR = { x: hip.x - f * lerp(0.06, -0.04, tuck) * H, y: hip.y + lerp(0.45, 0.26, tuck) * H - falling * 0.03 * H };
        if (me.state === "tumble") {
          fL.x += Math.sin(tt * 23) * 0.08 * H;
          fR.x += Math.cos(tt * 19) * 0.08 * H;
        }
        lean = me.flip ? 0.3 : 0.05 + rising * 0.12;
        sh = { x: hip.x + f * Math.sin(lean) * l.torso, y: hip.y - Math.cos(lean) * l.torso };
        head = { x: sh.x + f * Math.sin(lean) * (l.neck + l.headR), y: sh.y - Math.cos(lean) * (l.neck + l.headR) };
      }

      // legs (knees forward)
      const kneeBend = -f;
      const legL = ik(hip, fL, l.th, l.sh, kneeBend);
      const legR = ik(hip, fR, l.th, l.sh, kneeBend);

      // arms
      let eL: V;
      let hL: V;
      let eR: V;
      let hR: V;
      const elbowBend = f;
      if (st === "grapple") {
        const a = ropeAnchor() || { x: sh.x, y: sh.y - H };
        const ang = Math.atan2(a.y - sh.y, a.x - sh.x);
        const reach = me.rope && me.rope.shot >= 1 ? 0.98 : 0.9;
        const hand = dir(ang, (l.ua + l.fa) * reach, sh);
        const r = ik(sh, hand, l.ua, l.fa, elbowBend);
        eL = r.j;
        hL = r.e;
        const other = dir(fwd(Math.PI * 0.15), (l.ua + l.fa) * 0.85, sh);
        const r2 = ik(sh, other, l.ua, l.fa, -elbowBend);
        eR = r2.j;
        hR = r2.e;
        gunHand = hR;
        gunDir = { x: f, y: 0.2 };
      } else if (st === "stand" || st === "run" || st === "land" || st === "crouch") {
        // swing arms against the legs, bend more when running
        const swingA = moving * lerp(0.45, 1.1, sp);
        const bend = lerp(0.25, 1.6, moving * (0.4 + 0.6 * sp));
        const arm = (i: number): { e: V; h: V } => {
          const s = Math.sin(2 * Math.PI * (me.phase + i * 0.5)) * swingA + (1 - moving) * (i > 0.25 ? 0.22 : -0.16);
          const up = fwd(Math.PI / 2 - s * 1) as number; // pendulum around straight down
          const upA = f > 0 ? Math.PI / 2 - s : Math.PI / 2 + s;
          const e = dir(upA, l.ua, sh);
          const foreA = f > 0 ? upA - bend : upA + bend;
          void up;
          return { e, h: dir(foreA, l.fa, e) };
        };
        const a0 = arm(0.5);
        const a1 = arm(0);
        eL = a0.e;
        hL = a0.h;
        eR = a1.e;
        hR = a1.h;
        if (st === "crouch") {
          // arms back to swing up
          eL = dir(fwd(Math.PI * 0.72), l.ua, sh);
          hL = dir(fwd(Math.PI * 0.8), l.fa, eL);
          eR = dir(fwd(Math.PI * 0.7), l.ua, sh);
          hR = dir(fwd(Math.PI * 0.78), l.fa, eR);
        }
        // aiming: both hands out toward the pointer
        if (me.aimAmt > 0) {
          const k = smooth(me.aimAmt);
          const aimA = me.aim - (f > 0 ? 1 : -1) * me.kick * 0.35;
          const tgt = dir(aimA, (l.ua + l.fa) * 0.96, sh);
          const r = ik(sh, tgt, l.ua, l.fa, elbowBend);
          const tgt2 = dir(aimA, (l.ua + l.fa) * 0.78, sh);
          const r2 = ik(sh, tgt2, l.ua, l.fa, elbowBend);
          const mix = (p: V, q: V): V => ({ x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k) });
          eR = mix(eR, r.j);
          hR = mix(hR, r.e);
          eL = mix(eL, r2.j);
          hL = mix(hL, r2.e);
          head.x += Math.cos(aimA) * 0.02 * H * k;
          head.y += Math.sin(aimA) * 0.02 * H * k;
        }
        if (me.pointK > 0.01 && me.aimAmt < 0.1) {
          const k = smooth(me.pointK);
          const mix = (p: V, q: V): V => ({ x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k) });
          const pt = me.pointAt || lastPoint;
          let a = Math.atan2(pt.y - sh.y, pt.x - sh.x);
          const upOut = f > 0 ? -Math.PI * 0.36 : -Math.PI * 0.64;
          if (me.present >= 0) {
            // both arms thrown up wide, then one sweeps down onto the star of the show
            const sw = smooth(clamp((me.present - 0.7) / 0.7, 0, 1));
            let d = a - upOut;
            while (d > Math.PI) d -= Math.PI * 2;
            while (d < -Math.PI) d += Math.PI * 2;
            a = upOut + d * sw;
          }
          const r = ik(sh, dir(a, (l.ua + l.fa) * 0.985, sh), l.ua, l.fa, elbowBend);
          eR = mix(eR, r.j);
          hR = mix(hR, r.e);
          if (me.present >= 0) {
            const sw = smooth(clamp((me.present - 0.7) / 0.7, 0, 1));
            const wide = dir(f > 0 ? -Math.PI * 0.68 : -Math.PI * 0.32, (l.ua + l.fa) * 0.98, sh);
            const hipHand = { x: hip.x - f * 0.03 * H, y: hip.y - 0.04 * H };
            const t2 = { x: lerp(wide.x, hipHand.x, sw), y: lerp(wide.y, hipHand.y, sw) };
            const r2 = ik(sh, t2, l.ua, l.fa, f);
            eL = mix(eL, r2.j);
            hL = mix(hL, r2.e);
          }
          head.y -= 0.01 * H * k;
        }
        if (mode === "hostage") {
          // both hands on the stolen cursor
          const c = cursorAt();
          const r = ik(sh, { x: c.x + 1, y: c.y + 3 }, l.ua, l.fa, elbowBend);
          const r2 = ik(sh, { x: c.x + 2, y: c.y + H * 0.22 }, l.ua, l.fa, elbowBend);
          eR = r.j;
          hR = r.e;
          eL = r2.j;
          hL = r2.e;
        }
        gunHand = hR;
        gunDir = me.aimAmt > 0.2 ? { x: Math.cos(me.aim), y: Math.sin(me.aim) } : norm({ x: hR.x - eR.x, y: hR.y - eR.y });
      } else if (st === "sit") {
        eL = dir(fwd(Math.PI * 0.3), l.ua, sh);
        hL = dir(fwd(Math.PI * 0.05), l.fa, eL);
        eR = dir(fwd(Math.PI * 0.38), l.ua, sh);
        hR = dir(fwd(Math.PI * 0.12), l.fa, eR);
        gunHand = hR;
        gunDir = { x: f, y: 0.3 };
      } else {
        const fl = me.state === "tumble" ? 1 : 0.4;
        eL = dir(fwd(-Math.PI * 0.15 + Math.sin(tt * 14) * 0.5 * fl), l.ua, sh);
        hL = dir(fwd(-Math.PI * 0.35 + Math.sin(tt * 16) * 0.6 * fl), l.fa, eL);
        eR = dir(fwd(-Math.PI * 0.85 + Math.cos(tt * 13) * 0.5 * fl), l.ua, sh);
        hR = dir(fwd(-Math.PI * 0.7 + Math.cos(tt * 15) * 0.6 * fl), l.fa, eR);
        if (me.flip) {
          eL = dir(fwd(Math.PI * 0.2), l.ua, sh);
          hL = dir(fwd(Math.PI * 0.45), l.fa, eL);
          eR = dir(fwd(Math.PI * 0.25), l.ua, sh);
          hR = dir(fwd(Math.PI * 0.5), l.fa, eR);
        }
        gunHand = hR;
        gunDir = norm({ x: hR.x - eR.x, y: hR.y - eR.y });
      }

      let p: Pose = { hip, sh, head, kL: legL.j, fL: legL.e, kR: legR.j, fR: legR.e, eL, hL, eR, hR };

      // lying down / getting up / spinning: rotate the whole figure
      if (st === "down" || st === "getup") {
        const side = -me.f;
        const k = st === "getup" ? 1 - smooth(clamp(me.t / 0.5, 0, 1)) : 1;
        const ang = side * (Math.PI / 2) * k;
        // pose: a bit curled, then rises through a crouch
        const piv = { x: X, y: Y };
        p = rotatePose(crouchPose(l, X, Y, f, st === "getup" ? me.t / 0.5 : 0, tt), piv, ang);
        // lift so he lies on the surface rather than through it
        const lowest = Math.max(...JOINTS.map((j) => p[j].y));
        const shift = lowest - Y + 0.02 * H;
        for (const j of JOINTS) p[j] = { x: p[j].x, y: p[j].y - shift * k };
        gunHand = p.hR;
        gunDir = norm({ x: p.hR.x - p.eR.x, y: p.hR.y - p.eR.y });
      } else if (me.rot) {
        p = rotatePose(p, { x: hip.x, y: hip.y - 0.1 * H }, me.rot);
        gunHand = p.hR;
        gunDir = norm({ x: p.hR.x - p.eR.x, y: p.hR.y - p.eR.y });
      } else if (st === "grapple") {
        // tilt the body along the rope
        const a = ropeAnchor();
        if (a && me.rope && me.rope.shot >= 1) {
          const ang = clamp(Math.atan2(a.x - p.hL.x, -(a.y - p.hL.y)) * 0.7, -0.6, 0.6);
          p = rotatePose(p, p.hL, ang);
        }
        gunHand = p.hR;
      }
      return p;
    };

    function norm(v: V): V {
      const d = Math.hypot(v.x, v.y) || 1;
      return { x: v.x / d, y: v.y / d };
    }
    function rotatePose(p: Pose, c: V, a: number): Pose {
      const cs = Math.cos(a);
      const sn = Math.sin(a);
      const o = {} as Pose;
      for (const j of JOINTS) {
        const dx = p[j].x - c.x;
        const dy = p[j].y - c.y;
        o[j] = { x: c.x + dx * cs - dy * sn, y: c.y + dx * sn + dy * cs };
      }
      return o;
    }
    function crouchPose(l: ReturnType<typeof L>, X: number, Y: number, f: number, rise: number, tt: number): Pose {
      // a loose, slightly curled body for lying down; straightens as he rises
      const r = clamp(rise, 0, 1);
      const hip = { x: X, y: Y - lerp(0.3, 0.42, r) * H };
      const sh = { x: hip.x + f * lerp(0.05, 0.1, r) * H, y: hip.y - l.torso };
      const head = { x: sh.x + f * 0.03 * H, y: sh.y - (l.neck + l.headR) };
      const fL = { x: X + f * 0.12 * H, y: Y };
      const fR = { x: X - f * 0.04 * H, y: Y };
      const kL = ik(hip, fL, l.th, l.sh, -f).j;
      const kR = ik(hip, fR, l.th, l.sh, -f).j;
      const twitch = Math.sin(tt * 3) * 0.05;
      const eL = { x: sh.x + f * 0.1 * H, y: sh.y + 0.12 * H };
      const hL = { x: eL.x + f * 0.12 * H, y: eL.y + 0.05 * H + twitch * H };
      const eR = { x: sh.x - f * 0.05 * H, y: sh.y + 0.15 * H };
      const hR = { x: eR.x + f * 0.06 * H, y: eR.y + 0.13 * H };
      return { hip, sh, head, kL, fL, kR, fR, eL, hL, eR, hR };
    }

    /* ── drawing ─────────────────────────────────────────────────────────────── */
    const SUIT = "#0b0b0c";
    const ears = (p: Pose, r: number) => {
      // two tall pointed ears on the cowl, along the head's own up direction
      const u = norm({ x: p.head.x - p.sh.x, y: p.head.y - p.sh.y });
      const ax = { x: -u.y, y: u.x };
      const R = r * 1.12;
      const h = r * 1.55 * me.suit;
      ctx.beginPath();
      for (const o of [-1, 1]) {
        const base = (k: number): V => ({ x: p.head.x + ax.x * R * k * o + u.x * R * Math.sqrt(Math.max(0, 1 - k * k)), y: p.head.y + ax.y * R * k * o + u.y * R * Math.sqrt(Math.max(0, 1 - k * k)) });
        const b1 = base(0.15);
        const b2 = base(0.92);
        const tip = { x: p.head.x + ax.x * R * 0.75 * o + u.x * (R + h), y: p.head.y + ax.y * R * 0.75 * o + u.y * (R + h) };
        ctx.moveTo(b1.x, b1.y);
        ctx.lineTo(tip.x, tip.y);
        ctx.lineTo(b2.x, b2.y);
        ctx.closePath();
      }
    };
    const draw = (p: Pose) => {
      const armed = mode === "angry" && me.aimAmt > 0.02;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);
      const lw = Math.max(1.3, H * 0.075);
      const l = L();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // rope
      const a = ropeAnchor();
      if (me.state === "grapple" && a && me.rope) {
        const s = me.rope.shot;
        const hx = p.hL.x;
        const hy = p.hL.y;
        const ex = lerp(hx, a.x, s);
        const ey = lerp(hy, a.y, s);
        ctx.strokeStyle = HALO;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        if (s < 1) {
          // a little wobble while the hook flies
          const mx = (hx + ex) / 2 + Math.sin(now * 40) * 2;
          const my = (hy + ey) / 2 + Math.cos(now * 40) * 2;
          ctx.quadraticCurveTo(mx, my, ex, ey);
        } else ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.fillStyle = RED;
        ctx.beginPath();
        ctx.arc(ex, ey, Math.max(1.2, H * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }

      // night suit: the cape goes behind everything
      if (me.suit > 0.02) {
        const k = me.suit;
        const back = -me.f;
        const blow = clamp((-me.vx * me.f) / (10 * H), -1, 0.2);
        const len = H * 0.6 * k;
        const wv = Math.sin(now * 5) * H * 0.035;
        const wv2 = Math.sin(now * 5 + 1.3) * H * 0.05;
        const ux = p.sh.x - p.hip.x;
        const uy = p.sh.y - p.hip.y;
        const ul = Math.hypot(ux, uy) || 1;
        const dn = { x: -ux / ul, y: -uy / ul }; // down along the body
        const at = (along: number, out: number): V => ({
          x: p.sh.x + dn.x * along + back * out,
          y: p.sh.y + dn.y * along + Math.max(0, -blow) * -along * 0.55,
        });
        const c1 = at(len * 0.5, H * 0.24 - blow * H * 0.3 + wv);
        const tipB = at(len, H * 0.38 - blow * H * 0.5 + wv2);
        const mid = at(len * 0.9, H * 0.2 - blow * H * 0.3);
        const tipA = at(len * 0.98, H * 0.02 - blow * H * 0.12);
        const cape = () => {
          ctx.beginPath();
          ctx.moveTo(p.sh.x + me.f * H * 0.03, p.sh.y - H * 0.02);
          ctx.quadraticCurveTo(c1.x, c1.y, tipB.x, tipB.y);
          ctx.quadraticCurveTo(mid.x, mid.y - H * 0.06, (tipA.x + tipB.x) / 2, (tipA.y + tipB.y) / 2 - H * 0.02);
          ctx.quadraticCurveTo(mid.x, mid.y - H * 0.05, tipA.x, tipA.y);
          ctx.closePath();
        };
        cape();
        ctx.strokeStyle = HALO;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = SUIT;
        ctx.fill();
      }

      const limbs: [V, V, V][] = [
        [p.hip, p.kR, p.fR],
        [p.sh, p.eR, p.hR],
        [p.hip, p.sh, p.sh],
        [p.hip, p.kL, p.fL],
        [p.sh, p.eL, p.hL],
      ];
      const path = () => {
        ctx.beginPath();
        for (const [a0, b, c] of limbs) {
          ctx.moveTo(a0.x, a0.y);
          ctx.lineTo(b.x, b.y);
          ctx.lineTo(c.x, c.y);
        }
        // neck
        const hd = norm({ x: p.head.x - p.sh.x, y: p.head.y - p.sh.y });
        ctx.moveTo(p.sh.x, p.sh.y);
        ctx.lineTo(p.head.x - hd.x * l.headR, p.head.y - hd.y * l.headR);
      };
      // gun
      const gl = H * 0.2;
      const gt = { x: gunHand.x + gunDir.x * gl, y: gunHand.y + gunDir.y * gl };

      // halo first so he reads on dark sections too
      ctx.strokeStyle = HALO;
      ctx.lineWidth = lw + 2;
      path();
      if (armed) {
        ctx.moveTo(gunHand.x, gunHand.y);
        ctx.lineTo(gt.x, gt.y);
      }
      ctx.stroke();
      if (me.suit > 0.02) {
        ears(p, l.headR);
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = HALO;
      ctx.beginPath();
      ctx.arc(p.head.x, p.head.y, l.headR + 1, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = me.suit > 0.02 ? SUIT : INK;
      ctx.lineWidth = lw;
      path();
      ctx.stroke();
      if (armed) {
        ctx.lineWidth = lw * 1.35;
        ctx.beginPath();
        ctx.moveTo(gunHand.x, gunHand.y);
        ctx.lineTo(gt.x, gt.y);
        ctx.stroke();
      }
      const suited = me.suit > 0.02;
      ctx.fillStyle = suited ? SUIT : INK;
      ctx.beginPath();
      ctx.arc(p.head.x, p.head.y, l.headR * (suited ? 1.12 : 1), 0, Math.PI * 2);
      ctx.fill();
      if (suited) {
        ears(p, l.headR);
        ctx.fill();
        // two pale slits for eyes
        const hd = norm({ x: p.head.x - p.sh.x, y: p.head.y - p.sh.y });
        const rx = { x: -hd.y, y: hd.x }; // across the face
        ctx.strokeStyle = "#f3efe9";
        ctx.lineWidth = Math.max(0.8, H * 0.035);
        ctx.beginPath();
        for (const o of [0.15, 0.75]) {
          const cx = p.head.x + rx.x * me.f * l.headR * o;
          const cy = p.head.y + rx.y * me.f * l.headR * o;
          ctx.moveTo(cx - rx.x * l.headR * 0.18, cy - rx.y * l.headR * 0.18);
          ctx.lineTo(cx + rx.x * l.headR * 0.18, cy + rx.y * l.headR * 0.18);
        }
        ctx.stroke();
      }

      // the stolen cursor
      if (mode === "hostage" && !hostage.touch) {
        ctx.save();
        ctx.translate(p.hR.x - 2, p.hR.y - 5); // in his fist, however hard you pull
        ctx.rotate(clamp(hostage.tx / H, -0.5, 0.5));
        ctx.beginPath();
        for (const [x, y] of [[0, 0], [0, 16], [3.8, 12.4], [6.6, 18.4], [9, 17.3], [6.3, 11.4], [11.4, 11.4]]) ctx.lineTo(x, y);
        ctx.closePath();
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }

      // angry mark
      if (me.angry > 0 && me.state !== "down" && !bubble.classList.contains("is-on")) {
        ctx.fillStyle = RED;
        ctx.font = `700 ${Math.max(9, H * 0.42)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        const bob = Math.sin(now * 12) * 1.5;
        ctx.fillText("!", p.head.x + me.f * H * 0.05, p.head.y - l.headR - H * 0.12 + bob);
      }

      // bullets
      ctx.strokeStyle = RED;
      ctx.lineWidth = Math.max(1.2, H * 0.06);
      for (const b of bullets) {
        const sp = Math.hypot(b.vx, b.vy) || 1;
        const tl = Math.min(H * 0.5, 14);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - (b.vx / sp) * tl, b.y - (b.vy / sp) * tl);
        ctx.stroke();
      }
      // sparks
      for (const s of sparks) {
        const k = s.life / s.max;
        if (s.smoke) {
          ctx.fillStyle = `rgba(30,29,32,${k * 0.55})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, H * (0.1 + (1 - k) * 0.22), 0, Math.PI * 2);
          ctx.fill();
        } else if (s.ring) {
          ctx.fillStyle = `rgba(255,140,40,${k})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, Math.max(1.5, H * 0.09) * (1.4 - k * 0.4), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(237,29,4,${k})`;
          ctx.fillRect(s.x - 1, s.y - 1, 2, 2);
        }
      }
    };

    /* ── loop ────────────────────────────────────────────────────────────────── */
    let raf = 0;
    let last = performance.now();
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dtAll = Math.min(0.05, (t - last) / 1000);
      last = t;
      now = t / 1000;
      if (needRefresh || t - lastRefresh > 900) refresh();
      updateSegs();
      if (me.born) {
        holdTour = Math.max(0, holdTour - dtAll);
        if (tourDone && !greeted && me.state === "stand") {
          greeted = true;
          say("Welcome back.", 2.2);
        }
        if (holdTour <= 0) tickTour(dtAll);
        tickHostage(dtAll);
        tickAngry(dtAll);
      }
      if (me.present >= 0) me.present += dtAll;
      if (me.pointAt) lastPoint = me.pointAt;
      const settled = me.state === "stand" || me.state === "land";
      me.pointK = clamp(me.pointK + (me.pointAt && settled ? 5 : -6) * dtAll, 0, 1);
      if (!(tourPhase === "talk" && mode === "tour" && TOUR[tourI].present)) me.bow = Math.max(0, me.bow - dtAll * 2.2);
      const suitOn = mode === "hostage" || mode === "angry";
      me.suit = clamp(me.suit + (suitOn ? 6 : -5) * dtAll, 0, 1);
      // fixed sub-steps keep landings exact at low frame rates
      let rem = dtAll;
      while (rem > 1e-4) {
        const d = Math.min(rem, 1 / 120);
        step(d);
        rem -= d;
      }
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        const d = Math.min(dtAll, b.life);
        b.x += b.vx * d;
        b.y += b.vy * d;
        b.life -= dtAll;
        if (b.life <= 0) {
          bullets.splice(i, 1);
          for (let k = 0; k < 5; k++) {
            const a = Math.random() * Math.PI * 2;
            const s = 60 + Math.random() * 120;
            sparks.push({ x: b.x, y: b.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.28, max: 0.28 });
          }
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dtAll;
        s.y += s.vy * dtAll;
        s.vy += (s.smoke ? -40 : 400) * dtAll;
        s.life -= dtAll;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      if (!me.born) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      const target = computePose();
      // ease toward the new pose (relative to the hip) so state changes never snap
      if (pose) {
        const k = 1 - Math.exp(-dtAll * 26);
        const n = {} as Pose;
        for (const j of JOINTS) {
          const px = pose[j].x - pose.hip.x;
          const py = pose[j].y - pose.hip.y;
          const tx = target[j].x - target.hip.x;
          const ty = target[j].y - target.hip.y;
          n[j] = { x: target.hip.x + lerp(px, tx, k), y: target.hip.y + lerp(py, ty, k) };
        }
        n.hip = target.hip;
        // feet planted on the ground must not slide: take them as computed while running
        if (me.state === "run" || me.state === "stand") {
          n.fL = target.fL;
          n.fR = target.fR;
          n.kL = target.kL;
          n.kR = target.kR;
        }
        pose = n;
      } else pose = target;
      draw(pose);
      tickBubble(pose);
    };

    resize();
    const onVis = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const onHash = () => {
      needRefresh = true;
    };
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true, capture: true });
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("hashchange", onHash);
    window.addEventListener("keydown", onKey);
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVis);
    document.fonts?.ready.then(() => {
      needRefresh = true;
    });
    // let the loader and the hero reveal finish before he drops in
    const startT = window.setTimeout(() => {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }, 1400);

    return () => {
      nearIO.disconnect();
      clearTimeout(startT);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown, { capture: true } as EventListenerOptions);
      window.removeEventListener("scroll", onScroll, { capture: true } as EventListenerOptions);
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("keydown", onKey);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <>
      <style>{STICK_CSS}</style>
      <canvas
        ref={ref}
        aria-hidden="true"
        className="lns-stick"
        style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", zIndex: 40, pointerEvents: "none" }}
      />
      {/* the bottom edge of the screen, as something to stand on */}
      <div ref={floorRef} aria-hidden="true" style={{ position: "fixed", left: 0, right: 0, bottom: 0, height: 3, pointerEvents: "none" }} />
      {/* while he holds the cursor: hides the real one and stops stray clicks */}
      <div ref={shieldRef} className="lns-sh" aria-hidden="true" />
      <div ref={bubbleRef} className="lns-sb" role="status">
        <span className="lns-sb__t" />
        <span className="lns-sb__btns" />
      </div>
    </>
  );
}

const STICK_CSS = `
.lns-sh{position:fixed;inset:0;z-index:55;display:none;cursor:none;touch-action:none}
.lns-sb{position:fixed;left:0;top:0;z-index:56;max-width:min(250px,calc(100vw - 16px));width:max-content;padding:9px 13px 10px;border-radius:14px;
  background:#292929;color:#f3efe9;font:600 14px/1.3 "LNS Numerals",Inter,system-ui,sans-serif;letter-spacing:.01em;
  box-shadow:0 0 0 1.5px rgba(216,213,206,.85),0 10px 24px -10px rgba(0,0,0,.45);pointer-events:none;opacity:0;visibility:hidden;transition:opacity .15s ease,visibility 0s .15s}
.lns-sb.is-on{opacity:1;visibility:visible;transition:opacity .15s ease}
.lns-sb::after{content:"";position:absolute;left:var(--tail,28px);bottom:-6px;width:12px;height:12px;margin-left:-6px;background:#292929;transform:rotate(45deg);border-radius:0 0 3px 0}
.lns-sb[data-side="right"]::after{left:0;bottom:auto;top:var(--tail-y,50%);margin-top:-6px}
.lns-sb[data-side="left"]::after{left:100%;bottom:auto;top:var(--tail-y,50%);margin-top:-6px}
.lns-sb__t{display:inline-block;position:relative;z-index:1}
.lns-sb__btns{position:relative;z-index:1}
.lns-sb.is-on .lns-sb__b{pointer-events:auto}
.lns-sb__b{display:inline-block;margin:5px 0 0;padding:3px 0;border:0;background:none;color:#ff6a47;font:600 12px/1.2 Inter,system-ui,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.lns-sb__btns:not(:empty){display:block}
.lns-sb__b:focus-visible{outline:2px solid #ff6a47;outline-offset:2px;border-radius:4px}
@media (max-width:640px){.lns-sb{font-size:13px}.lns-sb__b{padding:6px 0;font-size:13px}}
@media (prefers-reduced-motion:reduce){.lns-sb,.lns-sh{display:none!important}}
`;
