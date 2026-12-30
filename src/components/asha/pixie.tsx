import { useAsha } from "@/lib/asha/store";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { CrownFlowers } from "@/components/asha/ideas/crown";
import idle from "@/assets/fairy/idle.webp";
import happy from "@/assets/fairy/happy.webp";
import thinking from "@/assets/fairy/thinking.webp";
import asking from "@/assets/fairy/asking.webp";
import talk from "@/assets/fairy/talk.webp";
import sad from "@/assets/fairy/sad.webp";
import shy from "@/assets/fairy/shy.webp";
import yawn from "@/assets/fairy/yawn.webp";
import sleep from "@/assets/fairy/sleep.webp";
import wave from "@/assets/fairy/wave.webp";
import jump from "@/assets/fairy/jump.webp";
import fly from "@/assets/fairy/fly.webp";
import point from "@/assets/fairy/point.webp";
import sit from "@/assets/fairy/sit.webp";
import behind from "@/assets/fairy/behind.webp";
import flyside from "@/assets/fairy/flyside.webp";
import flyup from "@/assets/fairy/flyup.webp";
import blush from "@/assets/fairy/blush.webp";
import tired from "@/assets/fairy/tired.webp";
import stretch from "@/assets/fairy/stretch.webp";
import wakeup from "@/assets/fairy/wakeup.webp";
import flower from "@/assets/fairy/flower.webp";
import book from "@/assets/fairy/book.webp";
import butterfly from "@/assets/fairy/butterfly.webp";
import bag from "@/assets/fairy/bag.webp";
import heart from "@/assets/fairy/heart.webp";
import idea from "@/assets/fairy/idea.webp";
import worried from "@/assets/fairy/worried.webp";
import wingUp from "@/assets/fairy/wings/up.webp";
import wingOpen from "@/assets/fairy/wings/open.webp";
import wingDown from "@/assets/fairy/wings/down.webp";
import idleBlink from "@/assets/fairy/face/idle-blink.webp";
import idleHalf from "@/assets/fairy/face/idle-mouth-half.webp";
import idleOpen from "@/assets/fairy/face/idle-mouth-open.webp";
import talkBlink from "@/assets/fairy/face/talk-blink.webp";
import talkClosed from "@/assets/fairy/face/talk-mouth-closed.webp";
import talkHalf from "@/assets/fairy/face/talk-mouth-half.webp";
import pointBlink from "@/assets/fairy/face/point-blink.webp";
import pointClosed from "@/assets/fairy/face/point-mouth-closed.webp";
import pointHalf from "@/assets/fairy/face/point-mouth-half.webp";
import pointOpen from "@/assets/fairy/face/point-mouth-open.webp";
import waveBlink from "@/assets/fairy/face/wave-blink.webp";
import waveClosed from "@/assets/fairy/face/wave-mouth-closed.webp";
import waveHalf from "@/assets/fairy/face/wave-mouth-half.webp";
import waveOpen from "@/assets/fairy/face/wave-mouth-open.webp";
import askingBlink from "@/assets/fairy/face/asking-blink.webp";
import askingClosed from "@/assets/fairy/face/asking-mouth-closed.webp";
import askingHalf from "@/assets/fairy/face/asking-mouth-half.webp";
import askingOpen from "@/assets/fairy/face/asking-mouth-open.webp";
import thinkingBlink from "@/assets/fairy/face/thinking-blink.webp";
import thinkingClosed from "@/assets/fairy/face/thinking-mouth-closed.webp";
import thinkingHalf from "@/assets/fairy/face/thinking-mouth-half.webp";
import thinkingOpen from "@/assets/fairy/face/thinking-mouth-open.webp";
import { FACE_BOX, POSE_BOX } from "@/lib/asha/pixie-art";
import { useSpeech } from "@/lib/asha/voice";

/**
 * Asha's fairy: a chibi girl with big teal eyes, long golden hair, a flower crown, a red dress and
 * teal butterfly wings, one picture per mood or pose (Agastya's ChatGPT poses). The wings are their own layer
 * behind her (four drawn frames that flap), and on her idle, talking, waving, pointing, asking and thinking pictures her eyes blink and her mouth moves
 * while she speaks: waving hello,
 * flying, pointing at a reminder, jumping for joy, sitting down to rest, stretching in the morning, tired at bedtime,
 * blushing, bringing a flower, reading, chasing a butterfly, carrying the family's love notes in her bag. Sleepy or shy she
 * hides under a big leaf; asleep she lies on the floor under it. Motion (bobbing, leaning toward a tap,
 * sparkles, z's) is added on top in CSS.
 */

export type PixieMood =
  | "idle"
  | "happy"
  | "sleep"
  | "talk"
  | "sad"
  | "yawn"
  | "thinking"
  | "asking"
  | "shy"
  | "wave"
  | "jump"
  | "fly"
  | "point"
  | "sit"
  | "behind"
  | "flyside"
  | "flyup"
  | "blush"
  | "tired"
  | "stretch"
  | "wakeup"
  | "flower"
  | "book"
  | "butterfly"
  | "bag"
  | "heart"
  | "idea"
  | "worried";

const ART: Record<PixieMood, string> = { idle, happy, thinking, asking, talk, sad, shy, yawn, sleep, wave, jump, fly, point, sit, behind, flyside, flyup, blush, tired, stretch, wakeup, flower, book, butterfly, bag, heart, idea, worried };

type Look = { x: number; y: number } | undefined;

export function Pixie({ mood = "idle", look, className, style }: { mood?: PixieMood; look?: Look; className?: string; style?: CSSProperties }) {
  // she leans a little toward whatever was just tapped
  const fairyName = useAsha((s) => s.fairyName);
  const lean = look ? { transform: `translateX(${look.x * 4}%) rotate(${look.x * 5}deg)` } : undefined;
  // a new pose fades in over the old one, so she never jumps from one picture to the next
  const [was, setWas] = useState<PixieMood | undefined>();
  const last = useRef(mood);
  useEffect(() => {
    if (last.current === mood) return;
    setWas(last.current);
    last.current = mood;
    const t = window.setTimeout(() => setWas(undefined), 650);
    return () => window.clearTimeout(t);
  }, [mood]);
  return (
    <div className={cn("pixie relative", `pixie-${mood}`, className)} style={style} role="img" aria-label={`${fairyName || "Your fairy"}${mood === "sleep" ? ", asleep" : ""}`}>
      <div className="pixie-glow absolute inset-0" />
      <div className="pixie-lean absolute inset-0" style={lean}>
        <div className="pixie-art absolute inset-0">
          {was && was !== mood ? (
            <PoseArt key={`was-${was}`} mood={was} className="pixie-was" />
          ) : null}
          <PoseArt key={mood} mood={mood} className={cn(was && was !== mood && "pixie-in")} live />
          <CrownFlowers mood={mood} />
        </div>
      </div>
      <Extras mood={mood} />
    </div>
  );
}

// up, open, down, open again: the "half" frame (wings folded edge-on) hides behind her hair, so it read as the wings vanishing
const WINGS = [wingUp, wingOpen, wingDown, wingOpen];
const FACES: Partial<Record<PixieMood, { blink: string; mouth: Record<"closed" | "half" | "open", string | null> }>> = {
  // idle's own picture has her mouth closed; talk's has it open
  idle: { blink: idleBlink, mouth: { closed: null, half: idleHalf, open: idleOpen } },
  talk: { blink: talkBlink, mouth: { closed: talkClosed, half: talkHalf, open: null } },
  point: { blink: pointBlink, mouth: { closed: pointClosed, half: pointHalf, open: pointOpen } },
  wave: { blink: waveBlink, mouth: { closed: waveClosed, half: waveHalf, open: waveOpen } },
  asking: { blink: askingBlink, mouth: { closed: askingClosed, half: askingHalf, open: askingOpen } },
  thinking: { blink: thinkingBlink, mouth: { closed: thinkingClosed, half: thinkingHalf, open: thinkingOpen } },
};

/** Her mouth while a line plays: open, half, closed in a loose syllable rhythm, so it never looks like a metronome. */
function useMouth(on: boolean) {
  const [m, setM] = useState<"closed" | "half" | "open" | null>(null);
  useEffect(() => {
    if (!on) {
      setM(null);
      return;
    }
    let t = 0;
    const next = () => {
      const r = Math.random();
      setM(r < 0.4 ? "open" : r < 0.75 ? "half" : "closed");
      t = window.setTimeout(next, 90 + Math.random() * 90);
    };
    next();
    return () => window.clearTimeout(t);
  }, [on]);
  return m;
}

/**
 * One pose drawn in layers inside a box shaped like the pose picture (an SVG viewBox does the "contain, sit on the
 * floor" fitting): flapping wings behind, her body, then blink and mouth pictures over her face.
 */
function PoseArt({ mood, className, live }: { mood: PixieMood; className?: string; live?: boolean }) {
  const box = POSE_BOX[mood] ?? { w: 1000, h: 1400 };
  const face = FACES[mood];
  const speaking = useSpeech((s) => s.active);
  const mouth = useMouth(Boolean(live && face && speaking));
  const [l, tp, size, tilt] = box.wings ?? [];
  const at = (k: string) => {
    const [x, y, w, h] = FACE_BOX[k];
    return { x: x * box.w, y: y * box.h, width: w * box.w, height: h * box.h };
  };
  const mouthPic = face && mouth ? face.mouth[mouth] : null;
  return (
    <svg
      viewBox={`0 0 ${box.w} ${box.h}`}
      preserveAspectRatio="xMidYMax meet"
      className={cn("pose-art absolute inset-0 h-full w-full overflow-visible", className)}
      aria-hidden
    >
      {box.wings ? (
        <g
          className="pose-wings"
          transform={tilt ? `rotate(${tilt} ${(l + size / 2) * box.w} ${tp * box.h + (size * box.w) / 2})` : undefined}
        >
          {WINGS.map((src, i) => (
            <image key={i} href={src} className={`wing-f wing-f${i}`} x={l * box.w} y={tp * box.h} width={size * box.w} height={size * box.w} />
          ))}
        </g>
      ) : null}
      <image href={ART[mood]} x={0} y={0} width={box.w} height={box.h} />
      {face ? (
        <>
          <image href={face.blink} className="pose-blink" {...at(`${mood}-blink`)} />
          {mouthPic ? <image href={mouthPic} {...at(`${mood}-mouth-${mouth}`)} /> : null}
        </>
      ) : null}
    </svg>
  );
}

/** Little extras around her: sparkles when happy, a thought bubble, a question mark, falling z's. */
function Extras({ mood }: { mood: PixieMood }) {
  const star = "M0 -6 L1.4 -1.4 L6 0 L1.4 1.4 L0 6 L-1.4 1.4 L-6 0 L-1.4 -1.4 Z";
  if (mood === "happy" || mood === "jump" || mood === "flyup" || mood === "shy" || mood === "blush")
    return (
      <svg viewBox="0 0 100 120" className="pixie-sparkles pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        {(mood !== "shy" && mood !== "blush"
          ? [
              [8, 30, 1],
              [92, 26, 0.8],
              [6, 80, 0.7],
              [94, 74, 0.9],
            ]
          : [
              [10, 40, 0.6],
              [90, 50, 0.6],
            ]
        ).map(([x, y, s], i) => (
          <path key={i} d={star} fill={mood === "shy" || mood === "blush" ? "#ff9fb1" : "#ffd34d"} transform={`translate(${x} ${y}) scale(${s})`} style={{ animationDelay: `${i * 0.2}s` }} />
        ))}
      </svg>
    );
  if (mood === "thinking")
    return (
      <svg viewBox="0 0 100 120" className="pixie-thought pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        <g fill="#fff" stroke="#d9cbb3">
          <circle cx="82" cy="20" r="2.4" />
          <circle cx="89" cy="11" r="3.6" />
          <circle cx="99" cy="0" r="5.6" />
        </g>
      </svg>
    );
  if (mood === "asking")
    return (
      <span className="pixie-q pointer-events-none absolute -right-1 -top-2 font-display text-2xl font-bold text-[#1f8f99]" aria-hidden>
        ?
      </span>
    );
  if (mood === "sleep" || mood === "tired")
    return (
      <svg viewBox="0 0 160 100" className="pixie-z pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <g fill="#8fb9c0" fontFamily="Fraunces, serif" fontWeight="700">
          <text x="112" y="-22" fontSize="14">z</text>
          <text x="124" y="-34" fontSize="11">z</text>
          <text x="134" y="-44" fontSize="8">z</text>
        </g>
      </svg>
    );
  return null;
}
