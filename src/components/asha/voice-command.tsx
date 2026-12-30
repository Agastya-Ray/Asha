import { useState } from "react";
import { Mic } from "lucide-react";
import { create } from "zustand";
import { t, useFairyName } from "@/components/asha/bits";
import { canListen, listenOnce } from "@/lib/asha/listen";
import { QUIET, minutesSaid } from "@/lib/asha/quiet";
import { buildAgenda, digits } from "@/lib/asha/schedule";
import { useQuietSheet } from "@/components/asha/quiet";
import { useAsha } from "@/lib/asha/store";
import { rxSpoken } from "@/lib/asha/rx";
import { speak } from "@/lib/asha/voice";
import { REMIND, hearMemory } from "@/lib/asha/remember";
import type { Contact } from "@/lib/asha/types";
import { todayKey } from "@/lib/asha/time";
import { useRemember } from "@/components/asha/ideas/remember";
import { HOW, HOW_ANY, howTopic } from "@/lib/asha/how";
import { useHow } from "@/components/asha/ideas/ask-how";

/** "Call now" from her voice: the Help screen picks it up and starts the call straight away. who = a contact id, or "" for the usual first number. */
export const useSosNow = create<{
  pending: number;
  who: string;
  request: (who: string) => void;
  clear: () => void;
}>((set) => ({
  pending: 0,
  who: "",
  request: (who) => set({ pending: Date.now(), who }),
  clear: () => set({ pending: 0, who: "" }),
}));

/** Words heard on Today that should go on to the Talk screen. */
export const useTalkHandoff = create<{ text: string; set: (text: string) => void }>((set) => ({
  text: "",
  set: (text) => set({ text }),
}));

const HELP = /\b(help|emergency|ambulance|sos)\b|मदद|बचाओ|एम्बुलेंस|इमरजेंसी/i;
// Said in a hurry, or feeling unwell: these place the call at once, no screen to find, no button to hold.
// ("help me with my medicines" only opens Help; "help!" or "help me" calls.)
const CALL_NOW =
  /^\W*(please\W+)?help(\W+me)?(\W+please)?\W*$|\b(emergency|ambulance|sos)\b|\b(i'?m|i am|feeling|feel)\b.{0,12}\b(unwell|not (feeling )?(well|good|okay|ok|right)|sick(?! of)|ill|dizzy|faint|very bad|terrible)\b|\b(not feeling|(don'?t|do not) feel) (so |very |too )?(well|good|okay|ok|right)\b|\bcall\b.{0,30}\b(now|quick|quickly|someone|somebody|help|doctor)\b|बचाओ|मदद (करो|करें|चाहिए|कीजिए)|एम्बुलेंस|इमरजेंसी|तब[ीि]यत (बहुत |कुछ )?(ठीक नहीं|अच्छी नहीं|खराब|ख़राब)|(ठीक|अच्छा) नहीं लग|बीमार|चक्कर|घबराहट/i;
// Body signs that should never wait for a chat reply (or for the internet): she points straight to Help.
export const URGENT =
  /chest (pain|hurts?|pressure|tight)|pain in (my )?chest|can'?t breathe|cannot breathe|can'?t catch my breath|short of breath|fainted|passed out|face (is )?drooping|can'?t (speak|talk|move my)|arm (is )?(weak|numb)|stroke|heart attack|heart pain|(trouble|difficulty|problem|hard time) breathing|(hard|difficult) to breathe|\bi(?:'m| am) bleeding|bleeding (a lot|heavily|won'?t stop)|fell and can'?t get up|(सीने|छाती|दिल) में (बहुत |तेज़ |तेज )?(दर्द|दबाव|जकड़न|भारीपन)|(सांस|साँस) (नहीं|फूल|रुक|लेने में)|(खून|ख़ून) (बह|नहीं रुक)|(हाथ|पैर|चेहरा|मुँह) (सुन्न|टेढ़ा)|बेहोश|लकवा|दिल का दौरा/i;
// "I fell down": a call now, unless it is a story about another day
const FELL = /\b(i|i'?ve|i have) (just )?(fell|fallen|slipped)\b|गिर (गया|गई|गयी|पड़ा|पड़ी)/i;
const LONG_AGO = /\b(yesterday|ago|last (night|week|month|year)|once|when i was)\b|कल|परसों|पहले|बचपन/i;
// "call Riya", "phone my son", "बेटे को फ़ोन करो"
const CALL_PERSON = /^\W*(please\W+|can you\W+)?(call|phone|ring|dial)\W+(up\W+)?\S|को (फ़ोन|फोन|फ़ोन|कॉल) (कर|लगा|मिला|कीजिए)/i;
const DONT = /\b(don'?t|do not|never)\b|मत |नहीं/i;
const TAKEN = /\b(took|taken|done|finished)\b|ले ली|ले लिया|ले ली है|ली है|खा ली|ले चुकी|ले चुका/i;
const ATE = /\b(ate|eaten|(had|finished|done with) (my |the )?(breakfast|lunch|dinner|food|snack|meal))\b|खा लिया|खाना खा|खाना हो गया|नाश्ता (कर|हो गया|खा)/i;
// in Hindi a medicine is "eaten" too: "दवा खा लिया" is a dose, not a meal
const PILL = /\b(medicines?|tablets?|pills?|dose|insulin|syrup|capsules?)\b|दवा|गोली|गोलियाँ|इंसुलिन|कैप्सूल|सिरप/i;
const PILL_EATEN = /खा (लिया|ली|लीं)|खाई|\b(ate|eaten|had)\b/i;
// "I took a walk", "I'm done with my bath": nothing to do with a dose
const OTHER_TOOK = /\b(took|taken|done|finished)\b.{0,14}\b(walk|bath|nap|shower|rest|photo|picture|bus|taxi|auto|break|work|book|call|prayers?)\b/i;
// "what did the doctor say?", "read my prescription"
const DOCTOR = /\b(doctor|prescription)\b|डॉक्टर|डाक्टर|पर्ची/i;
const WATER = /\b(water|glass)\b|पानी/i;
// "I haven't taken it", "remind me later", "दवा नहीं ली": never mark these as done
const NOT_YET = /n't\b|\b(not|never|yet|later|remind|forgot|forget|skip)\b|नहीं|नही\b|भूल|बाद में|याद दिला/i;

export type Heard = "call" | "call-person" | "help" | "quiet" | "how" | "remember" | "taken" | "ate" | "not-yet" | "water" | "doctor" | "other";

/** What a short spoken sentence asks for. Help wins; a "not yet" stops a dose or meal being marked. */
export function intentOf(said: string): Heard {
  // "how do I mark it taken?" or "how do I call the doctor?" is a question, not a dose taken or a call now
  const how = HOW.test(said) && (howTopic(said) || HOW_ANY.test(said.trim()));
  if (how && !URGENT.test(said) && !HELP.test(said) && !CALL_NOW.test(said.replace(/\bcall\b/gi, ""))) return "how";
  // "remind me to call the doctor tomorrow" is a note for later, not a call now ("I feel dizzy, remind me" still calls)
  if (REMIND.test(said) && !URGENT.test(said) && !CALL_NOW.test(said.replace(/\bcall\b/gi, ""))) return "remember";
  if (CALL_NOW.test(said) || URGENT.test(said) || (FELL.test(said) && !LONG_AGO.test(said))) return "call";
  if (CALL_PERSON.test(said) && !DONT.test(said)) return "call-person";
  if (HELP.test(said)) return "help";
  // "I'm going to the temple tomorrow" is a plan to remember; "going to the temple" (now) asks for quiet
  const later = hearMemory(said);
  if (later?.day && later.day !== todayKey() && !/quiet|silent|चुप|शांत/i.test(said)) return "remember";
  if (QUIET.test(said)) return "quiet";
  const pill = PILL.test(said);
  const ate = ATE.test(said) && !pill;
  const taken = !ate && !OTHER_TOOK.test(said) && (TAKEN.test(said) || (pill && PILL_EATEN.test(said)));
  if ((taken || ate) && NOT_YET.test(said)) return "not-yet";
  // "remind me to call Ravi at 5", "I'm going to the temple tomorrow"
  if (hearMemory(said)) return "remember";
  if (taken) return "taken";
  if (ate) return "ate";
  if (WATER.test(said)) return "water";
  if (DOCTOR.test(said)) return "doctor";
  return "other";
}

/**
 * One big "Tell Asha" microphone on Today. Understands simple things without internet:
 * "I took it", "I have eaten", "a glass of water", "help". Anything else goes to Talk.
 */
export function VoiceCommand() {
  const lang = useAsha((s) => s.lang);
  const me = useFairyName();
  const [busy, setBusy] = useState(false);
  const [heard, setHeard] = useState("");
  if (!canListen()) return null;

  async function run() {
    const v = useAsha.getState().voiceLang;
    setBusy(true);
    setHeard("");
    const r = await listenOnce(v);
    setBusy(false);
    const said = r.text.trim();
    if (!said) {
      setHeard(
        r.problem === "denied"
          ? t(lang, {
              en: "Asha needs the microphone to hear you. Allow it in phone Settings → Apps → Asha → Permissions.",
              hi: "सुनने के लिए आशा को माइक चाहिए. फ़ोन की सेटिंग → ऐप → आशा → अनुमतियाँ में माइक चालू करें.",
            })
          : t(lang, { en: "I didn't catch that. Press and try again.", hi: "सुनाई नहीं दिया. दबाकर फिर बोलें." }),
      );
      return;
    }
    setHeard(`“${said}”`);
    actOnSpoken(said);
  }

  return (
    <div className="mt-5">
      <button
        type="button"
        onClick={() => void run()}
        className={`flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl text-xl font-bold ${busy ? "listening bg-sage text-paper" : "tell-asha border-2 border-sage bg-paper text-sage"}`}
      >
        <Mic className="size-7" aria-hidden />
        {busy ? t(lang, { en: "Listening… speak now", hi: "सुन रही हूँ… अब बोलें" }) : t(lang, { en: `Tell ${me.replace(/^Your/, "your")}`, hi: `${me} को बताएँ` })}
      </button>
      <p className="mt-2 text-base text-quiet">
        {heard ||
          t(lang, {
            en: "Say “I took it”, “I have eaten”, “one glass of water”, or “I'm not well” to call your people.",
            hi: "बोलें “ले ली”, “खा लिया”, “एक गिलास पानी”, या “तबीयत ठीक नहीं” तो मैं आपके अपनों को फ़ोन करूँगी.",
          })}
      </p>
    </div>
  );
}

// the same person in both languages, however the relation was saved
const KIN = [/\bson\b|बेटे|बेटा/i, /\bdaughter\b|बेटी/i, /\bhusband\b|पति/i, /\bwife\b|पत्नी/i, /\bbrother\b|भाई|भैया/i, /\bsister\b|बहन|दीदी/i, /\bdoctor\b|डॉक्टर/i, /\bneighbou?r\b|पड़ोसी/i];

/** The saved person named in a sentence, by name or by what they are ("my son", "बेटी"). */
export function contactSaid(said: string, contacts: Contact[]) {
  const low = said.toLowerCase();
  const dialable = contacts.filter((c) => digits(c.phone).length >= 3);
  const has = (w: string) => w.trim().length > 1 && low.includes(w.trim().toLowerCase());
  return (
    dialable.find((c) => has(c.name)) ??
    dialable.find((c) => has(c.relation)) ??
    dialable.find((c) => KIN.some((k) => k.test(said) && k.test(c.relation)))
  );
}

/** Does what a short spoken sentence asks: mark a dose or meal, count water, open Help, or hand over to Talk. Used by "Tell Asha" and by the fairy. */
export function actOnSpoken(said: string) {
  const s = useAsha.getState();
  const v = s.voiceLang;
  const reply = (en: string, hi: string) => {
    void speak(v === "hi" ? hi : en, v, "fairy");
  };
  const open = buildAgenda(s).filter((i) => i.state === "now" || i.state === "open" || i.state === "snoozed");

  const want = intentOf(said);
  if (want === "not-yet") {
    reply("Okay, I have not marked it. I will remind you again.", "ठीक है, मैंने अभी नहीं लिखा. मैं फिर याद दिलाऊँगी.");
    return;
  }
  if (want === "call" || want === "call-person") {
    // "I'm unwell, call Riya" calls Riya; otherwise the emergency number, or the first loved one
    const who = contactSaid(said, s.contacts);
    // "call Ravi" and no Ravi is saved: Help opens with everyone's numbers. Never a call to someone else.
    if (want === "call-person" && !who) {
      s.setTab("sos");
      reply("Opening Help.", "मदद खोल रही हूँ.");
      return;
    }
    s.setTab("sos");
    useSosNow.getState().request(who?.id ?? "");
    return;
  }
  if (want === "help") {
    s.setTab("sos");
    reply("Opening Help.", "मदद खोल रही हूँ.");
    return;
  }
  if (want === "quiet") {
    useQuietSheet.getState().show(minutesSaid(said));
    return;
  }
  if (want === "remember") {
    useRemember.getState().begin(said);
    return;
  }
  if (want === "how") {
    const topic = howTopic(said);
    if (topic) useHow.getState().show(topic.id);
    else useHow.getState().list();
    return;
  }
  if (want === "taken") {
    const med = open.find((i) => i.kind === "med");
    if (med) {
      // the medicines taken together at that time, all marked at once: "I took them" means the whole handful
      const batch = open.filter((i) => i.kind === "med" && i.time === med.time);
      for (const m of batch) s.logDose(m.id, m.time, "taken");
      const names = batch.map((m) => m.title);
      const join = (and: string) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} ${and} ${names[names.length - 1]}` : names[0]);
      reply(`Well done. I've marked ${join("and")} as taken.`, `बहुत अच्छा. ${join("और")} ले ली, मैंने लिख लिया.`);
    } else reply("There is no medicine waiting right now. You're all caught up.", "अभी कोई दवा बाकी नहीं है. सब हो गया.");
    return;
  }
  if (want === "ate") {
    const meal = open.find((i) => i.kind === "meal");
    if (meal) {
      s.logMeal(meal.id);
      reply(`Lovely. I've marked ${meal.title}.`, `बढ़िया. ${meal.title} मैंने लिख लिया.`);
    } else reply("Good. No meal is waiting right now.", "अच्छा. अभी कोई खाना बाकी नहीं.");
    return;
  }
  if (want === "water") {
    s.addWater();
    reply("One more glass of water. Good.", "एक गिलास पानी और. बढ़िया.");
    return;
  }
  // a short ask is read from the saved page, even offline; a longer question goes to Talk, which knows the page too
  if (want === "doctor" && said.split(/\s+/).length <= 6) {
    void speak(rxSpoken(s.prescriptions[0], v), v, "fairy");
    return;
  }
  useTalkHandoff.getState().set(said);
  s.setTab("talk");
}
