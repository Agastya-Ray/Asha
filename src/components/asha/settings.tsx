import { useEffect, useState } from "react";
import { deleteFace } from "@/lib/asha/faces";
import { FacePicker } from "@/components/asha/ideas/call-faces";
import { Button } from "@/components/ui/button";
import { AskHowButton } from "@/components/asha/ideas/ask-how";
import { Card, Choice, FieldLabel, LangSwitch, SpeakField, t } from "@/components/asha/bits";
import { useQuietSheet } from "@/components/asha/quiet";
import { ReminderHealth } from "@/components/asha/reminder-health";
import { VoicePicker } from "@/components/asha/voice-picker";
import { CONDITIONS } from "@/lib/asha/plans";
import { AshaNative, isNative } from "@/lib/asha/native";
import { forgetMe, testPush, useFamily } from "@/lib/asha/family";
import { stayOff, wantHome, wantStay, wantedStay } from "@/lib/asha/stay";
import { App } from "@capacitor/app";
import { newId, useAsha } from "@/lib/asha/store";
import type { Lang, TextSize } from "@/lib/asha/types";

export function SettingsScreen() {
  const s = useAsha();
  const lang = s.lang;
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState("");
  const [phoneDirect, setPhoneDirect] = useState(false);

  useEffect(() => {
    if (!isNative) return;
    void AshaNative.status()
      .then((st) => setPhoneDirect(st.phone))
      .catch(() => undefined);
  }, []);

  async function allowWebNotes() {
    if (typeof Notification === "undefined") return;
    const result = await Notification.requestPermission();
    setNote(result === "granted" ? t(lang, { en: "Allowed.", hi: "अनुमति मिल गई." }) : t(lang, { en: "Not allowed.", hi: "अनुमति नहीं." }));
  }

  return (
    <div className="py-5">
      <button type="button" className="min-h-12 text-lg font-bold text-sage" onClick={() => s.closeSettings()}>
        {t(lang, { en: "← Back to the day", hi: "← दिन पर वापस" })}
      </button>
      <h1 className="display mt-2 text-4xl">{t(lang, { en: "Settings", hi: "सेटिंग" })}</h1>
      <p className="mt-2 text-lg text-quiet">
        {t(lang, {
          en: "Your list stays on this phone. Only a prescription photo or a Talk message is sent to be read, and it is not kept.",
          hi: "आपकी सूची इसी फ़ोन पर रहती है. सिर्फ पर्ची की फ़ोटो या बात वाला संदेश पढ़ने के लिए भेजा जाता है, रखा नहीं जाता.",
        })}
      </p>

      <AskHowButton />

      <ReminderHealth always />

      <div className="mt-5">
        <FieldLabel>{t(lang, { en: "Name", hi: "नाम" })}</FieldLabel>
        <SpeakField value={s.name} onChange={s.setName} />
      </div>

      <h2 className="mt-6 text-2xl font-bold">{t(lang, { en: "Language", hi: "भाषा" })}</h2>
      <div className="mt-3">
        <FieldLabel>{t(lang, { en: "Words on the screen", hi: "स्क्रीन के शब्द" })}</FieldLabel>
        <LangSwitch value={s.lang} onChange={(l: Lang) => s.setLang(l)} />
      </div>
      <div className="mt-3">
        <FieldLabel>{t(lang, { en: "Asha speaks and listens in", hi: "आशा बोलती और सुनती है" })}</FieldLabel>
        <LangSwitch value={s.voiceLang} onChange={(l: Lang) => s.setVoiceLang(l)} />
        <p className="mt-2 text-base text-quiet">
          {t(lang, {
            en: "These can be different. For example, she speaks Hindi while the screen stays in English.",
            hi: "ये अलग हो सकते हैं. जैसे, वह हिन्दी बोले और स्क्रीन अंग्रेज़ी में रहे.",
          })}
        </p>
      </div>

      <h2 data-tour="set-size" className="mt-6 text-2xl font-bold">{t(lang, { en: "Text size", hi: "अक्षरों का आकार" })}</h2>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {(["normal", "large", "xl"] as TextSize[]).map((size) => (
          <button
            key={size}
            type="button"
            aria-pressed={s.textSize === size}
            onClick={() => s.setTextSize(size)}
            className={`min-h-14 rounded-2xl border font-bold ${s.textSize === size ? "border-sage bg-sage text-paper" : "border-line bg-paper"} ${size === "normal" ? "text-base" : size === "large" ? "text-lg" : "text-xl"}`}
          >
            {size === "normal" ? "A" : size === "large" ? "A+" : "A++"}
          </button>
        ))}
      </div>

      <h2 className="mt-6 text-2xl font-bold">{t(lang, { en: "Health", hi: "सेहत" })}</h2>
      <div className="mt-3 flex flex-col gap-2">
        {CONDITIONS.map((c) => (
          <Choice key={c.id} selected={s.conditions.includes(c.id)} onClick={() => s.toggleCondition(c.id)} title={t(lang, c.title)} detail={t(lang, c.blurb)} />
        ))}
      </div>

      <h2 className="mt-6 text-2xl font-bold">{t(lang, { en: "Voice", hi: "आवाज़" })}</h2>
      <VoicePicker />
      <div className="mt-3 flex flex-col gap-2">
        <Button variant="quiet" onClick={() => useQuietSheet.getState().show()}>
          {t(lang, { en: "🤫 Quiet for a while (meeting, event)", hi: "🤫 थोड़ी देर चुप (मीटिंग, कार्यक्रम)" })}
        </Button>
        <Toggle on={s.voiceOn} lang={lang} label={t(lang, { en: "Speak reminders and greetings", hi: "याद और अभिवादन बोलें" })} onClick={() => s.setPrefs({ voiceOn: !s.voiceOn })} />
        <Toggle on={s.richVoice} lang={lang} label={t(lang, { en: "Use the warmer voice when online", hi: "ऑनलाइन होने पर ज़्यादा प्यारी आवाज़" })} onClick={() => s.setPrefs({ richVoice: !s.richVoice })} />
        <Toggle on={s.fairySounds} lang={lang} label={t(lang, { en: "Little fairy sounds (quiet at night)", hi: "परी की छोटी आवाज़ें (रात में चुप)" })} onClick={() => s.setPrefs({ fairySounds: !s.fairySounds })} />
        <Toggle on={s.speakOnOpen} lang={lang} label={t(lang, { en: "Greet me when I open Asha", hi: "आशा खुलते ही अभिवादन" })} onClick={() => s.setPrefs({ speakOnOpen: !s.speakOnOpen })} />
        <Toggle on={s.dailyGreetings} lang={lang} label={t(lang, { en: "Good morning and good night", hi: "सुप्रभात और शुभ रात्रि" })} onClick={() => s.setPrefs({ dailyGreetings: !s.dailyGreetings })} />
        {s.dailyGreetings ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="text-base font-bold">
              {t(lang, { en: "Wake up", hi: "जागना" })}
              <input type="time" className="field mt-1" value={s.wakeTime} onChange={(e) => e.target.value && s.setPrefs({ wakeTime: e.target.value })} />
            </label>
            <label className="text-base font-bold">
              {t(lang, { en: "Sleep", hi: "सोना" })}
              <input type="time" className="field mt-1" value={s.sleepTime} onChange={(e) => e.target.value && s.setPrefs({ sleepTime: e.target.value })} />
            </label>
          </div>
        ) : null}
        {!isNative ? (
          <Toggle on={s.keepAwake} lang={lang} label={t(lang, { en: "Keep the screen awake. Uses more battery.", hi: "स्क्रीन जगाए रखें. बैटरी ज़्यादा लगेगी." })} onClick={() => s.setPrefs({ keepAwake: !s.keepAwake })} />
        ) : null}
        <Toggle on={s.pro} lang={lang} label={t(lang, { en: "Pro on this phone — talk freely", hi: "इस फ़ोन पर प्रो — खुलकर बात" })} onClick={() => s.setPrefs({ pro: !s.pro })} />
        {s.pro ? (
          <Toggle
            on={s.liveTitli}
            lang={lang}
            label={t(lang, { en: "Talk with live Titli (test). Her words come from an AI service.", hi: "लाइव तितली से बात (टेस्ट). उसके शब्द एक AI सेवा से आते हैं." })}
            onClick={() => s.setPrefs({ liveTitli: !s.liveTitli })}
          />
        ) : null}
      </div>
      {!isNative ? (
        <div className="mt-3">
          <Button variant="quiet" onClick={() => void allowWebNotes()}>
            {t(lang, { en: "Allow a quiet notice", hi: "शांत सूचना की अनुमति" })}
          </Button>
        </div>
      ) : null}

      <h2 className="mt-6 text-2xl font-bold">{t(lang, { en: "Help and family", hi: "मदद और परिवार" })}</h2>
      <div className="mt-3 flex flex-col gap-2">
        <p className="text-base text-quiet">
          {t(lang, {
            en: "How a reminder goes: on time, again after 10 minutes, a gentle check after 20, then family on Asha (if shared). A missed dose is never added to the next one: the next morning Asha only says to take today's doses on time.",
            hi: "याद ऐसे दिलाती हूँ: समय पर, 10 मिनट बाद फिर, 20 मिनट बाद प्यार से पूछना, फिर Asha पर परिवार (अगर साझा है). छूटी दवा अगली में नहीं जोड़ी जाती: अगली सुबह बस आज की दवा समय पर लेने को कहती हूँ.",
          })}
        </p>
        {isNative ? (
          <Toggle
            on={phoneDirect}
            lang={lang}
            label={t(lang, { en: "Help calls straight away (no extra tap)", hi: "मदद सीधे कॉल लगाए (एक और टैप नहीं)" })}
            onClick={async () => {
              if (phoneDirect) {
                setNote(t(lang, { en: "To turn this off, remove 'Phone' permission in phone settings.", hi: "बंद करने के लिए फ़ोन सेटिंग में 'Phone' अनुमति हटाएँ." }));
                return;
              }
              const r = await AshaNative.requestPhone().catch(() => ({ ok: false }));
              setPhoneDirect(r.ok);
            }}
          />
        ) : null}
        <p className="text-base text-quiet">
          {t(lang, {
            en: "Messages are normal SMS from this phone. Your phone plan's SMS rates apply.",
            hi: "संदेश इसी फ़ोन से साधारण एसएमएस हैं. आपके प्लान के एसएमएस शुल्क लगते हैं.",
          })}
        </p>
      </div>
      {note ? <p className="mt-2 text-base text-clay">{note}</p> : null}

      <h2 className="mt-6 text-2xl font-bold">{t(lang, { en: "Emergency number", hi: "इमरजेंसी नंबर" })}</h2>
      <input className="field mt-3" inputMode="tel" value={s.emergencyNumber} onChange={(e) => s.setEmergency(e.target.value)} placeholder="112" />

      <h2 className="mt-6 text-2xl font-bold">{t(lang, { en: "Loved ones", hi: "अपने लोग" })}</h2>
      <div className="mt-3 flex flex-col gap-3">
        {s.contacts.map((person, i) => (
          <Card key={person.id}>
            <FacePicker person={person} i={i} />
            <FieldLabel>{t(lang, { en: "Name", hi: "नाम" })}</FieldLabel>
            <SpeakField value={person.name} onChange={(v) => s.upsertContact({ ...person, name: v })} />
            <div className="mt-3">
              <FieldLabel>{t(lang, { en: "Who they are", hi: "रिश्ता" })}</FieldLabel>
              <SpeakField value={person.relation} onChange={(v) => s.upsertContact({ ...person, relation: v })} />
            </div>
            <div className="mt-3">
              <FieldLabel>{t(lang, { en: "Phone", hi: "फ़ोन" })}</FieldLabel>
              <input className="field" inputMode="tel" value={person.phone} onChange={(e) => s.upsertContact({ ...person, phone: e.target.value })} />
            </div>
            <button type="button" className="mt-3 min-h-12 font-bold text-clay" onClick={() => {
                void deleteFace(person.id);
                s.removeContact(person.id);
              }}>
              {t(lang, { en: "Remove this person", hi: "इस व्यक्ति को हटाएँ" })}
            </button>
          </Card>
        ))}
      </div>
      <div className="mt-3">
        <Button variant="quiet" onClick={() => s.upsertContact({ id: newId(), name: "", relation: "", phone: "" })}>
          {t(lang, { en: "Add a person", hi: "व्यक्ति जोड़ें" })}
        </Button>
      </div>

      <FairySettings />

      <h2 className="mt-8 text-2xl font-bold">{t(lang, { en: "About Asha", hi: "आशा के बारे में" })}</h2>
      <div className="mt-3">
        <Button variant="quiet" onClick={() => s.replayIntro()}>
          {t(lang, { en: "Meet Asha again", hi: "आशा से फिर मिलें" })}
        </Button>
      </div>

      <h2 className="mt-8 text-2xl font-bold">{t(lang, { en: "Erase this phone", hi: "इस फ़ोन को मिटाएँ" })}</h2>
      <p className="mt-2 text-lg text-quiet">
        {t(lang, { en: "This removes medicines, numbers, and the chart from this phone only.", hi: "यह दवा, नंबर और चार्ट सिर्फ इस फ़ोन से हटाता है." })}
      </p>
      {confirm ? (
        <div className="mt-3 flex flex-col gap-2">
          <Button variant="sos" onClick={() => s.eraseAll()}>
            {t(lang, { en: "Yes, erase", hi: "हाँ, मिटाएँ" })}
          </Button>
          <Button variant="quiet" onClick={() => setConfirm(false)}>
            {t(lang, { en: "Keep my list", hi: "मेरी सूची रहने दें" })}
          </Button>
        </div>
      ) : (
        <div className="mt-3">
          <Button variant="quiet" onClick={() => setConfirm(true)}>
            {t(lang, { en: "Erase everything on this phone", hi: "इस फ़ोन की सब चीज़ मिटाएँ" })}
          </Button>
        </div>
      )}
    </div>
  );
}

function Toggle({ on, label, onClick, lang }: { on: boolean; label: string; onClick: () => void; lang: "en" | "hi" }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-2 text-left text-lg"
    >
      <span>{label}</span>
      <span className={`shrink-0 rounded-full px-3 py-1 text-base font-bold ${on ? "bg-sage text-paper" : "bg-linen text-quiet"}`}>
        {on ? (lang === "hi" ? "चालू" : "On") : lang === "hi" ? "बंद" : "Off"}
      </span>
    </button>
  );
}

/** Family Circle and the fairy on the home screen. */
function FairySettings() {
  const s = useAsha();
  const lang = s.lang;
  const bubble = useFamily((f) => f.bubble);
  const circles = useFamily((f) => f.circles);
  const pushToken = useFamily((f) => f.pushToken);
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState(false);

  const [onHome, setOnHome] = useState(false);
  // back from Android's page without the permission on Android 13+: most likely the "restricted settings" block
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (!isNative) return;
    const check = () =>
      void AshaNative.status()
        .then((st) => {
          setOnHome(st.wallpaper === true);
          if (st.overlay) setBlocked(false);
          else if ((st.sdk ?? 0) >= 33 && wantedStay()) setBlocked(true);
        })
        .catch(() => undefined);
    check();
    let remove: (() => void) | undefined;
    void App.addListener("resume", check).then((h) => {
      remove = () => void h.remove();
    });
    return () => remove?.();
  }, []);

  async function toggleBubble() {
    if (bubble) {
      stayOff();
      await AshaNative.setBubble({ on: false }).catch(() => undefined);
      useFamily.setState({ bubble: false });
      return;
    }
    if ((await wantStay()) === "settings") {
      setNote(
        t(lang, {
          en: "A settings page opens. Find Asha and turn on 'Display over other apps', then come back. The fairy will be there.",
          hi: "एक सेटिंग पन्ना खुलेगा. आशा ढूँढकर 'Display over other apps' चालू करें, फिर वापस आएँ. परी वहाँ होगी.",
        }),
      );
    }
  }

  return (
    <>
      <h2 className="mt-8 text-2xl font-bold">{t(lang, { en: "Family and the fairy", hi: "परिवार और परी" })}</h2>
      <div className="mt-3 flex flex-col gap-2">
        <Button variant="quiet" onClick={() => s.setTab("family")}>
          {circles.length ? t(lang, { en: "Open my family circle", hi: "मेरा परिवार खोलें" }) : t(lang, { en: "Set up my family circle", hi: "मेरा परिवार बनाएँ" })}
        </Button>
        {isNative ? (
          <>
            <Toggle
              on={onHome}
              lang={lang}
              label={t(lang, { en: "Fairy on my home and lock screen", hi: "होम और लॉक स्क्रीन पर परी" })}
              onClick={() => void (onHome ? AshaNative.openWallpaper() : wantHome())}
            />
            <Toggle on={bubble} lang={lang} label={t(lang, { en: "Floating fairy over other apps", hi: "दूसरे ऐप्स के ऊपर तैरती परी" })} onClick={() => void toggleBubble()} />
            {blocked && !bubble ? (
              <Card className="border-clay bg-clay-soft">
                <p className="text-lg font-bold">
                  {t(lang, { en: "Android said 'Access denied'? One extra step:", hi: "Android ने 'Access denied' कहा? एक और कदम:" })}
                </p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-base">
                  <li>{t(lang, { en: "Press the button below. Asha's App info opens.", hi: "नीचे का बटन दबाएँ. आशा का App info खुलेगा." })}</li>
                  <li>{t(lang, { en: "Tap ⋮ (three dots) at the top right.", hi: "ऊपर दाएँ ⋮ (तीन बिंदु) दबाएँ." })}</li>
                  <li>{t(lang, { en: "Tap 'Allow restricted settings' and confirm.", hi: "'Allow restricted settings' दबाएँ और पक्का करें." })}</li>
                  <li>{t(lang, { en: "Come back and press 'Floating fairy' again.", hi: "वापस आकर 'तैरती परी' फिर दबाएँ." })}</li>
                </ol>
                <p className="mt-2 text-base text-quiet">
                  {t(lang, {
                    en: "Android asks this only because Asha did not come from the Play Store. A family member can do it once.",
                    hi: "Android यह सिर्फ़ इसलिए पूछता है क्योंकि आशा Play Store से नहीं आई. परिवार का कोई एक बार कर सकता है.",
                  })}
                </p>
                <Button className="mt-3" variant="quiet" onClick={() => void AshaNative.openAppInfo()}>
                  {t(lang, { en: "Open Asha's App info", hi: "आशा का App info खोलें" })}
                </Button>
              </Card>
            ) : null}
            <Card>
              <p className="text-lg font-bold">{t(lang, { en: "Put the fairy on your home screen", hi: "परी को होम स्क्रीन पर रखें" })}</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-base">
                <li>{t(lang, { en: "Press and hold an empty spot on the home screen.", hi: "होम स्क्रीन की खाली जगह को दबाकर रखें." })}</li>
                <li>{t(lang, { en: "Tap Widgets.", hi: "Widgets दबाएँ." })}</li>
                <li>{t(lang, { en: "Find Asha, then drag the fairy onto the screen.", hi: "आशा ढूँढें, फिर परी को स्क्रीन पर खींचें." })}</li>
              </ol>
            </Card>
            {circles.length ? (
              <Button
                variant="ghost"
                onClick={async () => {
                  const r = await testPush();
                  setNote(
                    r.ok
                      ? t(lang, { en: "Sent! The fairy should speak in a few seconds.", hi: "भेज दिया! कुछ सेकंड में परी बोलेगी." })
                      : pushToken
                        ? t(lang, { en: "Couldn't deliver. Check notifications are allowed.", hi: "नहीं पहुँचा. सूचना की अनुमति देखें." })
                        : t(lang, { en: "No instant delivery on this phone. Messages arrive every 15 minutes.", hi: "इस फ़ोन पर तुरंत संदेश नहीं. हर 15 मिनट में आएँगे." }),
                  );
                }}
              >
                {t(lang, { en: "Test: fairy brings me a message", hi: "जाँच: परी मुझे संदेश लाए" })}
              </Button>
            ) : null}
          </>
        ) : null}
        {note ? <p className="text-base text-quiet">{note}</p> : null}
        <Button variant="ghost" onClick={() => s.chooseRole("family")}>
          {t(lang, { en: "This phone belongs to a family member instead", hi: "यह फ़ोन परिवार के किसी सदस्य का है" })}
        </Button>
        {circles.length ? (
          confirm ? (
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="sos"
                onClick={() => {
                  void forgetMe();
                  setConfirm(false);
                }}
              >
                {t(lang, { en: "Yes, delete", hi: "हाँ, मिटाएँ" })}
              </Button>
              <Button variant="quiet" onClick={() => setConfirm(false)}>
                {t(lang, { en: "Keep", hi: "रहने दें" })}
              </Button>
            </div>
          ) : (
            <Button variant="ghost" onClick={() => setConfirm(true)}>
              {t(lang, { en: "Delete my family circle and its messages", hi: "मेरा परिवार और उसके संदेश मिटाएँ" })}
            </Button>
          )
        ) : null}
      </div>
    </>
  );
}
