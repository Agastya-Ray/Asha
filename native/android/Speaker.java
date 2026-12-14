package com.agastyaray.asha;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import org.json.JSONObject;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * One shared phone voice (Android TextToSpeech). Free and works offline.
 * Speaks on the ALARM audio stream so a reminder is heard even when the ringer is on silent.
 * She only speaks while she can be seen (see seenAt): in Asha, on her alarm, floating over apps, or as the wallpaper.
 */
public final class Speaker {
    public interface Done { void done(boolean ok); }

    private static Speaker instance;
    private final Context app;
    private TextToSpeech tts;
    private boolean ready = false;
    private final List<Runnable> waiting = new ArrayList<>();

    private Speaker(Context ctx) {
        app = ctx.getApplicationContext();
    }

    public static synchronized Speaker get(Context ctx) {
        if (instance == null) {
            instance = new Speaker(ctx);
            // read her clip list once, off the main thread, so the first reminder doesn't wait for it
            final Speaker s = instance;
            new Thread(s::clipIndex, "asha-clips").start();
        }
        return instance;
    }

    private synchronized void ensure(Runnable then) {
        if (tts != null && ready) { then.run(); return; }
        waiting.add(then);
        if (tts != null) return;
        tts = new TextToSpeech(app, status -> {
            synchronized (Speaker.this) {
                ready = status == TextToSpeech.SUCCESS;
                if (ready) {
                    tts.setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build());
                }
                List<Runnable> copy = new ArrayList<>(waiting);
                waiting.clear();
                for (Runnable r : copy) r.run();
                if (!ready) { tts.shutdown(); tts = null; }
            }
        });
    }

    public void speak(String text, String lang, float rate, Done done) {
        speak(text, lang, rate, 1.0f, done);
    }

    /**
     * Where she can be seen right now, or null: Asha's own screen ("app"), her full-screen alarm ("alarm"),
     * her card or little fairy floating over other apps ("pop", "bubble"), or the live wallpaper on the home
     * or lock screen ("wallpaper").
     */
    public static String seenAt(Context ctx) {
        if (ReminderAlarmActivity.shownNow()) return "alarm";
        if (FairyBubbleService.appOnScreen()) return "app";
        String floating = FairyBubbleService.drawnNow(ctx);
        if (floating != null) return floating;
        if (FairyWallpaper.shownNow(ctx)) return "wallpaper";
        return null;
    }

    private boolean debug() {
        return (app.getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    private void log(String what, String text) {
        // test builds only: lets the emulator test check what she said, where she was, and that she stayed silent
        if (debug()) android.util.Log.i("AshaSpeaker", what + " " + (text.length() > 240 ? text.substring(0, 240) : text));
    }

    /**
     * Speaks once she is on the screen: waits up to waitMs for her card, full-screen alarm or wallpaper to
     * appear (she flies in first). If she cannot be shown at all, she stays silent: never a voice from nowhere.
     */
    public void speakWhenSeen(String text, String lang, float rate, float pitch, long waitMs, Done done) {
        speakWhenSeen(text, lang, rate, pitch, waitMs, false, null, done);
    }

    public void speakWhenSeen(String text, String lang, float rate, float pitch, long waitMs, boolean clips, Done done) {
        speakWhenSeen(text, lang, rate, pitch, waitMs, clips, null, done);
    }

    /** Says whether this line still belongs on the screen (false: another card is showing; it is said when its own card comes). */
    public interface Still { boolean ok(); }

    public void speakWhenSeen(String text, String lang, float rate, float pitch, long waitMs, Still still, Done done) {
        speakWhenSeen(text, lang, rate, pitch, waitMs, false, still, done);
    }

    public void speakWhenSeen(String text, String lang, float rate, float pitch, long waitMs, boolean clips, Still still, Done done) {
        final Handler h = new Handler(Looper.getMainLooper());
        final long until = SystemClock.uptimeMillis() + waitMs;
        h.post(new Runnable() {
            @Override public void run() {
                if (still != null && !still.ok()) {
                    log("WAITS (another card is showing; said when this one comes)", text);
                    if (done != null) done.done(false);
                    return;
                }
                if (seenAt(app) != null) { speak(text, lang, rate, pitch, clips, done); return; }
                if (SystemClock.uptimeMillis() >= until) {
                    log("SILENT (not on screen)", text);
                    if (done != null) done.done(false);
                    return;
                }
                h.postDelayed(this, 250);
            }
        });
    }

    /** pitch 1.0 is the phone's own voice; the fairy speaks higher */
    public void speak(String text, String lang, float rate, float pitch, Done done) {
        speak(text, lang, rate, pitch, false, done);
    }

    /**
     * clips: say it in Titli's recorded voice where her clips cover it (the ones shipped in the app, see stitch()),
     * and only the rest (a name, a medicine) in the phone voice.
     */
    public void speak(String text, String lang, float rate, float pitch, boolean clips, Done done) {
        String where = seenAt(app);
        if (where == null) {
            // nobody can see her: no voice from nowhere
            log("SILENT (not on screen)", text);
            if (done != null) done.done(false);
            return;
        }
        List<String[]> parts = clips ? stitchLine(text, lang, AlarmStore.config(app).optJSONArray("clipNames")) : null;
        int recorded = 0;
        if (parts != null) for (String[] p : parts) if (p[1] != null) recorded++;
        if (recorded == 0) {
            log("SAY at=" + where, text);
            sayPhone(text, lang, rate, pitch, done);
            return;
        }
        log("SAY at=" + where + " clips=" + recorded + "/" + parts.size(), text);
        final String id = "asha-" + System.nanoTime();
        stopPlayer();
        current = id;
        AshaNativePlugin.emitSpeaking(true);
        watch(id);
        // the pieces nobody recorded are said a little higher, nearer her voice (as in the app)
        step(parts, 0, lang, rate, FAIRY_PITCH, id, done);
    }

    private static final float FAIRY_PITCH = 1.25f;

    private void sayPhone(String text, String lang, float rate, float pitch, Done done) {
        ensure(() -> {
            if (!ready || tts == null) { if (done != null) done.done(false); return; }
            prep(lang, rate, pitch);
            final String id = "asha-" + System.nanoTime();
            current = id;
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String utteranceId) { }
                @Override public void onDone(String utteranceId) {
                    ended(utteranceId);
                    if (id.equals(utteranceId) && done != null) done.done(true);
                }
                @Override @Deprecated public void onError(String utteranceId) {
                    ended(utteranceId);
                    if (id.equals(utteranceId) && done != null) done.done(false);
                }
                @Override public void onStop(String utteranceId, boolean interrupted) {
                    ended(utteranceId);
                    if (id.equals(utteranceId) && done != null) done.done(false);
                }
            });
            int res = tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id);
            if (res != TextToSpeech.SUCCESS) { ended(id); if (done != null) done.done(false); return; }
            AshaNativePlugin.emitSpeaking(true); // in Asha: screens without a fairy show her while she speaks
            watch(id);
        });
    }

    private void prep(String lang, float rate, float pitch) {
        Locale locale = "hi".equals(lang) ? new Locale("hi", "IN") : new Locale("en", "IN");
        int ok = tts.setLanguage(locale);
        if (ok == TextToSpeech.LANG_MISSING_DATA || ok == TextToSpeech.LANG_NOT_SUPPORTED) {
            tts.setLanguage("hi".equals(lang) ? new Locale("hi") : Locale.ENGLISH);
        }
        tts.setSpeechRate(rate > 0 ? rate : 0.92f);
        tts.setPitch(pitch > 0 ? pitch : 1.0f);
    }

    // ---------- her recorded clips (public/fairy-clips in the app's assets) ----------

    private final Handler main = new Handler(Looper.getMainLooper());
    private MediaPlayer player;

    /** Plays the pieces one after another: a clip from the app, or the phone voice for a gap. */
    private void step(List<String[]> parts, int i, String lang, float rate, float pitch, String id, Done done) {
        if (!id.equals(current)) { if (done != null) done.done(false); return; }
        if (i >= parts.size()) {
            ended(id);
            if (done != null) done.done(true);
            return;
        }
        String[] p = parts.get(i);
        Runnable next = () -> main.post(() -> step(parts, i + 1, lang, rate, pitch, id, done));
        if (p[1] != null && playClip(p[1], next)) return;
        ensure(() -> {
            if (!ready || tts == null || !id.equals(current)) { next.run(); return; }
            prep(lang, rate, pitch);
            final String uid = id + "#" + i;
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String utteranceId) { }
                @Override public void onDone(String utteranceId) { if (uid.equals(utteranceId)) next.run(); }
                @Override @Deprecated public void onError(String utteranceId) { if (uid.equals(utteranceId)) next.run(); }
                @Override public void onStop(String utteranceId, boolean interrupted) { if (uid.equals(utteranceId)) next.run(); }
            });
            if (tts.speak(p[0], TextToSpeech.QUEUE_FLUSH, null, uid) != TextToSpeech.SUCCESS) next.run();
        });
    }

    private boolean playClip(String file, Runnable next) {
        stopPlayer();
        MediaPlayer mp = new MediaPlayer();
        try (AssetFileDescriptor fd = app.getAssets().openFd("public/fairy-clips/" + file)) {
            mp.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build());
            mp.setDataSource(fd.getFileDescriptor(), fd.getStartOffset(), fd.getLength());
            mp.setOnCompletionListener(m -> { stopPlayer(); next.run(); });
            mp.setOnErrorListener((m, what, extra) -> { stopPlayer(); next.run(); return true; });
            mp.prepare();
            player = mp;
            mp.start();
            return true;
        } catch (Exception e) {
            mp.release();
            return false;
        }
    }

    private void stopPlayer() {
        MediaPlayer mp = player;
        player = null;
        if (mp == null) return;
        try { mp.stop(); } catch (Exception ignored) { }
        mp.release();
    }

    private Map<String, String> clipIndex;

    /** "lang|line" -> clip file, keyed as src/lib/asha/clip-stitch.ts keys them. */
    private synchronized Map<String, String> clipIndex() {
        if (clipIndex != null) return clipIndex;
        Map<String, String> map = new HashMap<>();
        try (InputStream in = app.getAssets().open("public/fairy-clips/index.json")) {
            java.io.ByteArrayOutputStream buf = new java.io.ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int n; (n = in.read(b)) > 0; ) buf.write(b, 0, n);
            JSONObject raw = new JSONObject(new String(buf.toByteArray(), StandardCharsets.UTF_8));
            for (Iterator<String> it = raw.keys(); it.hasNext(); ) {
                String k = it.next();
                int bar = k.indexOf('|');
                if (bar < 0) continue;
                String lang = k.substring(0, bar);
                String text = k.substring(bar + 1);
                String key = text.startsWith("~") ? lang + "|~" + norm(text) : lang + "|" + norm(text);
                if (!map.containsKey(key)) map.put(key, raw.optString(k));
            }
        } catch (Exception e) {
            // no clips: the phone voice says it all
        }
        clipIndex = map;
        return map;
    }

    private static final java.util.regex.Pattern NOT_KEY = java.util.regex.Pattern.compile("[^\\p{L}\\p{N}\\p{M}]");

    private static String norm(String s) {
        return NOT_KEY.matcher(s.toLowerCase(Locale.ROOT)).replaceAll("");
    }

    private static final java.util.regex.Pattern WORDY = java.util.regex.Pattern.compile("[\\p{L}\\p{N}]");

    /**
     * The same as the app does (voice.ts): cut at pauses and around the names in it (clipSegments in
     * src/lib/asha/clip-segments.ts), then build each piece from clips (stitch).
     */
    List<String[]> stitchLine(String text, String lang, org.json.JSONArray names) {
        List<String> found = new ArrayList<>();
        if (names != null) for (int i = 0; i < names.length(); i++) {
            String n = names.optString(i).trim();
            if (n.length() >= 2) found.add(java.util.regex.Pattern.quote(n));
        }
        java.util.regex.Pattern re = found.isEmpty() ? null : java.util.regex.Pattern.compile(
            "(?<![\\p{L}\\p{M}\\p{N}])(" + String.join("|", found) + ")(?![\\p{L}\\p{M}\\p{N}])");
        List<String[]> out = new ArrayList<>();
        for (String piece : text.split("\\s*\u2026\\s*")) {
            List<String> bits = new ArrayList<>();
            if (re == null) bits.add(piece);
            else {
                java.util.regex.Matcher m = re.matcher(piece);
                int at = 0;
                while (m.find()) { bits.add(piece.substring(at, m.start())); bits.add(m.group()); at = m.end(); }
                bits.add(piece.substring(at));
            }
            for (String b : bits) {
                String t = b.trim();
                if (!WORDY.matcher(t).find()) continue;
                out.addAll(stitch(t, lang));
            }
        }
        if (out.isEmpty()) out.add(new String[] { text, null });
        return out;
    }

    /**
     * The same as stitch() in src/lib/asha/clip-stitch.ts (keep the two in step): splits a line into runs of words,
     * each one of her clips (longest first) or a gap for the phone voice. {text, file or null}.
     */
    List<String[]> stitch(String text, String lang) {
        Map<String, String> index = clipIndex();
        List<String[]> out = new ArrayList<>();
        if (index.isEmpty()) { out.add(new String[] { text, null }); return out; }
        String head = lang + "|";
        String whole = norm(text);
        String wholeFile = index.get(head + whole);
        if (wholeFile == null) wholeFile = index.get(head + "~" + whole);
        if (wholeFile != null) { out.add(new String[] { text, wholeFile }); return out; }
        String[] words = text.trim().split("\\s+");
        // each word's key part once: a run's key is its words' parts joined (a long line on a slow phone stalled
        // the app when every run was rebuilt and cleaned with a regex: run 206)
        String[] part = new String[words.length];
        for (int w = 0; w < words.length; w++) part[w] = norm(words[w]);
        StringBuilder gap = new StringBuilder();
        int recorded = 0, counted = 0;
        for (int i = 0; i < words.length; ) {
            int hitJ = -1;
            String file = null;
            StringBuilder key = new StringBuilder();
            for (int j = i + 1; j <= Math.min(words.length, i + MAX_RUN); j++) {
                key.append(part[j - 1]);
                if (key.length() == 0) continue;
                String k = key.toString();
                String f = j - i == 1 ? index.get(head + "~" + k) : index.get(head + k);
                if (f == null && j - i > 1) f = index.get(head + "~" + k);
                if (f != null) { hitJ = j; file = f; }
            }
            if (hitJ > 0) {
                if (gap.length() > 0) { out.add(new String[] { gap.toString(), null }); gap.setLength(0); }
                StringBuilder run = new StringBuilder();
                for (int w = i; w < hitJ; w++) { if (w > i) run.append(' '); run.append(words[w]); }
                out.add(new String[] { run.toString(), file });
                recorded += hitJ - i;
                counted += hitJ - i;
                i = hitJ;
            } else {
                if (gap.length() > 0) gap.append(' ');
                gap.append(words[i]);
                if (!part[i].isEmpty()) counted++;
                i++;
            }
        }
        if (gap.length() > 0) out.add(new String[] { gap.toString(), null });
        if (recorded == 0 || recorded < counted * 0.5) {
            out.clear();
            out.add(new String[] { text, null });
        }
        return out;
    }

    /** No clip is longer than this many words (clip-stitch.ts MAX_RUN). */
    private static final int MAX_RUN = 64;

    private volatile String current;
    private final Handler watcher = new Handler(Looper.getMainLooper());

    private void ended(String id) {
        if (id != null && id.equals(current)) { current = null; AshaNativePlugin.emitSpeaking(false); }
    }

    /** If she leaves the screen mid-sentence (card answered, Asha closed, screen off), the voice stops with her. */
    private void watch(String id) {
        watcher.postDelayed(new Runnable() {
            @Override public void run() {
                if (!id.equals(current)) return;
                if (seenAt(app) == null) {
                    log("STOPPED (left the screen)", "");
                    stop();
                    return;
                }
                watcher.postDelayed(this, 400);
            }
        }, 400);
    }

    public synchronized void stop() {
        if (current != null) { current = null; AshaNativePlugin.emitSpeaking(false); }
        stopPlayer();
        if (tts != null && ready) tts.stop();
    }
}
