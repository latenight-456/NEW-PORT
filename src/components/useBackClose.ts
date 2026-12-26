import { useEffect, useRef } from "react";

/* Late Night Studio: the phone's Back button closes the top layer (My Work, a case study, Let's talk, a build)
   instead of leaving the site. While a layer is open it owns one history entry: Back pops it and closes the layer.
   If the layer is closed some other way (×, Esc, a link), its entry is removed so Back still behaves.
   Usage: useBackClose(isOpen, close). Layers stack: Back always closes the one opened last. */

type Layer = { id: number; close: () => void };
const stack: Layer[] = [];
let skip = 0; // popstates we caused ourselves (removing an entry after a normal close)
let nextId = 1;
let listening = false;

const onPop = () => {
  if (skip > 0) {
    skip--;
    return;
  }
  const top = stack.pop();
  top?.close();
};

export default function useBackClose(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    if (!open) return;
    if (!listening) {
      addEventListener("popstate", onPop);
      listening = true;
    }
    const layer: Layer = { id: nextId++, close: () => closeRef.current() };
    stack.push(layer);
    history.pushState({ ...(history.state || {}), lnsLayer: layer.id }, "");
    return () => {
      const k = stack.indexOf(layer);
      if (k === -1) return; // Back already popped it
      stack.splice(k, 1);
      // closed by the ×, Esc or a link: take our entry back off, if it is still the current one
      if (history.state?.lnsLayer === layer.id) {
        skip++;
        history.back();
      }
    };
  }, [open]);
}
