// What people say to her, and what she must understand. Emergencies first: a miss there is the worst mistake.
// Run: npm test
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { contactSaid, intentOf } = await vite.ssrLoadModule("/src/components/asha/voice-command.tsx");
const { hearMemory } = await vite.ssrLoadModule("/src/lib/asha/remember.ts");
const { minutesSaid } = await vite.ssrLoadModule("/src/lib/asha/quiet.ts");
const { medKind } = await vite.ssrLoadModule("/src/lib/asha/pictures.ts");

const SAYS = {
  call: [
    "help", "help me please", "I'm not well", "I am feeling dizzy", "I feel very bad", "call someone now", "call an ambulance",
    "my chest hurts", "I have chest pain", "I can't breathe", "I fell and can't get up", "remind me later, I feel dizzy",
    "मदद करो", "बचाओ", "तबीयत ठीक नहीं है", "मेरी तबीयत खराब है", "चक्कर आ रहा है", "सीने में दर्द है", "साँस नहीं आ रही", "एम्बुलेंस बुलाओ", "घबराहट हो रही है",
    "I've fallen down", "I fell down", "I have heart pain", "I'm having trouble breathing", "not feeling well", "I don't feel good", "I am bleeding", "call my daughter now",
    "मैं गिर गया", "मैं गिर गई हूँ", "सांस फूल रही है", "साँस लेने में तकलीफ", "तबियत ठीक नहीं है", "मुझे अच्छा नहीं लग रहा", "सीने में दबाव", "हाथ सुन्न हो रहा है", "खून बह रहा है", "मुझे मदद चाहिए",
  ],
  "call-person": ["call Riya", "call my son", "please phone my daughter", "बेटे को फोन करो", "रिया को कॉल करो", "रिया को फ़ोन लगाओ"],
  help: ["I need help with my medicines", "open help", "मदद खोलो"],
  taken: ["I took it", "I have taken my medicine", "done", "ले ली", "दवा ले ली है", "गोली खा ली", "I've taken all my tablets", "I ate my tablet", "मैंने दवा खा लिया", "दवा खाई", "दवा ले चुकी हूँ"],
  ate: ["I have eaten", "I ate", "I had my lunch", "I had breakfast", "खा लिया", "खाना खा लिया", "I finished my dinner", "I've had dinner", "खाना हो गया", "नाश्ता कर लिया"],
  "not-yet": ["I haven't taken it", "I did not take it, not taken yet", "I have not eaten", "दवा नहीं ली है", "अभी खाना नहीं खा लिया"],
  water: ["one glass of water", "I drank water", "एक गिलास पानी", "पानी पी लिया"],
  doctor: ["what did the doctor say", "read my prescription", "डॉक्टर ने क्या कहा", "पर्ची पढ़ो"],
  quiet: ["be quiet for an hour", "I'm going to a wedding", "चुप रहो", "मैं मीटिंग में हूँ"],
  remember: ["remind me to call Ravi at 5", "remind me to call the doctor tomorrow", "I'm going to the temple tomorrow", "मुझे 5 बजे याद दिलाना", "कल मंदिर जाना है"],
  how: ["how do I add a medicine", "how do I mark it taken", "how do I call my family", "दवा कैसे जोड़ूँ"],
  other: ["good morning", "tell me a story", "I am feeling lonely", "what is the weather like", "कहानी सुनाओ", "आज मन उदास है", "I took a walk", "I'm sick of this", "don't call anyone", "I fell down last week"],
};

for (const [want, lines] of Object.entries(SAYS))
  test(`she hears: ${want}`, () => {
    const wrong = lines.map((l) => [l, intentOf(l)]).filter(([, got]) => got !== want);
    assert.deepEqual(wrong, []);
  });

test("who to call: the right saved person, or nobody", () => {
  const c = (id, name, relation, phone = "9999999999") => ({ id, name, relation, phone });
  const people = [c("1", "Priya", "Daughter"), c("2", "Rahul", "बेटा"), c("3", "Meena", "sister", "")];
  assert.equal(contactSaid("call Priya", people)?.id, "1");
  assert.equal(contactSaid("बेटी को फ़ोन करो", people)?.id, "1");
  assert.equal(contactSaid("call my son", people)?.id, "2");
  assert.equal(contactSaid("call Ravi", people), undefined);
  assert.equal(contactSaid("call my sister", people), undefined); // no number saved
});

test("reminders keep the time and the thing", () => {
  const now = new Date(2027, 0, 5, 10, 0);
  const m = hearMemory("remind me to call Ravi at 5", now);
  assert.equal(m.what, "call Ravi");
  assert.equal(new Date(m.at).getHours(), 17);
  assert.equal(hearMemory("I'm going to the temple tomorrow", now).day, "2027-01-06");
  assert.equal(hearMemory("good morning", now), null);
});

test("quiet time", () => {
  assert.equal(minutesSaid("be quiet for half an hour"), 30);
  assert.equal(minutesSaid("quiet for 2 hours"), 120);
  assert.equal(minutesSaid("दो घंटे चुप"), 120);
  assert.equal(minutesSaid("be quiet"), 0);
});

test("the picture beside a medicine without a photo", () => {
  const k = (name, dose) => medKind({ name, dose });
  assert.equal(k("Metformin 500 mg", "1 tablet"), "tablet");
  assert.equal(k("Lantus", "10 units"), "insulin");
  assert.equal(k("Benadryl", "2 spoons"), "syrup");
  assert.equal(k("Refresh Tears", "2 drops"), "drops");
  assert.equal(k("Becosules", "1 capsule"), "capsule");
  assert.equal(k("Asthalin", "2 puffs"), "inhaler");
  assert.equal(k("Volini gel", "थोड़ा सा"), "cream");
  assert.equal(k("इसबगोल", "2 चम्मच"), "powder");
  assert.equal(k("कोई दवा", "1 गोली"), "tablet");
});
