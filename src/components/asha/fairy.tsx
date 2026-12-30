import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useNow } from "@/components/asha/bits";
import { useSpeech } from "@/lib/asha/voice";
import { fairySound } from "@/lib/asha/sfx";
import peek from "@/assets/fairy/chintu/peek.webp";
import tumble from "@/assets/fairy/chintu/tumble.webp";
import letter from "@/assets/fairy/chintu/letter.webp";
import happy from "@/assets/fairy/chintu/happy.webp";
import { Pixie, type PixieMood } from "@/components/asha/pixie";

/**
 * Asha's fairy (the pixie, drawn in pixie.tsx) and her mischievous pet "Chintu" —
 * a fluffy cream puppy-cat with big ears and a firefly tail (Agastya's pictures).
 */

export type FairyMood = PixieMood;

export type PetMode = "hidden" | "peek" | "tumble" | "envelope" | "happy";

const CHINTU: Record<Exclude<PetMode, "hidden">, string> = { peek, tumble, envelope: letter, happy };

/** Chintu, the mischievous pet. Shows up only when a message has arrived: peeks in, tumbles over, holds out the letter. */
export function Pet({ mode, className }: { mode: PetMode; className?: string }) {
  if (mode === "hidden") return null;
  return <img src={CHINTU[mode]} alt="Chintu" draggable={false} className={cn("pet object-contain object-bottom", `pet-${mode}`, className)} />;
}

/** The fairy with her pet. When `news` turns on, Chintu peeks, tumbles in with the envelope and waits. */
export function FairyScene({
  news,
  mood,
  size = "md",
  onTap,
  label,
  floor = false,
}: {
  news: boolean;
  mood?: FairyMood;
  size?: "sm" | "md" | "lg";
  onTap?: () => void;
  label?: string;
  /** asleep, she lies on the bottom edge (the "floor") instead of floating */
  floor?: boolean;
}) {
  const [pet, setPet] = useState<PetMode>(news ? "envelope" : "hidden");
  const timers = useRef<number[]>([]);
  useEffect(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    if (!news) {
      // the letter was opened: a happy little wave, then he is off again
      setPet((p) => (p === "envelope" ? "happy" : "hidden"));
      timers.current = [window.setTimeout(() => setPet("hidden"), 2600)];
      return () => timers.current.forEach((t) => window.clearTimeout(t));
    }
    setPet("peek");
    timers.current = [window.setTimeout(() => {
        setPet("tumble");
        fairySound("pop");
      }, 900), window.setTimeout(() => setPet("envelope"), 1900)];
    return () => timers.current.forEach((t) => window.clearTimeout(t));
  }, [news]);
  // re-checked every 30 s, so she falls asleep at night and wakes up without a reload
  const hour = useNow().getHours();
  const speaking = useSpeech((s) => s.active);
  // while Asha is speaking, the fairy talks; otherwise good news makes her happy and late night makes her sleep
  // while Asha speaks she talks along, unless she is in the middle of a gesture (waving, blushing, pointing…)
  const autoMood: FairyMood = speaking && (!mood || mood === "idle") ? "talk" : mood ?? (news ? "happy" : hour >= 22 || hour < 6 ? "sleep" : "idle");

  const me = useRef<HTMLButtonElement>(null);
  const [look, setLook] = useState<{ x: number; y: number } | undefined>();
  // she looks at whatever was just tapped, then back at you after a moment
  useEffect(() => {
    let back = 0;
    const onDown = (e: PointerEvent) => {
      const r = me.current?.getBoundingClientRect();
      if (!r) return;
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height * 0.3);
      const d = Math.hypot(dx, dy) || 1;
      setLook({ x: dx / d, y: dy / d });
      window.clearTimeout(back);
      back = window.setTimeout(() => setLook(undefined), 2500);
    };
    window.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.clearTimeout(back);
    };
  }, []);
  const dims = size === "sm" ? "h-24 w-20" : size === "lg" ? "h-52 w-44" : "h-32 w-28";
  const asleepOnFloor = floor && autoMood === "sleep";
  return (
    <button
      ref={me}
      type="button"
      onClick={onTap}
      aria-label={label}
      data-mood={autoMood}
      className={cn("fairy-scene relative shrink-0 select-none", asleepOnFloor ? (size === "sm" ? "h-20 w-36" : "h-24 w-44") : dims)}
    >
      <Pixie mood={autoMood} look={look} className="absolute inset-0 h-full w-full overflow-visible" />
      <Pet mode={pet} className={cn("absolute bottom-0", size === "lg" ? "-right-6 h-24 w-24" : size === "sm" ? "-right-3 h-12 w-12" : "-right-5 h-[4.5rem] w-[4.5rem]")} />
    </button>
  );
}
