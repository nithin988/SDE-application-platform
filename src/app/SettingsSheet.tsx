import { useState } from "react";
import { z } from "zod";
import { Sheet } from "@/ui/components/Sheet";
import { toast } from "@/ui/components/Toast";
import { settingsStore } from "@/state/stores";
import { gemini } from "@/services/container";

export function SettingsSheet({ onDismiss }: { onDismiss: () => void }) {
  const initial = settingsStore.get();
  const [keys, setKeys] = useState(initial.keys);
  const [auto, setAuto] = useState(initial.auto);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const persist = () => settingsStore.set({ keys: keys.trim(), model: keys.trim() === initial.keys.trim() ? settingsStore.get().model : "", auto });

  const test = async () => {
    persist(); setBusy(true); setMsg("Testing...");
    try { await gemini.generateJson(z.object({ ok: z.boolean() }), { prompt: 'Reply with {"ok":true}', temperature: 0 }); setMsg("Key works."); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Test failed."); }
    setBusy(false);
  };

  return (
    <Sheet title="Gemini settings" small onDismiss={onDismiss}>
      <div className="stack">
        <div className="howto">
          <b>Get a free key in two minutes</b>
          <ol>
            <li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/apikey</a> and sign in with a Google account.</li>
            <li>Press <b>Create API key</b>. Pick an existing project or let it create one.</li>
            <li>Copy the key. It starts with <code>AIza</code> and is about 39 characters.</li>
            <li>Paste it below, press <b>Test</b>, then <b>Save</b>.</li>
          </ol>
          <small>A second key from a different project doubles your free quota. Put one key per line and the app switches when one runs out.</small>
        </div>
        <p className="sub" style={{ margin: 0 }}>The key stays in this browser and is sent only to Google. Clear it on shared computers. On the free tier Google may use prompts to improve its products, so your resume text goes to Google when you tailor.</p>
        <label className="f">API keys <span className="h">One per line.</span>
          <textarea className="field" rows={3} value={keys} onChange={(e) => setKeys(e.target.value)} placeholder="AIza..." wrap="off" style={{ whiteSpace: "pre", overflowX: "auto", fontFamily: "var(--mono)", fontSize: 13 }} spellCheck={false} autoComplete="off" />
        </label>
        <label className="check"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /><span><b>Tailor new openings automatically</b><small>When the list loads, resumes are prepared for up to 12 new roles. Uses 2 or 3 requests each.</small></span></label>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span className="sub" style={{ margin: 0, flex: 1 }}>{msg}</span>
          <button className="btn" onClick={test} disabled={busy || !keys.trim()}>Test</button>
          <button className="btn" onClick={() => { settingsStore.set({ keys: "", model: "", auto }); setKeys(""); setMsg("Keys removed."); }}>Remove keys</button>
          <button className="btn primary" onClick={() => { persist(); toast("Saved in this browser."); onDismiss(); }}>Save</button>
        </div>
      </div>
    </Sheet>
  );
}
