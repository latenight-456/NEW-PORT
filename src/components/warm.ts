import React, { useState, useSyncExternalStore } from "react";

/* Late Night Studio: gets the work ready before anyone scrolls to it.
   1. The loading screen (LogoLoader.tsx) waits for every picture on the home page, every album cover and the videos in
      Selected work. Nothing on the page pops in after it lifts.
   2. After it lifts, the other videos on the page download in the background, in page order.
   3. Panels that play one film after another fetch the next film while the current one plays (warmVideo).
   Pictures inside a project and full films download when they are opened: all of them together are over 100 MB, which
   would keep phones on the loading screen for minutes and eat visitors' data.
   Videos are kept whole in memory (blob URLs), so players that use them start at once and never buffer. */

/* ===================== CONFIG: edit these ===================== */
export const LOADER_MAX_MS = 20000; // the loading screen never stays longer than this, even on a very slow connection
const VIDEO_LANES = 2; // videos downloading at once in the background
/* =============================================================== */

const isVideo = (u: string) => /\.(mp4|webm|mov)(\?|#|$)/i.test(u);

/* ---------- videos: whole file in memory, shared by every player ---------- */
const blobs = new Map<string, string>();
const jobs = new Map<string, Promise<void>>();
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());

export function warmVideo(url: string): Promise<void> {
  if (!url || blobs.has(url)) return Promise.resolve();
  let job = jobs.get(url);
  if (!job) {
    job = fetch(url, { mode: "cors" })
      .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
      .then((b) => {
        blobs.set(url, URL.createObjectURL(b));
        notify();
      })
      .catch(() => {}); // if it fails, the player just streams it from the web like before
    jobs.set(url, job);
  }
  return job;
}

/* the in-memory copy if it is ready now, otherwise the web address (not a hook) */
export const warmNow = (url: string) => blobs.get(url) || url;

/* the in-memory copy if it is ready, otherwise the web address */
export function useWarm(url?: string): string | undefined {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => (url ? blobs.get(url) || url : url),
    () => url
  );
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

/* a <video> that plays the in-memory copy if it is ready when it appears (otherwise it streams, and is not restarted) */
export function WarmVideo({ src, ...rest }: React.VideoHTMLAttributes<HTMLVideoElement> & { src: string }) {
  const live = useWarm(src);
  const [pick, setPick] = useState({ src, use: live });
  if (pick.src !== src) setPick({ src, use: live });
  return React.createElement("video", { ...rest, src: pick.src === src ? pick.use : live, "data-src": src });
}
