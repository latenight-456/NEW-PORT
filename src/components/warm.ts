import { useEffect, useState, useSyncExternalStore } from "react";

/* Late Night Studio: gets the work ready before anyone scrolls to it.
   1. The loading screen (LogoLoader.tsx) waits for every picture on the home page, every album cover and the videos in
      Selected work. Nothing on the page pops in after it lifts.
   2. After it lifts, the other videos on the page download in the background, in page order.
   3. Panels that play one film after another fetch the next film while the current one plays (warmVideo).
   Pictures inside a project and full films download when they are opened: all of them together are over 100 MB, which
   would keep phones on the loading screen for minutes and eat visitors' data.
   Videos come from this site itself (public/video). They are downloaded whole and kept in memory (blob URLs), so they
   start at once and never buffer, and it doesn't matter that this host can't send videos in parts (iPhones need that).
   If a download fails it is tried again, then fetched from jsDelivr (a mirror of the GitHub repo). jsDelivr is only the
   backup: it answers "too many requests" when a page asks for several videos at once. */

/* ===================== CONFIG: edit these ===================== */
export const LOADER_MAX_MS = 20000; // the loading screen never stays longer than this, even on a very slow connection
const VIDEO_LANES = 2; // videos downloading at once in the background
const MIRROR = "https://cdn.jsdelivr.net/gh/latenight-456/NEW-PORT@main/public"; // the backup host
/* =============================================================== */

const isVideo = (u: string) => /\.(mp4|webm|mov)(\?|#|$)/i.test(u);

/* ---------- videos: whole file in memory, shared by every player ---------- */
const blobs = new Map<string, string>();
const jobs = new Map<string, Promise<void>>();
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const grab = async (u: string) => {
  const r = await fetch(u);
  // a missing file can come back as the site's own page, so check that it really is a video
  if (!r.ok || !/^video|octet-stream/.test(r.headers.get("content-type") || "")) throw new Error(u + " " + r.status);
  return r.blob();
};
export function warmVideo(url: string): Promise<void> {
  if (!url || blobs.has(url)) return Promise.resolve();
  let job = jobs.get(url);
  if (!job) {
    job = grab(url)
      .catch(() => wait(1200).then(() => grab(url)))
      .catch(() => grab(MIRROR + url))
      .then((b) => {
        blobs.set(url, URL.createObjectURL(b));
        notify();
      })
      .catch(() => {
        jobs.delete(url); // the next time it's on screen it is tried again
      });
    jobs.set(url, job);
  }
  return job;
}

/* the in-memory copy, or undefined while it is still downloading */
export function useWarm(url: string): string | undefined {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => blobs.get(url),
    () => undefined
  );
}

/* for the players with sound: the in-memory copy if it's ready, otherwise it streams so nobody waits for the whole file.
   Safari only streams from a host that can send a video in parts, so it starts with the mirror. If one address fails the
   other is tried, then the whole file is downloaded. */
export function usePlayer(url: string) {
  const safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent) || /iPad|iPhone|iPod/.test(navigator.userAgent);
  const [step, setStep] = useState(0);
  const [ready] = useState(() => blobs.get(url)); // fixed when it opens, so a finished download never restarts it
  const warm = useWarm(url);
  useEffect(() => {
    if (step >= 2) warmVideo(url);
  }, [step, url]);
  const order = safari ? [MIRROR + url, url] : [url, MIRROR + url];
  return { src: ready || order[step] || warm, onError: () => setStep((s) => Math.min(2, s + 1)) };
}

/* ---------- pictures: downloaded and decoded, so <img> tags show them with no wait ---------- */
const pics = new Map<string, Promise<void>>();
const keep: HTMLImageElement[] = []; // keeps the downloaded files in the browser's memory cache
export function warmImage(url: string): Promise<void> {
  if (!url) return Promise.resolve();
  let job = pics.get(url);
  if (!job) {
    const im = new Image();
    im.src = url;
    keep.push(im);
    job = im.decode().catch(() => {});
    pics.set(url, job);
  }
  return job;
}

export const warm = (url: string) => (isVideo(url) ? warmVideo(url) : warmImage(url));

/* every picture (posters too) and every video inside an element, in page order.
   <video data-src> is how a LoopVideo that has not started yet says what it will play. */
export function mediaIn(root: ParentNode) {
  const pictures: string[] = [];
  const videos: string[] = [];
  root.querySelectorAll<HTMLElement>("img, video").forEach((el) => {
    const src = el.dataset.src || el.getAttribute("src");
    const poster = el.getAttribute("poster");
    if (poster) pictures.push(poster);
    if (src && !/^(data|blob):/.test(src)) (el.tagName === "VIDEO" ? videos : pictures).push(src);
  });
  return { pictures, videos };
}

/* waits for a list; onStep(done, total) after each one (for the counter) */
export async function warmAll(urls: string[], onStep?: (done: number, total: number) => void) {
  const list = [...new Set(urls)];
  let done = 0;
  onStep?.(0, list.length);
  await Promise.all(
    list.map((u) =>
      warm(u).then(() => {
        done++;
        onStep?.(done, list.length);
      })
    )
  );
}

/* more videos, after the loading screen: a few at a time so the page stays quick. Skipped when a phone's data saver is on */
export function warmLater(urls: string[]) {
  if ((navigator as any).connection?.saveData) return;
  const q = [...new Set(urls)];
  const lane = async () => {
    for (let u = q.shift(); u; u = q.shift()) await warmVideo(u);
  };
  for (let i = 0; i < VIDEO_LANES; i++) lane();
}
