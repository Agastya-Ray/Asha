import tablet from "@/assets/medicine/tablet.webp";
import capsule from "@/assets/medicine/capsule.webp";
import syrup from "@/assets/medicine/syrup.webp";
import drops from "@/assets/medicine/drops.webp";
import insulin from "@/assets/medicine/insulin.webp";
import inhaler from "@/assets/medicine/inhaler.webp";
import cream from "@/assets/medicine/cream.webp";
import powder from "@/assets/medicine/powder.webp";
import breakfast from "@/assets/meals/breakfast.webp";
import lunch from "@/assets/meals/lunch.webp";
import snack from "@/assets/meals/snack.webp";
import dinner from "@/assets/meals/dinner.webp";
import water from "@/assets/meals/water.webp";
import type { Meal, Med } from "@/lib/asha/types";

export type MedKind = "tablet" | "capsule" | "syrup" | "drops" | "insulin" | "inhaler" | "cream" | "powder";

// read in this order: "insulin 10 units", "2 puffs", "eye drops", "2 spoons", "1 capsule"; anything else is a tablet
const KINDS: [MedKind, RegExp][] = [
  ["insulin", /insulin|lantus|novomix|mixtard|actrapid|glargine|huminsulin|\bunits?\b|\biu\b|इंसुलिन|इन्सुलिन|यूनिट/i],
  ["inhaler", /inhaler|\bpuffs?\b|rotacap|asthalin|इनहेलर|इन्हेलर|पफ/i],
  ["drops", /\bdrops?\b|बूँद|बूंद|ड्रॉप/i],
  ["cream", /cream|ointment|\bgel\b|lotion|\bbalm\b|क्रीम|मरहम|मलहम|लोशन/i],
  ["powder", /powder|sachet|granules|isabgol|पाउडर|पाउच|चूर्ण|सैशे|इसबगोल/i],
  ["syrup", /syrup|suspension|tonic|spoons?\b|\d\s*ml\b|सिरप|चम्मच|शरबत|एमएल|मिली\b/i],
  ["capsule", /capsules?\b|\bcaps?\b|कैप्सूल/i],
];

/** What kind of medicine it is, read from its name and amount. Only for a picture, never for a dose. */
export function medKind(med: Pick<Med, "name" | "dose">): MedKind {
  const said = `${med.dose} ${med.name}`;
  return KINDS.find(([, re]) => re.test(said))?.[0] ?? "tablet";
}

const MED: Record<MedKind, string> = { tablet, capsule, syrup, drops, insulin, inhaler, cream, powder };
export const medPicture = (med: Pick<Med, "name" | "dose">) => MED[medKind(med)];

const MEAL: Record<string, string> = { breakfast, lunch, snack, dinner };
export const mealPicture = (meal: Pick<Meal, "id" | "preset">): string | undefined => MEAL[meal.preset ?? meal.id];

export const waterPicture = water;
