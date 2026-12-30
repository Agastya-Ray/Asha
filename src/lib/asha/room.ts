import { useEffect, useState } from "react";

/**
 * Where can she stand without covering a button or a box to write in? She looks at what is on the screen now
 * (and again after each scroll) and flits up the right edge to the nearest free spot.
 */
export type Room = {
  /** pixels above her usual corner that are free for her small self; null: nowhere */
  lift: number | null;
  /** her corner has space for her with her bubble */
  bubble: boolean;
  /** something is being typed or changed on this screen */
  editing: boolean;
};

const FIELDS = "input:not([type=checkbox]):not([type=radio]), textarea, select";

export function isEditing() {
  return !!document.querySelector("main .is-editing") || !!document.activeElement?.matches(`main :is(${FIELDS})`);
}

function look(up: boolean, now: number | null): Room {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const vw = window.innerWidth;
  const nav = document.querySelector("nav.dock")?.getBoundingClientRect();
  const roof = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
  const base = window.innerHeight - (up ? 10 : 5.5) * rem;
  const things = Array.from(document.querySelectorAll<HTMLElement>(`main :is(button, a, ${FIELDS})`))
    .filter((el) => !el.closest(".fairy-dock, .fairy-perched"))
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.bottom > roof && r.top < (nav?.top ?? window.innerHeight));
  // a sliver of overlap is fine: her picture has empty edges
  const free = (width: number, height: number, bottom: number) => {
    const left = vw - 12 - width + 8;
    const top = bottom - height + 8;
    return bottom - height > roof && !things.some((r) => r.right > left && r.left < vw - 20 && r.bottom > top && r.top < bottom - 8);
  };
  const small = (lift: number) => free(5 * rem, 6 * rem, base - lift);
  let lift: number | null = null;
  // she stays where she is as long as that spot is free, so she is not forever hopping about
  if (now !== null && small(now)) lift = now;
  else
    for (let y = 0; base - y - 6 * rem > roof; y += 16)
      if (small(y)) {
        lift = y;
        break;
      }
  return {
    lift,
    // too narrow a screen would squeeze her words letter by letter
    bubble: vw - 24 >= 15 * rem && free(Math.min(vw - 24, 18.5 * rem), 10 * rem, base),
    editing: isEditing(),
  };
}

export function useRoom(tab: string, up: boolean): Room {
  const [room, setRoom] = useState<Room>({ lift: 0, bubble: true, editing: false });
  useEffect(() => {
    let settle = 0;
    const see = () =>
      setRoom((was) => {
        const next = look(up, was.lift);
        return next.lift === was.lift && next.bubble === was.bubble && next.editing === was.editing ? was : next;
      });
    const soon = () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(see, 350);
    };
    soon();
    const id = window.setInterval(see, 1200);
    window.addEventListener("scroll", soon, { passive: true, capture: true });
    document.addEventListener("focusin", soon);
    return () => {
      window.clearTimeout(settle);
      window.clearInterval(id);
      window.removeEventListener("scroll", soon, true);
      document.removeEventListener("focusin", soon);
    };
  }, [tab, up]);
  return room;
}
