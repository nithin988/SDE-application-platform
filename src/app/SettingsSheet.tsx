import { useState } from "react";
import { z } from "zod";
import { Sheet } from "@/ui/components/Sheet";
import { toast } from "@/ui/components/Toast";
import { settingsStore } from "@/state/stores";
import { gemini } from "@/services/container";

const MODELS = [
  { id: "gemini-2.5-flash", label: "Fast", hint: "Quick and cheap. Good for most postings." },
  { id: "gemini-2.5-pro", label: "Best", hint: "Slower, writes better. Free quota is smaller." },
];

export function SettingsSheet({ onDismiss }: { onDismiss: () => void }) {
  const initial = settingsStore.get();
  const [keys, setKeys] = useState(initial.keys);
  const [model, setModel] = useState(initial.model);
  const [auto, setAuto] = useState(initial.auto);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const persist = () => settingsStore.set({ keys: keys.trim(), model: model.trim() || "gemini-2.5-flash", auto });

  const test = async () => {
    persist(); setBusy(true); setMsg("Testing...");
    try { await gemini.generateJson(z.object({ ok: z.boolean() }), { prompt: 'Reply with {"ok":true}', temperature: 0 }); setMsg("Key works."); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Test failed."); }
    setBusy(false);
  };

  return (
    <Sheet title="Gemini settings" small onDismiss={onDismiss}>
      <div className="stack">
        <p className="sub" style={{ margin: 0 }}>Your key is saved in this browser only and never written to the repo. Anyone using this browser profile could read it, so use a key with a modest quota and clear it on shared computers. Free keys: aistudio.google.com/apikey. On the free tier Google may use prompts to improve its products, so your resume text goes to Google.</p>
        <label className="f">API keys <span className="h">One per line. Extra keys are used automatically if one runs out of quota.</span>
          <textarea className="field" rows={3} value={keys} onChange={(e) => setKeys(e.target.value)} placeholder="AIza..." spellCheck={false} autoComplete="off" />
        </label>
        <div className="stack" style={{ gap: 8 }}>
          <div className="lbl" style={{ marginTop: 0 }}>Model</div>
          <div className="seg" role="group" aria-label="Model" style={{ display: "flex" }}>
            {MODELS.map((m) => <button key={m.id} type="button" style={{ flex: 1 }} aria-pressed={model === m.id} onClick={() => setModel(m.id)}>{m.label}</button>)}
          </div>
          <input className="field" value={model} onChange={(e) => setModel(e.target.value)} spellCheck={false} aria-label="Model name" />
          <span className="sub" style={{ margin: 0 }}>{MODELS.find((m) => m.id === model)?.hint ?? "Custom model name."}</span>
        </div>
        <label className="check"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /><span><b>Tailor new openings automatically</b><small>When the list loads, resumes are prepared for up to 12 new roles. Uses about 2 requests each.</small></span></label>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span className="sub" style={{ margin: 0, flex: 1 }}>{msg}</span>
          <button className="btn" onClick={test} disabled={busy || !keys.trim()}>Test</button>
          <button className="btn" onClick={() => { settingsStore.set({ keys: "", model, auto }); setKeys(""); setMsg("Keys removed."); }}>Remove keys</button>
          <button className="btn primary" onClick={() => { persist(); toast("Saved in this browser."); onDismiss(); }}>Save</button>
        </div>
      </div>
    </Sheet>
  );
}
