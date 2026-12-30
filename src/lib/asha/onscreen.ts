import { App } from "@capacitor/app";
import { isNative } from "@/lib/asha/native";

/**
 * Is Asha's own screen showing right now?
 * Rule: Titli never makes a sound unless she can be seen. When Asha goes to the background, the web page keeps
 * running (her roaming, nudges and timers keep ticking), so everything that speaks or plays a sound asks here first.
 * Over other apps, on the home screen and on the lock screen, Android itself shows her and speaks (see Speaker.java).
 */
let nativeShown = true;
const onHide = new Set<() => void>();

export function appShown() {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
  return !isNative || nativeShown;
}

/** Called when Asha leaves the screen (so a sentence in the middle stops at once). */
export function whenHidden(f: () => void) {
  onHide.add(f);
  return () => void onHide.delete(f);
}

function hidden() {
  onHide.forEach((f) => {
    try {
      f();
    } catch {
      /* ignore */
    }
  });
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") hidden();
  });
}
if (isNative) {
  void App.addListener("pause", () => {
    nativeShown = false;
    hidden();
  }).catch(() => undefined);
  void App.addListener("resume", () => {
    nativeShown = true;
  }).catch(() => undefined);
}

/**
 * Can her face be seen? Only her feet showing above the tab bar, or her wings under the header, is not seeing her:
 * the upper part of her picture must be clear of both. Only what scrolls with the page slides under them; her corner,
 * her trips and the speaking peek float above. (The intro's garden fills the screen, so any of it will do.)
 */
function faceShown(el: HTMLElement, r: DOMRect) {
  if (r.height > window.innerHeight * 0.6) return true;
  if (!el.closest("main")) return r.top + r.height * 0.5 <= window.innerHeight && r.top + r.height * 0.2 >= 0;
  const nav = document.querySelector("nav.dock")?.getBoundingClientRect();
  const header = document.querySelector("header")?.getBoundingClientRect();
  const floor = nav && nav.height > 0 ? Math.min(nav.top, window.innerHeight) : window.innerHeight;
  const roof = header && header.bottom > 0 ? header.bottom : 0;
  return r.top + r.height * 0.5 <= floor && r.top + r.height * 0.2 >= roof;
}

/** Is a fairy (any Pixie: the dock, a roaming trip, the tour, the intro, a sheet, or the speaking peek) drawn and visible? */
export function fairyDrawn(notPeek = false) {
  if (typeof document === "undefined") return true;
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(".fairy-scene, .pixie, .fairy-flipbook, .fi-garden-scene"))) {
    if (notPeek && el.closest(".speaking-peek")) continue;
    const r = el.getBoundingClientRect();
    // a little picture of her on a card ("Ask me how") is not her speaking: she must be fairy-sized (the dock's smallest is 96px)
    if (r.width < 40 || r.height < 88) continue;
    if (r.bottom <= 0 || r.right <= 0 || r.top >= window.innerHeight || r.left >= window.innerWidth) continue;
    if (!faceShown(el, r)) continue;
    const st = window.getComputedStyle(el);
    if (st.visibility === "hidden" || st.display === "none") continue;
    let o = 1;
    for (let n: HTMLElement | null = el; n; n = n.parentElement) o *= Number(window.getComputedStyle(n).opacity || 1);
    if (o < 0.2) continue;
    return true;
  }
  return false;
}
